import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, {
  type NextFunction,
  type Request,
  type Response,
} from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Ephemeral HMAC key for constant-time comparison
const EPHEMERAL_PEPPER =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const DEFAULT_ADMIN_EMAIL = 'admin@gcsante.com';

type OperationalUserRole = 'gerant' | 'pharmacie' | 'pgp' | 'caissiere';
type UserRole = 'admin' | OperationalUserRole;
type UserPole = 'admin' | 'gerant' | 'bureau_entree' | 'pharmacie';
type UserService = 'all' | 'facturation' | 'caisse' | 'stock';
type ManagedPole = 'gerant' | 'bureau_entree' | 'pharmacie';
type ManagedService = 'all' | 'facturation' | 'caisse' | 'stock';
type CashierPole = 'bureau_entree' | 'pharmacie';

interface StoredAdminCredential {
  email: string;
  salt: string;
  hashHex: string;
}

interface ManagedUserRecord {
  id: string;
  fullName: string;
  email: string;
  salt: string;
  hashHex: string;
  userRole: OperationalUserRole;
  pole: ManagedPole;
  service: ManagedService;
  counterLabel: string;
  allowedStorageLocationIds: string[];
  active: boolean;
  createdAt: string;
}

interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: 'admin' | 'user';
  userRole: UserRole;
  pole: UserPole;
  service: UserService;
  counterLabel: string;
  allowedStorageLocationIds?: string[];
}

interface SessionRecord {
  user: SessionUser;
  expiresAt: number;
}

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

// One-time claimed admin credential (only used when process.env.ADMIN_PASSWORD is not set)
let claimedAdminCredential: StoredAdminCredential | null = null;

// Server-side user registry created exclusively by the Administrator (passwords stored as scrypt hashes only)
const managedUsers = new Map<string, ManagedUserRecord>();
let userSequence = 1;

// Optional JSON persistence (stores scrypt hashes & metadata only — never plaintext passwords)
const DATA_DIR = path.resolve(
  process.env.DATA_DIR?.trim() || path.join(__dirname, 'data')
);
const AUTH_STORE_FILE = path.join(DATA_DIR, 'auth-store.json');

interface PersistedAuthStore {
  claimedAdminCredential: StoredAdminCredential | null;
  managedUsers: ManagedUserRecord[];
  userSequence: number;
}

