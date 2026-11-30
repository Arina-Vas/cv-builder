# CV Builder

Fullstack CV Builder app (Innowise JS Trainee, Task 8 "Frontend Team Practice").
Users manage their profile, skills, languages and CVs (details, skills, projects, preview + PDF export);
admins also manage users and global catalogs (skills, languages, departments, positions, projects).

## Tech stack

| Layer          | Tech                                                                                  |
| -------------- | ------------------------------------------------------------------------------------- |
| Monorepo       | pnpm workspaces (`frontend`, `backend`)                                               |
| Frontend       | Next.js 16 (App Router), React 19, TypeScript, Apollo Client 4, Radix UI, CSS Modules |
| Frontend tools | GraphQL Code Generator, next-intl, react-hook-form + zod, Storybook 10                |
| Backend        | NestJS 11, TypeScript                                                                 |
| API            | GraphQL, code-first (NestJS + Apollo Server 5)                                        |
| Database       | PostgreSQL 17 (Docker), Prisma ORM 7                                                  |
| File storage   | S3-compatible: MinIO (Docker) locally                                                 |
| Email          | nodemailer; Mailpit (Docker) catches emails locally                                   |
| PDF export     | Puppeteer (headless Chromium), see [docs/pdf.md](docs/pdf.md)                         |
| Frontend tests | Vitest + React Testing Library, Storybook story tests (Playwright)                    |
| Backend tests  | Jest + @nestjs/testing, Supertest                                                     |
| Code quality   | ESLint 9 (flat config), Prettier                                                      |

## 📚 Documentation & Project Structure

This repository is a monorepo containing the frontend and backend applications:

- 🎨 **Frontend** (`frontend/`): Next.js App Router app, see [frontend/README.md](frontend/README.md).
- ⚙️ **Backend** (`backend/`): NestJS API, see [backend/README.md](backend/README.md).
- 🗄️ **Data model** (`docs/`): entities, relations, deletion policy and constraints, see [docs/data-model.md](docs/data-model.md).
- 🔌 **API** (`docs/api/`): GraphQL conventions (lists, errors, scalars) and access rules, see
  [docs/api/conventions.md](docs/api/conventions.md) and [docs/api/permissions.md](docs/api/permissions.md).
  The generated schema is [backend/schema.gql](backend/schema.gql).
- 🔐 **Authentication** (`docs/`): tokens, sessions, email verification and password reset, see [docs/auth.md](docs/auth.md).
- 📄 **PDF export** (`docs/`): how the CV PDF is built, see [docs/pdf.md](docs/pdf.md).

```
cv-builder/
├── package.json          # root scripts that run both apps
├── pnpm-workspace.yaml
├── docker-compose.yml    # local PostgreSQL + Mailpit + MinIO
├── tsconfig.base.json    # shared TypeScript options, extended by both apps
├── eslint.config.mjs     # shared ESLint flat config
├── .prettierrc           # shared Prettier config
├── docs/                 # project documentation
│   ├── data-model.md     # database schema
│   ├── auth.md           # authentication decisions
│   ├── pdf.md            # CV PDF export
│   └── api/              # GraphQL conventions and permissions
├── backend/              # NestJS API
│   ├── prisma/           # schema/ (one .prisma file per domain), migrations/, seed.ts
│   ├── prisma.config.ts  # Prisma CLI config (schema path, DATABASE_URL, seed command)
│   ├── schema.gql        # generated GraphQL schema (committed)
│   ├── src/              # feature modules (auth, users, cvs, skills, …)
│   └── test/             # integration tests
└── frontend/             # Next.js app
    ├── messages/         # translations
    └── src/              # app/ (routes), features/, shared/, i18n/, gql/ (generated)
```

## Requirements

- Node.js 24 (see `.nvmrc`)
- pnpm 12.5.1 (pinned via `packageManager`; `npm i -g pnpm@12.5.1` or Corepack)
- Docker Desktop (for the local database, mail catcher and file storage)

