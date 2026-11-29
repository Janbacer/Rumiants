# Convivència en Joc: una sola imatge amb la web compilada i el servidor (API + web).
# Pensada per a Vultr (o qualsevol servidor amb Docker). Vegeu DESPLEGAMENT.md.
FROM node:22-slim
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/engine/package.json packages/engine/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN npm ci

COPY . .
# El token de Mapbox és públic i s'inclou a la web en compilar-la.
ARG MAPBOX_TOKEN=""
ENV MAPBOX_TOKEN=$MAPBOX_TOKEN
# Auth0 també es compila dins la web (opcional: si són buides, no surt el botó).
ARG VITE_AUTH0_DOMAIN=""
ARG VITE_AUTH0_CLIENT_ID=""
ENV VITE_AUTH0_DOMAIN=$VITE_AUTH0_DOMAIN VITE_AUTH0_CLIENT_ID=$VITE_AUTH0_CLIENT_ID
RUN npm run build

ENV NODE_ENV=production PORT=8787
EXPOSE 8787
WORKDIR /app/apps/server
CMD ["npx", "tsx", "src/index.ts"]