function loadAuthStore(): void {
  try {
    if (!fs.existsSync(AUTH_STORE_FILE)) return;
    const raw = fs.readFileSync(AUTH_STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedAuthStore>;
    if (
      parsed.claimedAdminCredential &&
      typeof parsed.claimedAdminCredential.email === 'string' &&
      typeof parsed.claimedAdminCredential.salt === 'string' &&
      typeof parsed.claimedAdminCredential.hashHex === 'string'
    ) {
      claimedAdminCredential = parsed.claimedAdminCredential;
    }
    if (Array.isArray(parsed.managedUsers)) {
      for (const u of parsed.managedUsers) {
        if (
          u &&
          typeof u.id === 'string' &&
          typeof u.email === 'string' &&
          typeof u.salt === 'string' &&
          typeof u.hashHex === 'string'
        ) {
          managedUsers.set(u.id, u);
        }
      }
    }
    if (
      typeof parsed.userSequence === 'number' &&
      Number.isInteger(parsed.userSequence) &&
      parsed.userSequence > userSequence
    ) {
      userSequence = parsed.userSequence;
    }
  } catch (err) {
    console.warn('Unable to load persisted auth store, using in-memory state:', err);
  }
}

function persistAuthStore(): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    const payload: PersistedAuthStore = {
      claimedAdminCredential,
      managedUsers: Array.from(managedUsers.values()),
      userSequence,
    };
    const tmpFile = `${AUTH_STORE_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    });
    fs.renameSync(tmpFile, AUTH_STORE_FILE);
  } catch (err) {
    console.warn('Unable to persist auth store to disk (continuing in-memory):', err);
  }
}

loadAuthStore();

// Active in-memory Bearer sessions (12-hour TTL)
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const activeSessions = new Map<string, SessionRecord>();

// Simple sliding-window rate limiter per client IP
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 15;
const loginAttemptsByIp = new Map<string, RateLimitBucket>();

function getEnvAdminEmail(): string {
  const configured = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return configured && configured.length > 0 ? configured : DEFAULT_ADMIN_EMAIL;
}

function getEnvAdminPassword(): string | null {
  const configured = process.env.ADMIN_PASSWORD;
  return configured && configured.length > 0 ? configured : null;
}

function getEffectiveAdminEmail(): string {
  if (getEnvAdminPassword() !== null) {
    return getEnvAdminEmail();
  }
  return claimedAdminCredential?.email || DEFAULT_ADMIN_EMAIL;
}

function hashPasswordScrypt(password: string, saltHex: string): Buffer {
  return crypto.scryptSync(password, saltHex, 64);
}

function constantTimeStringMatch(a: string, b: string): boolean {
  const digestA = crypto
    .createHmac('sha256', EPHEMERAL_PEPPER)
    .update(a, 'utf8')
    .digest();
  const digestB = crypto
    .createHmac('sha256', EPHEMERAL_PEPPER)
    .update(b, 'utf8')
    .digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function verifyScryptPassword(
  password: string,
  saltHex: string,
  expectedHashHex: string
): boolean {
  const computed = hashPasswordScrypt(password, saltHex);
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 160;
}

function isValidOperationalRole(value: unknown): value is OperationalUserRole {
  return (
    value === 'gerant' ||
    value === 'pharmacie' ||
    value === 'pgp' ||
    value === 'caissiere'
  );
}

function isValidCashierPole(value: unknown): value is CashierPole {
  return value === 'bureau_entree' || value === 'pharmacie';
}

function resolveRoleAssignment(
  userRole: OperationalUserRole,
  requestedPole?: unknown
): { pole: ManagedPole; service: ManagedService } | null {
  switch (userRole) {
    case 'gerant':
      return { pole: 'gerant', service: 'all' };
    case 'pharmacie':
      return { pole: 'pharmacie', service: 'facturation' };
    case 'pgp':
      return { pole: 'pharmacie', service: 'stock' };
    case 'caissiere': {
      if (!isValidCashierPole(requestedPole)) {
        return null;
      }
      return { pole: requestedPole, service: 'caisse' };
    }
    default:
      return null;
  }
}

function sanitizeStorageLocationIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(
      value
        .filter((v): v is string => typeof v === 'string')
        .map((v) => v.trim())
        .filter((v) => v.length > 0 && v.length <= 64)
    )
  );
}

function toPublicManagedUser(record: ManagedUserRecord) {
  return {
    id: record.id,
    fullName: record.fullName,
    email: record.email,
    userRole: record.userRole,
    pole: record.pole,
    service: record.service,
    counterLabel: record.counterLabel,
    allowedStorageLocationIds: record.allowedStorageLocationIds,
    active: record.active,
    createdAt: record.createdAt,
  };
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const existing = loginAttemptsByIp.get(ip);
  if (!existing || now > existing.resetAt) {
    loginAttemptsByIp.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (existing.count >= RATE_LIMIT_MAX_ATTEMPTS) {
    return false;
  }
  existing.count += 1;
  return true;
}

function clearRateLimit(ip: string): void {
  loginAttemptsByIp.delete(ip);
}

function issueSessionToken(user: SessionUser): {
  token: string;
  user: SessionUser;
} {
  const token = crypto.randomBytes(32).toString('hex');
  activeSessions.set(token, {
    user,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return { token, user };
}

function revokeUserSessions(userId: string): void {
  for (const [token, session] of activeSessions.entries()) {
    if (session.user.id === userId) {
      activeSessions.delete(token);
    }
  }
}

function syncUserSessions(record: ManagedUserRecord): void {
  for (const [token, session] of activeSessions.entries()) {
    if (session.user.id === record.id) {
      if (!record.active) {
        activeSessions.delete(token);
      } else {
        session.user = {
          id: record.id,
          email: record.email,
          fullName: record.fullName,
          role: 'user',
          userRole: record.userRole,
          pole: record.pole,
          service: record.service,
          counterLabel: record.counterLabel,
          allowedStorageLocationIds:
            record.userRole === 'pharmacie'
              ? record.allowedStorageLocationIds
              : undefined,
        };
      }
    }
  }
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token.length > 0 ? token : null;
}

function getValidSession(token: string | null): SessionRecord | null {
  if (!token) return null;
  const session = activeSessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    activeSessions.delete(token);
    return null;
  }
  return session;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  const session = getValidSession(token);
  if (!session) {
    res.status(401).json({ error: 'Authentification requise.' });
    return;
  }
  if (session.user.role !== 'admin') {
    res.status(403).json({
      error:
        'Accès refusé. Seul l’administrateur peut gérer les comptes utilisateurs.',
    });
    return;
  }
  next();
}

function buildDefaultCounterLabel(
  userRole: OperationalUserRole,
  pole: ManagedPole
): string {
  switch (userRole) {
    case 'gerant':
      return 'Direction & Gérance';
    case 'pharmacie':
      return 'Comptoir Facturation Pharmacie';
    case 'pgp':
      return 'PGP · Gérant du Stock Pharmacie';
    case 'caissiere':
      return pole === 'pharmacie'
        ? 'Guichet Caisse Pharmacie'
        : 'Guichet Caisse Bureau d’entrée';
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  // Basic security headers compatible with iframe preview
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Health check endpoint for Render / Railway / Fly.io / Cloud Run
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'gcsante' });
  });

  // 1. Auth configuration status (non-sensitive metadata only)
  app.get('/api/auth/status', (_req: Request, res: Response) => {
    const hasEnvPassword = getEnvAdminPassword() !== null;
    const isClaimed = claimedAdminCredential !== null;
    res.json({
      configured: hasEnvPassword || isClaimed,
      requiresSetup: !hasEnvPassword && !isClaimed,
      defaultAdminEmail: getEffectiveAdminEmail(),
    });
  });

  // 2. One-time first-run admin setup (locked once claimed or when ADMIN_PASSWORD is set)
  app.post('/api/auth/bootstrap', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(ip)) {
      res.status(429).json({
        error: 'Trop de tentatives. Veuillez réessayer dans quelques minutes.',
      });
      return;
    }

    if (getEnvAdminPassword() !== null || claimedAdminCredential !== null) {
      res.status(409).json({
        error:
          'Le compte administrateur est déjà configuré. Utilisez le formulaire de connexion.',
      });
      return;
    }

    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Email et mot de passe requis.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      res.status(400).json({ error: 'Adresse email invalide.' });
      return;
    }

    if (password.length < 8 || password.length > 128) {
      res.status(400).json({
        error: 'Le mot de passe doit contenir au moins 8 caractères.',
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hashHex = hashPasswordScrypt(password, salt).toString('hex');
    claimedAdminCredential = {
      email: normalizedEmail,
      salt,
      hashHex,
    };
    persistAuthStore();

    clearRateLimit(ip);
    const { token, user } = issueSessionToken({
      id: 'USR-ADMIN',
      email: normalizedEmail,
      fullName: 'Administrateur GCsanté',
      role: 'admin',
      userRole: 'admin',
      pole: 'admin',
      service: 'all',
      counterLabel: 'Direction & Administration Générale',
    });
    res.status(201).json({ token, user });
  });

  // 3. Server-verified login for both Administrator and Admin-created user accounts
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(ip)) {
      res.status(429).json({
        error: 'Trop de tentatives de connexion. Réessayez dans 5 minutes.',
      });
      return;
    }

    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Email et mot de passe requis.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      res.status(400).json({
        error: 'Veuillez renseigner votre email et votre mot de passe.',
      });
      return;
    }

    const envPassword = getEnvAdminPassword();
    if (envPassword === null && claimedAdminCredential === null) {
      res.status(409).json({
        error:
          'Le compte administrateur n’est pas encore initialisé. Veuillez définir le mot de passe initial.',
      });
      return;
    }

    // A) Check Administrator credentials
    const adminEmail = getEffectiveAdminEmail();
    if (constantTimeStringMatch(normalizedEmail, adminEmail)) {
      const passOk =
        envPassword !== null
          ? constantTimeStringMatch(password, envPassword)
          : claimedAdminCredential !== null &&
            verifyScryptPassword(
              password,
              claimedAdminCredential.salt,
              claimedAdminCredential.hashHex
            );

      if (!passOk) {
        res.status(401).json({ error: 'Email ou mot de passe incorrect.' });
        return;
      }

      clearRateLimit(ip);
      const { token, user } = issueSessionToken({
        id: 'USR-ADMIN',
        email: adminEmail,
        fullName: 'Administrateur GCsanté',
        role: 'admin',
        userRole: 'admin',
        pole: 'admin',
        service: 'all',
        counterLabel: 'Direction & Administration Générale',
      });
      res.json({ token, user });
      return;
    }

    // B) Check Admin-created user accounts
    let matchedUser: ManagedUserRecord | null = null;
    for (const candidate of managedUsers.values()) {
      if (constantTimeStringMatch(normalizedEmail, candidate.email)) {
        matchedUser = candidate;
        break;
      }
    }

    if (
      !matchedUser ||
      !verifyScryptPassword(password, matchedUser.salt, matchedUser.hashHex)
    ) {
      res.status(401).json({ error: 'Email ou mot de passe incorrect.' });
      return;
    }

    if (!matchedUser.active) {
      res.status(403).json({
        error:
          'Ce compte utilisateur est désactivé. Contactez l’administrateur.',
      });
      return;
    }

    clearRateLimit(ip);
    const { token, user } = issueSessionToken({
      id: matchedUser.id,
      email: matchedUser.email,
      fullName: matchedUser.fullName,
      role: 'user',
      userRole: matchedUser.userRole,
      pole: matchedUser.pole,
      service: matchedUser.service,
      counterLabel: matchedUser.counterLabel,
      allowedStorageLocationIds:
        matchedUser.userRole === 'pharmacie'
          ? matchedUser.allowedStorageLocationIds
          : undefined,
    });
    res.json({ token, user });
  });

  // 4. Verify active Bearer session
  app.get('/api/auth/me', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    const session = getValidSession(token);
    if (!session) {
      res.status(401).json({ error: 'Session expirée ou non authentifiée.' });
      return;
    }
    res.json({ user: session.user });
  });

  // 5. Logout (revoke Bearer session)
  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (token) {
      activeSessions.delete(token);
    }
    res.json({ ok: true });
  });

  // ==========================================================================
  // ADMIN-ONLY USER ACCOUNT MANAGEMENT ROUTES (/api/users)
  // ==========================================================================

  // List all user accounts created by Admin
  app.get('/api/users', requireAdmin, (_req: Request, res: Response) => {
    const list = Array.from(managedUsers.values())
      .map(toPublicManagedUser)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ users: list });
  });

  // Create a new user account and assign it a role & service (Admin only)
  app.post('/api/users', requireAdmin, (req: Request, res: Response) => {
    const {
      fullName,
      email,
      password,
      userRole,
      pole,
      counterLabel,
      allowedStorageLocationIds,
    } = req.body ?? {};

    if (
      typeof fullName !== 'string' ||
      fullName.trim().length < 2 ||
      fullName.trim().length > 120
    ) {
      res.status(400).json({
        error: 'Le nom complet doit contenir entre 2 et 120 caractères.',
      });
      return;
    }

    if (typeof email !== 'string' || !isValidEmail(email.trim().toLowerCase())) {
      res.status(400).json({ error: 'Adresse email invalide.' });
      return;
    }

    if (
      typeof password !== 'string' ||
      password.length < 8 ||
      password.length > 128
    ) {
      res.status(400).json({
        error: 'Le mot de passe doit contenir au moins 8 caractères.',
      });
      return;
    }

    if (!isValidOperationalRole(userRole)) {
      res.status(400).json({
        error:
          'Rôle utilisateur invalide. Choisissez parmi : Gérant, Pharmacie, PGP ou Caissière.',
      });
      return;
    }

    const assignment = resolveRoleAssignment(userRole, pole);
    if (!assignment) {
      res.status(400).json({
        error:
          'Pour le rôle Caissière, choisissez la caisse affectée (Bureau d’entrée ou Pharmacie).',
      });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail === getEffectiveAdminEmail()) {
      res.status(409).json({
        error: 'Cette adresse email est réservée au compte administrateur.',
      });
      return;
    }

    for (const existing of managedUsers.values()) {
      if (existing.email === normalizedEmail) {
        res.status(409).json({
          error: 'Un compte utilisateur existe déjà avec cette adresse email.',
        });
        return;
      }
    }

    const sanitizedLocations =
      userRole === 'pharmacie'
        ? sanitizeStorageLocationIds(allowedStorageLocationIds)
        : [];

    if (userRole === 'pharmacie' && sanitizedLocations.length === 0) {
      res.status(400).json({
        error:
          'Sélectionnez au moins un lieu de stockage autorisé pour un utilisateur Pharmacie.',
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hashHex = hashPasswordScrypt(password, salt).toString('hex');
    const id = `USR-${String(userSequence++).padStart(3, '0')}`;
    const trimmedCounter =
      typeof counterLabel === 'string' && counterLabel.trim().length > 0
        ? counterLabel.trim().slice(0, 120)
        : buildDefaultCounterLabel(userRole, assignment.pole);

    const record: ManagedUserRecord = {
      id,
      fullName: fullName.trim(),
      email: normalizedEmail,
      salt,
      hashHex,
      userRole,
      pole: assignment.pole,
      service: assignment.service,
      counterLabel: trimmedCounter,
      allowedStorageLocationIds: sanitizedLocations,
      active: true,
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    };

    managedUsers.set(record.id, record);
    persistAuthStore();
    res.status(201).json({ user: toPublicManagedUser(record) });
  });

  // Update a user's role, service assignment, storage locations, status, or password (Admin only)
  app.patch('/api/users/:id', requireAdmin, (req: Request, res: Response) => {
    const id = req.params.id;
    const existing = managedUsers.get(id);
    if (!existing) {
      res.status(404).json({ error: 'Compte utilisateur introuvable.' });
      return;
    }

    const {
      fullName,
      userRole,
      pole,
      counterLabel,
      allowedStorageLocationIds,
      active,
      password,
    } = req.body ?? {};

    let nextFullName = existing.fullName;
    if (fullName !== undefined) {
      if (
        typeof fullName !== 'string' ||
        fullName.trim().length < 2 ||
        fullName.trim().length > 120
      ) {
        res.status(400).json({ error: 'Nom complet invalide.' });
        return;
      }
      nextFullName = fullName.trim();
    }

    let nextRole: OperationalUserRole = existing.userRole;
    if (userRole !== undefined) {
      if (!isValidOperationalRole(userRole)) {
        res.status(400).json({
          error:
            'Rôle utilisateur invalide. Choisissez parmi : Gérant, Pharmacie, PGP ou Caissière.',
        });
        return;
      }
      nextRole = userRole;
    }

    const requestedCashierPole =
      nextRole === 'caissiere'
        ? pole !== undefined
          ? pole
          : isValidCashierPole(existing.pole)
          ? existing.pole
          : undefined
        : undefined;

    const assignment = resolveRoleAssignment(nextRole, requestedCashierPole);
    if (!assignment) {
      res.status(400).json({
        error:
          'Pour le rôle Caissière, sélectionnez la caisse affectée (Bureau d’entrée ou Pharmacie).',
      });
      return;
    }

    const nextPole: ManagedPole = assignment.pole;
    const nextService: ManagedService = assignment.service;

    let nextCounter = existing.counterLabel;
    if (counterLabel !== undefined) {
      if (typeof counterLabel !== 'string' || counterLabel.trim().length === 0) {
        nextCounter = buildDefaultCounterLabel(nextRole, nextPole);
      } else {
        nextCounter = counterLabel.trim().slice(0, 120);
      }
    } else if (nextRole !== existing.userRole || nextPole !== existing.pole) {
      nextCounter = buildDefaultCounterLabel(nextRole, nextPole);
    }

    let nextLocations = existing.allowedStorageLocationIds;
    if (nextRole === 'pharmacie') {
      if (allowedStorageLocationIds !== undefined) {
        const sanitized = sanitizeStorageLocationIds(allowedStorageLocationIds);
        if (sanitized.length === 0) {
          res.status(400).json({
            error:
              'Au moins un lieu de stockage autorisé est requis pour un compte Pharmacie.',
          });
          return;
        }
        nextLocations = sanitized;
      } else if (nextLocations.length === 0) {
        res.status(400).json({
          error:
            'Veuillez affecter au moins un lieu de stockage pour ce compte Pharmacie.',
        });
        return;
      }
    } else {
      nextLocations = [];
    }

    let nextActive = existing.active;
    if (active !== undefined) {
      if (typeof active !== 'boolean') {
        res.status(400).json({ error: 'Statut actif invalide.' });
        return;
      }
      nextActive = active;
    }

    let nextSalt = existing.salt;
    let nextHashHex = existing.hashHex;
    let passwordChanged = false;
    if (password !== undefined && password !== '') {
      if (
        typeof password !== 'string' ||
        password.length < 8 ||
        password.length > 128
      ) {
        res.status(400).json({
          error: 'Le nouveau mot de passe doit contenir au moins 8 caractères.',
        });
        return;
      }
      nextSalt = crypto.randomBytes(16).toString('hex');
      nextHashHex = hashPasswordScrypt(password, nextSalt).toString('hex');
      passwordChanged = true;
    }

    const updated: ManagedUserRecord = {
      ...existing,
      fullName: nextFullName,
      userRole: nextRole,
      pole: nextPole,
      service: nextService,
      counterLabel: nextCounter,
      allowedStorageLocationIds: nextLocations,
      active: nextActive,
      salt: nextSalt,
      hashHex: nextHashHex,
    };

    managedUsers.set(updated.id, updated);
    persistAuthStore();
    if (passwordChanged || !updated.active) {
      revokeUserSessions(updated.id);
    } else {
      syncUserSessions(updated);
    }

    res.json({ user: toPublicManagedUser(updated) });
  });

  // Delete a user account (Admin only)
  app.delete('/api/users/:id', requireAdmin, (req: Request, res: Response) => {
    const id = req.params.id;
    if (!managedUsers.has(id)) {
      res.status(404).json({ error: 'Compte utilisateur introuvable.' });
      return;
    }
    managedUsers.delete(id);
    persistAuthStore();
    revokeUserSessions(id);
    res.json({ ok: true });
  });

  // Return clean JSON 404 for unknown API routes
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Route API introuvable.' });
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GCsanté server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start GCsanté server:', err);
  process.exit(1);
});
