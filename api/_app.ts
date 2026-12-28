import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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
  process.env.DATA_DIR?.trim() || path.join(__dirname, '..', 'data')
);
const AUTH_STORE_FILE = path.join(DATA_DIR, 'auth-store.json');

interface PersistedAuthStore {
  claimedAdminCredential: StoredAdminCredential | null;
  managedUsers: ManagedUserRecord[];
  userSequence: number;
}

function cleanEnvSecret(raw: string | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

// Supabase server-side client (reads strictly from server process.env; never hardcoded or exposed to client)
function createSupabaseServerClient(): SupabaseClient | null {
  const url = cleanEnvSecret(process.env.SUPABASE_URL);
  const serviceKey =
    cleanEnvSecret(process.env.SUPABASE_SERVICE_ROLE_KEY) ||
    cleanEnvSecret(process.env.SUPABASE_SECRET_KEY);
  if (!url || !serviceKey) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      console.warn('Invalid SUPABASE_URL protocol; falling back to local store.');
      return null;
    }
  } catch {
    console.warn('Invalid SUPABASE_URL format; falling back to local store.');
    return null;
  }
  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

function detectInvalidSupabaseKeyHint(serviceKey: string): string | null {
  if (serviceKey.startsWith('sb_publishable_')) {
    return 'publishable_key';
  }
  const parts = serviceKey.split('.');
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(
        Buffer.from(parts[1], 'base64url').toString('utf8')
      ) as { role?: unknown };
      if (payload.role === 'anon') {
        return 'anon_jwt';
      }
    } catch {
      // ignore non-JWT keys (such as sb_secret_...)
    }
  }
  return null;
}

const SUPABASE_KEY_HINT = detectInvalidSupabaseKeyHint(
  cleanEnvSecret(process.env.SUPABASE_SERVICE_ROLE_KEY) ||
    cleanEnvSecret(process.env.SUPABASE_SECRET_KEY)
);

function formatSupabaseWriteError(
  err: { code?: string; message?: string } | null | undefined,
  fallback: string
): string {
  const code = err?.code || '';
  const msg = (err?.message || '').toLowerCase();
  if (SUPABASE_KEY_HINT === 'publishable_key') {
    return 'Clé publique détectée (sb_publishable_) : la variable SUPABASE_SERVICE_ROLE_KEY reçue par le serveur commence encore par sb_publishable_. Remplacez-la par la clé serveur (sb_secret_ ou service_role), enregistrez les Secrets, puis redémarrez/redéployez.';
  }
  if (SUPABASE_KEY_HINT === 'anon_jwt') {
    return 'Clé publique détectée (rôle anon) : la variable SUPABASE_SERVICE_ROLE_KEY reçue par le serveur est encore une clé JWT publique (anon). Remplacez-la par la clé serveur (service_role ou sb_secret_), enregistrez les Secrets, puis redémarrez/redéployez.';
  }
  if (
    code === '42501' ||
    msg.includes('row-level security') ||
    msg.includes('permission denied')
  ) {
    return 'Accès refusé par Supabase (code 42501 / permission denied) : vérifiez que la clé utilisée correspond bien au projet SUPABASE_URL et exécutez le script supabase/schema.sql mis à jour (droits service_role) dans Supabase → SQL Editor.';
  }
  if (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('schema cache') ||
    msg.includes('does not exist')
  ) {
    return 'Tables Supabase introuvables : exécutez le script supabase/schema.sql dans Supabase → SQL Editor → Run, puis réessayez.';
  }
  if (
    msg.includes('invalid api key') ||
    msg.includes('jwt') ||
    msg.includes('unauthorized')
  ) {
    return 'Clé serveur Supabase invalide : vérifiez SUPABASE_SERVICE_ROLE_KEY dans les variables d’environnement, puis redéployez.';
  }
  if (
    msg.includes('fetch failed') ||
    msg.includes('enotfound') ||
    msg.includes('invalid url')
  ) {
    return 'URL Supabase inaccessible : vérifiez SUPABASE_URL (format https://<projet>.supabase.co), puis redéployez.';
  }
  return fallback;
}

