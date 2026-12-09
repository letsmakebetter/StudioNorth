# Studio North — Design note

## Tables and relationships

`Workspace` owns projects. `WorkspaceMembership` joins a user to a workspace and stores that workspace's role. Each project has milestones and tasks. A task belongs to one project and may reference a milestone only within that project; a composite foreign key protects that rule. A task can be assigned to one user. `TaskComment` stores discussion with an author and timestamp. `TaskActivity` stores each successful status transition with its actor, previous and next status, and timestamp. `TaskCreateReceipt` associates a retry key with a created task so a repeated submission cannot create a second task.

Status and priority use PostgreSQL enums. Estimates are positive whole hours. Dates use PostgreSQL `DATE` and the application compares them as UTC calendar dates. Overdue is derived as `dueDate < today AND status != DONE`; it is never stored as a second flag.

## One request from browser to database

When a manager submits a new task, the browser sends a server action with the project, milestone, assignee, title, description, priority, estimate, due date, workspace ID, and a retry key. The action validates the values with Zod, reads the signed session, checks the user's membership and Manager role, and confirms the project, milestone, and assignee all belong to the selected workspace. A Prisma transaction checks the retry key, inserts the task, and inserts its receipt. On success, Next.js revalidates the board and shows a saved message. On failure, the page shows a non-sensitive error; the retry key stays in the URL and form, so re-entering and resubmitting the task reuses the same key.

Task movement follows the same boundary checks. In one Prisma transaction, the server reads the current status, conditionally updates it only if it has not changed in the meantime, then appends the activity event. If a concurrent save won first, the second request reports that the board should be reloaded; it does not overwrite the first event.

The dashboard is an async Server Component: it reads the session and authorized workspace data, then renders the board. Comments and activity are a focused Client Component because adding a comment needs local pending, error, and success states. Its Server Action rechecks the session, role, workspace, task, and Zod input, then returns only the created comment's safe display fields. The client appends that comment to its local list; it does not invalidate and re-query the whole dashboard route. Other mutations still use route revalidation where several server-rendered sections need to change.

## Authorization boundary and limitations

Local seeded demo accounts use a classroom password stored as salted scrypt hashes. Production accounts are provisioned separately with unique passwords. Successful login creates a signed HTTP-only cookie; each page load and write action checks the session and the selected workspace membership. Observer actions are omitted from the rendered interface and rejected by the server. Failed sign-ins have a database-backed per-email limit, and an operator-only password reset exists for account recovery. Public signup and email recovery are not implemented; deploy as an invite-only classroom demo after the release checks in the runbook.
