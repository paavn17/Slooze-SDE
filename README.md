# Slooze Kitchen

## Run locally

Use Node.js 22.12 or later and npm. Start the included PostgreSQL service with Docker Compose, or point the API at an existing PostgreSQL database.

```sh
docker compose up -d --wait
npm ci
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.local.example apps/web/.env.local
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Paste the generated value into `DEMO_JWT_SECRET` in `apps/api/.env`. Set `DATABASE_URL` and `DIRECT_URL` to your PostgreSQL connection strings if using a different database. Keep the `schema=slooze` parameter on both.

```sh
npm run db:migrate
npm run db:seed
npm run dev
```

Open [the local app](http://localhost:3000). The demo starts as Captain Marvel. Use the account menu to switch between all six accounts. All payments and refunds are simulated.

## Review assets

- [Architecture and data model](docs/architecture.md)
- [Seed dataset](apps/api/prisma/demo-data.ts)
- [GraphQL Postman collection](docs/slooze.postman_collection.json). Import it, run **Local demo sign-in**, and use the role-specific requests.
- [Prisma migrations](apps/api/prisma/migrations), applied in numbered order by `npm run db:migrate`.
- `npm run build` builds both apps. `npm run test:api` runs the integration tests against a seeded local demo API on port 4001 by default. Override `GRAPHQL_TEST_URL` for a different URL. Use a test database because the suite creates orders and payment methods.

## Run against Supabase

Keep an independent database for demo data. Set `AUTH_MODE=supabase` for the API and `NEXT_PUBLIC_AUTH_MODE=supabase` for the web app. Set the project URL and publishable key in each app's corresponding environment variables. Use the Supabase session pooler connection or a reachable direct connection for `DIRECT_URL`. Set the API's `DATABASE_URL` to the runtime connection, preserving both the `schema=slooze` parameter and the connection's SSL settings.

Set `WEB_ORIGIN` to the frontend origin and `NEXT_PUBLIC_GRAPHQL_URL` to the backend GraphQL endpoint before building the frontend. Run `npm ci`, `npm run db:migrate`, and `npm run build`. Start the API with `npm run start -w @slooze/api`. Set the web host's build and start commands to `npm run build -w @slooze/web` and `npm run start -w @slooze/web` if deploying both from the workspace root.

Run `npm run db:seed` with `SUPABASE_SERVER_KEY` and `DEMO_ACCOUNT_PASSWORD` in the seeding environment to create the reviewer identities and fixture data. The reviewer logs in with the matching email from the seed dataset. The runtime API uses the publishable key to verify sessions. [Prisma on Supabase](https://supabase.com/docs/guides/database/prisma)
