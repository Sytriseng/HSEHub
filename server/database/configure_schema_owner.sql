-- Run once as hsehub_migrator after bootstrap_hsehub_meta.sql and before migrations.
-- The DBA bootstrap creates hsehub_meta with the correct owner; this script
-- validates ownership and configures ACLs without database-level CREATE.

BEGIN;

DO $$
DECLARE
  expected_owner oid;
  actual_owner oid;
BEGIN
  IF current_database() <> 'postgres' THEN
    RAISE EXCEPTION 'Schema configuration must run in the postgres database (current database: %)', current_database();
  END IF;
  IF session_user <> 'hsehub_migrator' OR current_user <> 'hsehub_migrator' THEN
    RAISE EXCEPTION 'Schema configuration must authenticate directly as hsehub_migrator';
  END IF;
  IF NOT pg_has_role(session_user, 'hsehub_schema_owner', 'SET') THEN
    RAISE EXCEPTION 'hsehub_migrator must be able to SET ROLE hsehub_schema_owner';
  END IF;
  IF pg_has_role(session_user, 'hsehub_runtime_privs', 'MEMBER') THEN
    RAISE EXCEPTION 'hsehub_migrator must not be a member of hsehub_runtime_privs';
  END IF;

  SELECT oid
  INTO expected_owner
  FROM pg_roles
  WHERE rolname = 'hsehub_schema_owner'
    AND NOT rolcanlogin
    AND NOT rolsuper
    AND NOT rolcreatedb
    AND NOT rolcreaterole
    AND NOT rolreplication
    AND NOT rolbypassrls;

  IF expected_owner IS NULL THEN
    RAISE EXCEPTION 'hsehub_schema_owner is missing or has unexpected role attributes';
  END IF;

  SELECT nspowner
  INTO actual_owner
  FROM pg_namespace
  WHERE nspname = 'hsehub_meta';

  IF actual_owner IS NULL THEN
    RAISE EXCEPTION 'hsehub_meta is missing; run the one-time DBA bootstrap first';
  END IF;
  IF actual_owner <> expected_owner THEN
    RAISE EXCEPTION 'hsehub_meta has an unexpected owner; expected hsehub_schema_owner';
  END IF;

  IF has_database_privilege('hsehub_schema_owner', current_database(), 'CREATE') THEN
    RAISE EXCEPTION 'hsehub_schema_owner must not retain database CREATE privilege';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_class AS relation
    JOIN pg_namespace AS namespace ON namespace.oid = relation.relnamespace
    WHERE namespace.nspname = 'hsehub_meta'
      AND relation.relowner <> expected_owner
  ) OR EXISTS (
    SELECT 1
    FROM pg_proc AS routine
    JOIN pg_namespace AS namespace ON namespace.oid = routine.pronamespace
    WHERE namespace.nspname = 'hsehub_meta'
      AND routine.proowner <> expected_owner
  ) OR EXISTS (
    SELECT 1
    FROM pg_type AS object_type
    JOIN pg_namespace AS namespace ON namespace.oid = object_type.typnamespace
    WHERE namespace.nspname = 'hsehub_meta'
      AND object_type.typowner <> expected_owner
  ) THEN
    RAISE EXCEPTION 'hsehub_meta contains objects not owned by hsehub_schema_owner';
  END IF;
END
$$;

SET ROLE hsehub_schema_owner;

REVOKE ALL ON SCHEMA hsehub_meta FROM PUBLIC, hsehub_runtime_privs;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON TABLES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA hsehub_meta
  REVOKE ALL ON TABLES FROM PUBLIC;

RESET ROLE;

COMMIT;
