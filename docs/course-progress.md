# Course and project progress

The course specification supplies the learning sequence. The SRS supplies Studio North's feature and acceptance baseline. The student's instruction for this implementation turn sets the progress target: have roughly three quarters of the January project complete now.

| Course topic in the supplied PDF | Studio North work in this checkpoint | State |
| --- | --- | --- |
| PostgreSQL modeling, keys, constraints, migrations, seed data | Relational Prisma schema, PostgreSQL migration, isolated two-workspace demo seed | Implemented |
| ORM and typed data layer | Prisma 7 client/adapter, workspace-scoped reads, server actions, transactional status history | Implemented |
| Authentication and authorization | Seeded password-hash login, signed HTTP-only session, workspace membership and role checks, Observer read-only behavior | Implemented for local classroom demo |
| Testing and CI quality gates | Unit/integration/e2e coverage and GitHub Actions | Remaining |
| Containers, deployment, collaboration | Deployment runbook and release/demo environment | Remaining |
| Project work and final evaluation | Finish optional attachment stretch, run full acceptance walkthrough, prepare live demo and recording | Remaining |

The feature baseline already implemented is the SRS Core: workspace/project/milestone/task creation and editing, task assignment and metadata, three board states, comments and status activity, assignee/status/overdue filters, derived overdue state, workspace isolation, Observer mutation rejection, and calculated workload counts. A task-create retry key avoids duplicate task rows after a repeated submission.

This checkpoint also adds user-facing loading and retry states, clearer empty-filter messages, keyboard skip/focus support, unpadded counts, and sample due dates that stay relative to the date the seed is run. The dashboard no longer displays database vendor or connection status.

The local app has been started against its dedicated PostgreSQL database, seeded, and opened through the manager demo account. That confirms local setup and dashboard rendering; the full feature-by-feature acceptance walkthrough and outage/retry walkthrough are still outstanding.
