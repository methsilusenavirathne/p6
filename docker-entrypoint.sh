#!/bin/sh
set -e

mkdir -p /data/uploads/diagrams

echo "Syncing SQLite schema at $DATABASE_URL..."
npx prisma db push --skip-generate

echo "Starting Physics Paper Studio on port ${PORT:-3000}..."
exec node server.js
