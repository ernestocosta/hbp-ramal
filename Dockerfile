FROM node:20-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

# Variáveis VITE_* são embutidas no bundle em build time.
# Passe-as via docker-compose (build.args) ou --build-arg.
ARG VITE_GLPI_URL

RUN npm run build

FROM node:20-alpine

WORKDIR /app

COPY --from=build /app/package*.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/server.mjs ./server.mjs
COPY --from=build /app/server ./server

ENV PORT=80

EXPOSE 80

CMD ["node", "server.mjs"]
