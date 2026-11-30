CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS ramais (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  setor TEXT NOT NULL,
  ramal TEXT NOT NULL,
  ramal_externo TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ramais_setor ON ramais (lower(setor));
CREATE INDEX IF NOT EXISTS idx_ramais_ramal ON ramais (ramal);

-- Usuários com acesso ao gerenciamento (login via AD/LDAP).
-- password_hash só é usado pelo usuário local temporário "dti" (fallback
-- quando o AD estiver indisponível). Usuários do AD não têm senha local.
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT,
  department TEXT,
  ad_user BOOLEAN NOT NULL DEFAULT true,
  password_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
