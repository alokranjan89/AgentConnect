FROM node:22-bookworm AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY prisma ./prisma
COPY prisma.config.ts tsconfig.json ./
RUN DATABASE_URL=postgresql://localhost/build ./node_modules/.bin/prisma generate
COPY src ./src
RUN npm run build

FROM build AS migrate
USER node
CMD ["./node_modules/.bin/prisma","migrate","deploy"]

FROM build AS dependencies
RUN npm prune --omit=dev --ignore-scripts

FROM node:22-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
ENV NODE_ENV=production
USER node
EXPOSE 5000
CMD ["node","dist/server.js"]
