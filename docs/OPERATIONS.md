# TAYO Operations, Deployment & Runbook

**Document Version:** 1.0.0  
**Target Environment:** Containerized Multi-Tenant SaaS (Docker / Cloud VM)  

---

## 1. Local & Production Deployment via Docker

### 1.1 Start Core Services
```bash
# From autocoldmailer/ directory
docker compose build
docker compose up -d
```

### 1.2 Verify Running Services
```bash
docker compose ps
```
Services:
- `postgres`: PostgreSQL 15 on port `5432`
- `api`: FastAPI TAYO Engine on port `8000`
- `n8n`: Workflow Orchestrator on port `5678`

### 1.3 Smoke Test Endpoints
```bash
curl http://localhost:8000/api/v1/health
curl http://localhost:8000/api/v1/agents/status
curl http://localhost:8000/api/v1/usage/status
```

---

## 2. Database Migrations Runbook

### 2.1 Apply Migrations
```bash
alembic upgrade head
```

### 2.2 Rollback Migration
```bash
alembic downgrade -1
```

### 2.3 Generate New Migration
```bash
alembic revision --autogenerate -m "describe_schema_change"
```

---

## 3. Backup & Disaster Recovery

### 3.1 PostgreSQL Backup
```bash
docker compose exec postgres pg_dump -U tayo tayo_core > tayo_backup_$(date +%F).sql
```

### 3.2 Restore from Backup
```bash
cat tayo_backup_2026-10-04.sql | docker compose exec -T postgres psql -U tayo -d tayo_core
```

---

## 4. Emergency Procedures

### Emergency AI Circuit Breaker (Kill Switch)
If an unexpected agent loop or runaway inference is detected:
1. In `.env`: set `AI_KILL_SWITCH=true`
2. Run `docker compose restart api`
All downstream model invocations will immediately halt with `KillSwitchActiveError`.
