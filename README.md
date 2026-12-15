# Studio North

Studio North is an SFWE475 project planning board for client teams. The current implementation covers workspaces, projects, milestones, task assignment, priorities, estimates, due dates, a three-column status board, comments, status activity, filters, workload counts, and a read-only Observer demo.

## Local demo sign-in

After running `npm run db:seed`, use one of these accounts to sign in to the local app at `http://localhost:3000`:

| Role | Email |
| --- | --- |
| Manager | `manager@studionorth.local` |
| Member | `member@studionorth.local` |
| Observer (read-only) | `observer@studionorth.local` |

**Shared local demo password:** `StudioNorth475!`

These are public classroom demo credentials for a seeded local database only. They are not production accounts. Never reuse this password for a deployed app; production accounts must be provisioned with unique private passwords. The demo seed refuses to run when `NODE_ENV=production`.

## Local setup

Prerequisites: Node.js 22.12 or newer, npm, and Docker Desktop with Docker Compose v2. The included PostgreSQL service is for local development only and binds to `127.0.0.1` on port `55432` to avoid the usual local PostgreSQL ports `5432` and `5433`.

1. Start Docker Desktop. In PowerShell, copy the environment template and install the exact dependencies from the lockfile. If `.env` already exists, keep it; verify its database URLs match the PostgreSQL server you plan to use.

   ```powershell
   if (-not (Test-Path .env)) {
       Copy-Item .env.example .env
   } else {
       Write-Host ".env already exists; keeping it. Check its values instead of overwriting it."
   }
   npm ci
   ```

2. Open `.env` and replace `SESSION_SECRET` with a fresh random value. Generate one in PowerShell with:

   ```powershell
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

   The database URLs in `.env.example` match `compose.yaml`; if you kept an existing `.env`, verify that both URLs point to the database service you will use. Their database password is a local-only development value; do not reuse it outside this local container. Keep `.env` private; it is ignored by Git.

3. Start PostgreSQL and check that its health status becomes `healthy`:

   ```powershell
   docker compose up -d postgres
   docker compose ps
   ```

   On a fresh Docker volume, Compose creates both `studionorth` and `studionorth_shadow`. Prisma uses the second database for development migration diffs. The SQL initialization file runs only when Docker creates a new data volume.

4. Apply the checked-in migrations, then seed the demo records:

   ```powershell
   npm run db:migrate
   npm run db:seed
   ```

5. Start the app and open `http://localhost:3000`:

   ```powershell
   npm run dev
   ```

   Keep this terminal open while using the app. Press `Ctrl+C` to stop Next.js. To stop PostgreSQL but preserve its data, run `docker compose down`. **Do not run `docker compose down -v` unless you intend to delete the local database volume and all its data.**

If port `55432` is already in use, change the host port in `compose.yaml` and the port in both database URLs in `.env` to the same available port. If you prefer an existing PostgreSQL server, create both databases and make sure the application role owns both; development migrations may reset the shadow database. Set both URLs to that server and port. Never point the local seed command at production data.

The `predev`, `prebuild`, and `predb:seed` scripts generate the Prisma client from the checked-in schema. `npm run db:studio` starts Prisma Studio; open the URL printed in the terminal. In pgAdmin, connect to host `127.0.0.1`, port `55432`, database `studionorth`, and user `studionorth_app`; use the local-only password from `compose.yaml`. Re-running `npm run db:seed` upserts the standard demo records and resets those specific seeded rows to their sample values; it does not clear the database.

Run `npm run lint`, `npm run typecheck`, and `npm run test:unit` for local quality checks. `npm run test:e2e` starts the app if one is not already running and checks login, workspace separation, and Observer permissions against the local seeded database. The comment-save browser flow runs only in CI against its disposable database, so local test runs do not add test comments. Pull requests and pushes to `main` run the checks in GitHub Actions, including migration, build, and browser checks.

## Demo data

The seed creates local-only Manager, Member, and Observer demo identities and sample workspaces. Do not reuse local demo accounts or passwords in an internet-accessible deployment. The seed refuses to run when `NODE_ENV=production`.

Production sign-in uses separately provisioned accounts. The production-only bootstrap creates a Manager, Member, and Observer using private passwords. Failed sign-ins are rate-limited per email. The production setup is invite-only and has no email-based password recovery; review the [public release gate](docs/security.md#public-release-gate) and [deployment runbook](docs/deployment.md) before deployment.

The seed also creates `Studio North` and `Harbor Works`. Their projects and tasks are separate so workspace isolation is visible immediately. In Studio North, the seeded overdue task has a comment explaining a moved client review, plus a status activity record.

## Current scope and remaining work

Implemented Core flows:

- Create workspaces, projects, milestones, and tasks.
- Add demo users to a workspace and set their role.
- Assign a task, set priority, estimate, milestone, and due date; edit its details later.
- Move tasks between Ready, Doing, and Done. Each successful status change and its activity event commit in one transaction.
- Add comments and view the latest status activity.
- Filter by assignee, status, and overdue-only. Overdue is derived from a UTC calendar date and current status.
- Scope project, task, comment, activity, and mutation queries to the selected workspace.
- Hide edit actions from Observers and reject their mutation requests on the server.
- Calculate open-task workload from task records.
- Use a task-create idempotency key so resubmitting the same form cannot insert a duplicate task. When a save fails, the page shows an error and retains that key; re-enter the task details and retry.

Still to do before the January submission: database-backed integration tests for workspace/project constraints, transaction failure and concurrent status changes; end-to-end coverage for creating and moving tasks, filters, persistence and failed-save retry; verification that the GitHub Actions run is green; and a complete local database/browser acceptance walkthrough. Attachment support is optional Stretch scope and should follow the Core acceptance work. Finish and review the design note, record the 5–8 minute demo with a backup, and prepare the course-required runbook/staging evidence. The current test scripts and workflow provide an initial foundation; they do not yet cover every SRS acceptance criterion.

## Data model and migrations

`prisma/schema.prisma` is the relational source of truth. Apply future schema changes with `npm run db:migrate`; commit the generated migration folder. `prisma/seed.ts` uses stable record IDs and upserts so the demo setup can be repeated.

More detail about the relationships and request path is in [the design note](docs/design-note.md).
