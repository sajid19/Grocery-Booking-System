################################
# Stage 1: install deps + build
################################
FROM node:20-alpine AS builder

WORKDIR /app

RUN apk add --no-cache openssl libc6-compat

COPY package.json package-lock.json* ./
RUN npm install

COPY tsconfig.json ./
COPY prisma ./prisma
COPY src ./src

RUN npx prisma generate
RUN npm run build

RUN npm prune --omit=dev


################################
# Stage 2: lean runtime image
################################
FROM node:20-alpine AS runtime

WORKDIR /app

RUN apk add --no-cache openssl libc6-compat \
  && addgroup -S app && adduser -S app -G app

ENV NODE_ENV=production

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY package.json ./

USER app

EXPOSE 3000


CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]