const supabase = createSupabaseServerClient();
const ALLOWED_STATE_COLLECTIONS = new Set<string>([
  'patients',
  'insuranceProviders',
  'practitioners',
  'admissions',
  'appointments',
  'invoices',
  'receipts',
  'storageLocations',
  'medicationCatalog',
  'pharmacySuppliers',
  'goodsReceipts',
  'stockTransfers',
  'stockInventories',
  'monthlyStockClosings',
  'manualStockMovements',
  'medications',
  'pharmacyInvoices',
  'pharmacyReceipts',
  'pharmacyInsuranceBordereaux',
  'dispensations',
  'threads',
  'monthlyStats',
  'documentHeaderConfig',
  'patientCounterConfig',
  'hospitalServices',
  'medicalCatalogActs',
  'medicalActCategories',
  'serviceDotations',
  'cashierSessions',
]);

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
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
  if (supabase) return;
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

let supabaseHydrated = false;
let lastSupabaseHydrateAttemptAt = 0;
let inflightSupabaseHydrate: Promise<void> | null = null;
const SUPABASE_REHYDRATE_COOLDOWN_MS = 15_000;

async function hydrateFromSupabase(force = false): Promise<void> {
  if (!supabase) return;
  const now = Date.now();
  if (
    !force &&
    supabaseHydrated &&
    now - lastSupabaseHydrateAttemptAt < SUPABASE_REHYDRATE_COOLDOWN_MS
  ) {
    return;
  }
  if (
    !force &&
    !supabaseHydrated &&
    lastSupabaseHydrateAttemptAt > 0 &&
    now - lastSupabaseHydrateAttemptAt < SUPABASE_REHYDRATE_COOLDOWN_MS
  ) {
    return;
  }
  if (inflightSupabaseHydrate) {
    await inflightSupabaseHydrate;
    return;
  }

  lastSupabaseHydrateAttemptAt = now;
  inflightSupabaseHydrate = (async () => {
    try {
      const [adminRes, usersRes] = await Promise.all([
        supabase
          .from('gcsante_admin_credentials')
          .select('email, salt, hash_hex')
          .eq('id', 'primary')
          .maybeSingle(),
        supabase
          .from('gcsante_users')
          .select(
            'id, full_name, email, salt, hash_hex, user_role, pole, service, counter_label, allowed_storage_location_ids, active, created_at'
          ),
      ]);

      let adminOk = true;
      let usersOk = true;

      if (adminRes.error) {
        adminOk = false;
        console.warn('Supabase admin credential read warning:', adminRes.error.message);
      } else if (adminRes.data) {
        claimedAdminCredential = {
          email: adminRes.data.email,
          salt: adminRes.data.salt,
          hashHex: adminRes.data.hash_hex,
        };
      }

      if (usersRes.error) {
        usersOk = false;
        console.warn('Supabase users read warning:', usersRes.error.message);
      } else if (Array.isArray(usersRes.data)) {
        managedUsers.clear();
        let maxSeq = 0;
        for (const row of usersRes.data) {
          const record: ManagedUserRecord = {
            id: row.id,
            fullName: row.full_name,
            email: row.email,
            salt: row.salt,
            hashHex: row.hash_hex,
            userRole: row.user_role,
            pole: row.pole,
            service: row.service,
            counterLabel: row.counter_label,
            allowedStorageLocationIds: Array.isArray(row.allowed_storage_location_ids)
              ? row.allowed_storage_location_ids
              : [],
            active: Boolean(row.active),
            createdAt: row.created_at,
          };
          managedUsers.set(record.id, record);
          const match = /^USR-(\d+)$/.exec(record.id);
          if (match) {
            const seq = Number.parseInt(match[1], 10);
            if (seq > maxSeq) maxSeq = seq;
          }
        }
        userSequence = Math.max(userSequence, maxSeq + 1);
      }

      supabaseHydrated = adminOk && usersOk;
    } catch (err) {
      supabaseHydrated = false;
      console.warn('Unable to hydrate auth store from Supabase:', err);
    } finally {
      inflightSupabaseHydrate = null;
    }
  })();

  await inflightSupabaseHydrate;
}

async function ensureSupabaseHydrated(): Promise<void> {
  if (!supabase || supabaseHydrated) return;
  await hydrateFromSupabase(false);
}

