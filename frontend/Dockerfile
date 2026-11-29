# Step 1: build – a statikus fájlok architektúrafüggetlenek, ezért a build gép natív platformján készülnek.
FROM --platform=$BUILDPLATFORM node:24-alpine AS builder
WORKDIR /app
RUN corepack enable
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile

COPY . .
RUN yarn run build

# Step 2: host – a cél platform (pl. linux/arm64) Nginx image-e, csak fájlmásolással.
FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
