#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

PORT="${PORT:-2567}"
ADMIN_PASSWORD="${ADMIN_PASSWORD:-professor123}"
export PORT ADMIN_PASSWORD
export HOST="${HOST:-0.0.0.0}"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js não encontrado. Instale o Node.js 20 ou superior."
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "Instalando dependências..."
  npm install
fi

if [ ! -f apps/game-client/dist/index.html ]; then
  echo "Compilando o jogo..."
  npm run build
fi

echo ""
echo "Iniciando TURBO KIDS na porta ${PORT}..."
echo "Painel do professor: http://localhost:${PORT}/admin"
echo ""
npm start
