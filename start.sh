#!/bin/bash

echo "🧹 Cleaning up previous Docker instances..."
docker-compose down -v

echo "🔨 Building fresh Docker images..."
docker-compose build

echo "🚀 Starting MetaBridge..."
docker-compose up -d

echo ""
echo "✅ MetaBridge is starting..."
echo "📡 UI: http://localhost:3000"
echo "🗄️  Database: localhost:5432"
echo ""
echo "View logs with: docker-compose logs -f"
