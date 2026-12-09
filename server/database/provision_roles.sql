-- REVIEWED PROVISIONING SCRIPT: run once against the intended Supabase database
-- as an approved database administrator. Role creation intentionally fails if
-- any proposed role already exists; investigate rather than reusing it.

BEGIN;

CREATE ROLE hsehub_schema_owner
  NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;

CREATE ROLE hsehub_migrator
  LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;

CREATE ROLE hsehub_runtime_privs
  NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;

CREATE ROLE hsehub_runtime
  LOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;

GRANT hsehub_schema_owner TO hsehub_migrator
  WITH INHERIT FALSE, SET TRUE;

GRANT hsehub_runtime_privs TO hsehub_runtime
  WITH INHERIT TRUE, SET FALSE;

GRANT CONNECT ON DATABASE postgres TO hsehub_migrator, hsehub_runtime;

-- Needed if migration 001 must install trusted pgcrypto when it is absent.
-- This does not grant CREATEDB or any object-creation privilege to runtime.
GRANT CREATE ON DATABASE postgres TO hsehub_schema_owner;

GRANT USAGE, CREATE ON SCHEMA public TO hsehub_schema_owner;
GRANT USAGE ON SCHEMA public TO hsehub_runtime_privs;

COMMIT;
