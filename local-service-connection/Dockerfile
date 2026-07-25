# Build stage: client (needs devDependencies for esbuild)
FROM node:20-alpine AS client-build
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# Run stage: server + built client
FROM node:20-alpine
WORKDIR /app
COPY server/package*.json ./server/
RUN npm ci --omit=dev --prefix server
COPY server/ ./server/
COPY --from=client-build /app/client/dist ./client/dist
EXPOSE 3000
ENV NODE_ENV=production
CMD ["node", "server/server.js"]
