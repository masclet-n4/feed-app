# syntax=docker/dockerfile:1

# 1) Compila el frontend Svelte.
FROM oven/bun:1 AS web-build
WORKDIR /app/web
COPY web/package.json web/bun.lock ./
RUN bun install --frozen-lockfile
COPY web/ ./
RUN bun run build

# 2) Imagen final: solo el backend (Bun) y el dist ya compilado.
FROM oven/bun:1-slim
ENV NODE_ENV=production \
    PORT=3100
WORKDIR /app/backend
COPY backend/package.json backend/bun.lock ./
RUN bun install --frozen-lockfile --production
COPY backend/src ./src
COPY --from=web-build /app/web/dist /app/web/dist
USER bun
EXPOSE 3100
# Credenciales y URL de PocketBase se pasan al arrancar (--env-file / -e), nunca dentro de la imagen.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD bun -e "fetch('http://localhost:' + (process.env.PORT || 3100) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["bun", "src/index.ts"]
