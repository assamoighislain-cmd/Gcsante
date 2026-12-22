-- GCsanté — Schéma PostgreSQL pour Supabase
-- Exécutez ce script dans : Supabase Dashboard -> SQL Editor -> New query -> Run

-- 1. Identifiant administrateur initial (mot de passe haché scrypt uniquement)
CREATE TABLE IF NOT EXISTS public.gcsante_admin_credentials (
  id TEXT PRIMARY KEY DEFAULT 'primary',
  email TEXT NOT NULL,
  salt TEXT NOT NULL,
  hash_hex TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Comptes utilisateurs créés par l'administrateur
CREATE TABLE IF NOT EXISTS public.gcsante_users (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  salt TEXT NOT NULL,
  hash_hex TEXT NOT NULL,
  user_role TEXT NOT NULL CHECK (user_role IN ('gerant', 'pharmacie', 'pgp', 'caissiere')),
  pole TEXT NOT NULL CHECK (pole IN ('gerant', 'bureau_entree', 'pharmacie')),
  service TEXT NOT NULL CHECK (service IN ('all', 'facturation', 'caisse', 'stock')),
  counter_label TEXT NOT NULL,
  allowed_storage_location_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gcsante_users_email ON public.gcsante_users (email);

-- 3. Sessions actives (seul le hash SHA-256 du jeton Bearer est stocké)
CREATE TABLE IF NOT EXISTS public.gcsante_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  user_json JSONB NOT NULL,
  expires_at BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gcsante_sessions_user_id ON public.gcsante_sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_gcsante_sessions_expires_at ON public.gcsante_sessions (expires_at);

-- 4. Collections de données opérationnelles GCsanté (patients, pharmacie, stocks, facturation, clôtures...)
CREATE TABLE IF NOT EXISTS public.gcsante_state_collections (
  collection_key TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Sécurité : activer Row Level Security (RLS) sur toutes les tables.
-- Aucune politique publique n'est ajoutée : seul le serveur GCsanté (clé SUPABASE_SERVICE_ROLE_KEY)
-- accède à ces tables côté backend.
ALTER TABLE public.gcsante_admin_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gcsante_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gcsante_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gcsante_state_collections ENABLE ROW LEVEL SECURITY;

-- Droits explicites pour le rôle serveur utilisé par SUPABASE_SERVICE_ROLE_KEY (service_role / sb_secret_)
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON TABLE
  public.gcsante_admin_credentials,
  public.gcsante_users,
  public.gcsante_sessions,
  public.gcsante_state_collections
TO service_role;
