ALTER TABLE hse_incidents
  ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS statistic_category text,
  ADD COLUMN IF NOT EXISTS lost_workdays integer NOT NULL DEFAULT 0;

ALTER TABLE hse_inspections ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
ALTER TABLE hse_hirarc ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
ALTER TABLE hse_corrective_actions ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
ALTER TABLE hse_chemicals ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
ALTER TABLE hse_scheduled_waste ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
ALTER TABLE hse_training
  ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS training_category text;
ALTER TABLE hse_fire_safety ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
ALTER TABLE hse_ptw ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
ALTER TABLE hse_ppe ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
ALTER TABLE hse_audits ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'hse_incidents_statistic_category_check'
      AND conrelid = 'public.hse_incidents'::regclass
  ) THEN
    ALTER TABLE hse_incidents
      ADD CONSTRAINT hse_incidents_statistic_category_check
      CHECK (
        statistic_category IS NULL
        OR statistic_category IN (
          'LTI', 'MTC', 'FATALITY', 'FAC', 'OCCUPATIONAL_ILLNESS',
          'FIRE_EXPLOSION', 'SPILL', 'PROPERTY_DAMAGE', 'NEAR_MISS', 'ENVIRONMENTAL_CASE'
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'hse_incidents_lost_workdays_check'
      AND conrelid = 'public.hse_incidents'::regclass
  ) THEN
    ALTER TABLE hse_incidents
      ADD CONSTRAINT hse_incidents_lost_workdays_check CHECK (lost_workdays >= 0);
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS hse_monthly_statistics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_year smallint NOT NULL CHECK (report_year BETWEEN 2000 AND 2200),
  report_month smallint NOT NULL CHECK (report_month BETWEEN 1 AND 12),
  department_id uuid REFERENCES hse_departments(id),
  manpower numeric(10,2) NOT NULL CHECK (manpower >= 0),
  working_days numeric(8,2) NOT NULL CHECK (working_days >= 0),
  overtime_hours numeric(12,2) NOT NULL DEFAULT 0 CHECK (overtime_hours >= 0),
  total_manhours numeric(14,2) NOT NULL CHECK (total_manhours >= 0),
  notes text,
  is_demo boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES hse_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hse_plan_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_year smallint NOT NULL CHECK (plan_year BETWEEN 2000 AND 2200),
  plan_month smallint NOT NULL CHECK (plan_month BETWEEN 1 AND 12),
  department_id uuid REFERENCES hse_departments(id),
  program_name text NOT NULL,
  category text NOT NULL,
  responsibility text,
  frequency text,
  planned_count numeric(10,2) NOT NULL DEFAULT 0 CHECK (planned_count >= 0),
  completed_count numeric(10,2) NOT NULL DEFAULT 0 CHECK (completed_count >= 0),
  remarks text,
  is_demo boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES hse_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hse_statutory_certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid REFERENCES hse_departments(id),
  category text NOT NULL,
  item_name text NOT NULL,
  certificate_number text,
  authority text,
  issue_date date,
  expiry_date date,
  record_status text NOT NULL DEFAULT 'ACTIVE'
    CHECK (record_status IN ('ACTIVE', 'EXEMPT', 'NOT_APPLICABLE')),
  remarks text,
  is_demo boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES hse_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hse_fire_extinguisher_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid REFERENCES hse_departments(id),
  equipment_number text NOT NULL,
  batch text,
  equipment_type text NOT NULL,
  serial_number text,
  manufacture_date date,
  expiry_date date,
  location text NOT NULL,
  tracking_status text,
  ten_year_status text,
  remarks text,
  is_demo boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES hse_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, is_demo)
);

CREATE TABLE IF NOT EXISTS hse_fire_extinguisher_inspections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL,
  department_id uuid REFERENCES hse_departments(id),
  inspection_date date NOT NULL,
  inspector_name text,
  result text NOT NULL CHECK (result IN ('PASS', 'FAIL', 'ACTION_REQUIRED')),
  remarks text,
  is_demo boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES hse_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (asset_id, is_demo) REFERENCES hse_fire_extinguisher_assets(id, is_demo) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS hse_machinery_certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid REFERENCES hse_departments(id),
  equipment_name text NOT NULL,
  certificate_type text NOT NULL CHECK (certificate_type IN ('PMA', 'PMT')),
  dosh_number text,
  expiry_date date,
  record_status text NOT NULL DEFAULT 'ACTIVE'
    CHECK (record_status IN ('ACTIVE', 'EXEMPT', 'NOT_APPLICABLE')),
  remarks text,
  is_demo boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES hse_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hse_legal_obligations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid REFERENCES hse_departments(id),
  legislation text NOT NULL,
  obligation text NOT NULL,
  description text,
  retention_period text,
  start_date date,
  expiry_date date,
  person_in_charge text,
  compliance_status text NOT NULL CHECK (compliance_status IN ('YES', 'NO', 'N/A')),
  remarks text,
  is_demo boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES hse_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_hse_monthly_statistics_period_dataset
  ON hse_monthly_statistics(report_year, report_month, is_demo);
CREATE INDEX IF NOT EXISTS idx_hse_plan_entries_period_dataset
  ON hse_plan_entries(plan_year, plan_month, is_demo);
CREATE INDEX IF NOT EXISTS idx_hse_statutory_certificates_expiry_dataset
  ON hse_statutory_certificates(expiry_date, is_demo);
CREATE INDEX IF NOT EXISTS idx_hse_fire_extinguisher_assets_expiry_dataset
  ON hse_fire_extinguisher_assets(expiry_date, is_demo);
CREATE INDEX IF NOT EXISTS idx_hse_fire_extinguisher_inspections_date_dataset
  ON hse_fire_extinguisher_inspections(inspection_date, is_demo);
CREATE INDEX IF NOT EXISTS idx_hse_machinery_certificates_expiry_dataset
  ON hse_machinery_certificates(expiry_date, is_demo);
CREATE INDEX IF NOT EXISTS idx_hse_legal_obligations_status_dataset
  ON hse_legal_obligations(compliance_status, is_demo);

DO $$
DECLARE
  relation_name text;
  relation_owner text;
BEGIN
  FOREACH relation_name IN ARRAY ARRAY[
    'hse_monthly_statistics',
    'hse_plan_entries',
    'hse_statutory_certificates',
    'hse_fire_extinguisher_assets',
    'hse_fire_extinguisher_inspections',
    'hse_machinery_certificates',
    'hse_legal_obligations'
  ] LOOP
    SELECT pg_get_userbyid(relation.relowner)
      INTO relation_owner
    FROM pg_class AS relation
    JOIN pg_namespace AS namespace ON namespace.oid = relation.relnamespace
    WHERE namespace.nspname = 'public'
      AND relation.relname = relation_name
      AND relation.relkind = 'r';

    IF relation_owner IS DISTINCT FROM current_user THEN
      RAISE EXCEPTION 'Expected public.% to be owned by %, found %',
        relation_name, current_user, COALESCE(relation_owner, '<missing>');
    END IF;
  END LOOP;
END
$$;

UPDATE hse_roles
SET permissions = ARRAY(
  SELECT DISTINCT permission
  FROM unnest(permissions || ARRAY[
    'hse_statistics.manage',
    'hse_plan.manage',
    'statutory_certificates.manage',
    'fire_extinguishers.manage',
    'machinery.manage',
    'legal_compliance.manage'
  ]::text[]) AS permission
)
WHERE name IN ('HSE Manager', 'HSE Executive');
