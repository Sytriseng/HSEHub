-- Run as hsehub_migrator after role provisioning and before migrations.
-- SET ROLE makes the NOLOGIN owner create and own its private schema.

BEGIN;

SET ROLE hsehub_schema_owner;

CREATE SCHEMA hsehub_meta;
REVOKE ALL ON SCHEMA hsehub_meta FROM PUBLIC, hsehub_runtime_privs;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON TABLES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA hsehub_meta
  REVOKE ALL ON TABLES FROM PUBLIC;

RESET ROLE;

COMMIT;
