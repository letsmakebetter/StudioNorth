import { randomUUID } from "node:crypto";
import Link from "next/link";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { CommentsActivity } from "@/features/tasks/comments-activity";
import { daysUntilDue, isOverdue } from "@/lib/task-rules";
import {
  addWorkspaceMember,
  createMilestone,
  createProject,
  createTask,
  createWorkspace,
  deleteMilestone,
  deleteProject,
  deleteTask,
  deleteWorkspace,
  moveTask,
  removeWorkspaceMember,
  signIn,
  signOutDemo,
  updateMilestone,
  updateProject,
  updateTask,
  updateWorkspace,
  updateWorkspaceMember,
} from "@/app/actions";

const columns = [
  { id: "READY", label: "Ready", tone: "ready" },
  { id: "DOING", label: "Doing", tone: "doing" },
  { id: "DONE", label: "Done", tone: "done" },
] as const;
const priorities = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
const labels: Record<string, string> = { LOW: "Low", MEDIUM: "Medium", HIGH: "High", URGENT: "Urgent" };
const statusLabels: Record<string, string> = { READY: "Ready", DOING: "Doing", DONE: "Done" };
const dateValue = (date: Date | null) => date?.toISOString().slice(0, 10) ?? "";
const dateLabel = (date: Date) => new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(date);

type Search = Promise<Record<string, string | string[] | undefined>>;

export const instant = false;

