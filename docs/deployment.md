# Deployment

## Environments

Use a separate database, object store, and secret set for development, staging, and production. Copy `.env.example` and replace every secret. Production startup refuses JWT and OTP secrets that are shorter than 32 characters or still contain a placeholder such as `replace-with` or `change-me`.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `WEB_ORIGIN` | Browser origin allowed by CORS |
| `API_PUBLIC_URL` | Public API origin |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `OTP_PEPPER` | Session and OTP secrets |
| `ENCRYPTION_KEY` | Encrypts full bank account numbers |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | First administrator. Required in production if that user does not exist |

Leave payment, SMS, WhatsApp, Firebase, SMTP, and Google keys empty until those accounts exist. The API stays up. Those channels report themselves as not configured.

## Database

```bash
npm run db:deploy
npm run db:seed
```

`db:deploy` applies `packages/database/prisma/migrations`. Do not use `prisma db push` against production. Take a PostgreSQL backup before each migration. Restore by creating a new database from that backup and pointing `DATABASE_URL` at it. Keep at least daily backups and test a restore on staging.

The seed is safe to re-run. It fills permissions only when a role has none, unless `SEED_SYNC_PERMISSIONS=true`, which replaces role grants. Do not set that flag in production unless you intend to reset access.

## Containers

`docker-compose.yml` starts PostgreSQL 16 and Redis 7 for local development.

```bash
docker compose up -d
```

Application images:

```bash
docker build -f apps/api/Dockerfile -t apniva-api .
docker build -f apps/web/Dockerfile -t apniva-web .
```

Pass the same environment variables into the API container. The web image needs `NEXT_PUBLIC_API_URL` at build time because Next.js inlines public variables. Put the API behind TLS. Set cookie `secure` by running the API with `NODE_ENV=production`.

## Process and observability

Run one API instance per container. Scheduled jobs currently live in that process, so run a single scheduler replica until Redis-backed jobs are introduced. Otherwise quotation expiry and renewals can run twice.

The API logs errors without request bodies. Add a reverse proxy access log, database monitoring, and an error tracker in the hosting account. `/api/v1/health` checks the database with `SELECT 1` and reports which integrations have credentials. A 99.9% availability target depends on that hosting setup, a second database availability zone, and more than one API replica behind a load balancer. This repository does not create that cloud account.

## CI

`.github/workflows/ci.yml` installs dependencies, runs unit tests and typechecks, builds the web app, migrates a disposable Postgres database, seeds it, and calls the health endpoint.
