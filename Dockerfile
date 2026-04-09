# =====================
# Build stage
# =====================
FROM node:20-alpine AS builder
ARG DATABASE_URL
# Install devDependencies (TypeScript, etc.) for build even if build args imply production.
ENV DATABASE_URL=${DATABASE_URL}
ENV NODE_ENV=development

WORKDIR /app

RUN apk add --no-cache openssl python3 make g++

COPY package*.json ./
COPY prisma ./prisma

RUN npm install --prefer-offline --no-audit

COPY . .

RUN npx prisma generate
RUN npm run build


# =====================
# Production stage
# =====================
FROM node:20-alpine
ARG DATABASE_URL
ENV DATABASE_URL=${DATABASE_URL}

WORKDIR /app

RUN apk add --no-cache openssl

COPY package*.json ./
COPY prisma ./prisma
COPY docker-entrypoint.sh ./
RUN chmod +x docker-entrypoint.sh

COPY --from=builder /app/dist ./dist
# i18n JSON is loaded at runtime from dist/../i18n → dist/i18n (see I18nModule). Nest copies assets,
# but mirroring learning-go-v2 keeps translations present if asset output ever changes.
COPY --from=builder /app/src/i18n ./dist/i18n
COPY --from=builder /app/node_modules ./node_modules

RUN mkdir -p uploads temp \
 && chmod -R 755 uploads temp

EXPOSE 3000

ENTRYPOINT ["./docker-entrypoint.sh"]
