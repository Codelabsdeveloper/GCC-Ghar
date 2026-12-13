# APNIVA

Wherever You Are, We're There at Home.

APNIVA is a home and family assistance platform for people living away from their hometown. A customer in the GCC, or anywhere else, uses one account to look after parents, houses, tenants, and an office back in India. A relationship manager assigned to that customer coordinates the work.

The brand name and tagline come from `BRAND_NAME` and `BRAND_TAGLINE`. Application logic does not depend on the word APNIVA.

## What is in this repository

- `apps/api` — NestJS API, OpenAPI at `/api/docs`.
- `apps/web` — one Next.js application with customer, provider, relationship manager, and admin portals. Access follows permissions stored in the database.
- `apps/mobile` — Expo foundation that signs in and lists customer requests. It is not an npm workspace, so React Native is not hoisted into the web app.
- `packages/shared` — permissions, booking rules, money, validation, and brand tokens.
- `packages/database` — Prisma schema, SQL migration, and seed.

## Run it locally

Requirements: Node.js 20 or newer, and PostgreSQL 16. Redis is optional. Docker Compose starts Postgres and Redis when Docker is installed.

```bash
cp .env.example .env
# Replace JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, and OTP_PEPPER with long random values.
docker compose up -d
npm install
npm run db:deploy
npm run db:seed
npm run dev
```

The API listens on port 4000. The web app listens on port 3000. Swagger is at http://localhost:4000/api/docs.

If `ADMIN_PASSWORD` is empty and this is not production, the seed writes the first administrator password to `.admin-bootstrap.txt`. That file is gitignored. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` yourself before any shared environment.

`SEED_DEMO=true` creates fictional sample accounts only outside production, and only when `DEMO_PASSWORD` is at least 10 characters. Leave it false unless you want that data.

OTP codes are returned in the registration response only when `OTP_DEV_EXPOSE=true` and `NODE_ENV` is not `production`. Email and SMS are not sent until those integrations are configured. See [docs/integrations.md](docs/integrations.md).

## Mobile

```bash
npm run build -w @apniva/shared
cd apps/mobile
npm install
npx expo start
```

Set `EXPO_PUBLIC_API_URL` when the phone cannot reach `localhost`.

## Tests

```bash
npm test
npm run typecheck
```

`npm test` covers the booking state machine, money, privacy, notifications, uploads, time zones, permissions, and log redaction. The GitHub workflow also migrates a Postgres service, seeds it, and checks `/api/v1/health`.

## Further reading

- [Architecture and assumptions](docs/architecture.md)
- [Deployment](docs/deployment.md)
- [Security checklist](docs/security.md)
- [Integrations](docs/integrations.md)
- [Customer guide](docs/user-manual.md)
- [Operations guide](docs/admin-manual.md)
- [Known limitations](docs/limitations.md)
