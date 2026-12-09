# Studio North — Verification Plan

## Automated checks

The repository now includes:

- `npm run lint` for static code quality.
- `npm run typecheck` for strict TypeScript analysis.
- `npm run test:unit` for pure business rules and Zod input boundaries.
- `npm run test:e2e` for read-only sign-in, workspace separation, and Observer UI smoke checks.
- A GitHub Actions workflow that starts PostgreSQL, migrates and seeds a disposable CI database, then runs all checks and a production build.

The browser checks use independent contexts and seeded demo identities. Local runs are read-only. A single comment-save smoke flow runs only when `CI=true`, against the workflow's disposable PostgreSQL service.

## Unit coverage

- Overdue calculation: past date and not Done is overdue.
- Due today is not overdue.
- Done tasks are not overdue.
- Invalid status transitions are rejected where transitions are restricted.

## Integration tests still to add

- Workspace queries do not return records from another workspace.
- A task cannot reference a milestone belonging to another project.
- Status and activity records are written atomically.
- Comments persist with author and timestamp.

## Security tests still to add

- Observer mutation requests are rejected server-side.
- A user without workspace access cannot read workspace data.
- Invalid request bodies are rejected.
- Failed writes do not produce misleading success responses.

## Additional end-to-end flows still to add

- Create a workspace, project, milestone and task.
- Move a task through Ready, Doing and Done.
- Refresh and verify persisted state.
- Add a comment and verify activity history.
- Verify the overdue filter and workspace separation.

These scenarios remain uncovered by the current automated checks. Treat them as a manual acceptance checklist before opening the deployment to public access; add focused integration and end-to-end coverage as the project approaches its final submission.
