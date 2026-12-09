CREATE TABLE IF NOT EXISTS hse_incidents (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), incident_type text NOT NULL, classification text,
 incident_date date NOT NULL, incident_time time, location text, department_id uuid REFERENCES hse_departments(id), site_id uuid REFERENCES hse_sites(id),
 persons_involved text[], description text NOT NULL, immediate_action text, investigation text, root_cause text,
 corrective_action text, status text NOT NULL DEFAULT 'OPEN', closed_at timestamptz,
 created_by uuid REFERENCES hse_users(id), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hse_inspections (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL, scheduled_date date NOT NULL, department_id uuid REFERENCES hse_departments(id), site_id uuid REFERENCES hse_sites(id),
 checklist jsonb NOT NULL DEFAULT '[]', findings text, risk_classification text, status text NOT NULL DEFAULT 'SCHEDULED',
 created_by uuid REFERENCES hse_users(id), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hse_hirarc (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), activity text NOT NULL, hazard text NOT NULL, likelihood integer NOT NULL CHECK(likelihood BETWEEN 1 AND 5),
 severity integer NOT NULL CHECK(severity BETWEEN 1 AND 5), existing_controls text, additional_controls text, residual_risk text,
 responsible_user_id uuid REFERENCES hse_users(id), review_date date, department_id uuid REFERENCES hse_departments(id), site_id uuid REFERENCES hse_sites(id),
 status text NOT NULL DEFAULT 'ACTIVE', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hse_corrective_actions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_type text NOT NULL, source_id uuid, action_description text NOT NULL,
 owner_user_id uuid REFERENCES hse_users(id), target_date date, priority text NOT NULL DEFAULT 'MEDIUM', evidence jsonb NOT NULL DEFAULT '[]',
 verification text, status text NOT NULL DEFAULT 'OPEN', closed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hse_chemicals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), chemical_name text NOT NULL, supplier text, sds_reference text, sds_revision_date date,
 storage_location text, quantity text, hazard_classification text, chra_reference text, department_id uuid REFERENCES hse_departments(id),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hse_scheduled_waste (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), waste_code text NOT NULL, description text NOT NULL, accumulation_start_date date,
 quantity numeric, quantity_unit text, storage_location text, e_swis_reference text, collection_records jsonb NOT NULL DEFAULT '[]',
 consignment_records jsonb NOT NULL DEFAULT '[]', status text NOT NULL DEFAULT 'ACTIVE', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hse_training (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), course_name text NOT NULL, training_date date, expiry_date date,
 employee_name text, attendance text NOT NULL DEFAULT 'REGISTERED', competency text, certificate_reference text,
 department_id uuid REFERENCES hse_departments(id), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hse_fire_safety (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), equipment_name text NOT NULL, equipment_type text, location text,
 inspection_due_date date, inspection_status text NOT NULL DEFAULT 'DUE', fsm_reference text, fso_reference text,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hse_ptw (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), permit_type text NOT NULL, work_location text NOT NULL, work_description text,
 risk_assessment text, valid_from timestamptz, valid_until timestamptz, status text NOT NULL DEFAULT 'SUBMITTED',
 requested_by uuid REFERENCES hse_users(id), approved_by uuid REFERENCES hse_users(id), closure_notes text,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hse_ppe (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), item_name text NOT NULL, employee_name text, issue_date date, replacement_date date,
 inspection_status text NOT NULL DEFAULT 'GOOD', stock_quantity integer NOT NULL DEFAULT 0, department_id uuid REFERENCES hse_departments(id),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hse_audits (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL, audit_date date, checklist jsonb NOT NULL DEFAULT '[]', findings text,
 evidence jsonb NOT NULL DEFAULT '[]', status text NOT NULL DEFAULT 'SCHEDULED', corrective_action_id uuid REFERENCES hse_corrective_actions(id),
 department_id uuid REFERENCES hse_departments(id), site_id uuid REFERENCES hse_sites(id), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hse_notifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid REFERENCES hse_users(id) ON DELETE CASCADE,
 category text NOT NULL, title text NOT NULL, message text NOT NULL, link text,
 read_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hse_notification_preferences (
 user_id uuid PRIMARY KEY REFERENCES hse_users(id) ON DELETE CASCADE,
 in_app boolean NOT NULL DEFAULT true, email boolean NOT NULL DEFAULT false, teams boolean NOT NULL DEFAULT false,
 updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_incidents_status ON hse_incidents(status);
CREATE INDEX IF NOT EXISTS idx_ca_target_status ON hse_corrective_actions(target_date,status);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON hse_notifications(user_id,read_at,created_at DESC);