export default async function Home({ searchParams }: { searchParams: Search }) {
  const query = await searchParams;
  const user = await getCurrentUser();
  if (!user) return <main className="login-shell"><section className="login-card"><Link className="brand login-brand" href="/"><span className="brand-mark">SN</span><span>studio<span className="brand-light">north</span></span></Link><div className="eyebrow">PROJECT PLANNING</div><h1>Welcome to Studio North</h1><p className="login-intro">Sign in to open your workspace.</p>{typeof query.notice === "string" && <p className="alert success" role="status">{query.notice}</p>}{typeof query.error === "string" && <p className="alert error" role="alert">{query.error}</p>}<form action={signIn} className="login-form"><label>Email<input type="email" name="email" autoComplete="username" required placeholder={process.env.NODE_ENV === "production" ? "name@example.com" : "manager@studionorth.local"} /></label><label>Password<input type="password" name="password" autoComplete="current-password" required /></label><button className="button primary" type="submit">Sign in</button></form><p className="login-footnote">Use the workspace account details provided by your workspace manager.</p></section></main>;

  const memberships = await db.workspaceMembership.findMany({ where: { userId: user.id }, include: { workspace: true }, orderBy: { workspace: { name: "asc" } } });
  const selectedId = typeof query.workspace === "string" ? query.workspace : memberships[0]?.workspaceId;
  const active = memberships.find((membership) => membership.workspaceId === selectedId) ?? memberships[0];
  if (!active) return <main className="state-shell"><section className="state-card"><span className="brand-mark">SN</span><h1>No workspace available</h1><p>This account has not been added to a workspace yet. Ask a workspace manager for access.</p><form action={signOutDemo}><button className="button secondary" type="submit">Sign out</button></form></section></main>;

  const canManage = active.role === "MANAGER";
  const canWork = active.role === "MANAGER" || active.role === "MEMBER";
  const demoUsers = canManage ? await db.user.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }) : [];
  const [projects, people] = await Promise.all([
    db.project.findMany({ where: { workspaceId: active.workspaceId }, include: { milestones: { orderBy: { createdAt: "asc" } } }, orderBy: { createdAt: "asc" } }),
    db.workspaceMembership.findMany({ where: { workspaceId: active.workspaceId }, include: { user: true }, orderBy: { user: { name: "asc" } } }),
  ]);
  const projectIds = projects.map((project) => project.id);
  const requestedProjectId = typeof query.project === "string" ? query.project : "";
  const projectFilter = projectIds.includes(requestedProjectId) ? requestedProjectId : "";
  const visibleProjectIds = projectFilter ? [projectFilter] : projectIds;
  const allTasks = projectIds.length ? await db.task.findMany({ where: { projectId: { in: projectIds } }, select: { id: true, projectId: true, status: true, dueDate: true, assigneeId: true } }) : [];
  const assigneeFilter = typeof query.assignee === "string" ? query.assignee : "";
  const statusFilter = typeof query.status === "string" ? query.status : "";
  const overdueOnly = query.overdue === "on";
  const hasActiveFilters = Boolean(assigneeFilter || statusFilter || overdueOnly || projectFilter);
  const retryKey = typeof query.retryKey === "string" ? query.retryKey : randomUUID();
  const tasks = projectIds.length ? await db.task.findMany({
    where: {
      projectId: { in: visibleProjectIds },
      ...(assigneeFilter ? { assigneeId: assigneeFilter } : {}),
      ...(statusFilter && ["READY", "DOING", "DONE"].includes(statusFilter) ? { status: statusFilter as "READY" | "DOING" | "DONE" } : {}),
      ...(overdueOnly ? { dueDate: { lt: new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`) }, status: { not: "DONE" } } : {}),
    },
    include: {
      project: true,
      milestone: true,
      assignee: true,
      comments: { include: { author: true }, orderBy: { createdAt: "desc" } },
      activities: { include: { actor: true }, orderBy: { occurredAt: "desc" }, take: 5 },
    },
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
  }) : [];
  const countByPerson = new Map<string, number>();
  for (const task of allTasks) if (task.status !== "DONE" && task.assigneeId) countByPerson.set(task.assigneeId, (countByPerson.get(task.assigneeId) ?? 0) + 1);
  const today = new Date().toISOString().slice(0, 10);
  const overdueCount = allTasks.filter((task) => isOverdue(task.dueDate, task.status, today)).length;
  const notices = typeof query.notice === "string" ? query.notice : "";
  const errors = typeof query.error === "string" ? query.error : "";

  return (
    <main id="main-content" tabIndex={-1} className="app-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <aside className="sidebar">
        <Link className="brand" href="/" aria-label="Studio North home"><span className="brand-mark">SN</span><span>studio<span className="brand-light">north</span></span></Link>
        <div className="side-label">WORKSPACES</div>
        <nav className="workspace-list" aria-label="Workspaces">
          {memberships.map(({ workspace, workspaceId }) => <a className={`workspace-link ${workspaceId === active.workspaceId ? "selected" : ""}`} href={`/?workspace=${workspaceId}`} key={workspaceId}><span className="workspace-dot" />{workspace.name}<span className="workspace-count">{workspaceId === active.workspaceId ? tasks.length : ""}</span></a>)}
        </nav>
        {canManage && <details className="sidebar-create"><summary>＋ Add workspace</summary><form action={createWorkspace} className="stack-form"><input type="hidden" name="sourceWorkspaceId" value={active.workspaceId} /><label>Name<input name="name" minLength={2} maxLength={80} required placeholder="Workspace name" /></label><label>Description<input name="description" maxLength={300} placeholder="What are you planning?" /></label><button className="button primary" type="submit">Create workspace</button></form></details>}
        <div className="sidebar-bottom"><span className="online-dot" />Project delivery workspace</div>
      </aside>

      <section className="main-area">
        <header className="topbar"><div className="breadcrumbs"><span>Workspaces</span><b>/</b><strong>{active.workspace.name}</strong></div><div className="top-actions"><div className="avatar" aria-hidden="true">{user.name.split(" ").map((part) => part[0]).join("")}</div><span className="signed-in-name">{user.name}</span><form action={signOutDemo}><button className="text-button" type="submit">Sign out</button></form></div></header>
        <div className="content">
          <div className="page-heading"><div><div className="eyebrow">PROJECT DELIVERY</div><h1>{active.workspace.name}</h1><p>{active.workspace.description || "A shared space for client work, milestones, and the next clear action."}</p></div><div className="role-switch"><span>YOUR ROLE</span><span className="role-badge">{active.role.toLowerCase()}</span><span className="role-user">{user.name}</span></div></div>

          {canManage && <details className="workspace-settings"><summary>Workspace settings</summary><div className="workspace-settings-panel"><form action={updateWorkspace} className="settings-form"><input type="hidden" name="workspaceId" value={active.workspaceId} /><label>Workspace name<input name="name" minLength={2} maxLength={80} required defaultValue={active.workspace.name} /></label><label>Description<input name="description" maxLength={300} defaultValue={active.workspace.description} /></label><button className="button small" type="submit">Save workspace</button></form><details className="danger-menu"><summary>Delete workspace</summary><p className="danger-note">This permanently removes this workspace, its projects, milestones, tasks, comments, and activity. Keep at least one workspace to continue.</p><form action={deleteWorkspace}><input type="hidden" name="workspaceId" value={active.workspaceId} /><button className="button danger-button" type="submit">Delete workspace and its data</button></form></details></div></details>}

          {notices && <p className="alert success" role="status">{notices}</p>}{errors && <p className="alert error" role="alert">{errors}{typeof query.retryKey === "string" ? " Check the board first. If the task is not there, re-enter the details and try again; this retry will not add a duplicate." : " Please try again in a moment."}</p>}

          <section className="summary-grid" aria-label="Workspace summary"><article className="summary-card"><span>ACTIVE PROJECTS</span><strong>{projects.length}</strong><small>Across this workspace</small></article><article className="summary-card"><span>OPEN TASKS</span><strong>{allTasks.filter((task) => task.status !== "DONE").length}</strong><small>Ready and in progress</small></article><article className="summary-card"><span>OVERDUE</span><strong className={overdueCount ? "number-alert" : ""}>{overdueCount}</strong><small>Calculated from due date</small></article><article className="summary-card"><span>TEAM MEMBERS</span><strong>{people.filter((person) => person.role !== "OBSERVER").length}</strong><small>{people.filter((person) => person.role === "OBSERVER").length} observer{people.filter((person) => person.role === "OBSERVER").length === 1 ? "" : "s"}</small></article></section>

          <section className="project-strip"><div className="project-heading"><div><div className="eyebrow">IN THIS WORKSPACE</div><h2>Projects & milestones</h2></div>{canManage && <div className="project-actions"><details className="inline-create"><summary className="button secondary">＋ Project</summary><form action={createProject} className="popover-form"><input type="hidden" name="workspaceId" value={active.workspaceId} /><label>Project name<input name="name" minLength={2} maxLength={100} required placeholder="Project name" /></label><label>Short description<input name="description" maxLength={400} placeholder="Project focus" /></label><button className="button primary" type="submit">Create project</button></form></details><details className="inline-create"><summary className="button secondary">＋ Member</summary><form action={addWorkspaceMember} className="popover-form"><input type="hidden" name="workspaceId" value={active.workspaceId} /><label>Team member<select name="userId">{demoUsers.map((person) => <option value={person.id} key={person.id}>{person.name}</option>)}</select></label><label>Workspace role<select name="role"><option value="MEMBER">Member</option><option value="MANAGER">Manager</option><option value="OBSERVER">Observer</option></select></label><button className="button primary" type="submit">Save membership</button></form></details></div>}</div>
            {projects.length ? <div className="project-list">{projects.map((project) => <div className="project-entry" key={project.id}><Link className={"project-chip" + (projectFilter === project.id ? " selected" : "")} href={"/?workspace=" + active.workspaceId + "&project=" + project.id} aria-pressed={projectFilter === project.id}><span className="project-icon">▧</span><div><strong>{project.name}</strong><small>{project.milestones.length} milestone{project.milestones.length === 1 ? "" : "s"} · {allTasks.filter((task) => task.projectId === project.id).length} tasks</small></div></Link>{canManage && <details className="project-manage"><summary>Manage project & milestones</summary><div className="project-manage-panel"><form action={updateProject} className="manage-form"><input type="hidden" name="workspaceId" value={active.workspaceId} /><input type="hidden" name="projectId" value={project.id} /><label>Project name<input name="name" minLength={2} maxLength={100} required defaultValue={project.name} /></label><label>Description<input name="description" maxLength={400} defaultValue={project.description} /></label><button className="button small" type="submit">Save project</button></form><div className="milestone-manage-list"><strong>Milestones</strong>{project.milestones.length ? project.milestones.map((milestone) => <details className="milestone-manage" key={milestone.id}><summary>{milestone.name}<span>{milestone.dueDate ? dateLabel(milestone.dueDate) : "No due date"}</span></summary><div className="milestone-manage-panel"><form action={updateMilestone} className="manage-form"><input type="hidden" name="workspaceId" value={active.workspaceId} /><input type="hidden" name="projectId" value={project.id} /><input type="hidden" name="milestoneId" value={milestone.id} /><label>Milestone name<input name="name" minLength={2} maxLength={100} required defaultValue={milestone.name} /></label><label>Due date<input name="dueDate" type="date" defaultValue={dateValue(milestone.dueDate)} /></label><button className="button small" type="submit">Save milestone</button></form><details className="danger-menu"><summary>Delete milestone</summary><p className="danger-note">Tasks will remain in the project without a milestone.</p><form action={deleteMilestone}><input type="hidden" name="workspaceId" value={active.workspaceId} /><input type="hidden" name="milestoneId" value={milestone.id} /><button className="button danger-button" type="submit">Delete milestone</button></form></details></div></details>) : <span className="muted">No milestones yet.</span>}</div><details className="danger-menu"><summary>Delete project</summary><p className="danger-note">This permanently removes this project, its milestones, tasks, comments, and activity.</p><form action={deleteProject}><input type="hidden" name="workspaceId" value={active.workspaceId} /><input type="hidden" name="projectId" value={project.id} /><button className="button danger-button" type="submit">Delete project and its data</button></form></details></div></details>}</div>)}{canManage && <details className="inline-create milestone-create"><summary className="milestone-add">＋ Milestone</summary><form action={createMilestone} className="popover-form"><input type="hidden" name="workspaceId" value={active.workspaceId} /><label>Project<select name="projectId" required>{projects.map((project) => <option value={project.id} key={project.id}>{project.name}</option>)}</select></label><label>Milestone name<input name="name" minLength={2} maxLength={100} required placeholder="e.g. Design approval" /></label><label>Due date<input name="dueDate" type="date" /></label><button className="button primary" type="submit">Add milestone</button></form></details>}</div> : <p className="empty-small">No project yet. Create one to start planning.</p>}
          </section>

          <section className="board-section"><div className="board-heading"><div><div className="eyebrow">TEAM WORKFLOW</div><h2>Task board <span>{tasks.length}</span></h2></div><form className="filters" method="get"><input type="hidden" name="workspace" value={active.workspaceId} />{projectFilter && <input type="hidden" name="project" value={projectFilter} />}<label><span className="sr-only">Filter by assignee</span><select name="assignee" defaultValue={assigneeFilter}><option value="">All assignees</option>{people.filter((person) => person.role !== "OBSERVER").map(({ user: person }) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label><label><span className="sr-only">Filter by status</span><select name="status" defaultValue={statusFilter}><option value="">All statuses</option>{columns.map((column) => <option key={column.id} value={column.id}>{column.label}</option>)}</select></label><label className="overdue-check"><input type="checkbox" name="overdue" value="on" defaultChecked={overdueOnly} /> Overdue only</label><button className="button small" type="submit">Apply filters</button>{(assigneeFilter || statusFilter || overdueOnly || projectFilter) && <a className="text-button" href={`/?workspace=${active.workspaceId}`}>Clear filters</a>}</form></div>
          <div className="board-grid">{columns.map((column) => { const lane = tasks.filter((task) => task.status === column.id); return <section className={`board-column ${column.tone}`} aria-labelledby={`column-${column.id}`} key={column.id}><div className="column-heading"><h3 id={`column-${column.id}`}><i />{column.label}</h3><span>{lane.length}</span></div>{canManage && column.id === "READY" && projects.length > 0 && <details className="new-task" open={typeof query.retryKey === "string"}><summary>＋ Add task</summary><form action={createTask} className="task-form"><input type="hidden" name="workspaceId" value={active.workspaceId} /><input type="hidden" name="idempotencyKey" value={retryKey} /><label>Task title<input name="title" minLength={2} maxLength={140} required placeholder="What needs to get done?" /></label><label>Project<select name="projectId" required>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label><label>Description<textarea name="description" maxLength={1200} rows={2} placeholder="A few useful details" /></label><div className="form-row"><label>Assignee<select name="assigneeId"><option value="">Unassigned</option>{people.filter((person) => person.role !== "OBSERVER").map(({ user: person }) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label><label>Milestone<select name="milestoneId"><option value="">No milestone</option>{projects.flatMap((project) => project.milestones.map((milestone) => <option key={milestone.id} value={milestone.id}>{project.name} · {milestone.name}</option>))}</select></label></div><div className="form-row"><label>Priority<select name="priority" defaultValue="MEDIUM">{priorities.map((priority) => <option key={priority} value={priority}>{labels[priority]}</option>)}</select></label><label>Estimate (hours)<input name="estimate" type="number" min="1" max="500" defaultValue="2" required /></label></div><label>Due date<input name="dueDate" type="date" /></label><button className="button primary" type="submit">Save task</button><small className="retry-note">If the save does not finish, you can retry without adding a duplicate.</small></form></details>}{lane.length ? lane.map((task) => { const overdue = isOverdue(task.dueDate, task.status, today); const dueInDays = daysUntilDue(task.dueDate, today); return <article className={`task-card task-${task.status.toLowerCase()}${overdue ? " task-overdue" : ""}`} key={task.id}><div className="task-kicker"><span>{task.project.name}</span><div className="task-dates">{overdue && <b className="overdue-badge">OVERDUE</b>}<span>Created {dateLabel(task.createdAt)}</span><span className="task-due">{task.dueDate ? <>Due {dateLabel(task.dueDate)}{dueInDays !== null && dueInDays >= 0 && dueInDays <= 3 && <b className={`due-warning ${dueInDays <= 1 ? "urgent" : "soon"}`} aria-label={dueInDays <= 1 ? "Due within one day" : "Due within three days"} title={dueInDays <= 1 ? "Due within one day" : "Due within three days"}>!</b>}</> : "No due date"}</span></div></div><h4>{task.title}</h4>{task.description && <p className="task-description">{task.description}</p>}<div className="task-meta"><span className={`priority priority-${task.priority.toLowerCase()}`}><i />{labels[task.priority]}</span><span>◷ {task.estimate}h</span></div><div className="task-assignee"><span className="mini-avatar">{task.assignee?.name.split(" ").map((part) => part[0]).join("") ?? "—"}</span><span>{task.assignee?.name ?? "Unassigned"}</span>{task.milestone && <span className="milestone-pill">◆ {task.milestone.name}</span>}</div>{canManage && <details className="edit-task"><summary>Edit task</summary><form action={updateTask} className="task-form compact"><input type="hidden" name="workspaceId" value={active.workspaceId} /><input type="hidden" name="taskId" value={task.id} /><label>Project<select name="projectId" defaultValue={task.projectId}>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label><label>Title<input name="title" minLength={2} maxLength={140} required defaultValue={task.title} /></label><label>Description<textarea name="description" maxLength={1200} rows={2} defaultValue={task.description} /></label><div className="form-row"><label>Assignee<select name="assigneeId" defaultValue={task.assigneeId ?? ""}><option value="">Unassigned</option>{people.filter((person) => person.role !== "OBSERVER").map(({ user: person }) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label><label>Milestone<select name="milestoneId" defaultValue={task.milestoneId ?? ""}><option value="">No milestone</option>{projects.flatMap((project) => project.milestones.map((milestone) => <option key={milestone.id} value={milestone.id}>{project.name} · {milestone.name}</option>))}</select></label></div><div className="form-row"><label>Priority<select name="priority" defaultValue={task.priority}>{priorities.map((priority) => <option key={priority} value={priority}>{labels[priority]}</option>)}</select></label><label>Estimate<input name="estimate" type="number" min="1" max="500" required defaultValue={task.estimate} /></label></div><label>Due date<input name="dueDate" type="date" defaultValue={dateValue(task.dueDate)} /></label><button className="button small" type="submit">Save changes</button></form></details>}{canManage && <details className="danger-menu task-delete"><summary>Delete task</summary><p className="danger-note">This permanently removes the task, its comments, and status activity.</p><form action={deleteTask}><input type="hidden" name="workspaceId" value={active.workspaceId} /><input type="hidden" name="taskId" value={task.id} /><button className="button danger-button" type="submit">Delete task and its history</button></form></details>}
              {canWork && <form action={moveTask} className="move-form"><input type="hidden" name="workspaceId" value={active.workspaceId} /><input type="hidden" name="taskId" value={task.id} /><label><span>Move to</span><select name="toStatus" defaultValue={task.status}>{columns.map((next) => <option key={next.id} value={next.id}>{next.label}</option>)}</select></label><button className="button move-button" type="submit">Move →</button></form>}
              <CommentsActivity
                workspaceId={active.workspaceId}
                taskId={task.id}
                canComment={canWork}
                comments={task.comments.map((comment) => ({ id: comment.id, body: comment.body, authorName: comment.author.name, createdAt: comment.createdAt.toISOString() }))}
                activities={task.activities.map((activity) => ({
                  id: activity.id,
                  actorName: activity.actor.name,
                  fromStatus: statusLabels[activity.fromStatus],
                  toStatus: statusLabels[activity.toStatus],
                  occurredAt: activity.occurredAt.toISOString(),
                }))}
              />
            </article>; }) : <p className="empty-lane">{hasActiveFilters ? `No matching tasks in ${column.label}.` : column.id === "READY" ? "No tasks yet. Add one when you are ready." : `No tasks in ${column.label} yet.`}</p>}</section>; })}</div>
          </section>

          <section className="workload-section"><div><div className="eyebrow">CAPACITY SNAPSHOT</div><h2>Open tasks by person</h2></div><div className="workload-list">{people.filter((person) => person.role !== "OBSERVER").map(({ user: person }) => <div className="workload-person" key={person.id}><span className="mini-avatar">{person.name.split(" ").map((part) => part[0]).join("")}</span><span>{person.name}</span><b>{countByPerson.get(person.id) ?? 0} open</b></div>)}</div></section>
          {canManage && <details className="team-settings"><summary>Manage team names and roles</summary><div className="team-settings-list">{people.map(({ user: person, role }) => <div className="team-member-edit" key={person.id}><form action={updateWorkspaceMember} className="member-edit-form"><input type="hidden" name="workspaceId" value={active.workspaceId} /><input type="hidden" name="userId" value={person.id} /><label>Display name<input name="name" minLength={2} maxLength={100} required defaultValue={person.name} /></label><label>Workspace role<select name="role" defaultValue={role}><option value="MANAGER">Manager</option><option value="MEMBER">Member</option><option value="OBSERVER">Observer</option></select></label><label>Temporary password<input name="password" type="password" minLength={16} maxLength={128} autoComplete="new-password" placeholder="Leave blank to keep current" /></label><button className="button small" type="submit">Save member</button></form>{person.id !== user.id && <details className="danger-menu"><summary>Remove access</summary><p className="danger-note">Any tasks assigned to this person in this workspace will become unassigned. Their account remains available to other workspaces.</p><form action={removeWorkspaceMember}><input type="hidden" name="workspaceId" value={active.workspaceId} /><input type="hidden" name="userId" value={person.id} /><button className="button danger-button" type="submit">Remove from workspace</button></form></details>}</div>)}</div></details>}

          <footer className="page-footer">Studio North · SFWE475</footer>
        </div>
      </section>
    </main>
  );
}
