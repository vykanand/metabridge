import pg from 'pg';

const { Pool } = pg;

/**
 * Database client for MetaBridge
 * In production, configure with environment variables
 */
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'metabridge',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'password',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000
});

/**
 * Execute a query
 */
export async function query(text, params) {
  try {
    const result = await pool.query(text, params);
    return result;
  } catch (error) {
    console.error('Database query error:', error);
    throw error;
  }
}

/**
 * Get a client from the pool for transactions
 */
export async function getClient() {
  const client = await pool.connect();
  return client;
}

/**
 * Initialize database schema
 */
export async function initSchema() {
  const schemaSQL = `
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
  `;

  try {
    await pool.query(schemaSQL);
    console.log('Database schema initialized');
  } catch (error) {
    console.error('Failed to initialize schema:', error);
    throw error;
  }
}

/**
 * Close database connections
 */
export async function closePool() {
  await pool.end();
  console.log('Database pool closed');
}

export default pool;
