# Website Explorer — Agent 1

Agent 1 of a planned multi-agent QA pipeline. It does **not** generate test cases — its only job
is to fully understand a website: crawl it (as a guest or logged in), map every reachable page,
navigation path, form, button, table, and UI component, and produce an editable
**Application Understanding Report** for a human to review before anything else happens.

## Architecture

```
apps/
  web/      Next.js (App Router) — UI + thin API routes, talks to Supabase and the worker
  worker/   Long-running Node process — Crawlee + Playwright explorer, exposes a local control API
packages/
  shared/   Shared TypeScript types, zod schemas, safety blocklist, integration detection
supabase/
  migrations/  SQL schema for a local Supabase project
```

The worker runs Playwright/Crawlee in a **separate long-running Node process**, not inside Next.js —
browser automation doesn't fit serverless request/response cycles. The web app never launches a
browser itself; it only talks to Supabase (for data + Realtime) and to the worker's small HTTP
control API (to start crawls and deliver MFA codes).

Login credentials are sent directly from the Next.js API route to the worker over localhost and
used only in-memory inside the browser session — they are **never** written to Supabase.

## Prerequisites

- Node.js 20+ and npm
- [Docker](https://www.docker.com/products/docker-desktop/) (required by the Supabase CLI to run
  Postgres/Storage/Realtime locally) — **not detected on this machine; install it before continuing.**

## Setup

```bash
npm install                 # installs all workspaces and builds packages/shared
npx supabase start          # starts local Supabase (Postgres, Storage, Realtime, Studio)
```

`supabase start` prints an API URL, `anon key`, and `service_role key`. Copy them into env files:

```bash
cp apps/web/.env.example apps/web/.env.local
cp apps/worker/.env.example apps/worker/.env
```

Fill in `SUPABASE_SERVICE_ROLE_KEY` (both files) and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
(`apps/web/.env.local`) with the values `supabase start` printed. The default local URLs
(`http://localhost:54321`) rarely need to change.

## Run

```bash
npm run dev       # runs the Next.js app (port 3000) and the worker (port 4000) together
```

Open http://localhost:3000, enter a URL, choose Guest or Login, and start an exploration. You'll
land on a live progress page (Supabase Realtime), and once the crawl completes, an editable
Application Understanding Report at `/jobs/[id]/report`.

## Safety

The explorer never clicks or submits anything matching a destructive-action blocklist (delete,
remove, deactivate, purchase, pay, checkout, unsubscribe, cancel, archive, invite, etc.) — those
elements are still recorded in the report, just flagged `is_destructive: true` and never
interacted with. Menus, tabs, accordions, dropdowns, and modals are opened safely to reveal more
content and links.

## Known limitations (v1)

- One crawl at a time — the worker rejects a new job while one is already running.
- Only one authenticated role is explored per crawl (whatever credentials you provide); other
  roles are guessed heuristically from visible nav items, not verified.
- Local Supabase has Row Level Security disabled for simplicity (single-user local dev tool, not
  a multi-tenant deployment). Don't point this at a publicly-reachable Supabase project as-is.
