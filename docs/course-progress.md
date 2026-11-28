# Course and project progress

The course specification supplies the learning sequence. The SRS supplies Studio North's feature and acceptance baseline. The student's instruction for this implementation turn sets the progress target: have roughly three quarters of the January project complete now.

| Course topic in the supplied PDF | Studio North work in this checkpoint | State |
| --- | --- | --- |
| TypeScript, async modules, and Zod | Strict TypeScript; server-side Zod schemas for login, task, membership, and comment inputs | Implemented |
| React state, forms, async UI, and accessibility | Server-rendered board; isolated comments/activity Client Component with local state, pending/disabled button, inline error and status feedback; accessible labels and live regions | Implemented for comments; other mutations remain server-form navigation |
| Next.js App Router, SSR/CSR, Server Actions | Async Server Component dashboard, Server Actions for mutations, path revalidation where the whole route must refresh | Implemented |
| PostgreSQL modeling, keys, constraints, migrations, seed data | Relational Prisma schema, PostgreSQL migration, isolated two-workspace demo seed | Implemented |
| ORM and typed data layer | Prisma 7 client/adapter, workspace-scoped reads, server actions, transactional status history | Implemented; repository/service extraction remains a maintainability improvement |
| Authentication, authorization, and OWASP awareness | Seeded password-hash login, signed HTTP-only session, workspace membership and role checks, Observer read-only behavior | Implemented for local classroom demo; real production account lifecycle remains a release gate |
| Vitest, Playwright, and GitHub Actions | Unit checks for overdue logic and Zod boundaries; read-only browser smoke flows; PostgreSQL-backed GitHub Actions quality workflow | Initial coverage implemented; deeper integration/security scenarios remain |
| Containers, staging deployment, collaboration | Migration deploy command and branch CI; Compose/staging runbook and preview environment | Remaining |
| Final project work, documentation, demo | Design note, security baseline, course mapping, seed data and project demo flow | In progress |

The feature baseline already implemented is the SRS Core: workspace/project/milestone/task creation and editing, task assignment and metadata, three board states, comments and status activity, assignee/status/overdue filters, derived overdue state, workspace isolation, Observer mutation rejection, and calculated workload counts. A task-create retry key avoids duplicate task rows after a repeated submission.

This checkpoint also adds user-facing loading and retry states, clearer empty-filter messages, keyboard skip/focus support, unpadded counts, and sample due dates that stay relative to the date the seed is run. The dashboard no longer displays database vendor or connection status. Comment submission now updates its local history section without invalidating and re-querying the whole dashboard route.

The local app has been started against its dedicated PostgreSQL database, seeded, and opened through the manager demo account. Lint, strict typecheck, unit tests, production build, and local read-only browser smoke checks are run for this checkpoint. Full write-path acceptance, database-failure retry behavior, and staged deployment are still outstanding.
