export type ModuleFieldType = 'text' | 'date' | 'datetime-local' | 'number' | 'textarea' | 'select'

export type ModuleField = {
  name: string
  label: string
  type: ModuleFieldType
  required?: boolean
  min?: number
  max?: number
  step?: number
  options?: readonly string[]
}

export type ModuleDefinition = {
  apiModule: string
  readPermission: string
  createPermission: string
  updatePermission: string
  deletePermission: string
  fields: readonly ModuleField[]
  yearColumn?: string
}

const incidentFields: readonly ModuleField[] = [
  { name: 'incident_type', label: 'Record type', type: 'select', required: true, options: ['INCIDENT', 'NEAR_MISS', 'INJURY', 'PROPERTY_DAMAGE'] },
  { name: 'classification', label: 'Classification', type: 'text' },
  { name: 'statistic_category', label: 'HSE statistics category', type: 'select', options: ['LTI', 'MTC', 'FATALITY', 'FAC', 'OCCUPATIONAL_ILLNESS', 'FIRE_EXPLOSION', 'SPILL', 'PROPERTY_DAMAGE', 'NEAR_MISS', 'ENVIRONMENTAL_CASE'] },
  { name: 'lost_workdays', label: 'Lost workdays', type: 'number', min: 0 },
  { name: 'incident_date', label: 'Incident date', type: 'date', required: true },
  { name: 'incident_time', label: 'Incident time', type: 'text' },
  { name: 'location', label: 'Location', type: 'text', required: true },
  { name: 'description', label: 'Description', type: 'textarea', required: true },
  { name: 'persons_involved', label: 'People involved (one per line)', type: 'textarea' },
  { name: 'immediate_action', label: 'Immediate action taken', type: 'textarea' },
  { name: 'investigation', label: 'Investigation', type: 'textarea' },
  { name: 'root_cause', label: 'Root cause', type: 'textarea' },
  { name: 'corrective_action', label: 'Corrective action', type: 'textarea' },
  { name: 'status', label: 'Status', type: 'select', options: ['OPEN', 'IN_REVIEW', 'CLOSED'] },
]

