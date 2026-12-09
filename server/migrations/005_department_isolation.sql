ALTER TABLE hse_corrective_actions ADD COLUMN IF NOT EXISTS department_id uuid REFERENCES hse_departments(id);
ALTER TABLE hse_scheduled_waste ADD COLUMN IF NOT EXISTS department_id uuid REFERENCES hse_departments(id);
ALTER TABLE hse_fire_safety ADD COLUMN IF NOT EXISTS department_id uuid REFERENCES hse_departments(id);
ALTER TABLE hse_ptw ADD COLUMN IF NOT EXISTS department_id uuid REFERENCES hse_departments(id);

CREATE INDEX IF NOT EXISTS idx_ca_department_status ON hse_corrective_actions(department_id,status);
CREATE INDEX IF NOT EXISTS idx_waste_department_status ON hse_scheduled_waste(department_id,status);
CREATE INDEX IF NOT EXISTS idx_fire_department_status ON hse_fire_safety(department_id,inspection_status);
CREATE INDEX IF NOT EXISTS idx_ptw_department_status ON hse_ptw(department_id,status);
