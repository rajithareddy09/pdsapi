-- Initialize PostgreSQL database for atproto services
-- This script runs when the PostgreSQL container starts for the first time

-- Create required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create schemas for different services
CREATE SCHEMA IF NOT EXISTS pds;
CREATE SCHEMA IF NOT EXISTS bsky;
CREATE SCHEMA IF NOT EXISTS ozone;
CREATE SCHEMA IF NOT EXISTS plc;

-- Grant permissions to the atproto user
GRANT ALL PRIVILEGES ON SCHEMA pds TO atproto;
GRANT ALL PRIVILEGES ON SCHEMA bsky TO atproto;
GRANT ALL PRIVILEGES ON SCHEMA ozone TO atproto;
GRANT ALL PRIVILEGES ON SCHEMA plc TO atproto;

-- Set default search path for the atproto user
ALTER USER atproto SET search_path TO pds, bsky, ozone, plc, public;

-- Create some basic tables for initial setup
-- These will be replaced by the actual service migrations

-- PDS schema tables
CREATE TABLE IF NOT EXISTS pds.migrations (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Bsky schema tables
CREATE TABLE IF NOT EXISTS bsky.migrations (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Ozone schema tables
CREATE TABLE IF NOT EXISTS ozone.migrations (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- PLC schema tables
CREATE TABLE IF NOT EXISTS plc.migrations (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert initial migration records
INSERT INTO pds.migrations (name) VALUES ('001_initial_schema') ON CONFLICT DO NOTHING;
INSERT INTO bsky.migrations (name) VALUES ('001_initial_schema') ON CONFLICT DO NOTHING;
INSERT INTO ozone.migrations (name) VALUES ('001_initial_schema') ON CONFLICT DO NOTHING;
INSERT INTO plc.migrations (name) VALUES ('001_initial_schema') ON CONFLICT DO NOTHING;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_pds_migrations_name ON pds.migrations(name);
CREATE INDEX IF NOT EXISTS idx_bsky_migrations_name ON bsky.migrations(name);
CREATE INDEX IF NOT EXISTS idx_ozone_migrations_name ON ozone.migrations(name);
CREATE INDEX IF NOT EXISTS idx_plc_migrations_name ON plc.migrations(name);

-- Log successful initialization
DO $$
BEGIN
    RAISE NOTICE 'Database initialization completed successfully';
    RAISE NOTICE 'Schemas created: pds, bsky, ozone, plc';
    RAISE NOTICE 'Extensions enabled: uuid-ossp, pgcrypto';
END $$;