export const moduleFields: Record<string, ModuleDefinition> = {
  incidents: {
    apiModule: 'incidents',
    readPermission: 'incidents.read',
    createPermission: 'incidents.create',
    updatePermission: 'incidents.update',
    deletePermission: 'incidents.delete',
    fields: incidentFields,
  },
  inspections: {
    apiModule: 'inspections',
    readPermission: 'inspections.manage',
    createPermission: 'inspections.manage',
    updatePermission: 'inspections.manage',
    deletePermission: 'inspections.manage',
    fields: [
      { name: 'title', label: 'Inspection title', type: 'text', required: true },
      { name: 'scheduled_date', label: 'Scheduled date', type: 'date', required: true },
      { name: 'risk_classification', label: 'Risk classification', type: 'select', options: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] },
      { name: 'findings', label: 'Findings', type: 'textarea' },
      { name: 'status', label: 'Status', type: 'select', options: ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] },
    ],
  },
  risk: {
    apiModule: 'hirarc',
    readPermission: 'hirarc.manage',
    createPermission: 'hirarc.manage',
    updatePermission: 'hirarc.manage',
    deletePermission: 'hirarc.manage',
    fields: [
      { name: 'activity', label: 'Activity', type: 'text', required: true },
      { name: 'hazard', label: 'Hazard', type: 'text', required: true },
      { name: 'likelihood', label: 'Likelihood (1–5)', type: 'number', required: true, min: 1, max: 5 },
      { name: 'severity', label: 'Severity (1–5)', type: 'number', required: true, min: 1, max: 5 },
      { name: 'existing_controls', label: 'Existing controls', type: 'textarea' },
      { name: 'additional_controls', label: 'Additional controls', type: 'textarea' },
      { name: 'residual_risk', label: 'Residual risk', type: 'text' },
      { name: 'review_date', label: 'Review date', type: 'date' },
      { name: 'status', label: 'Status', type: 'text' },
    ],
  },
  chemical: {
    apiModule: 'chemicals',
    readPermission: 'chemicals.manage',
    createPermission: 'chemicals.manage',
    updatePermission: 'chemicals.manage',
    deletePermission: 'chemicals.manage',
    fields: [
      { name: 'chemical_name', label: 'Chemical name', type: 'text', required: true },
      { name: 'supplier', label: 'Supplier', type: 'text' },
      { name: 'sds_reference', label: 'SDS reference', type: 'text' },
      { name: 'sds_revision_date', label: 'SDS revision date', type: 'date' },
      { name: 'storage_location', label: 'Storage location', type: 'text' },
      { name: 'quantity', label: 'Quantity', type: 'text' },
      { name: 'hazard_classification', label: 'Hazard classification', type: 'text' },
      { name: 'chra_reference', label: 'CHRA reference', type: 'text' },
    ],
  },
  training: {
    apiModule: 'training',
    readPermission: 'training.manage',
    createPermission: 'training.manage',
    updatePermission: 'training.manage',
    deletePermission: 'training.manage',
    fields: [
      { name: 'course_name', label: 'Course name', type: 'text', required: true },
      { name: 'training_category', label: 'Training category', type: 'select', options: ['INDUCTION', 'MANDATORY', 'AWARENESS', 'COMPETENCY'] },
      { name: 'training_date', label: 'Training date', type: 'date' },
      { name: 'expiry_date', label: 'Expiry date', type: 'date' },
      { name: 'employee_name', label: 'Employee name', type: 'text' },
      { name: 'attendance', label: 'Attendance', type: 'select', options: ['REGISTERED', 'ATTENDED', 'ABSENT', 'CANCELLED'] },
      { name: 'competency', label: 'Competency', type: 'text' },
      { name: 'certificate_reference', label: 'Certificate reference', type: 'text' },
    ],
    yearColumn: 'training_date',
  },
  permits: {
    apiModule: 'ptw',
    readPermission: 'ptw.manage',
    createPermission: 'ptw.manage',
    updatePermission: 'ptw.manage',
    deletePermission: 'ptw.manage',
    fields: [
      { name: 'permit_type', label: 'Permit type', type: 'text', required: true },
      { name: 'work_location', label: 'Work location', type: 'text', required: true },
      { name: 'work_description', label: 'Work description', type: 'textarea' },
      { name: 'risk_assessment', label: 'Risk assessment', type: 'textarea' },
      { name: 'valid_from', label: 'Valid from', type: 'datetime-local' },
      { name: 'valid_until', label: 'Valid until', type: 'datetime-local' },
      { name: 'status', label: 'Status', type: 'select', options: ['SUBMITTED', 'APPROVED', 'REJECTED', 'CLOSED', 'EXPIRED'] },
      { name: 'closure_notes', label: 'Closure notes', type: 'textarea' },
    ],
  },
  ppe: {
    apiModule: 'ppe',
    readPermission: 'inspections.manage',
    createPermission: 'inspections.manage',
    updatePermission: 'inspections.manage',
    deletePermission: 'inspections.manage',
    fields: [
      { name: 'item_name', label: 'PPE item', type: 'text', required: true },
      { name: 'employee_name', label: 'Employee name', type: 'text' },
      { name: 'issue_date', label: 'Issue date', type: 'date' },
      { name: 'replacement_date', label: 'Replacement date', type: 'date' },
      { name: 'inspection_status', label: 'Inspection status', type: 'select', options: ['GOOD', 'DUE', 'DAMAGED', 'REPLACED'] },
      { name: 'stock_quantity', label: 'Stock quantity', type: 'number', min: 0 },
    ],
  },
  'fire-safety': {
    apiModule: 'fire-safety',
    readPermission: 'inspections.manage',
    createPermission: 'inspections.manage',
    updatePermission: 'inspections.manage',
    deletePermission: 'inspections.manage',
    fields: [
      { name: 'equipment_name', label: 'Equipment name', type: 'text', required: true },
      { name: 'equipment_type', label: 'Equipment type', type: 'text' },
      { name: 'location', label: 'Location', type: 'text' },
      { name: 'inspection_due_date', label: 'Inspection due date', type: 'date' },
      { name: 'inspection_status', label: 'Inspection status', type: 'select', options: ['GOOD', 'DUE', 'OVERDUE', 'OUT_OF_SERVICE'] },
      { name: 'fsm_reference', label: 'FSM reference', type: 'text' },
      { name: 'fso_reference', label: 'FSO reference', type: 'text' },
    ],
    yearColumn: 'inspection_due_date',
  },
  'hse-statistics': {
    apiModule: 'statistics',
    readPermission: 'hse_statistics.manage',
    createPermission: 'hse_statistics.manage',
    updatePermission: 'hse_statistics.manage',
    deletePermission: 'hse_statistics.manage',
    fields: [
      { name: 'report_year', label: 'Reporting year', type: 'number', required: true, min: 2000, max: 2200 },
      { name: 'report_month', label: 'Reporting month (1–12)', type: 'number', required: true, min: 1, max: 12 },
      { name: 'manpower', label: 'Average manpower', type: 'number', required: true, min: 0, step: 0.01 },
      { name: 'working_days', label: 'Working days', type: 'number', required: true, min: 0, step: 0.01 },
      { name: 'overtime_hours', label: 'Overtime hours', type: 'number', min: 0, step: 0.01 },
      { name: 'total_manhours', label: 'Total man-hours', type: 'number', required: true, min: 0, step: 0.01 },
      { name: 'notes', label: 'Notes', type: 'textarea' },
    ],
    yearColumn: 'report_year',
  },
  'hse-plan': {
    apiModule: 'plan-entries',
    readPermission: 'hse_plan.manage',
    createPermission: 'hse_plan.manage',
    updatePermission: 'hse_plan.manage',
    deletePermission: 'hse_plan.manage',
    fields: [
      { name: 'plan_year', label: 'Plan year', type: 'number', required: true, min: 2000, max: 2200 },
      { name: 'plan_month', label: 'Plan month (1–12)', type: 'number', required: true, min: 1, max: 12 },
      { name: 'program_name', label: 'Program', type: 'text', required: true },
      { name: 'category', label: 'Category', type: 'select', required: true, options: ['MANAGEMENT_LEADERSHIP', 'MOBILIZATION', 'HSE_INSPECTION', 'COMPLIANCE_AUDIT', 'TRAINING_AWARENESS', 'RISK_MANAGEMENT', 'PERFORMANCE_MONITORING', 'ENVIRONMENTAL'] },
      { name: 'responsibility', label: 'Responsibility', type: 'text' },
      { name: 'frequency', label: 'Frequency', type: 'text' },
      { name: 'planned_count', label: 'Planned count', type: 'number', required: true, min: 0, step: 0.01 },
      { name: 'completed_count', label: 'Completed count', type: 'number', required: true, min: 0, step: 0.01 },
      { name: 'remarks', label: 'Remarks', type: 'textarea' },
    ],
    yearColumn: 'plan_year',
  },
  'statutory-certificates': {
    apiModule: 'statutory-certificates',
    readPermission: 'statutory_certificates.manage',
    createPermission: 'statutory_certificates.manage',
    updatePermission: 'statutory_certificates.manage',
    deletePermission: 'statutory_certificates.manage',
    fields: [
      { name: 'category', label: 'Category', type: 'text', required: true },
      { name: 'item_name', label: 'Certificate or license', type: 'text', required: true },
      { name: 'certificate_number', label: 'Certificate / license number', type: 'text' },
      { name: 'authority', label: 'Authority / company', type: 'text' },
      { name: 'issue_date', label: 'Issue date', type: 'date' },
      { name: 'expiry_date', label: 'Expiry date', type: 'date' },
      { name: 'record_status', label: 'Record status', type: 'select', required: true, options: ['ACTIVE', 'EXEMPT', 'NOT_APPLICABLE'] },
      { name: 'remarks', label: 'Remarks', type: 'textarea' },
    ],
    yearColumn: 'expiry_date',
  },
  'fire-extinguishers': {
    apiModule: 'fire-extinguishers',
    readPermission: 'fire_extinguishers.manage',
    createPermission: 'fire_extinguishers.manage',
    updatePermission: 'fire_extinguishers.manage',
    deletePermission: 'fire_extinguishers.manage',
    fields: [
      { name: 'equipment_number', label: 'Equipment number', type: 'text', required: true },
      { name: 'batch', label: 'Batch', type: 'text' },
      { name: 'equipment_type', label: 'Extinguisher type', type: 'text', required: true },
      { name: 'serial_number', label: 'Serial number', type: 'text' },
      { name: 'manufacture_date', label: 'Manufacture date', type: 'date' },
      { name: 'expiry_date', label: 'Expiry date', type: 'date' },
      { name: 'location', label: 'Location', type: 'text', required: true },
      { name: 'tracking_status', label: 'Tracking status', type: 'text' },
      { name: 'ten_year_status', label: '10-year status', type: 'text' },
      { name: 'remarks', label: 'Remarks', type: 'textarea' },
    ],
    yearColumn: 'expiry_date',
  },
  'fire-extinguisher-inspections': {
    apiModule: 'fire-extinguisher-inspections',
    readPermission: 'fire_extinguishers.manage',
    createPermission: 'fire_extinguishers.manage',
    updatePermission: 'fire_extinguishers.manage',
    deletePermission: 'fire_extinguishers.manage',
    fields: [
      { name: 'asset_id', label: 'Extinguisher asset ID', type: 'text', required: true },
      { name: 'inspection_date', label: 'Inspection date', type: 'date', required: true },
      { name: 'inspector_name', label: 'Inspector', type: 'text' },
      { name: 'result', label: 'Result', type: 'select', required: true, options: ['PASS', 'FAIL', 'ACTION_REQUIRED'] },
      { name: 'remarks', label: 'Remarks', type: 'textarea' },
    ],
    yearColumn: 'inspection_date',
  },
  'machinery-certificates': {
    apiModule: 'machinery-certificates',
    readPermission: 'machinery.manage',
    createPermission: 'machinery.manage',
    updatePermission: 'machinery.manage',
    deletePermission: 'machinery.manage',
    fields: [
      { name: 'equipment_name', label: 'Equipment', type: 'text', required: true },
      { name: 'certificate_type', label: 'Certificate type', type: 'select', required: true, options: ['PMA', 'PMT'] },
      { name: 'dosh_number', label: 'DOSH number', type: 'text' },
      { name: 'expiry_date', label: 'Expiry date', type: 'date' },
      { name: 'record_status', label: 'Record status', type: 'select', required: true, options: ['ACTIVE', 'EXEMPT', 'NOT_APPLICABLE'] },
      { name: 'remarks', label: 'Remarks', type: 'textarea' },
    ],
    yearColumn: 'expiry_date',
  },
  'legal-compliance': {
    apiModule: 'legal-compliance',
    readPermission: 'legal_compliance.manage',
    createPermission: 'legal_compliance.manage',
    updatePermission: 'legal_compliance.manage',
    deletePermission: 'legal_compliance.manage',
    fields: [
      { name: 'legislation', label: 'Legislation', type: 'text', required: true },
      { name: 'obligation', label: 'Obligation', type: 'text', required: true },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'retention_period', label: 'Retention / frequency', type: 'text' },
      { name: 'start_date', label: 'Start date', type: 'date' },
      { name: 'expiry_date', label: 'Review / expiry date', type: 'date' },
      { name: 'person_in_charge', label: 'Person in charge', type: 'text' },
      { name: 'compliance_status', label: 'Compliance status', type: 'select', required: true, options: ['YES', 'NO', 'N/A'] },
      { name: 'remarks', label: 'Remarks', type: 'textarea' },
    ],
    yearColumn: 'expiry_date',
  },
}

export const moduleReadPermissions: Record<string, string> = Object.fromEntries(
  Object.entries(moduleFields).map(([id, definition]) => [id, definition.readPermission]),
)
