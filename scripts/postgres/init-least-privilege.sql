-- ============================================================================
-- InfraPulse AI — Idempotent Least-Privilege PostgreSQL + PostGIS Initialization
-- ============================================================================
-- Execute as a cluster superuser (or postgres bootstrap role) during database
-- provisioning. Ensures runtime application user `infrapulse_app` operates with
-- strict NOSUPERUSER / NOCREATEDB / NOCREATEROLE boundaries.

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'infrapulse_app') THEN
        CREATE ROLE infrapulse_app
            LOGIN
            NOSUPERUSER
            NOCREATEDB
            NOCREATEROLE
            NOREPLICATION
            CONNECTION LIMIT 64;
    ELSE
        ALTER ROLE infrapulse_app
            NOSUPERUSER
            NOCREATEDB
            NOCREATEROLE
            NOREPLICATION;
    END IF;
END
$$;

REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO infrapulse_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO infrapulse_app;
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO infrapulse_app;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO infrapulse_app;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO infrapulse_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
    GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO infrapulse_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
    GRANT EXECUTE ON FUNCTIONS TO infrapulse_app;
