#!/bin/sh
set -e

echo "Syncing Prisma schema to database..."
npx prisma db push --skip-generate

echo "Seeding initial GrievanceHub data..."
node prisma/seed.js

echo "Starting GrievanceHub API server..."
exec node src/server.js

