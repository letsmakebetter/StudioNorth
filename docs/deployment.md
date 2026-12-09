# Studio North — deployment runbook

This repository is prepared for a later student demo deployment. It has **not** been connected to a hosting account or published. The GitHub production branch is `main`.

## Target for the December 20 setup

For this non-commercial course project, the current low-cost target is Vercel Hobby for the Next.js server and Neon Free for PostgreSQL. Vercel states that Hobby is limited to personal, non-commercial use; Neon currently lists a permanent Free plan with 1 GB storage and 100 compute-hours per month per project. Neon compute sleeps when idle and resumes on demand. Recheck both providers' current terms and quotas on setup day.

Do not use Render's free PostgreSQL for a database that must remain available through the course: Render says those databases expire 30 days after creation.

## App and database configuration

1. Create the hosting and database accounts using the student/team owner's account. Create a new, empty PostgreSQL production database; do not upload the local `.env` or use the local demo database.
2. Copy the provider's **pooled** PostgreSQL connection string into Vercel's Production `DATABASE_URL`. For any Preview deployment, use a separate Preview database and its own pooled URL; do not let preview builds or writes touch production data. Keep these secrets server-side; do not prefix them with `NEXT_PUBLIC_`.
3. Add a cryptographically random `SESSION_SECRET` of at least 32 characters as a Vercel Production environment variable. Keep it out of Git and browser-visible variables.
4. Connect `letsmakebetter/StudioNorth` to Vercel and select `main` as the Production Branch. Use the default Next.js build command `npm run build`; the checked-in `prebuild` generates Prisma Client. Node.js 22.12 or newer is required by `package.json`.
5. Before the first production deploy, make a local-only `C:/Users/<you>/Desktop/studionorth/.env.production.local` containing the pooled `DATABASE_URL`, the unpooled `DIRECT_URL`, `NODE_ENV=production`, and the one-time bootstrap values below. Prisma migrations use `DIRECT_URL`; the application and bootstrap use `DATABASE_URL`. This file is ignored by Git. Never paste the live database URLs or account passwords in chat, issues, or commits.
6. From the project directory, open a PowerShell session and set `$env:NODE_ENV = "production"` so Prisma loads `.env.production.local`. Run `npm run db:migrate:deploy` once; it applies only committed Prisma migrations through the direct database connection. Then run `npm run db:bootstrap` once to create the real Manager, Member, and Observer accounts and a starter workspace/task set. The bootstrap refuses to run outside production and stops if any of the supplied emails already exist. Afterward, clear the shell flag with `Remove-Item Env:NODE_ENV`.
7. Remove the `BOOTSTRAP_*` values from `.env.production.local` after setup. Keep the two database URLs there only if needed for future operations. The same three accounts should use unique passwords of at least 16 characters; provide them to the team privately.
8. Deploy the latest successful `main` build. Confirm `https://<deployment-domain>/api/health` returns `200` with `{"status":"ok"}`, then sign in as Manager, Member, and Observer. Confirm the Observer has no edit controls, workspace tasks stay separated, and the seeded overdue item is visible.
9. Back up the production database before applying future migrations. Review the Vercel and Neon usage dashboards; the free tiers have quotas and no uptime guarantee.

The app accepts only provisioned accounts; it has no public self-signup. A Manager can change account display names and roles, remove workspace membership, and set a temporary password. If the only Manager loses access, use `npm run db:reset-production-password` with `RESET_ACCOUNT_EMAIL` and `RESET_ACCOUNT_PASSWORD` in the ignored production env file, then remove those temporary values.

## Rollback and stop conditions

- Vercel can redeploy a previous successful deployment. Database changes need a forward-fix or a verified backup restore; rolling back the app alone does not undo migrations.
- Stop before switching Vercel to Production if the security checks are failing, `api/health` is not `200`, the production bootstrap has not been completed, or demo credentials appear in the login path.
- A successful build or health response is not a penetration test or production security certification. Finish the acceptance and security checks in [testing.md](testing.md) and [security.md](security.md) before public access.
