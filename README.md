# Slooze Kitchen

[Open the live demo](https://slooze-sde.vercel.app/)

## Run locally

You’ll need Node.js 22.15 or later, npm, and PostgreSQL. Docker Compose can start PostgreSQL for you.

```sh
git clone https://github.com/paavn17/Slooze-SDE.git
cd Slooze-SDE
npm ci
docker compose up -d --wait
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.local.example apps/web/.env.local
```

Generate a local signing secret with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` and paste the result into `DEMO_JWT_SECRET` in `apps/api/.env`.

If you already run PostgreSQL, skip Docker and set `DATABASE_URL` and `DIRECT_URL` in `apps/api/.env` to your connection string with `schema=slooze`.

```sh
npm run db:migrate
npm run db:seed
npm run dev
```

Open [localhost:3000](http://localhost:3000) and use **Switch demo account** to try all six profiles.

## What the project does

Slooze Kitchen is a team food-ordering app. The challenge asked for restaurant menus, order creation, checkout, cancellation, and payment management with role-based permissions.

| Role | What you can do |
| --- | --- |
| Member | Browse menus and create draft orders in your country. |
| Manager | Create, check out, and cancel orders in your country. |
| Admin | Manage orders across both countries and add or edit payment methods. |

The app also implements the country-access bonus for India and the United States. A Member can save a draft and hand it off to a Manager in the same country for checkout. Payments and refunds are simulated.

The frontend uses Next.js and Apollo Client. The API uses NestJS, GraphQL, and Prisma. The live app runs on Vercel with Supabase Auth and PostgreSQL.

## Review materials

- [Architecture](docs/architecture.md)
- [Sample restaurant and menu data](apps/api/prisma/demo-data.ts)
- [GraphQL Postman collection](docs/slooze.postman_collection.json)
- [Database migrations](apps/api/prisma/migrations)