## Getting started

1. Install dependencies. This also generates the Prisma Client and downloads Chromium for the PDF export
   (Puppeteer):

   ```bash
   pnpm install
   ```

2. Create the env files from the templates:

   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env.local
   ```

3. Set `JWT_ACCESS_SECRET` in `backend/.env`. The template value `change-me` is too short on purpose (at least
   32 characters are required), so the backend does not start until you set your own:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

   All other variables already match `docker-compose.yml`.

4. Start Docker Desktop, then the local services, the migrations and the seed data:

   ```bash
   pnpm db:up        # PostgreSQL, Mailpit and MinIO; waits until they are healthy
   pnpm db:deploy    # apply all migrations
   pnpm db:seed      # catalogs, sample projects and two accounts (see Seed data)
   ```

5. Start both apps:

   ```bash
   pnpm dev
   ```

Open http://localhost:3000 and sign in with a seeded account, e.g. `admin@cv-builder.local` / `admin123`
(see [Seed data](#seed-data)).

| Service                                        | URL                                                             |
| ---------------------------------------------- | --------------------------------------------------------------- |
| Frontend                                       | http://localhost:3000                                           |
| Backend GraphQL (Apollo Sandbox)               | http://localhost:4000/graphql                                   |
| Backend health check                           | http://localhost:4000/health                                    |
| Mailpit (emails sent in development)           | http://localhost:8025                                           |
| MinIO console (uploaded files, avatars)        | http://localhost:9001, login `cv_builder` / `cv_builder_secret` |
| Storybook (`pnpm --filter frontend storybook`) | http://localhost:6006                                           |

Troubleshooting:

- `Invalid environment variables: JWT_ACCESS_SECRET` — step 3 was skipped.
- The backend fails on start with a storage error — MinIO is not running (`pnpm db:up`): the backend creates the
  bucket on start and needs it.
- Sign in fails with the seeded account — run `pnpm db:seed`.

## Scripts (run from the repo root)

| Command             | Description                             |
| ------------------- | --------------------------------------- |
| `pnpm dev`          | Start frontend and backend in parallel  |
| `pnpm dev:frontend` | Start only the frontend                 |
| `pnpm dev:backend`  | Start only the backend                  |
| `pnpm build`        | Build both apps                         |
| `pnpm lint`         | Lint the whole repo with ESLint         |
| `pnpm lint:fix`     | Lint and auto-fix (e.g. unused imports) |
| `pnpm typecheck`    | Run `tsc --noEmit` in all packages      |
| `pnpm format`       | Format the repo with Prettier           |
| `pnpm format:check` | Check formatting without writing        |
| `pnpm test`         | Run unit tests in all packages          |
| `pnpm db:up`        | Start PostgreSQL, Mailpit and MinIO     |
| `pnpm db:down`      | Stop Docker services (data is kept)     |
| `pnpm db:migrate`   | Create and apply a migration (dev)      |
| `pnpm db:deploy`    | Apply pending migrations                |
| `pnpm db:seed`      | Fill the DB with shared dev data        |
| `pnpm db:status`    | Show which migrations are applied       |
| `pnpm db:reset`     | Drop the DB and re-apply all migrations |
| `pnpm db:generate`  | Regenerate the Prisma Client            |
| `pnpm db:studio`    | Open Prisma Studio (DB browser)         |

Package-only scripts (coverage, integration tests, Storybook, GraphQL codegen) are listed in
[backend/README.md](backend/README.md#scripts) and [frontend/README.md](frontend/README.md#scripts); run them with
`pnpm --filter <backend|frontend> <script>`.

## Database

PostgreSQL runs in Docker (`docker-compose.yml`); the backend talks to it through Prisma.
The database itself is never shared between developers. Everyone gets the same database from git:

- `docker-compose.yml`: the same PostgreSQL version and settings;
- `backend/prisma/migrations/`: the same schema;
- `backend/prisma/seed.ts`: the same initial data.

### After `git pull`

```bash
pnpm install      # new dependencies + regenerated Prisma Client
pnpm db:up        # also starts services added to docker-compose.yml
pnpm db:deploy    # apply migrations added by teammates
pnpm db:seed      # fill the database with shared dev data
```

If the backend does not start after a pull with `Invalid environment variables: ...`, a teammate added a variable:
copy it from `backend/.env.example` (or `frontend/.env.example` into `frontend/.env.local`).

### Seed data

`pnpm db:seed` fills the catalogs (departments, positions, skill categories and skills, languages, project roles,
sample projects) and creates two accounts with a verified email. Their emails and passwords come from the
`SEED_*` variables in `backend/.env` (defaults in [`backend/.env.example`](backend/.env.example)):

| Role     | Email                       | Password      |
| -------- | --------------------------- | ------------- |
| Admin    | `admin@cv-builder.local`    | `admin123`    |
| Employee | `employee@cv-builder.local` | `employee123` |

It also creates the demo data:

- **Admin:** profile skills and languages, the CV "Full Stack Developer" (ShopWave, MediTrack).
- **Employee (John Doe):** profile skills and languages, the CV "Frontend Developer" (ShopWave, FinSight until now).
- **Projects:** ShopWave, MediTrack, FinSight and OmniSphere; OmniSphere has a long description and every skill in
  Environment.
- **13 more employees** (`anna.garcia@example.com`, …), each with a name, department and position. Their password is
  `SEED_EMPLOYEE_PASSWORD`.

Avatars are not seeded: they are files in MinIO, not rows in the database.

The seed is idempotent: it only adds missing rows and never changes or deletes existing ones, so your own data and
rows from an older seed stay. To get exactly the data above, recreate the database. **This deletes all your local
data:**

```bash
pnpm db:reset
pnpm db:seed
```

These accounts are for local development only.

### Changing the schema

1. Edit the models in `backend/prisma/schema/` (one file per domain; generator and datasource live in `schema.prisma`).
2. Run `pnpm db:migrate --name <short-description>`, e.g. `--name add-user`.
   It creates `backend/prisma/migrations/<timestamp>_<name>/migration.sql`, applies it and regenerates the client.
3. Read the generated SQL and commit the migration together with the code that uses it.
4. If you add a model, a relation or a constraint, update [docs/data-model.md](docs/data-model.md) in the same PR.

Some rules cannot be expressed in Prisma (the `citext` extension, `CHECK` constraints). Create such a migration with
`pnpm db:migrate --name <name> --create-only`, add the SQL by hand, then run `pnpm db:migrate` to apply it.

Rules:

- The schema changes only through migrations. Do not use `prisma db push`.
- Never edit a migration that is already merged. Add a new one instead.
- If two branches both add migrations, the second one to merge runs `pnpm db:migrate` again after rebasing.
- Start from scratch: `pnpm db:reset`, then `pnpm db:seed` (Prisma 7 does not run the seed on reset).
  To also remove the Docker volume: `docker compose down -v`.

### Model conventions

- IDs: `String @id @default(uuid()) @db.Uuid`.
- Fields are camelCase in Prisma and snake_case in the DB: `@map("created_at")`, table names via `@@map("users")`.
- Every table has `createdAt` (`@default(now())`) and `updatedAt` (`@updatedAt`).
- Uniqueness rules from the spec are enforced with `@unique` / `@@unique` in the DB, not only in services.
  Case-insensitive values (emails, catalog names) use `@db.Citext`.
- Length limits from the spec are enforced with `@db.VarChar(n)` and repeated in the input DTOs.
- Every relation sets `onDelete` explicitly: catalog items use `Restrict` (cannot be deleted while referenced),
  owner → link relations use `Cascade`. See [Deletion policy](docs/data-model.md#deletion-policy).
- One schema file per domain; a join table lives in the file of the module that writes it.

## Environment variables

Backend variables live in `backend/.env` (git-ignored). The template is `backend/.env.example`.

| Variable                 | Description                                         | Default (local)                                                              |
| ------------------------ | --------------------------------------------------- | ---------------------------------------------------------------------------- |
| `NODE_ENV`               | `development`, `production` or `test`               | `development`                                                                |
| `PORT`                   | Port the API listens on                             | `4000`                                                                       |
| `DATABASE_URL`           | PostgreSQL connection string                        | `postgresql://cv_builder:cv_builder@localhost:5432/cv_builder?schema=public` |
| `FRONTEND_URL`           | Frontend origin for CORS and links in emails        | `http://localhost:3000`                                                      |
| `JWT_ACCESS_SECRET`      | Secret for signing access tokens, at least 32 chars | none, generate with `openssl rand -base64 32`                                |
| `JWT_ACCESS_TTL_SECONDS` | Access token lifetime in seconds                    | `1800`                                                                       |
| `REFRESH_TTL_DAYS`       | Refresh token lifetime in days                      | `1`                                                                          |
| `SMTP_HOST`              | Mail server host                                    | `localhost` (Mailpit)                                                        |
| `SMTP_PORT`              | Mail server port                                    | `1025` (Mailpit)                                                             |
| `MAIL_FROM`              | Sender of outgoing emails                           | `CV Builder <no-reply@cv-builder.local>`                                     |
| `TRUST_PROXY_HOPS`       | Number of reverse proxies in front of the API       | `0`                                                                          |
| `S3_ENDPOINT`            | S3 API of the file storage                          | `http://localhost:9000` (MinIO)                                              |
| `S3_REGION`              | Storage region (MinIO ignores it, `auto` for R2)    | `us-east-1`                                                                  |
| `S3_ACCESS_KEY`          | Storage access key                                  | `cv_builder`                                                                 |
| `S3_SECRET_KEY`          | Storage secret key                                  | `cv_builder_secret`                                                          |
| `S3_BUCKET`              | Bucket for uploaded files                           | `avatars`                                                                    |
| `S3_PUBLIC_URL`          | Public URL of the bucket; file keys are appended    | `http://localhost:9000/avatars`                                              |
| `S3_FORCE_PATH_STYLE`    | `true` for MinIO (`host/bucket/key` URLs)           | `true`                                                                       |
| `PUPPETEER_NO_SANDBOX`   | `true` only where Chromium's sandbox is unavailable | `false`                                                                      |
| `SEED_*`                 | Accounts created by `pnpm db:seed`                  | see [Seed data](#seed-data)                                                  |

The backend validates these variables on startup (`backend/src/config/env.validation.ts`) and does not start if
one is missing or invalid. `SEED_*` are read only by the seed script.

Frontend variables live in `frontend/.env.local` (git-ignored). The template is `frontend/.env.example`.

| Variable                  | Description                                                         | Default (local)                 |
| ------------------------- | ------------------------------------------------------------------- | ------------------------------- |
| `NEXT_PUBLIC_GRAPHQL_URL` | Backend GraphQL endpoint                                            | `http://localhost:4000/graphql` |
| `NEXT_PUBLIC_STORAGE_URL` | Public URL of the bucket (`S3_PUBLIC_URL`); allowed in `next/image` | `http://localhost:9000/avatars` |

The database and storage credentials in `docker-compose.yml` are for local development only.

## Architectural decisions

- **ORM: Prisma 7** with the `@prisma/adapter-pg` driver adapter. Chosen for schema-first models and migrations
  that are simple to share in a small team.
- **Database: PostgreSQL 17** in Docker for local development.
- **Prisma Client** is generated into `backend/src/generated/prisma` (git-ignored, CommonJS output for NestJS)
  on `pnpm install`.
- Prisma 7 does not read `.env` by itself: `prisma.config.ts` loads `backend/.env` with `process.loadEnvFile()`.
- **Skill mastery levels** follow the wiki: Beginner → Elementary → Intermediate → Advanced → Expert (`Mastery`
  enum, in this order). The initial names were renamed in place by the `rename_mastery_values` migration; see
  [docs/data-model.md](docs/data-model.md#decisions).
- **Roboto is self-hosted** (`frontend/src/app/fonts`, loaded with `next/font/local`). `next/font/google` broke in
  November 2026: Google started serving font files at `fonts.gstatic.com/l/font?kit=…&skey=…`, and Turbopack in
  Next 16.4 fails to resolve such URLs (`next/font/google queries have exactly one entry`). Self-hosting also
  removes the network request to Google from every build. The two files are Google's variable fonts (weights
  300–600) for the latin and cyrillic subsets; to update them, download the woff2 URLs from
  `https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;600` (with a browser User-Agent) and copy the
  `unicode-range` values into `layout.tsx`.

### Authentication

- Access and refresh tokens in httpOnly cookies; access JWT for 30 minutes, refresh token for 1 day with rotation.
  A replaced refresh token used again after the 30-second grace period revokes the whole session (reuse
  detection).
- Dead sessions and auth tokens are deleted by a daily cron job (`@nestjs/schedule`, pinned to v6), one day
  after they expired, were revoked or used.
- Forgot password answers before the request is processed, so the response time does not reveal whether the
  email has an account.
- Sign up starts a session; email verification uses it. Unverified users are read-only: every mutation
  except sign-in/up, logout, refresh and the verification ones is rejected with `EMAIL_NOT_VERIFIED`,
  including editing their own profile and changing the password.
- The frontend mirrors this as UX only: an action gate locks data-changing actions (`aria-disabled` + a
  toast) on every page at once, see [frontend/src/shared/lib/action-gate](frontend/src/shared/lib/action-gate/README.md).
- Details and reasons: [docs/auth.md](docs/auth.md).

### File storage (avatars)

- Uploaded files go to **S3-compatible object storage** through `@aws-sdk/client-s3` (`backend/src/files`).
  Locally it is **MinIO** in Docker; in production the same code works with Cloudflare R2 or AWS S3, only the
  `S3_*` variables change.
- The MinIO image is `cgr.dev/chainguard/minio:latest`: MinIO withdrew its official images (`minio/minio` on
  Docker Hub and quay.io no longer pull), and Chainguard builds the same open-source server. Its free tier has only
  the `latest` tag, so the version is not pinned; that is acceptable for local development.
- The database stores the **object key** (`users.avatar_key`), not the URL. GraphQL returns `User.avatarUrl`, built
  from the key and `S3_PUBLIC_URL`, so moving the files to another host needs no data migration.
- Files are uploaded with the [GraphQL multipart request spec](https://github.com/jaydenseric/graphql-multipart-request-spec):
  `graphql-upload-minimal` on the backend, `apollo-upload-client` on the frontend. Every request carries the
  `apollo-require-preflight` header, which Apollo Server's CSRF protection requires for multipart requests.
- The backend checks the real type by the first bytes of the file (PNG, JPEG, GIF) and the size (5 MB); the
  frontend checks the same before sending, only to save a request.
- Before storing, the backend decodes the image with **sharp** and encodes it again in the same format. sharp does
  not copy metadata, so EXIF from phone photos (GPS position, camera, date) does not reach the public bucket; the
  EXIF orientation is applied to the pixels first. A file that only starts like an image fails to decode and is
  rejected as a wrong type.
- The bucket is public for reading (file names are random UUIDs); writing goes only through the backend.
  On start the backend creates a missing bucket with a public-read policy; an existing bucket is left as it is.
- Production (not deployed yet): create the R2 bucket, turn on its public access and create an API token with
  Object Read & Write in the Cloudflare dashboard, then set `S3_*` (`S3_REGION=auto`) on the hosting and
  `NEXT_PUBLIC_STORAGE_URL` on Vercel. If the token cannot reach the bucket, the backend does not start.
