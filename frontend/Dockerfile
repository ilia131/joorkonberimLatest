FROM node:24-alpine AS base
WORKDIR /app/frontend
ARG API_INTERNAL_URL=http://backend:8000
ENV API_INTERNAL_URL=$API_INTERNAL_URL NEXT_TELEMETRY_DISABLED=1
EXPOSE 3000

FROM base AS development
COPY frontend/package*.json ./
RUN --mount=type=secret,id=build_ca \
    if [ -s /run/secrets/build_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/build_ca; fi; npm ci
COPY frontend/ ./
COPY backend/catalog.json /app/backend/catalog.json
CMD ["npm", "run", "dev"]

FROM base AS production
ARG NEXT_PUBLIC_SITE_INDEXING=0
ENV NEXT_PUBLIC_SITE_INDEXING=$NEXT_PUBLIC_SITE_INDEXING
RUN --mount=type=bind,source=.,target=/source,readonly \
    --mount=type=tmpfs,target=/app/frontend/node_modules,size=805306368 \
    --mount=type=tmpfs,target=/app/frontend/.next-deploy,size=536870912 \
    --mount=type=tmpfs,target=/root/.npm,size=268435456 \
    --mount=type=secret,id=build_ca \
    set -eu; \
    if [ -s /run/secrets/build_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/build_ca; fi; \
    cp -a /source/frontend/. .; \
    mkdir -p /app/backend; \
    cp /source/backend/catalog.json /app/backend/; \
    npm ci; \
    DEPLOY_STANDALONE=1 npm run build; \
    mv .next-deploy/standalone /release; \
    mkdir -p /release/frontend/.next-deploy; \
    cp -a .next-deploy/static /release/frontend/.next-deploy/; \
    cp -a public /release/frontend/; \
    chown -R node:node /release
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
USER node
CMD ["node", "/release/frontend/server.js"]
