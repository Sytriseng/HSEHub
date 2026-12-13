-- Run as hsehub_migrator after the approved migrations have completed.
-- Runtime privileges are explicit; future tables receive no automatic DML grant.

BEGIN;

SET ROLE hsehub_schema_owner;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.hse_incidents,
  public.hse_inspections,
  public.hse_hirarc,
  public.hse_corrective_actions,
  public.hse_chemicals,
  public.hse_scheduled_waste,
  public.hse_training,
  public.hse_fire_safety,
  public.hse_ptw,
  public.hse_ppe,
  public.hse_audits,
  public.hse_monthly_statistics,
  public.hse_plan_entries,
  public.hse_statutory_certificates,
  public.hse_fire_extinguisher_assets,
  public.hse_fire_extinguisher_inspections,
  public.hse_machinery_certificates,
  public.hse_legal_obligations
TO hsehub_runtime_privs;

GRANT SELECT, INSERT ON
  public.audit_events,
  public.login_attempts
TO hsehub_runtime_privs;

GRANT SELECT, INSERT, UPDATE ON
  public.hse_users,
  public.auth_sessions,
  public.auth_tokens,
  public.microsoft_oauth_states,
  public.microsoft_connections,
  public.hse_notification_preferences
TO hsehub_runtime_privs;

GRANT SELECT ON public.hse_roles TO hsehub_runtime_privs;
GRANT SELECT, UPDATE ON public.hse_notifications TO hsehub_runtime_privs;

RESET ROLE;

COMMIT;
