FROM node:22-slim AS base
WORKDIR /app
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

FROM base AS build
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM base AS deps
RUN pnpm install --prod --frozen-lockfile

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3210
COPY package.json ./
COPY --from=deps /app/node_modules ./node_modules
# dist/client already contains everything from public/.
COPY --from=build /app/dist ./dist
# Running matches and synthesized speech live here; mount a volume to keep them across upgrades.
RUN mkdir .cache && chown node:node .cache
USER node
EXPOSE 3210
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "dist/server/server/index.js"]
