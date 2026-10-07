#!/bin/bash
echo "API Health:"
curl -s http://localhost:8000/health
echo -e "\n\nn8n Health:"
curl -s -o /dev/null -w "HTTP %{http_code}\n" http://localhost:5678/healthz
