# Imagem da API. Contexto na raiz do repositório:
# docker build -f apps/api/Dockerfile -t estoque-api .

FROM node:26-slim AS base
# O motor de migrations do Prisma usa o OpenSSL.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app

FROM base AS manifests
ENV CI=true
RUN npm install -g pnpm@12.31.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY packages/contracts/package.json packages/contracts/
COPY packages/config/package.json packages/config/
COPY legacy/api/package.json legacy/api/

FROM manifests AS build
RUN pnpm install --frozen-lockfile --filter "@estoque/api..."
COPY packages/config packages/config
COPY packages/contracts packages/contracts
COPY apps/api apps/api
COPY legacy/api/src/embedded.d.ts legacy/api/src/
RUN pnpm --filter "@estoque/api..." build

FROM manifests AS prod-deps
RUN pnpm install --frozen-lockfile --prod --filter "@estoque/api..."

FROM base AS runtime
ENV NODE_ENV=production \
    EMAIL_PREVIEW_DIR=/tmp/email-previews \
    CHECKPOINT_DISABLE=1
# Id público do repositório cujo workflow de jobs pode chamar a API.
ENV INTERNAL_JOBS_GITHUB_REPOSITORY_ID=1516650071

COPY --from=prod-deps /app ./
COPY --from=build /app/packages/contracts/dist packages/contracts/dist
COPY --from=build /app/apps/api/dist apps/api/dist
COPY apps/api/prisma/schema.prisma apps/api/prisma/
COPY apps/api/prisma/migrations apps/api/prisma/migrations
COPY legacy/api/src legacy/api/src
COPY legacy/api/assets legacy/api/assets

WORKDIR /app/apps/api
USER node
EXPOSE 3001
CMD ["node", "dist/container.js"]
