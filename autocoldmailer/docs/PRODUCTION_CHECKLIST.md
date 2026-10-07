# Production Deployment Checklist

Before claiming the Oracle deployment is complete, verify the following:

## Infrastructure
- [ ] VM is provisioned using Always Free tier (Ampere A1 or AMD Micro).
- [ ] No billing-enabled resources are accidentally turned on.
- [ ] Security group allows SSH and external web traffic (if using a reverse proxy) but blocks raw PostgreSQL/n8n ports.

## Docker & Compose
- [ ] `docker` and `docker compose` are installed.
- [ ] `docker-compose.yml` uses `restart: unless-stopped`.
- [ ] `docker-compose.yml` has `healthcheck` defined for all services.
- [ ] `docker-compose.yml` has resource limits configured.
- [ ] Docker volumes are used for `postgres_data` and `n8n_data`.

## Security
- [ ] No hardcoded passwords, API keys, or tokens in source code.
- [ ] `.env` file is created on the server and populated with strong secrets.
- [ ] `.gitignore` is present and ignores `.env` and database files.
- [ ] n8n is using Basic Auth (configured via environment variables).

## System Resilience
- [ ] Simulated crash (e.g. `docker kill autocoldmailer-api-1`) successfully auto-restarts.
- [ ] API successfully waits for PostgreSQL to be healthy before starting.
- [ ] Simulated reboot of the VM successfully starts all containers on boot.
- [ ] Data persists after running `docker compose down` and `docker compose up -d`.

## Health Checks
- [ ] `scripts/deploy_check.sh` runs and passes all 8 checks.
- [ ] `GET /health` endpoint returns `{"status": "healthy", "database": "connected"}`.
