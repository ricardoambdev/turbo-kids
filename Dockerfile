# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Estágio 1: compila shared, cliente 3D, telão, painel e servidor
# ---------------------------------------------------------------------------
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/game-client/package.json apps/game-client/
COPY apps/game-server/package.json apps/game-server/
COPY packages/shared/package.json packages/shared/
RUN npm ci --no-audit --no-fund

COPY packages ./packages
COPY apps ./apps
RUN npm run build

# ---------------------------------------------------------------------------
# Estágio 2: runtime enxuto, apenas servidor + arquivos estáticos
# ---------------------------------------------------------------------------
FROM node:22-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    PORT=2567 \
    HOST=0.0.0.0 \
    DATA_DIR=/app/data

COPY package.json package-lock.json ./
COPY apps/game-client/package.json apps/game-client/
COPY apps/game-server/package.json apps/game-server/
COPY packages/shared/package.json packages/shared/
RUN npm ci --omit=dev --workspace @turbo-kids/server --include-workspace-root --no-audit --no-fund \
    && npm cache clean --force

COPY --from=build /app/packages/shared/dist ./packages/shared/dist
COPY --from=build /app/apps/game-server/dist ./apps/game-server/dist
COPY --from=build /app/apps/game-client/dist ./apps/game-client/dist

RUN mkdir -p /app/data

EXPOSE 2567

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -q -O - http://127.0.0.1:2567/api/health || exit 1

CMD ["node", "apps/game-server/dist/index.js"]
