# Shimbay Posuda

Inventory and point-of-sale application built with Next.js 16 App Router, React, NextAuth, Prisma 7, and PostgreSQL.

## Requirements

- Node.js 20.9 or newer
- PostgreSQL

## Local setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and set the database URL, a strong auth secret, and the admin/seller account credentials. Next.js also reads `.env` in development.

3. Apply development migrations and seed the initial accounts:

   ```bash
   npm run db:migrate
   npm run db:seed
   ```

4. Start the app:

   ```bash
   npm run dev
   ```

The app is available at [http://localhost:3000](http://localhost:3000).

## Database workflow

- `npm run db:migrate` creates and applies a development migration.
- `npm run db:seed` creates the configured admin and seller accounts. It requires `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SELLER_EMAIL`, and `SELLER_PASSWORD`; no default credentials are created.
- Before deploying an updated schema, apply committed migrations with `npx prisma migrate deploy`.

The Prisma schema is in `prisma/schema.prisma`, and versioned SQL migrations are in `prisma/migrations/`.

## Project structure

- `src/app/` — App Router pages, layouts, and Route Handlers
- `src/components/` — shared and feature-specific UI
- `src/lib/` — Prisma, authentication, cache, and API error helpers
- `src/schemas/` — Zod request validation
- `src/store/` — client-side cart state
- `prisma/` — Prisma schema, migrations, and seed script
