FROM node:24-trixie-slim

ENV NODE_ENV=production
WORKDIR /app

COPY backend/package.json backend/package-lock.json ./
RUN npm ci --no-audit --no-fund \
    && npm cache clean --force

COPY backend/src ./src

RUN mkdir -p /app/data \
    && chown -R node:node /app

USER node
EXPOSE 3000

CMD ["sh", "-c", "npm run seed && npm start"]
