# syntax=docker/dockerfile:1

FROM node:22-slim AS builder
WORKDIR /app

COPY package.json ./
RUN npm install --no-audit --no-fund

COPY . .
RUN NODE_ENV=production npm run build

FROM node:22-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force

COPY --from=builder /app/server.ts ./server.ts
COPY --from=builder /app/dist ./dist
RUN chown -R node:node /app

USER node
EXPOSE 8080

CMD ["node", "server.ts"]
