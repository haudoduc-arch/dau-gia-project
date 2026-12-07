# Image API; PostgreSQL dùng image chính thức riêng trong docker-compose.yml.
FROM node:24-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
COPY prisma ./prisma
COPY prisma7.config.ts ./prisma7.config.ts
RUN npm ci --include=dev
COPY --chown=node:node . .
RUN npm run check
ENV NODE_ENV=production PORT=5000
USER node
EXPOSE 5000
# Compose local ghi đè lệnh này để chạy migration và chuẩn bị DB trước khi mở API.
CMD ["node", "scripts/start.mjs"]
