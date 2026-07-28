# nest-api-base

A **NestJS starter API** you can clone and extend: authentication (JWT + refresh blacklist), users, ACL stub, file uploads, PostgreSQL via Prisma, structured logging, i18n, rate limiting, Swagger, Terminus health, XLSX export helpers, and Docker Compose for Postgres and Redis. It is meant as a **foundation**—add your own domains on top.

## What is included

| Area | Details |
|------|---------|
| **Auth** | Global `JwtAuthGuard` + `@Public()`, opaque refresh tokens in DB, optional access-token blacklist (`INSTANT_SESSION_REVOKE`), `OptionalJwtAuthGuard`, logout / logout-all. |
| **ACL** | Thin stub: `PermissionGuard` + `@RequirePermission(action, resource)` with seeded ADMIN grants (`USERS`, `SYSTEM_LOGS`, …). |
| **Users / Files** | Profile routes and admin user list; multipart uploads. |
| **Data** | Prisma ORM, migrations, seed (roles + ACL + default admin). |
| **Cross-cutting** | Hardened Winston + CLS request IDs, Prisma-aware exception filter, logging interceptor, Throttler, `nestjs-i18n`, env validation at boot, boolean-query helper, email/phone/query-filter utils, `ExportModule` (exceljs). |
| **HTTP** | Global prefix `api`; CORS from `CORS_ORIGINS` + localhost; optional Swagger Basic Auth. |
| **Health / Docs** | Terminus `/health` (DB + heap); OpenAPI at `/docs`. |

## Prerequisites

- **Node.js** 20+ recommended (Dockerfile uses Node 20).
- **PostgreSQL** reachable from your machine (local install or Docker).
- **npm** (or your preferred package manager).

## Quick start (local development)

### 1. Install dependencies

```bash
npm install
```

### 2. Environment variables

```bash
# Windows (PowerShell): copy ENV_EXAMPLE.txt .env
# macOS/Linux:
cp ENV_EXAMPLE.txt .env
```

Required at boot (validated):

- **`DATABASE_URL`** — PostgreSQL connection string  
- **`JWT_SECRET`** — strong secret for signing tokens

Useful auth toggles: `INSTANT_SESSION_REVOKE`, `SINGLE_DEVICE_LOGIN`, `REFRESH_TOKEN_EXPIRY_DAYS`.  
Optional: `SWAGGER_USER` / `SWAGGER_PASSWORD` to lock `/docs`.

### 3. Database schema and seed

```bash
npx prisma migrate dev
npm run prisma:seed
```

Seed creates `USER` / `ADMIN` roles, ACL catalog, ADMIN grants, and:

- **Email:** `admin@example.com`  
- **Password:** `Admin123!`

### 4. Run the API

```bash
npm run start:dev
```

Listens on **`PORT`** from `.env` (default **3000**).

## Useful URLs (default port 3000)

| URL | Purpose |
|-----|---------|
| `http://localhost:3000/health` | Terminus health (DB + memory). |
| `http://localhost:3000/api` | Public Hello World. |
| `http://localhost:3000/docs` | Swagger UI. |
| `http://localhost:3000/api/auth/...` | Auth endpoints. |
| `http://localhost:3000/uploads/...` | Static uploads. |

Client apps should call routes under **`/api/...`**, except `health` and `docs`.

## Auth notes

- All routes require JWT unless marked `@Public()`.
- Refresh tokens are **opaque** (stored hashed). On refresh they rotate; reuse of a revoked token revokes all sessions (theft detection).
- With `INSTANT_SESSION_REVOKE=true`, logout blacklists the access JWT until expiry.
- Hybrid guest+auth routes: `@Public()` + `@UseGuards(OptionalJwtAuthGuard)`.

## Docker Compose

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d postgres redis
```

Full stack:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

Redis is in Compose as a placeholder — not consumed by app code yet.

## npm scripts

| Script | Description |
|--------|-------------|
| `npm run start:dev` | Watch mode. |
| `npm run build` | Compile to `dist/`. |
| `npm run start:prod` | `prisma generate` + run `main.js`. |
| `npm run prisma:migrate` / `prisma:seed` / `prisma:generate` | DB tooling. |

## Project layout (high level)

```
src/
  auth/             # JWT auth, TokenService, guards
  access-control/   # PermissionGuard ACL stub
  users/ files/     # Feature modules
  health/           # Terminus
  config/           # Env validation
  common/           # Logging, filters, utils, export, swagger helpers
  prisma/
prisma/
  schema.prisma
  migrations/
  seed.ts
```

## Using this as a base

1. Rebrand package / Swagger title.  
2. Harden secrets; never commit `.env`.  
3. Extend Prisma + modules under `src/`.  
4. Grow ACL resources in seed / `AccessResource`.  
5. Import `ExportModule` where you need XLSX admin exports.

See **`ENV_EXAMPLE.txt`** for all variables.

## License

`UNLICENSED` (private—change in `package.json` if you open-source it).
