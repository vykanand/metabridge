# MetaBridge Architecture

## Project Structure

```
apimapper/
├── package.json              # Dependencies and scripts
├── README.md                 # Project documentation
├── ARCHITECTURE.md           # This file
├── .gitignore               # Git ignore rules
├── src/
│   ├── index.js             # Main entry point
│   ├── api/
│   │   └── gateway.js       # Express API Gateway with all endpoints
│   ├── services/
│   │   ├── openapi-parser.js      # Parse OpenAPI JSON/YAML specs
│   │   ├── schema-normalizer.js   # Normalize schemas to standard format
│   │   ├── semantic-mapper.js      # Semantic field matching engine
│   │   ├── canonical-builder.js   # Build canonical models from mappings
│   │   ├── execution-engine.js    # Runtime API execution with retries
│   │   ├── drift-detector.js      # Schema drift detection
│   │   └── ai-suggester.js        # AI-powered fix suggestions
│   └── db/
│       ├── schema.sql        # PostgreSQL schema definition
│       └── client.js         # Database connection pool
└── public/
    ├── index.html           # Frontend UI for mapping
    ├── example-spec-a.json  # Example API A spec
    └── example-spec-b.json  # Example API B spec
```

## Core Services

### 1. OpenAPI Parser Service
- Parses OpenAPI 3.0 JSON/YAML specifications
- Extracts endpoints, schemas, and field definitions
- Normalizes to standard internal format

### 2. Schema Normalization Engine
- Converts parsed schemas to normalized format
- Standardizes field types (integer → number, etc.)
- Builds field index for semantic matching

### 3. Semantic Mapping Engine
- Performs field-to-field matching using:
  - Name similarity (Levenshtein distance)
  - Type compatibility checks
  - Description semantic analysis
- Returns confidence scores (0-1)
- Suggests transformation functions

### 4. Canonical Model Builder
- Creates unified intermediate schema
- Implements A → Canonical → B pattern
- Handles bidirectional transformations
- Applies type transformations

### 5. Execution Runtime Engine
- Executes API calls with retry logic
- Handles authentication (Bearer, Basic, API Key)
- Validates data against schemas
- Returns standardized responses

### 6. Drift Detection Service
- Compares old vs new schemas
- Detects:
  - Added/removed fields
  - Type changes
  - Required field changes
  - Endpoint removal
- Flags breaking changes

### 7. AI Suggestion Engine
- Suggests fixes for broken mappings
- Recommends alternative field matches
- Provides transformation suggestions
- Generates confidence reports

## API Endpoints

### POST /integration/create
Creates integration between two OpenAPI specs
```json
{
  "name": "My Integration",
  "apiASpec": "{...}",
  "apiBSpec": "{...}"
}
```

### POST /integration/map/generate
Auto-generates semantic mappings
```json
{
  "integrationId": "uuid"
}
```

### POST /integration/map/approve
Approves mappings and deploys integration
```json
{
  "integrationId": "uuid",
  "mappings": [...],
  "targetEndpoint": "https://api.example.com",
  "targetConfig": { "method": "POST" }
}
```

### POST /bridge/:integrationId
Executes runtime transformation
```json
{
  "user_id": "123",
  "full_name": "John"
}
```

### GET /integration/:id/drift
Returns schema drift report

### POST /integration/:id/drift/check
Checks drift against updated spec

## Database Schema

### Tables
- `integrations` - Integration metadata
- `schemas` - Stored OpenAPI specs
- `mappings` - Field mapping rules
- `drift_logs` - Drift detection history

## Usage

```bash
npm install
npm start
```

Access UI at: http://localhost:3000

## Design Principles

1. **Never map API-to-API directly** - Always use canonical semantic layer
2. **Modular services** - Each service is independent and reusable
3. **Minimal complexity** - Simple, focused implementations
4. **Dynamic configuration** - Runtime transformations, no code generation
