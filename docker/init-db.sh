#!/bin/bash
set -e

echo "Initializing MetaBridge database..."

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
    CREATE TABLE IF NOT EXISTS integrations (
      id VARCHAR(255) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      api_a_id VARCHAR(255) NOT NULL,
      api_b_id VARCHAR(255) NOT NULL,
      status VARCHAR(50) DEFAULT 'created',
      target_endpoint TEXT,
      target_config JSONB,
      canonical_schema JSONB,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS schemas (
      id VARCHAR(255) PRIMARY KEY,
      api_id VARCHAR(255) UNIQUE NOT NULL,
      raw_openapi TEXT NOT NULL,
      normalized_schema JSONB NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS mappings (
      id VARCHAR(255) PRIMARY KEY,
      integration_id VARCHAR(255) NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
      source_field VARCHAR(255) NOT NULL,
      target_field VARCHAR(255) NOT NULL,
      confidence DECIMAL(3,2) NOT NULL,
      transform_function VARCHAR(100),
      source_type VARCHAR(50),
      target_type VARCHAR(50),
      approved BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS drift_logs (
      id VARCHAR(255) PRIMARY KEY,
      integration_id VARCHAR(255) NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
      change_type VARCHAR(50) NOT NULL,
      diff_json JSONB NOT NULL,
      severity VARCHAR(20) NOT NULL,
      resolved BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_mappings_integration ON mappings(integration_id);
    CREATE INDEX IF NOT EXISTS idx_drift_logs_integration ON drift_logs(integration_id);
    CREATE INDEX IF NOT EXISTS idx_schemas_api_id ON schemas(api_id);
    CREATE INDEX IF NOT EXISTS idx_integrations_status ON integrations(status);

    GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO metabridge;
    GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO metabridge;
EOSQL

echo "Database initialized successfully!"
