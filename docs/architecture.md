# Studio North — Architecture

## Project goal

A workspace-based project and task management application.
Core functionality takes priority over optional features.

## Technology stack

- Next.js App Router and React
- TypeScript
- PostgreSQL
- Prisma ORM (version 7 configuration)
- Zod for server-side input validation
- Vitest for unit and integration tests
- Playwright for end-to-end tests

Vitest and Playwright are installed for the initial unit and browser smoke checks. Database-backed integration coverage continues as a separate step.

## Application layers

1. App Router: routes, layouts, pages and HTTP handlers.
2. Features: feature-specific UI, input schemas and presentation logic.
3. Application services: business rules and use cases.
4. Authorization: identity, role and workspace access checks.
5. Repositories: scoped database queries.
6. PostgreSQL: persistent records and relational integrity.

## Current implementation boundary

- `src/app/page.tsx` is the async Server Component entry point. It reads the signed-in user and workspace-scoped data before rendering the board.
- `src/app/actions.ts` contains Server Actions. Each protected mutation checks the current session and workspace role at the server boundary.
- `src/features/tasks/comments-activity.tsx` is a narrow Client Component for the comments/activity disclosure. Only this section needs immediate local state while a comment is saving.
- `src/lib/validation.ts` and `src/lib/task-rules.ts` contain runtime input schemas and pure task rules.
- The route and Server Actions still call Prisma directly. Extracting feature queries and application services is a maintainability step for later project work; workspace scoping and authorization remain server-side.

## Architecture rules

- UI components must not access the database directly.
- Client-side code must not import server-only modules.
- Validate untrusted input on the server.
- Perform authorization for every protected read and mutation.
- Scope workspace queries to the authorized workspace.
- Save a task status change and its activity event atomically.
- Calculate overdue state from due date and current status.
- Never treat browser-supplied role or actor identifiers as trusted identity.

## Delivery order

1. Foundation and configuration — complete
2. Database schema, migration and seed data — complete
3. Demo login and workspace role enforcement — complete for the classroom demo
4. Workspace, project and milestone management — complete for Core
5. Tasks and status board — complete for Core
6. Comments, activity and filtering — complete for Core
7. Initial unit/browser checks and CI — implemented; deeper integration/security coverage and demo evidence — remaining
