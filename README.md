# MetaBridge

Universal API integration system with semantic field mapping, real-time translation, and self-healing.

## Architecture

A → Canonical Model → B (semantic layer)

## Components

- OpenAPI Parser Service
- Schema Normalization Engine
- Semantic Mapping Engine
- Canonical Model Builder
- Execution Runtime Engine
- Drift Detection Service
- AI Suggestion Engine

## Usage

### Local Development (In-Memory)

```bash
npm install
npm start
```

Access UI at: http://localhost:3000

### Docker (Recommended)

```bash
docker-compose up -d
```

Access UI at: http://localhost:3000

The Docker stack includes:
- **MetaBridge API** - Node.js application on port 3000
- **PostgreSQL 15** - Database for persistent storage on port 5432

### Docker Commands

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop all services
docker-compose down

# Stop and remove volumes (deletes data)
docker-compose down -v

# Restart services
docker-compose restart
```

## API Endpoints

- POST /integration/create
- POST /integration/map/generate
- POST /integration/map/approve
- POST /bridge/:integrationId
- GET /integration/:id/drift
