# API do Cardápio Pro — build a partir da RAIZ do monorepo:
#   docker build -f apps/api/Dockerfile .
FROM node:22-alpine AS base
RUN apk add --no-cache openssl libc6-compat tzdata
RUN npm install -g pnpm@12.11.2
ENV TZ=America/Sao_Paulo \
    CI=true
WORKDIR /repo

# ---------- dependências + build ----------
FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
# os postinstall do Prisma são dispensáveis: o `prisma generate` abaixo baixa as engines
RUN pnpm install --frozen-lockfile --filter "@cardapio/api..." --config.strict-dep-builds=false
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter @cardapio/shared build
WORKDIR /repo/apps/api
# engines do Prisma para musl (binaryTargets do schema inclui linux-musl-openssl-3.0.x)
RUN ./node_modules/.bin/prisma generate && ./node_modules/.bin/nest build

# ---------- runtime ----------
FROM base AS runtime
ENV NODE_ENV=production \
    PORT=4000
WORKDIR /repo
COPY --from=build /repo /repo
WORKDIR /repo/apps/api
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=5s --start-period=60s --retries=30 \
  CMD wget -qO- http://127.0.0.1:4000/health || exit 1
CMD ["sh", "-c", "./node_modules/.bin/prisma migrate deploy && node dist/seed-if-empty.js && node dist/main.js"]
