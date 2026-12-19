# Stroxx

Stroxx is a self-hosted, multi-user workout tracker for bodybuilding, CrossFit-style training and cardio. It runs as an installable web app (PWA) and keeps your workouts, logs, exercise library and planning in one place.

## Features

- **Accounts & sessions** — username/password registration and login with bcrypt-hashed passwords and PostgreSQL-backed sessions. All data is scoped per user.
- **Workout templates** — build reusable workouts:
  - **Bodybuilding** — exercises with sets, reps (optional max-reps last set), weight and **supersets**
  - **CrossFit-style** — AMRAP, EMOM and RFT formats
  - **Cardio** — distance, duration, heart rate, elevation and zone
- **Workout logging** — record every session with reps and weight per set, a previous-weights hint from your last session, and superset grouping.
- **Cruise Control** — a timer-driven, hands-free logging flow for bodybuilding workouts. It steps through sets and supersets, runs a rest timer with sound and wake lock, auto-focuses inputs and saves progress automatically.
- **Exercise library** — searchable exercises with autocomplete in the workout builder and per-exercise progress charts grouped by rep count.
- **Calendar / planner** — schedule workouts on a monthly calendar. Choose private ("Only me") or shared ("Everyone"); shared workouts are read-only for other users.
- **Dashboard** — summary stats, weekly volume chart, upcoming sessions and recent logs.
- **Imports** — import Komoot routes as cardio logs and CrossFit workouts.
- **PWA / mobile support** — installable on phones with offline-friendly metadata and a mobile navigation layout.

## Tech stack

- **Monorepo**: pnpm workspaces, TypeScript
- **Frontend**: React, Vite, Tailwind CSS, shadcn/ui, TanStack Query, Recharts, wouter
- **Backend**: Express 5, express-session, bcrypt, pino
- **Database**: PostgreSQL 16, Drizzle ORM, drizzle-zod
- **Validation / API**: Zod, OpenAPI spec with Orval-generated client hooks
- **Build**: Vite (frontend), esbuild (API server)

## Project structure

```text
artifacts/
  api-server/       Express 5 API, auth, routes and production static serving
  workout-tracker/  React + Vite web app / PWA
lib/
  db/               Drizzle schema, migrations script and seed data
  api-spec/         OpenAPI specification + Orval config
  api-zod/          Generated Zod schemas
  api-client-react/ Generated React Query hooks and fetch client
scripts/            Workspace maintenance scripts
entrypoint.sh       Container startup: db push, seed, start API server
docker-compose.yml  App + PostgreSQL services
```

## Quick start (Docker Compose)

This is the recommended way to run Stroxx.

1. Create a `.env` file from the example and set a strong session secret:

   ```bash
   cp .env.example .env
   # then edit .env, e.g. generate a secret with:
   openssl rand -hex 32
   ```

   `.env`:

   ```dotenv
   SESSION_SECRET=your-long-random-secret
   ```

2. Build and start the services:

   ```bash
   docker compose up -d --build
   ```

3. Open <http://localhost:8989> and register an account.

The container entrypoint automatically pushes the database schema (`@workspace/db push`) and seeds the built-in exercises (`@workspace/db seed`) before starting the API server. Application data is stored in the `stroxx_db_data` Docker volume.

Useful commands:

```bash
docker compose logs -f stroxx   # follow app logs
docker compose down             # stop containers, keep data
docker compose down -v          # stop containers and delete the database volume
```

> The Compose file uses development database credentials (`stroxx` / `stroxx`). Change them for any public deployment. Port `8989` on the host maps to port `8080` in the container.

## Manual installation (without Docker)

### Prerequisites

- Node.js 22 or newer
- pnpm 10 (`corepack enable && corepack prepare pnpm@10.26.1 --activate`)
- PostgreSQL 16 or newer

### Setup

Create a database and export the required environment variables:

```bash
export DATABASE_URL="postgres://user:password@localhost:5432/stroxx"
export SESSION_SECRET="$(openssl rand -hex 32)"
```

Install dependencies and initialize the database:

```bash
pnpm install
pnpm --filter @workspace/db run push
pnpm --filter @workspace/db run seed
```

Build the frontend and backend, then place the frontend build in the API server's public directory so Express serves the app and `/api` from one origin:

```bash
pnpm --filter @workspace/workout-tracker run build
pnpm --filter @workspace/api-server run build
cp -r artifacts/workout-tracker/dist/public artifacts/api-server/dist/public
```

Start the server in production mode:

```bash
NODE_ENV=production PORT=8080 pnpm --filter @workspace/api-server run start
```

Open <http://localhost:8080>.

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string. Used by the API, Drizzle scripts and session store. |
| `SESSION_SECRET` | Yes | Secret for signing session cookies and encrypting stored Komoot passwords (AES-256-GCM). Keep it stable; changing it invalidates sessions and stored encrypted credentials. |
| `PORT` | Yes | Port for the API server. Required by the Vite build config as well. |
| `BASE_PATH` | For frontend build/dev | Base URL path for the Vite app (use `/` for root). |
| `NODE_ENV` | No | Set to `production` to serve the built frontend from the API server. |

> The Vite config throws if `PORT` or `BASE_PATH` is missing during `dev`, `build` or `serve`. Use e.g. `PORT=5173 BASE_PATH=/`.

## Local development

```bash
# Typecheck all packages
pnpm run typecheck

# Typecheck + build all packages
pnpm run build

# Push database schema changes (development)
DATABASE_URL=... pnpm --filter @workspace/db run push

# Seed built-in exercises (idempotent)
DATABASE_URL=... pnpm --filter @workspace/db run seed

# Run the API server in development mode
DATABASE_URL=... SESSION_SECRET=... PORT=8080 pnpm --filter @workspace/api-server run dev

# Run the Vite dev server
PORT=5173 BASE_PATH=/ pnpm --filter @workspace/workout-tracker run dev
```

The Vite dev server does not configure a `/api` proxy. For a fully working local app, use the production-style build above, Docker Compose, or put your own reverse proxy in front of the Vite dev server that forwards `/api` to the API server.

## Database & migrations

The Drizzle schema lives in `lib/db/src/schema`. Tables:

- `users` — accounts
- `exercises` — exercise library (per user + shared system exercises)
- `workouts` — workout templates
- `scheduled_workouts` — calendar entries with privacy visibility
- `workout_logs` — logged sessions and results
- `user_settings` — per-user settings (e.g. encrypted Komoot credentials)
- `user_sessions` — Express session store (managed by the app/seed script)

Schema changes are applied with `drizzle-kit push`:

```bash
pnpm --filter @workspace/db run push
```

The seed script (`lib/db/src/seed.mjs`) is idempotent, creates the session table if needed and inserts default exercises.

## API client code generation

The frontend's React Query hooks and Zod schemas are generated from the OpenAPI spec by Orval:

```bash
pnpm --filter @workspace/api-spec run codegen
```

## License

MIT — see `package.json`.
