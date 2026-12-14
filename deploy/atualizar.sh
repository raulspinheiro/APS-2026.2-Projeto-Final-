#!/usr/bin/env bash
# APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.
# Compila, aplica as migrações e reinicia o F-PluvIA. Rode depois de qualquer mudança no código ou no .env.
set -euo pipefail
PASTA="$(cd "$(dirname "$0")/.." && pwd)"
cd "$PASTA"
set -a; . ./.env; set +a
npm ci --no-audit --no-fund || npm install --no-audit --no-fund
npm run build          # vite build + migrações no Postgres do .env
sudo systemctl restart fpluvia
sleep 3
systemctl --no-pager --lines=5 status fpluvia || true