async function saveAdminCredentialToSupabase(
  cred: StoredAdminCredential
): Promise<{ ok: boolean; errorMessage?: string }> {
  if (!supabase) return { ok: true };
  if (SUPABASE_KEY_HINT) {
    return {
      ok: false,
      errorMessage: formatSupabaseWriteError(null, ''),
    };
  }
  const { error } = await supabase.from('gcsante_admin_credentials').upsert(
    {
      id: 'primary',
      email: cred.email,
      salt: cred.salt,
      hash_hex: cred.hashHex,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );
  if (error) {
    console.error(
      'Supabase save admin credential failed:',
      error.code || 'unknown',
      error.message
    );
    return {
      ok: false,
      errorMessage: formatSupabaseWriteError(
        error,
        'Impossible d’enregistrer le compte administrateur pour le moment.'
      ),
    };
  }
  return { ok: true };
}

async function saveUserToSupabase(record: ManagedUserRecord): Promise<boolean> {
  if (!supabase) return true;
  const { error } = await supabase.from('gcsante_users').upsert(
    {
      id: record.id,
      full_name: record.fullName,
      email: record.email,
      salt: record.salt,
      hash_hex: record.hashHex,
      user_role: record.userRole,
      pole: record.pole,
      service: record.service,
      counter_label: record.counterLabel,
      allowed_storage_location_ids: record.allowedStorageLocationIds,
      active: record.active,
      created_at: record.createdAt,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );
  if (error) {
    console.error('Supabase save user failed:', error.message);
    return false;
  }
  return true;
}

async function deleteUserFromSupabase(userId: string): Promise<boolean> {
  if (!supabase) return true;
  const { error } = await supabase.from('gcsante_users').delete().eq('id', userId);
  if (error) {
    console.error('Supabase delete user failed:', error.message);
    return false;
  }
  return true;
}

if (!supabase) {
  loadAuthStore();
}

// Active in-memory Bearer sessions (12-hour TTL; also mirrored as SHA-256 hashes in Supabase when configured)
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const activeSessions = new Map<string, SessionRecord>();

// Simple sliding-window rate limiter per client IP
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 15;
const loginAttemptsByIp = new Map<string, RateLimitBucket>();

function getEnvAdminEmail(): string {
  const configured = cleanEnvSecret(process.env.ADMIN_EMAIL).toLowerCase();
  return configured && configured.length > 0 ? configured : DEFAULT_ADMIN_EMAIL;
}

function getEnvAdminPassword(): string | null {
  const configured = cleanEnvSecret(process.env.ADMIN_PASSWORD);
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

async function issueSessionToken(user: SessionUser): Promise<
  | { ok: true; token: string; user: SessionUser }
  | { ok: false; errorMessage: string }
> {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + SESSION_TTL_MS;

  if (supabase) {
    if (SUPABASE_KEY_HINT) {
      return {
        ok: false,
        errorMessage: formatSupabaseWriteError(null, ''),
      };
    }
    const { error } = await supabase.from('gcsante_sessions').upsert(
      {
        token_hash: hashSessionToken(token),
        user_id: user.id,
        user_json: user,
        expires_at: expiresAt,
      },
      { onConflict: 'token_hash' }
    );
    if (error) {
      console.error(
        'Supabase session write failed:',
        error.code || 'unknown',
        error.message
      );
      return {
        ok: false,
        errorMessage: formatSupabaseWriteError(
          error,
          'Impossible d’ouvrir la session pour le moment.'
        ),
      };
    }
  }

  activeSessions.set(token, {
    user,
    expiresAt,
  });
  return { ok: true, token, user };
}

async function revokeUserSessions(userId: string): Promise<void> {
  for (const [token, session] of activeSessions.entries()) {
    if (session.user.id === userId) {
      activeSessions.delete(token);
    }
  }
  if (supabase) {
    const { error } = await supabase
      .from('gcsante_sessions')
      .delete()
      .eq('user_id', userId);
    if (error) {
      console.warn('Supabase session revoke warning:', error.message);
    }
  }
}

async function syncUserSessions(record: ManagedUserRecord): Promise<void> {
  const nextUser: SessionUser = {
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
  for (const [token, session] of activeSessions.entries()) {
    if (session.user.id === record.id) {
      if (!record.active) {
        activeSessions.delete(token);
      } else {
        session.user = nextUser;
      }
    }
  }
  if (supabase) {
    if (!record.active) {
      await revokeUserSessions(record.id);
    } else {
      const { error } = await supabase
        .from('gcsante_sessions')
        .update({ user_json: nextUser })
        .eq('user_id', record.id);
      if (error) {
        console.warn('Supabase session sync warning:', error.message);
      }
    }
  }
}

async function deleteSessionToken(token: string): Promise<void> {
  activeSessions.delete(token);
  if (supabase) {
    const { error } = await supabase
      .from('gcsante_sessions')
      .delete()
      .eq('token_hash', hashSessionToken(token));
    if (error) {
      console.warn('Supabase session delete warning:', error.message);
    }
  }
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token.length > 0 ? token : null;
}

type SessionLookupResult =
  | { status: 'ok'; session: SessionRecord }
  | { status: 'unauthorized' }
  | { status: 'unavailable' };

async function lookupSessionAsync(
  token: string | null
): Promise<SessionLookupResult> {
  if (!token) return { status: 'unauthorized' };
  const cached = activeSessions.get(token);
  if (cached) {
    if (Date.now() > cached.expiresAt) {
      await deleteSessionToken(token);
      return { status: 'unauthorized' };
    }
    return { status: 'ok', session: cached };
  }
  if (!supabase) return { status: 'unauthorized' };

  try {
    const tokenHash = hashSessionToken(token);
    const { data, error } = await supabase
      .from('gcsante_sessions')
      .select('user_json, expires_at')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (error) {
      console.warn('Supabase session lookup warning:', error.code || error.message);
      return { status: 'unavailable' };
    }
    if (!data) return { status: 'unauthorized' };

    const expiresAt = Number(data.expires_at);
    if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) {
      await deleteSessionToken(token);
      return { status: 'unauthorized' };
    }
    const record: SessionRecord = {
      user: data.user_json as SessionUser,
      expiresAt,
    };
    activeSessions.set(token, record);
    return { status: 'ok', session: record };
  } catch (err) {
    console.warn('Supabase session lookup exception:', err);
    return { status: 'unavailable' };
  }
}

interface AuthenticatedRequest extends Request {
  authSession?: SessionRecord;
}

function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const token = extractBearerToken(req);
  void lookupSessionAsync(token).then((result) => {
    if (result.status === 'unavailable') {
      res.status(503).json({
        error: 'Service de session temporairement indisponible. Réessayez.',
      });
      return;
    }
    if (result.status !== 'ok') {
      res.status(401).json({ error: 'Authentification requise.' });
      return;
    }
    req.authSession = result.session;
    next();
  });
}

function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const token = extractBearerToken(req);
  void lookupSessionAsync(token).then((result) => {
    if (result.status === 'unavailable') {
      res.status(503).json({
        error: 'Service de session temporairement indisponible. Réessayez.',
      });
      return;
    }
    if (result.status !== 'ok') {
      res.status(401).json({ error: 'Authentification requise.' });
      return;
    }
    if (result.session.user.role !== 'admin') {
      res.status(403).json({
        error:
          'Accès refusé. Seul l’administrateur peut gérer les comptes utilisateurs.',
      });
      return;
    }
    req.authSession = result.session;
    next();
  });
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

export async function createApiApp(): Promise<Express> {
  if (supabase) {
    await hydrateFromSupabase();
  }

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  // Allow larger payloads strictly on the authenticated state sync route
  app.use('/api/data', express.json({ limit: '10mb' }));
  app.use(express.json({ limit: '16kb' }));

  // Basic security headers compatible with iframe preview
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Return clean JSON error on malformed JSON request bodies
  app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, next: NextFunction) => {
    if (err && (err.type === 'entity.parse.failed' || err.status === 400)) {
      res.status(400).json({ error: 'Requête JSON invalide.' });
      return;
    }
    if (err && err.type === 'entity.too.large') {
      res.status(413).json({ error: 'Charge utile trop volumineuse.' });
      return;
    }
    next(err);
  });

  // Health check endpoint for Render / Railway / Fly.io / Cloud Run
  app.get('/api/health', async (_req: Request, res: Response) => {
    if (!supabase) {
      res.json({
        status: 'ok',
        service: 'gcsante',
        database: 'not_configured',
      });
      return;
    }
    if (SUPABASE_KEY_HINT) {
      res.json({
        status: 'ok',
        service: 'gcsante',
        database: 'error',
      });
      return;
    }
    try {
      const { error } = await supabase
        .from('gcsante_state_collections')
        .select('collection_key')
        .limit(1);
      if (error) {
        console.error('Healthcheck Supabase check failed:', error.code || 'unknown', error.message);
        res.json({
          status: 'ok',
          service: 'gcsante',
          database: 'error',
        });
        return;
      }
      res.json({
        status: 'ok',
        service: 'gcsante',
        database: 'connected',
      });
    } catch (err) {
      console.error('Healthcheck Supabase exception:', err);
      res.json({
        status: 'ok',
        service: 'gcsante',
        database: 'error',
      });
    }
  });

  // 1. Auth configuration status (non-sensitive metadata only)
  app.get('/api/auth/status', async (_req: Request, res: Response) => {
    await ensureSupabaseHydrated();
    const hasEnvPassword = getEnvAdminPassword() !== null;
    const isClaimed = claimedAdminCredential !== null;
    res.json({
      configured: hasEnvPassword || isClaimed,
      requiresSetup: !hasEnvPassword && !isClaimed,
      defaultAdminEmail: getEffectiveAdminEmail(),
    });
  });

  // 2. One-time first-run admin setup (locked once claimed or when ADMIN_PASSWORD is set)
  app.post('/api/auth/bootstrap', async (req: Request, res: Response) => {
    await ensureSupabaseHydrated();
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
    const nextCred: StoredAdminCredential = {
      email: normalizedEmail,
      salt,
      hashHex,
    };
    if (supabase) {
      const saveResult = await saveAdminCredentialToSupabase(nextCred);
      if (!saveResult.ok) {
        res.status(500).json({
          error:
            saveResult.errorMessage ||
            'Impossible d’enregistrer le compte administrateur pour le moment.',
        });
        return;
      }
    }
    claimedAdminCredential = nextCred;
    persistAuthStore();

    clearRateLimit(ip);
    const issued = await issueSessionToken({
      id: 'USR-ADMIN',
      email: normalizedEmail,
      fullName: 'Administrateur GCsanté',
      role: 'admin',
      userRole: 'admin',
      pole: 'admin',
      service: 'all',
      counterLabel: 'Direction & Administration Générale',
    });
    if (!issued.ok) {
      res.status(500).json({ error: issued.errorMessage });
      return;
    }
    res.status(201).json({ token: issued.token, user: issued.user });
  });

  // 3. Server-verified login for both Administrator and Admin-created user accounts
  app.post('/api/auth/login', async (req: Request, res: Response) => {
    await ensureSupabaseHydrated();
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

    // Helper to look up a managed user by email in current cache
    const findManagedUserByEmail = (targetEmail: string): ManagedUserRecord | null => {
      for (const candidate of managedUsers.values()) {
        if (constantTimeStringMatch(targetEmail, candidate.email)) {
          return candidate;
        }
      }
      return null;
    };

    const verifyAdminLogin = (): { matched: boolean; passOk: boolean; adminEmail: string } => {
      const currentAdminEmail = getEffectiveAdminEmail();
      if (!constantTimeStringMatch(normalizedEmail, currentAdminEmail)) {
        return { matched: false, passOk: false, adminEmail: currentAdminEmail };
      }
      const passOk =
        envPassword !== null
          ? constantTimeStringMatch(password, envPassword)
          : claimedAdminCredential !== null &&
            verifyScryptPassword(
              password,
              claimedAdminCredential.salt,
              claimedAdminCredential.hashHex
            );
      return { matched: true, passOk, adminEmail: currentAdminEmail };
    };

    // A) Check Administrator credentials (with single Supabase refresh if stale)
    let adminCheck = verifyAdminLogin();
    if (
      supabase &&
      envPassword === null &&
      (!adminCheck.matched || !adminCheck.passOk) &&
      !findManagedUserByEmail(normalizedEmail)
    ) {
      await hydrateFromSupabase(true);
      adminCheck = verifyAdminLogin();
    }

    if (adminCheck.matched) {
      if (!adminCheck.passOk) {
        res.status(401).json({ error: 'Email ou mot de passe incorrect.' });
        return;
      }

      clearRateLimit(ip);
      const issued = await issueSessionToken({
        id: 'USR-ADMIN',
        email: adminCheck.adminEmail,
        fullName: 'Administrateur GCsanté',
        role: 'admin',
        userRole: 'admin',
        pole: 'admin',
        service: 'all',
        counterLabel: 'Direction & Administration Générale',
      });
      if (!issued.ok) {
        res.status(500).json({ error: issued.errorMessage });
        return;
      }
      res.json({ token: issued.token, user: issued.user });
      return;
    }

    // B) Check Admin-created user accounts (re-sync once from Supabase if missing or password changed)
    let matchedUser = findManagedUserByEmail(normalizedEmail);
    let userPassOk =
      matchedUser !== null &&
      verifyScryptPassword(password, matchedUser.salt, matchedUser.hashHex);

    if ((!matchedUser || !userPassOk) && supabase) {
      await hydrateFromSupabase(true);
      matchedUser = findManagedUserByEmail(normalizedEmail);
      userPassOk =
        matchedUser !== null &&
        verifyScryptPassword(password, matchedUser.salt, matchedUser.hashHex);
    }

    if (!matchedUser || !userPassOk) {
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
    const issued = await issueSessionToken({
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
    if (!issued.ok) {
      res.status(500).json({ error: issued.errorMessage });
      return;
    }
    res.json({ token: issued.token, user: issued.user });
  });

  // 4. Verify active Bearer session
  app.get('/api/auth/me', async (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    const result = await lookupSessionAsync(token);
    if (result.status === 'unavailable') {
      res.status(503).json({
        error: 'Service de session temporairement indisponible. Réessayez.',
      });
      return;
    }
    if (result.status !== 'ok') {
      res.status(401).json({ error: 'Session expirée ou non authentifiée.' });
      return;
    }
    res.json({ user: result.session.user });
  });

  // 5. Logout (revoke Bearer session)
  app.post('/api/auth/logout', async (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (token) {
      await deleteSessionToken(token);
    }
    res.json({ ok: true });
  });

  // ==========================================================================
  // SUPABASE OPERATIONAL DATA SYNC & REAL-TIME STREAM (/api/data, /api/data/stream)
  // ==========================================================================
  const sseClients = new Set<{ res: Response; clientId: string }>();

  const broadcastCollectionsUpdate = (payload: {
    keys: string[];
    collections: Record<string, unknown>;
    updatedAt: string;
    updatedBy: string;
    sourceClientId?: string;
  }) => {
    if (sseClients.size === 0 || payload.keys.length === 0) return;
    const message = `data: ${JSON.stringify({
      type: 'collections_updated',
      keys: payload.keys,
      collections: payload.collections,
      updatedAt: payload.updatedAt,
      updatedBy: payload.updatedBy,
      sourceClientId: payload.sourceClientId || null,
    })}\n\n`;
    for (const client of Array.from(sseClients)) {
      if (
        payload.sourceClientId &&
        client.clientId &&
        client.clientId === payload.sourceClientId
      ) {
        continue;
      }
      try {
        client.res.write(message);
      } catch {
        sseClients.delete(client);
      }
    }
  };

  if (supabase && typeof supabase.channel === 'function') {
    try {
      supabase
        .channel('gcsante-state-changes')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'gcsante_state_collections',
          },
          (change: {
            new?: {
              collection_key?: unknown;
              payload?: unknown;
              updated_at?: unknown;
              updated_by?: unknown;
            };
          }) => {
            const row = change?.new;
            const key =
              typeof row?.collection_key === 'string' ? row.collection_key : '';
            if (!key || !ALLOWED_STATE_COLLECTIONS.has(key)) return;
            broadcastCollectionsUpdate({
              keys: [key],
              collections: { [key]: row?.payload },
              updatedAt:
                typeof row?.updated_at === 'string'
                  ? row.updated_at
                  : new Date().toISOString(),
              updatedBy:
                typeof row?.updated_by === 'string'
                  ? row.updated_by
                  : 'remote',
            });
          }
        )
        .subscribe();
    } catch (err) {
      console.warn('Supabase Realtime subscription skipped:', err);
    }
  }

  app.get(
    '/api/data/stream',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      if (!supabase) {
        res.status(204).end();
        return;
      }
      const clientId = String(req.headers['x-gcsante-client-id'] || '').slice(
        0,
        64
      );
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      if (typeof res.flushHeaders === 'function') {
        res.flushHeaders();
      }
      const clientEntry = { res, clientId };
      sseClients.add(clientEntry);
      res.write(
        `data: ${JSON.stringify({
          type: 'connected',
          connectedAt: new Date().toISOString(),
        })}\n\n`
      );

      const heartbeat = setInterval(() => {
        try {
          res.write(': ping\n\n');
        } catch {
          clearInterval(heartbeat);
          sseClients.delete(clientEntry);
        }
      }, 20000);

      req.on('close', () => {
        clearInterval(heartbeat);
        sseClients.delete(clientEntry);
      });
    }
  );

  app.get('/api/data', requireAuth, async (_req: Request, res: Response) => {
    if (!supabase) {
      res.json({ configured: false, collections: {} });
      return;
    }
    try {
      const { data, error } = await supabase
        .from('gcsante_state_collections')
        .select('collection_key, payload');
      if (error) {
        console.error('Supabase state load failed:', error.code || 'unknown', error.message);
        res.status(500).json({
          error: formatSupabaseWriteError(
            error,
            'Impossible de charger les données enregistrées.'
          ),
        });
        return;
      }
      const collections: Record<string, unknown> = {};
      for (const row of data || []) {
        if (
          typeof row.collection_key === 'string' &&
          ALLOWED_STATE_COLLECTIONS.has(row.collection_key)
        ) {
          collections[row.collection_key] = row.payload;
        }
      }
      res.json({ configured: true, collections });
    } catch (err) {
      console.error('Unexpected state load error:', err);
      res.status(500).json({
        error: 'Impossible de charger les données enregistrées.',
      });
    }
  });

  app.put(
    '/api/data',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!supabase) {
        res.json({ configured: false, savedKeys: [] });
        return;
      }
      if (SUPABASE_KEY_HINT) {
        res.status(500).json({
          error: formatSupabaseWriteError(null, ''),
        });
        return;
      }
      const incoming = req.body?.collections;
      if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
        res.status(400).json({ error: 'Format de données invalide.' });
        return;
      }
      const updatedBy = req.authSession?.user.email || 'unknown';
      const nowIso = new Date().toISOString();
      const rows: Array<{
        collection_key: string;
        payload: unknown;
        updated_by: string;
        updated_at: string;
      }> = [];
      for (const [key, value] of Object.entries(
        incoming as Record<string, unknown>
      )) {
        if (!ALLOWED_STATE_COLLECTIONS.has(key)) continue;
        if (value === undefined) continue;
        rows.push({
          collection_key: key,
          payload: value,
          updated_by: updatedBy,
          updated_at: nowIso,
        });
      }
      if (rows.length === 0) {
        res.json({ configured: true, savedKeys: [] });
        return;
      }
      try {
        const { error } = await supabase
          .from('gcsante_state_collections')
          .upsert(rows, { onConflict: 'collection_key' });
        if (error) {
          console.error('Supabase state save failed:', error.code || 'unknown', error.message);
          res.status(500).json({
            error: formatSupabaseWriteError(
              error,
              'Impossible de sauvegarder les données.'
            ),
          });
          return;
        }
        const savedCollections: Record<string, unknown> = {};
        for (const r of rows) {
          savedCollections[r.collection_key] = r.payload;
        }
        const sourceClientId = String(
          req.headers['x-gcsante-client-id'] || ''
        ).slice(0, 64);
        broadcastCollectionsUpdate({
          keys: rows.map((r) => r.collection_key),
          collections: savedCollections,
          updatedAt: nowIso,
          updatedBy,
          sourceClientId: sourceClientId || undefined,
        });
        res.json({
          configured: true,
          savedKeys: rows.map((r) => r.collection_key),
          updatedAt: nowIso,
        });
      } catch (err) {
        console.error('Unexpected state save error:', err);
        res.status(500).json({
          error: 'Impossible de sauvegarder les données.',
        });
      }
    }
  );

  app.delete(
    '/api/data',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      if (req.authSession?.user.role !== 'admin') {
        res.status(403).json({
          error: 'Seul l’administrateur peut vider la base de données.',
        });
        return;
      }

      const preserveKeys = new Set<string>([
        'documentHeaderConfig',
        'patientCounterConfig',
      ]);
      const operationalKeys = Array.from(ALLOWED_STATE_COLLECTIONS).filter(
        (key) => !preserveKeys.has(key)
      );

      if (!supabase) {
        res.json({ configured: false, clearedKeys: operationalKeys });
        return;
      }
      if (SUPABASE_KEY_HINT) {
        res.status(500).json({
          error: formatSupabaseWriteError(null, ''),
        });
        return;
      }

      try {
        const { error } = await supabase
          .from('gcsante_state_collections')
          .delete()
          .in('collection_key', operationalKeys);
        if (error) {
          console.error(
            'Supabase state wipe failed:',
            error.code || 'unknown',
            error.message
          );
          res.status(500).json({
            error: formatSupabaseWriteError(
              error,
              'Impossible de vider la base de données.'
            ),
          });
          return;
        }

        const emptyCollections: Record<string, unknown> = {};
        for (const key of operationalKeys) {
          emptyCollections[key] = [];
        }
        const nowIso = new Date().toISOString();
        const updatedBy = req.authSession?.user.email || 'admin';
        const sourceClientId = String(
          req.headers['x-gcsante-client-id'] || ''
        ).slice(0, 64);

        broadcastCollectionsUpdate({
          keys: operationalKeys,
          collections: emptyCollections,
          updatedAt: nowIso,
          updatedBy,
          sourceClientId: sourceClientId || undefined,
        });

        res.json({
          configured: true,
          clearedKeys: operationalKeys,
          updatedAt: nowIso,
        });
      } catch (err) {
        console.error('Unexpected state wipe error:', err);
        res.status(500).json({
          error: 'Impossible de vider la base de données.',
        });
      }
    }
  );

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
  app.post('/api/users', requireAdmin, async (req: Request, res: Response) => {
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
          'Rôle utilisateur invalide. Choisissez parmi : Gérant, Pharmacie, PGP, Caissière Bureau d’entrée ou Caissière Pharmacie.',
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

    if (supabase) {
      const saved = await saveUserToSupabase(record);
      if (!saved) {
        res.status(500).json({
          error: 'Impossible d’enregistrer le compte utilisateur.',
        });
        return;
      }
    }
    managedUsers.set(record.id, record);
    persistAuthStore();
    res.status(201).json({ user: toPublicManagedUser(record) });
  });

  // Update a user's role, service assignment, storage locations, status, or password (Admin only)
  app.patch('/api/users/:id', requireAdmin, async (req: Request, res: Response) => {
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
            'Rôle utilisateur invalide. Choisissez parmi : Gérant, Pharmacie, PGP, Caissière Bureau d’entrée ou Caissière Pharmacie.',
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

    if (supabase) {
      const saved = await saveUserToSupabase(updated);
      if (!saved) {
        res.status(500).json({
          error: 'Impossible de mettre à jour le compte utilisateur.',
        });
        return;
      }
    }
    managedUsers.set(updated.id, updated);
    persistAuthStore();
    if (passwordChanged || !updated.active) {
      await revokeUserSessions(updated.id);
    } else {
      await syncUserSessions(updated);
    }

    res.json({ user: toPublicManagedUser(updated) });
  });

  // Delete a user account (Admin only)
  app.delete('/api/users/:id', requireAdmin, async (req: Request, res: Response) => {
    const id = req.params.id;
    if (!managedUsers.has(id)) {
      res.status(404).json({ error: 'Compte utilisateur introuvable.' });
      return;
    }
    if (supabase) {
      const deleted = await deleteUserFromSupabase(id);
      if (!deleted) {
        res.status(500).json({
          error: 'Impossible de supprimer le compte utilisateur.',
        });
        return;
      }
    }
    managedUsers.delete(id);
    persistAuthStore();
    await revokeUserSessions(id);
    res.json({ ok: true });
  });

  // Return clean JSON 404 for unknown API routes
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Route API introuvable.' });
  });

  return app;
}

