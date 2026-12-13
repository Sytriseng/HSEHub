-- ONE-TIME DBA BOOTSTRAP: run after provision_roles.sql and before
-- configure_schema_owner.sql or any migrations.
-- Run as an approved Supabase database administrator connected to postgres.
-- The administrator needs database CREATE and authority to assign ownership
-- to hsehub_schema_owner. This privilege is not granted to the application roles.
-- Install pgcrypto here as the administrator because migration 001 retains
-- CREATE EXTENSION IF NOT EXISTS pgcrypto and the schema owner has no database CREATE.
-- This script deliberately fails if hsehub_meta already exists; inspect existing
-- ownership and migration history instead of replacing or modifying the schema.

BEGIN;

DO $$
DECLARE
  existing_owner text;
BEGIN
  IF current_database() <> 'postgres' THEN
    RAISE EXCEPTION 'hsehub_meta bootstrap must run in the postgres database (current database: %)', current_database();
  END IF;

  IF EXISTS (
    SELECT namespace.nspname AS schema_name
    FROM pg_class AS relation
    JOIN pg_namespace AS namespace ON namespace.oid = relation.relnamespace
    WHERE relation.relname = 'schema_migrations'
      AND namespace.nspname <> 'hsehub_meta'
  ) THEN
    RAISE EXCEPTION 'A migration ledger exists outside hsehub_meta; reconcile migration history before continuing';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_roles
    WHERE rolname = 'hsehub_schema_owner'
      AND NOT rolcanlogin
      AND NOT rolsuper
      AND NOT rolcreatedb
      AND NOT rolcreaterole
      AND NOT rolreplication
      AND NOT rolbypassrls
  ) THEN
    RAISE EXCEPTION 'hsehub_schema_owner is missing or has unexpected role attributes';
  END IF;

  SELECT role.rolname
  INTO existing_owner
  FROM pg_namespace AS namespace
  JOIN pg_roles AS role ON role.oid = namespace.nspowner
  WHERE namespace.nspname = 'hsehub_meta';

  IF FOUND THEN
    IF existing_owner <> 'hsehub_schema_owner' THEN
      RAISE EXCEPTION 'hsehub_meta already exists with unexpected owner %; do not alter or replace it', existing_owner;
    END IF;
    RAISE EXCEPTION 'hsehub_meta already exists and is owned by hsehub_schema_owner; verify it and do not rerun bootstrap';
  END IF;
END
$$;

-- Clear a direct grant left by an earlier bootstrap design before creating
-- the schema. configure_schema_owner.sql also rejects inherited CREATE access.
REVOKE CREATE ON DATABASE postgres FROM hsehub_schema_owner;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA hsehub_meta AUTHORIZATION hsehub_schema_owner;
REVOKE ALL ON SCHEMA hsehub_meta FROM PUBLIC, hsehub_runtime_privs;

COMMIT;
