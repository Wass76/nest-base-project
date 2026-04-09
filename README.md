# nest-api-base

A **NestJS starter API** you can clone and extend: authentication, users, file uploads, PostgreSQL via Prisma, structured logging, i18n validation messages, rate limiting, Swagger, and Docker Compose for Postgres and Redis. It is meant as a **foundation**—add your own domains, policies, and integrations on top.

## What is included

| Area | Details |
|------|---------|
| **Auth** | JWT access tokens, refresh flow, Passport, bcrypt passwords, role-based access (e.g. `USER`, `ADMIN`). |
| **Users** | User CRUD patterns and admin user routes. |
| **Files** | Upload handling with configurable disk path and public URL base. |
| **Data** | Prisma ORM, migrations under `prisma/migrations`, seed script for roles + default admin. |
| **Cross-cutting** | Winston logging, global exception filter, request logging interceptor, Throttler (env-tunable), `nestjs-i18n` with query `?language=` resolver. |
| **HTTP** | Global prefix `api` for most routes; CORS from `CORS_ORIGINS` plus any `http(s)://localhost:*` origin. |
| **Docs** | OpenAPI UI at `/docs` (JSON/YAML also exposed). |

## Prerequisites

- **Node.js** 20+ recommended (Dockerfile uses Node 20; local Node 22 is fine if dependencies install cleanly).
- **PostgreSQL** reachable from your machine (local install or Docker).
- **npm** (or use your preferred package manager consistently).

## Quick start (local development)

### 1. Install dependencies

```bash
npm install
```

### 2. Environment variables

Copy the example file and edit values (especially database and JWT secret):

```bash
# Windows (PowerShell): copy ENV_EXAMPLE.txt .env
# macOS/Linux:
cp ENV_EXAMPLE.txt .env
```

Minimum to run the API:

- **`DATABASE_URL`** — PostgreSQL connection string. Must match the real user, password, host, port, and database name. Example shape:  
  `postgresql://postgres:YOUR_PASSWORD@localhost:5432/api_base?schema=public`
- **`JWT_SECRET`** — strong secret for signing tokens.

`POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB` align with Docker Compose; when you run Nest **on the host** against Postgres in Docker, use `localhost` in `DATABASE_URL` and publish port `5432` (see Docker section below).

If Prisma reports **P1000 (authentication failed)**, the password in `DATABASE_URL` does not match your PostgreSQL instance—fix credentials, not application code.

### 3. Database schema and seed

```bash
npx prisma migrate dev
npm run prisma:seed
```

The seed creates `USER` and `ADMIN` roles and a default admin account (change in production):

- **Email:** `admin@example.com`  
- **Password:** `Admin123!`

### 4. Run the API

```bash
npm run start:dev
```

The app listens on **`PORT`** from `.env` (default **3000**).

## Useful URLs (default port 3000)

| URL | Purpose |
|-----|---------|
| `http://localhost:3000/health` | Liveness-style check (no `/api` prefix). |
| `http://localhost:3000/api` | Simple “Hello World” root of the API prefix. |
| `http://localhost:3000/docs` | Swagger UI (`/docs-json`, `/docs-yaml` for raw OpenAPI). |
| `http://localhost:3000/api/auth/...` | Auth endpoints (see Swagger). |
| `http://localhost:3000/uploads/...` | Static files from `UPLOAD_DIR` when served by the app. |

Client apps should call routes under **`/api/...`** (e.g. `POST /api/auth/login`), except `health` and `docs` as above.

## Docker Compose

The repo ships Compose files for Postgres and Redis. The **base** file does not publish DB ports to the host; the **dev override** exposes Postgres and Redis for local tools and for Nest running on your machine.

**Postgres + Redis with host ports (typical for local Nest + Prisma Studio):**

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d postgres redis
```

Then set `.env` so `DATABASE_URL` uses `localhost:5432` and the same `POSTGRES_PASSWORD` as in `.env`.

**Full stack in containers** (app built from `Dockerfile`):

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

Inside Compose, the app uses the hostname `postgres` in `DATABASE_URL`, not `localhost`. See comments in `docker-compose.yml` for production vs dev notes.

> **Note:** If you change `POSTGRES_PASSWORD` after Postgres already created its data volume, the old password remains until you recreate the volume (destructive). Align `DATABASE_URL` with the password Postgres was actually initialized with.

## npm scripts

| Script | Description |
|--------|-------------|
| `npm run start:dev` | Watch mode for development. |
| `npm run build` | Compile to `dist/`. |
| `npm run start:prod` | `prisma generate` + run compiled `main.js` (production-style). |
| `npm run test` / `test:e2e` | Unit and e2e tests. |
| `npm run lint` | ESLint. |
| `npm run prisma:migrate` | `prisma migrate dev` (interactive dev migrations). |
| `npm run prisma:generate` | Regenerate Prisma Client. |
| `npm run prisma:studio` | Prisma Studio (DB GUI). |
| `npm run prisma:seed` | Run `prisma/seed.ts`. |

For a clean deploy against an existing database, use `npx prisma migrate deploy` instead of `migrate dev`.

## Project layout (high level)

```
src/
  auth/          # Authentication module
  users/         # Users and admin user routes
  files/         # File upload module
  prisma/        # Prisma service / module
  common/        # Logging, filters, interceptors, shared services, i18n keys
  main.ts        # Bootstrap: CORS, static /uploads, Swagger, global prefix
prisma/
  schema.prisma  # Data model
  migrations/    # SQL migrations
  seed.ts        # Roles + default admin
i18n/            # Translation JSON files
```

## Using this as a base

1. **Rename and rebrand** the package and Swagger title if you ship a product API.  
2. **Harden secrets**: never commit `.env`; rotate JWT secret and admin password in real environments.  
3. **Extend the schema** in `schema.prisma`, run migrations, add modules under `src/`.  
4. **Adjust CORS** via `CORS_ORIGINS` for your front-end origins.  
5. **Configure email** (`SMTP_*`) if you enable mail-related features.

For a full list of variables, see **`ENV_EXAMPLE.txt`**.

## License

`UNLICENSED` (private project—change in `package.json` if you open-source it).
