import app from './api/gateway.js';
import { initSchema } from './db/client.js';

const PORT = process.env.PORT || 3000;

async function start() {
  try {
    // Database schema is auto-initialized by PostgreSQL init script
    // Just test connection if database is enabled
    if (process.env.USE_DATABASE !== 'false') {
      try {
        const { query } = await import('./db/client.js');
        await query('SELECT 1');
        console.log('✅ Database connected and ready');
      } catch (dbError) {
        console.log('⚠️  Database unavailable, using in-memory storage');
      }
    }

    app.listen(PORT, () => {
      console.log(`🚀 MetaBridge API Gateway running on http://localhost:${PORT}`);
      console.log(`📡 Health check: http://localhost:${PORT}/health`);
      console.log(`📚 API endpoints:`);
      console.log(`   POST /integration/create`);
      console.log(`   POST /integration/map/generate`);
      console.log(`   POST /integration/map/approve`);
      console.log(`   POST /bridge/:integrationId`);
      console.log(`   GET  /integration/:id/drift`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

start();
