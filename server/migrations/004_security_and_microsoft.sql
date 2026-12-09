CREATE TABLE IF NOT EXISTS microsoft_oauth_states (
  state_hash text PRIMARY KEY,
  code_verifier_hash text NOT NULL,
  code_verifier_ciphertext bytea,
  code_verifier_iv bytea,
  code_verifier_auth_tag bytea,
  redirect_uri text,
  nonce text,
  user_id uuid REFERENCES hse_users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS microsoft_connections (
  user_id uuid PRIMARY KEY REFERENCES hse_users(id) ON DELETE CASCADE,
  microsoft_oid text NOT NULL,
  tenant_id text,
  access_token_ciphertext bytea,
  refresh_token_ciphertext bytea,
  token_iv bytea,
  token_auth_tag bytea,
  expires_at timestamptz,
  connected_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_users_department_status ON hse_users(department_id,status);
CREATE INDEX IF NOT EXISTS idx_incidents_department_status ON hse_incidents(department_id,status);
CREATE INDEX IF NOT EXISTS idx_inspections_department_status ON hse_inspections(department_id,status);
CREATE INDEX IF NOT EXISTS idx_hirarc_department_status ON hse_hirarc(department_id,status);
CREATE INDEX IF NOT EXISTS idx_chemicals_department ON hse_chemicals(department_id);
CREATE INDEX IF NOT EXISTS idx_training_department ON hse_training(department_id);
CREATE INDEX IF NOT EXISTS idx_ppe_department ON hse_ppe(department_id);
CREATE INDEX IF NOT EXISTS idx_audits_department_status ON hse_audits(department_id,status);
