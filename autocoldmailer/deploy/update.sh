#!/bin/bash
set -e

echo "Updating AutoColdMailer containers..."
docker compose pull
docker compose build
docker compose up -d
echo "Update completed."
