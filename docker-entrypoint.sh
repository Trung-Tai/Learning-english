#!/bin/sh
set -e

echo "========================================"
echo "Starting Learning English application"
echo "========================================"

# Check Prisma CLI
PRISMA_CLI="./node_modules/prisma/build/index.js"

if [ ! -f "$PRISMA_CLI" ]; then
    echo "ERROR: Prisma CLI not found at $PRISMA_CLI"
    exit 1
fi

echo "Prisma CLI found."

# Apply Prisma schema to PostgreSQL
echo "Applying Prisma schema to PostgreSQL..."

node "$PRISMA_CLI" db push --skip-generate

if [ $? -ne 0 ]; then
    echo "ERROR: Failed to apply Prisma schema."
    exit 1
fi

echo "Prisma schema applied successfully."

# Start Next.js standalone server
echo "Starting Next.js standalone server..."

if [ ! -f "./server.js" ]; then
    echo "ERROR: Next.js server.js not found."
    exit 1
fi

exec node server.js
