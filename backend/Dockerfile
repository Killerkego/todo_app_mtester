# A függőségek tiszta JavaScript csomagok, ezért a build gép saját architektúráján telepítjük őket
# (gyors, nincs QEMU-emuláció), és csak a kész node_modules kerül a cél (pl. arm64) image-be.
FROM --platform=$BUILDPLATFORM node:24-alpine AS deps
WORKDIR /app
RUN corepack enable
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile --production

FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "src/server.js"]
