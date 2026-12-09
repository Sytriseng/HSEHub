CREATE TABLE IF NOT EXISTS hse_departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  code text NOT NULL UNIQUE,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hse_sites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hse_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  permissions text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hse_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  display_name text NOT NULL,
  password_hash text,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED','SUSPENDED')),
  email_verified boolean NOT NULL DEFAULT false,
  department_id uuid REFERENCES hse_departments(id),
  site_id uuid REFERENCES hse_sites(id),
  role_id uuid REFERENCES hse_roles(id),
  microsoft_oid text UNIQUE,
  microsoft_tenant_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS auth_sessions (
  id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES hse_users(id) ON DELETE CASCADE,
  csrf_token_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  ip_address inet,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON auth_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_expires ON auth_sessions(expires_at);

CREATE TABLE IF NOT EXISTS auth_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES hse_users(id) ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN ('VERIFY_EMAIL','RESET_PASSWORD')),
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_auth_tokens_lookup ON auth_tokens(token_hash, purpose);

CREATE TABLE IF NOT EXISTS login_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  ip_address inet,
  succeeded boolean NOT NULL DEFAULT false,
  attempted_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_login_attempt_email ON login_attempts(email, attempted_at DESC);

INSERT INTO hse_roles (name, permissions) VALUES
('System Administrator', ARRAY['*']),
('HSE Manager', ARRAY['dashboard.read','users.read','users.approve','users.manage','incidents.read','incidents.create','incidents.update','incidents.delete','inspections.manage','hirarc.manage','chemicals.manage','scheduled_waste.manage','training.manage','ptw.manage','reports.read','reports.export','documents.read','documents.upload','documents.delete','audit.read']),
('HSE Executive', ARRAY['dashboard.read','incidents.read','incidents.create','incidents.update','inspections.manage','hirarc.manage','chemicals.manage','scheduled_waste.manage','training.manage','ptw.manage','reports.read','documents.read','documents.upload','audit.read']),
('Department Head', ARRAY['dashboard.read','incidents.read','incidents.create','incidents.update','inspections.manage','hirarc.manage','ptw.manage','training.manage','reports.read','documents.read','documents.upload']),
('Auditor', ARRAY['dashboard.read','incidents.read','inspections.manage','hirarc.manage','chemicals.manage','scheduled_waste.manage','training.manage','ptw.manage','reports.read','reports.export','documents.read','audit.read']),
('Management', ARRAY['dashboard.read','reports.read','reports.export','audit.read','documents.read'])
ON CONFLICT (name) DO NOTHING;
