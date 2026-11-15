# syntax=docker/dockerfile:1.7
# Web (Next.js standalone) — contexto do build = raiz do monorepo:
#   docker build -f apps/web/Dockerfile --build-arg NEXT_PUBLIC_API_URL=http://localhost:4000 .
# As variáveis NEXT_PUBLIC_* são embutidas no bundle no momento do build.

ARG NODE_VERSION=22-alpine

# ---------------------------------------------------------------- base (pnpm)
FROM node:${NODE_VERSION} AS base
RUN apk add --no-cache libc6-compat \
  && npm install -g corepack@latest \
  && corepack enable
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    NEXT_TELEMETRY_DISABLED=1
WORKDIR /repo

# ---------------------------------------------------------------- dependências
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json packages/shared/
COPY apps/web/package.json apps/web/
# só o web e o que ele usa do workspace (@cardapio/shared)
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    corepack prepare --activate \
  && pnpm install --frozen-lockfile --filter "@cardapio/web..."

# ---------------------------------------------------------------- build
FROM deps AS build
ARG NEXT_PUBLIC_API_URL=http://localhost:4000
ARG NEXT_PUBLIC_DEMO_MODE=false
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL} \
    NEXT_PUBLIC_DEMO_MODE=${NEXT_PUBLIC_DEMO_MODE}
COPY packages/shared packages/shared
COPY apps/web apps/web
RUN mkdir -p apps/web/public \
  && pnpm --filter @cardapio/shared build \
  && pnpm --filter @cardapio/web build

# ---------------------------------------------------------------- runtime
FROM node:${NODE_VERSION} AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
# server.js standalone (com o node_modules mínimo rastreado a partir da raiz do monorepo)
COPY --from=build --chown=node:node /repo/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=node:node /repo/apps/web/public ./apps/web/public
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD wget -qO- http://127.0.0.1:3000/ >/dev/null || exit 1
CMD ["node", "apps/web/server.js"]
