# syntax=docker/dockerfile:1

# ─── 1. dependências ─────────────────────────────────────────────────────────
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ─── 2. build ────────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# O build baixa as fontes do Google uma única vez e as embute no bundle.
ENV BUILD_STANDALONE=1
# O caminho precisa estar presente no build: o Next embute o basePath nos
# assets e nas rotas, não dá para decidir isso só em tempo de execução.
# Vazio = app na raiz do domínio (uso com subdomínio próprio).
# Para publicar dentro de um site existente, passe --build-arg APP_BASE_PATH=/appcliente.
ARG APP_BASE_PATH=
ENV APP_BASE_PATH=$APP_BASE_PATH
RUN npm run build

# ─── 3. runtime ──────────────────────────────────────────────────────────────
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Não roda como root.
RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -u 1001

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/acesso').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
