# Oracle Cloud Deployment Guide

This guide provides exact step-by-step instructions for deploying AutoColdMailer to an Oracle Cloud Always Free VM.

## 1. VM Configuration
- **Instance Type**: Ampere A1 Compute (ARM64) or AMD Micro (x86_64). Both are Always Free.
- **OS**: Ubuntu 22.04 LTS.
- **Resources**: Up to 2 OCPUs and 12 GB RAM (for Ampere A1).
- **Network**: Ensure you assign a public IP address.

## 2. Security Group / Firewall Rules (Oracle Console)
Before starting the VM, update the Virtual Cloud Network (VCN) security list to allow inbound traffic:
- **Port 22 (TCP)**: For SSH access.
- **Port 80/443 (TCP)**: For HTTP/HTTPS traffic (if setting up a reverse proxy).
- Do **NOT** expose ports `5432` (PostgreSQL) or `8000`/`5678` directly to the internet unless you have explicit IP whitelisting or use a reverse proxy like Nginx/Caddy.

## 3. Server Setup
SSH into your VM:
```bash
ssh ubuntu@<your_vm_ip>
```
Clone or transfer the repository, then run the setup script:
```bash
chmod +x deploy/setup-server.sh
./deploy/setup-server.sh
```

## 4. Environment Variables
Copy the `.env.example` to `.env` and fill in the secrets:
```bash
cp .env.example .env
nano .env
```
> [!CAUTION]
> Ensure you replace `replace_with_secure_postgres_password`, `replace_with_secure_n8n_password`, and other placeholders with strong, random passwords. DO NOT commit this `.env` file to version control.

## 5. Startup
Start the entire stack using Docker Compose:
```bash
docker compose up -d
```

## 6. Verification
Run the automated smoke test script to verify all services are healthy:
```bash
chmod +x scripts/deploy_check.sh
./scripts/deploy_check.sh
```

## 7. Next Steps (Reverse Proxy)
To securely access the API and n8n dashboards over the internet, set up a reverse proxy (like Caddy or Nginx) with Let's Encrypt SSL, and point it to `localhost:8000` (API) and `localhost:5678` (n8n).
