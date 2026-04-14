import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import { fileURLToPath } from 'url';
import openApiParser from '../services/openapi-parser.js';
import schemaNormalizer from '../services/schema-normalizer.js';
import semanticMapper from '../services/semantic-mapper.js';
import canonicalBuilder from '../services/canonical-builder.js';
import executionEngine from '../services/execution-engine.js';
import driftDetector from '../services/drift-detector.js';
import aiSuggester from '../services/ai-suggester.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, '../../public')));

// In-memory storage (replace with database in production)
const integrations = new Map();
const schemas = new Map();

/**
 * POST /integration/create
 * Creates integration between 2 APIs
 */
app.post('/integration/create', async (req, res) => {
  try {
    const { apiASpec, apiBSpec, name } = req.body;

    // Parse both APIs
    const parsedA = openApiParser.parse(apiASpec, apiASpec.startsWith('{') ? 'json' : 'yaml');
    const parsedB = openApiParser.parse(apiBSpec, apiBSpec.startsWith('{') ? 'json' : 'yaml');

    // Normalize schemas
    const normalizedA = schemaNormalizer.normalize(parsedA);
    const normalizedB = schemaNormalizer.normalize(parsedB);

    // Store schemas
    schemas.set(normalizedA.apiId, { schema: normalizedA, raw: apiASpec });
    schemas.set(normalizedB.apiId, { schema: normalizedB, raw: apiBSpec });

    // Create integration
    const integrationId = uuidv4();
    integrations.set(integrationId, {
      id: integrationId,
      name: name || 'Unnamed Integration',
      apiA: normalizedA.apiId,
      apiB: normalizedB.apiId,
      status: 'created',
      createdAt: new Date().toISOString()
    });

    res.json({
      success: true,
      integrationId,
      apiA: normalizedA.apiId,
      apiB: normalizedB.apiId
    });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * POST /integration/map/generate
 * Auto-generates mappings between two APIs
 */
app.post('/integration/map/generate', (req, res) => {
  try {
    const { integrationId } = req.body;
    const integration = integrations.get(integrationId);

    if (!integration) {
      return res.status(404).json({ success: false, error: 'Integration not found' });
    }

    const schemaA = schemas.get(integration.apiA)?.schema;
    const schemaB = schemas.get(integration.apiB)?.schema;

    if (!schemaA || !schemaB) {
      return res.status(404).json({ success: false, error: 'Schemas not found' });
    }

    // Generate semantic mappings
    const mappings = semanticMapper.generateMappings(schemaA, schemaB);

    // Build canonical model
    const canonicalSchema = canonicalBuilder.buildCanonical(mappings, schemaA, schemaB);

    // Update integration
    integration.mappings = mappings;
    integration.canonicalSchema = canonicalSchema;
    integration.status = 'mappings_generated';

    res.json({
      success: true,
      mappings,
      canonicalSchema,
      confidenceReport: aiSuggester.generateConfidenceReport(mappings)
    });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * POST /integration/map/approve
 * User approves or modifies mappings
 */
app.post('/integration/map/approve', (req, res) => {
  try {
    const { integrationId, mappings, targetEndpoint, targetConfig } = req.body;
    const integration = integrations.get(integrationId);

    if (!integration) {
      return res.status(404).json({ success: false, error: 'Integration not found' });
    }

    // Rebuild canonical with approved mappings
    const schemaA = schemas.get(integration.apiA)?.schema;
    const schemaB = schemas.get(integration.apiB)?.schema;

    const canonicalSchema = canonicalBuilder.buildCanonical(mappings, schemaA, schemaB);

    // Update integration
    integration.mappings = mappings;
    integration.canonicalSchema = canonicalSchema;
    integration.targetEndpoint = targetEndpoint;
    integration.targetConfig = targetConfig;
    integration.status = 'active';

    res.json({
      success: true,
      message: 'Integration approved and deployed',
      bridgeEndpoint: `/bridge/${integrationId}`
    });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * POST /bridge/:integrationId
 * Executes runtime transformation
 */
app.post('/bridge/:integrationId', async (req, res) => {
  try {
    const integrationId = req.params.integrationId;
    const integration = integrations.get(integrationId);

    if (!integration) {
      return res.status(404).json({ success: false, error: 'Integration not found' });
    }

    if (integration.status !== 'active') {
      return res.status(400).json({ 
        success: false, 
        error: 'Integration is not active. Please approve mappings first.' 
      });
    }

    // Execute transformation pipeline
    const result = await executionEngine.execute(
      integration,
      req.body,
      canonicalBuilder
    );

    if (result.success) {
      res.json(result);
    } else {
      res.status(500).json(result);
    }
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /integration/:id/drift
 * Returns schema drift detection results
 */
app.get('/integration/:id/drift', (req, res) => {
  try {
    const integrationId = req.params.id;
    const integration = integrations.get(integrationId);

    if (!integration) {
      return res.status(404).json({ success: false, error: 'Integration not found' });
    }

    const schemaA = schemas.get(integration.apiA)?.schema;
    const schemaB = schemas.get(integration.apiB)?.schema;

    // In production, would fetch current specs and compare
    // For now, return empty drift report
    const driftResult = driftDetector.detectDrift(schemaA, schemaB);
    const report = driftDetector.generateReport(driftResult);

    res.json({
      success: true,
      report
    });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * POST /integration/:id/drift/check
 * Check for drift by providing updated spec
 */
app.post('/integration/:id/drift/check', (req, res) => {
  try {
    const integrationId = req.params.id;
    const { updatedApiSpec, apiType } = req.body;
    const integration = integrations.get(integrationId);

    if (!integration) {
      return res.status(404).json({ success: false, error: 'Integration not found' });
    }

    const apiId = apiType === 'A' ? integration.apiA : integration.apiB;
    const oldSchema = schemas.get(apiId)?.schema;

    // Parse updated spec
    const parsedUpdated = openApiParser.parse(
      updatedApiSpec, 
      updatedApiSpec.startsWith('{') ? 'json' : 'yaml'
    );
    const newSchema = schemaNormalizer.normalize(parsedUpdated);

    // Detect drift
    const driftResult = driftDetector.detectDrift(oldSchema, newSchema);
    const report = driftDetector.generateReport(driftResult);

    // Generate suggestions if drift detected
    const suggestions = report.severity === 'critical' 
      ? aiSuggester.suggestFixes(driftResult, integration.mappings)
      : [];

    res.json({
      success: true,
      report,
      suggestions
    });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * GET /integration/:id
 * Get integration details
 */
app.get('/integration/:id', (req, res) => {
  const integration = integrations.get(req.params.id);
  if (!integration) {
    return res.status(404).json({ success: false, error: 'Integration not found' });
  }
  res.json({ success: true, integration });
});

/**
 * GET /integrations
 * List all integrations
 */
app.get('/integrations', (req, res) => {
  const allIntegrations = Array.from(integrations.values());
  res.json({ success: true, integrations: allIntegrations });
});

/**
 * Health check
 */
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

export default app;
