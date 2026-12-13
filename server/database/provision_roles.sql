-- REVIEWED PROVISIONING SCRIPT: run once against the intended Supabase database
-- as an approved database administrator. Role creation intentionally fails if
-- any proposed role already exists; investigate rather than reusing it.
-- Run only against the postgres database. Create hsehub_meta separately with
-- bootstrap_hsehub_meta.sql; no application role receives database CREATE.

BEGIN;

DO $$
BEGIN
  IF current_database() <> 'postgres' THEN
    RAISE EXCEPTION 'Role provisioning must run in the postgres database (current database: %)', current_database();
  END IF;
END
$$;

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

GRANT USAGE, CREATE ON SCHEMA public TO hsehub_schema_owner;
GRANT USAGE ON SCHEMA public TO hsehub_runtime_privs;

COMMIT;
