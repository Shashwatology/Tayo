# AutoColdMailer

A completely free, autonomous local/cloud application to discover research/internship opportunities and send highly personalized cold emails with intelligent rate limiting and follow-ups.

## Architecture

This project is designed to run either:
1. **Locally**: Using Python, FastAPI, and SQLite.
2. **Cloud (Oracle Always Free VM)**: Using Docker, n8n, FastAPI, and PostgreSQL.

## Cloud Deployment (Stage 1)

The system is fully containerized. To deploy on a cloud VM (e.g., Oracle Cloud):

1. Clone or copy this directory to the VM.
2. Create a `.env` file with `POSTGRES_PASSWORD=your_secure_password`.
3. Run the following command to start the Postgres database, n8n orchestrator, and the AutoColdMailer API:

```bash
docker-compose up -d
```

### Services
- **AutoColdMailer API**: http://localhost:8000
- **n8n Orchestrator**: http://localhost:5678
- **PostgreSQL**: localhost:5432

## Next Stages
The core API, Database schema, and Docker configs are built. The next steps will involve wiring up n8n workflows to call the API endpoints for discovery, matching, and email generation.
