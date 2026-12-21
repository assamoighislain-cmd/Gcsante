import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { AuthenticatedSession } from '../types/gcsante';
import { PWAInstallButton } from './PWAInstallButton';

interface LoginPageProps {
  onAuthenticated: (session: AuthenticatedSession) => void;
}

interface AuthStatusResponse {
  configured: boolean;
  requiresSetup: boolean;
  defaultAdminEmail: string;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onAuthenticated }) => {
  const [statusLoading, setStatusLoading] = useState<boolean>(true);
  const [requiresSetup, setRequiresSetup] = useState<boolean>(false);

  const [email, setEmail] = useState<string>('admin@gcsante.com');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const fetchAuthStatus = async () => {
      try {
        const response = await fetch('/api/auth/status');
        if (!response.ok) {
          throw new Error('Impossible de joindre le service d’authentification.');
        }
        const data: AuthStatusResponse = await response.json();
        if (!active) return;
        setRequiresSetup(Boolean(data.requiresSetup));
        if (data.defaultAdminEmail) {
          setEmail(data.defaultAdminEmail);
        }
      } catch {
        if (!active) return;
        setErrorMessage(
          'Service d’authentification temporairement indisponible. Réessayez dans un instant.'
        );
      } finally {
        if (active) setStatusLoading(false);
      }
    };

    fetchAuthStatus();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setErrorMessage('Veuillez saisir votre adresse email et votre mot de passe.');
      return;
    }

    if (requiresSetup) {
      if (password.length < 8) {
        setErrorMessage(
          'Le mot de passe administrateur doit contenir au moins 8 caractères.'
        );
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('Les deux mots de passe ne correspondent pas.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint = requiresSetup ? '/api/auth/bootstrap' : '/api/auth/login';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: normalizedEmail,
          password,
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 409) {
          fetch('/api/auth/status')
            .then((r) => (r.ok ? r.json() : null))
            .then((data: AuthStatusResponse | null) => {
              if (!data) return;
              setRequiresSetup(Boolean(data.requiresSetup));
              if (data.defaultAdminEmail) {
                setEmail(data.defaultAdminEmail);
              }
            })
            .catch(() => {
              // ignore refresh failure
            });
        }
        setErrorMessage(
          typeof payload.error === 'string'
            ? payload.error
            : 'Échec de la connexion. Vérifiez vos identifiants.'
        );
        return;
      }

      if (payload?.token && payload?.user?.email) {
        onAuthenticated({
          token: payload.token,
          user: {
            id: payload.user.id || 'USR-ADMIN',
            email: payload.user.email,
            fullName: payload.user.fullName || 'Administrateur GCsanté',
            role: payload.user.role === 'user' ? 'user' : 'admin',
            userRole: payload.user.userRole || (payload.user.role === 'user' ? 'pgp' : 'admin'),
            pole: payload.user.pole || 'admin',
            service: payload.user.service || 'all',
            counterLabel:
              payload.user.counterLabel || 'Direction & Administration Générale',
            allowedStorageLocationIds: payload.user.allowedStorageLocationIds,
          },
        });
      } else {
        setErrorMessage('Réponse d’authentification incomplète.');
      }
    } catch {
      setErrorMessage(
        'Impossible de contacter le serveur. Vérifiez votre connexion et réessayez.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-slate-50 text-slate-900">
      {/* Left Institutional Clinical Column */}
      <section className="lg:col-span-5 bg-slate-900 text-slate-100 p-8 sm:p-12 lg:p-14 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800">
        <div className="space-y-10">
          {/* Brand Lockup */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-teal-600 flex items-center justify-center text-white shrink-0">
              <Activity className="w-5 h-5" />
            </div>
            <span className="text-xl font-bold tracking-tight text-white font-display whitespace-nowrap">
              GCsanté
            </span>
          </div>

          <div className="space-y-4 max-w-md">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight text-balance">
              Plateforme de gestion clinique & hospitalière
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Espace réservé au personnel autorisé du centre de santé. Pilotez
              les dossiers patients, le Bureau d’entrée, la Pharmacie
              multi-stocks et les encaissements depuis un portail unifié.
            </p>
          </div>

          {/* Clean Hairline Module Directory (No pills, no decorative dots) */}
          <div className="divide-y divide-slate-800 border-t border-b border-slate-800 max-w-md">
            <div className="py-4">
              <p className="text-xs font-semibold text-white">
                01. Bureau d’entrée
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Dossiers patients, admissions, rendez-vous, Service Facturation
                des actes médicaux et Service Caisse indépendant.
              </p>
            </div>
            <div className="py-4">
              <p className="text-xs font-semibold text-white">
                02. Pharmacie hospitalière
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Facturation des médicaments multi-dépôts par périmètre autorisé,
                Service Caisse Pharmacie, suivi des lots et péremptions.
              </p>
            </div>
            <div className="py-4">
              <p className="text-xs font-semibold text-white">
                03. Administration & Paramétrage
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Configuration des en-têtes officiels d’impression, droits
                d’accès par lieu de stockage et pilotage des activités.
              </p>
            </div>
          </div>
        </div>

        <div className="pt-8 text-xs text-slate-400">
          Centre Médical & Hospitalier GCsanté · Accès sécurisé
        </div>
      </section>

      {/* Right Authentication Form Column */}
      <section className="lg:col-span-7 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 space-y-6">
          {statusLoading ? (
            <div className="space-y-5 py-4" aria-busy="true">
              <div className="h-6 w-48 bg-slate-100 rounded animate-pulse" />
              <div className="h-4 w-72 bg-slate-100 rounded animate-pulse" />
              <div className="space-y-3 pt-2">
                <div className="h-10 w-full bg-slate-100 rounded-lg animate-pulse" />
                <div className="h-10 w-full bg-slate-100 rounded-lg animate-pulse" />
                <div className="h-11 w-full bg-slate-100 rounded-lg animate-pulse" />
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-1.5 pb-4 border-b border-slate-200">
                <p className="text-xs font-semibold text-teal-700">
                  {requiresSetup
                    ? 'Première ouverture · Activation administrateur'
                    : 'Portail d’accès sécurisé'}
                </p>
                <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                  {requiresSetup
                    ? 'Initialiser le compte Administrateur'
                    : 'Connexion à GCsanté'}
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {requiresSetup
                    ? 'Définissez le mot de passe initial de votre compte administrateur pour sécuriser l’ouverture de GCsanté.'
                    : 'Connectez-vous avec votre compte administrateur ou votre compte utilisateur créé par l’administrateur.'}
                </p>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-900"
                >
                  <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    {requiresSetup
                      ? 'Adresse email administrateur'
                      : 'Adresse email'}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="username"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@gcsante.com"
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    {requiresSetup
                      ? 'Définir le mot de passe administrateur'
                      : 'Mot de passe'}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={
                        requiresSetup ? 'new-password' : 'current-password'
                      }
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Saisissez votre mot de passe"
                      className="w-full pl-10 pr-10 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword
                          ? 'Masquer le mot de passe'
                          : 'Afficher le mot de passe'
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {requiresSetup && (
                  <div>
                    <label
                      htmlFor="login-confirm-password"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Confirmer le mot de passe
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirmez votre mot de passe"
                        className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  {submitting
                    ? 'Vérification en cours...'
                    : requiresSetup
                    ? 'Activer le compte et se connecter'
                    : 'Se connecter'}
                </button>
              </form>

              <div className="pt-4 border-t border-slate-200 flex items-start gap-2.5 text-xs text-slate-500">
                <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                <span>
                  {requiresSetup
                    ? 'Le mot de passe est chiffré côté serveur dès la validation. Vous pourrez ensuite vous reconnecter avec ces identifiants.'
                    : 'Authentification vérifiée côté serveur avec session protégée en mémoire.'}
                </span>
              </div>

              <PWAInstallButton variant="login" />
            </>
          )}
        </div>
      </section>
    </div>
  );
};
