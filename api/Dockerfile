# Build context MUST be the repository root (`.`), e.g.:
#   docker build -f api/Dockerfile -t deallens-api .

FROM node:22-alpine AS builder
WORKDIR /app

# Copy workspace manifests first for layer caching
COPY package.json ./
COPY shared/package.json ./shared/
COPY api/package.json ./api/
# Create empty web/package.json stub so npm workspaces resolve cleanly without copying web/
RUN mkdir -p web && echo '{"name":"@deallens/web","private":true}' > web/package.json

RUN npm install --workspaces --include-workspace-root=false

COPY shared/tsconfig.json ./shared/
COPY shared/src ./shared/src
COPY api/tsconfig.json ./api/
COPY api/src ./api/src

RUN npm run build --workspace=@deallens/shared && npm run build --workspace=@deallens/api

# Prune dev dependencies for lean runtime image
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080

COPY package.json ./
COPY shared/package.json ./shared/
COPY api/package.json ./api/
RUN mkdir -p web && echo '{"name":"@deallens/web","private":true}' > web/package.json

RUN npm install --omit=dev --workspaces --include-workspace-root=false

COPY --from=builder /app/shared/dist ./shared/dist
COPY --from=builder /app/api/dist ./api/dist

EXPOSE 8080
USER node
CMD ["node", "api/dist/server.js"]
