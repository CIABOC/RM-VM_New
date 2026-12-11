-- Creates the PostgreSQL role and database for the CIABOC Visitor Management System.
-- Run once as a PostgreSQL superuser, passing the application password as a psql variable:
--
--   psql -U postgres -h localhost -v vms_password='<DB_PASSWORD from backend/.env>' -f database/create-database.sql
--
-- The schema itself (tables, indexes, reference data) is created by Flyway when the backend starts.

\set ON_ERROR_STOP on

SELECT format('CREATE ROLE ciaboc_vms LOGIN PASSWORD %L', :'vms_password')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ciaboc_vms') \gexec

SELECT 'CREATE DATABASE ciaboc_vms OWNER ciaboc_vms ENCODING ''UTF8'' TEMPLATE template0'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'ciaboc_vms') \gexec

REVOKE ALL ON DATABASE ciaboc_vms FROM PUBLIC;
GRANT CONNECT, TEMPORARY ON DATABASE ciaboc_vms TO ciaboc_vms;
