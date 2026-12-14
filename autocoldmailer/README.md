# AutoColdMailer

A completely free, autonomous local/cloud application to discover research/internship opportunities and send highly personalized cold emails with intelligent rate limiting and follow-ups.

## Architecture

This project is designed to run either:
1. **Locally**: Using Python, FastAPI, and SQLite.
2. **Cloud (Oracle Always Free VM)**: Using Docker, n8n, FastAPI, and PostgreSQL.

## Cloud Deployment (Stage 1)

The system is fully containerized. To deploy on a cloud VM (e.g., Oracle Cloud):

1. Clone or copy this directory to the VM.
2. Copy `.env.example` to `.env` and set your own values. Docker Compose will not start until `POSTGRES_PASSWORD`, `N8N_PASSWORD` and `SECRET_KEY` (at least 32 random characters) are set: nothing has a built-in password.
3. Start PostgreSQL, apply the schema migrations, then bring up the services:

```bash
docker compose up -d --wait postgres
docker compose run --rm api python -m alembic upgrade head
docker compose up -d
```

Run the migration step again when updating an existing deployment. For a standalone API installation, run `python -m alembic upgrade head` from `autocoldmailer` with the same `DATABASE_URL` as the API before starting Uvicorn. An existing database created directly by the ORM without Alembic needs a schema comparison before an Alembic revision can be assigned to it.

Set `DISCOVERY_SCHEDULER_ENABLED=true` in a single API worker to refresh shared public opportunities on a schedule. `DISCOVERY_INTERVAL_HOURS` defaults to `6`. The scheduler runs inside that worker, so keep the option off on additional workers and replicas.

### Services
- **AutoColdMailer API**: http://localhost:8000
- **n8n Orchestrator**: http://localhost:5678
- **PostgreSQL**: localhost:5432

### Access
Every API route needs a session token (`Authorization: Bearer <token>` from `POST /api/v1/auth/login`), except the health probes and the sign-in routes. Each user reaches their own data only. Routes that start paid work are limited per user, and a few are for operator accounts only. The rules are in `docs/SECURITY.md` (section 3) and `docs/COST_CONTROL.md` (section 4).

No real person's profile or resume belongs in this repository. `data/profile.json` is a made-up example; put a real profile in `data/private/` and resumes in `resumes/` (both ignored by git).

## Next Stages
The core API, Database schema, and Docker configs are built. The next steps will involve wiring up n8n workflows to call the API endpoints for discovery, matching, and email generation.
