#!/bin/bash
set -e

BACKUP_DIR="./backups"
DATE=$(date +%Y%m%d_%H%M%S)

mkdir -p $BACKUP_DIR

echo "Backing up PostgreSQL database..."
docker exec autocoldmailer-postgres-1 pg_dump -U autocoldmailer autocoldmailer > "$BACKUP_DIR/db_backup_$DATE.sql"

echo "Backing up n8n data..."
tar -czvf "$BACKUP_DIR/n8n_backup_$DATE.tar.gz" -C /var/lib/docker/volumes/autocoldmailer_n8n_data/_data . 2>/dev/null || echo "Needs sudo to backup n8n volume files directly."

echo "Backup completed in $BACKUP_DIR"
