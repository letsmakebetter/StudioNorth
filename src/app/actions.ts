"use server";

import { scryptSync, timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { db } from "@/lib/db";
import { clearCurrentUser, getCurrentUser, getMembership, setCurrentUser } from "@/lib/session";
import { commentSchema, loginSchema, membershipSchema, milestoneSchema, projectSchema, statusSchema, taskSchema, taskUpdateSchema, validationMessage, workspaceSchema } from "@/lib/validation";

type Status = "READY" | "DOING" | "DONE";
const unknownUserSalt = "StudioNorth-login-check";
const unknownUserHash = scryptSync("not-a-real-password", unknownUserSalt, 64);

class ActionError extends Error {}

function field(data: FormData, key: string) {
  return String(data.get(key) ?? "").trim();
}

function messagePath(workspaceId: string, key: "notice" | "error", message: string): never {
  redirect(`/?workspace=${encodeURIComponent(workspaceId)}&${key}=${encodeURIComponent(message)}`);
}

function actionError(error: unknown, fallback: string) {
  return error instanceof ZodError ? validationMessage(error) : error instanceof ActionError ? error.message : fallback;
}

async function requireRole(workspaceId: string, allowed: readonly string[]) {
  const context = await getMembership(workspaceId);
  if (!context) throw new ActionError("You do not have access to this workspace.");
  if (!allowed.includes(context.membership.role)) throw new ActionError("This demo role is read-only for that action.");
  return context;
}

export async function signInDemo(data: FormData) {
  if (process.env.NODE_ENV === "production") {
    redirect("/?error=Sign-in+is+not+available.+Contact+the+workspace+administrator.");
  }
  const parsed = loginSchema.safeParse({ email: field(data, "email").toLowerCase(), password: String(data.get("password") ?? "") });
  if (!parsed.success) redirect(`/?error=${encodeURIComponent(validationMessage(parsed.error))}`);
  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  const submitted = scryptSync(parsed.data.password, user?.passwordSalt ?? unknownUserSalt, 64);
  const saved = user ? Buffer.from(user.passwordHash, "hex") : unknownUserHash;
  if (submitted.length !== saved.length || !timingSafeEqual(submitted, saved)) redirect("/?error=Email+or+password+is+incorrect.");
  if (!user) redirect("/?error=Email+or+password+is+incorrect.");
  const membership = await db.workspaceMembership.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "asc" } });
  if (!membership) redirect("/?error=This+account+does+not+belong+to+a+workspace.");
  await setCurrentUser(user.id);
  revalidatePath("/");
  messagePath(membership.workspaceId, "notice", `Signed in as ${user.name}.`);
}

export async function signOutDemo() {
  await clearCurrentUser();
  redirect("/?notice=Signed+out.");
}

export async function createWorkspace(data: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/?error=Demo+accounts+are+not+available+yet.+Ask+a+workspace+manager+to+set+up+access.");
  const sourceWorkspaceId = field(data, "sourceWorkspaceId");
  try {
    await requireRole(sourceWorkspaceId, ["MANAGER"]);
  } catch {
    redirect("/?error=Only+a+workspace+manager+can+create+a+workspace.");
  }
  const parsed = workspaceSchema.safeParse({ name: field(data, "name"), description: field(data, "description") });
  if (!parsed.success) redirect(`/?error=${encodeURIComponent(validationMessage(parsed.error))}`);
  let workspaceId: string;
  try {
    const workspace = await db.$transaction(async (tx) => {
      const created = await tx.workspace.create({ data: parsed.data });
      await tx.workspaceMembership.create({ data: { workspaceId: created.id, userId: user.id, role: "MANAGER" } });
      return created;
    });
    workspaceId = workspace.id;
    revalidatePath("/");
  } catch {
    redirect("/?error=Workspace+could+not+be+saved.+Please+try+again+in+a+moment.");
  }
  messagePath(workspaceId, "notice", "Workspace created.");
}

export async function createProject(data: FormData) {
  const workspaceId = field(data, "workspaceId");
  let errorMessage: string | null = null;
  try {
    await requireRole(workspaceId, ["MANAGER"]);
    const parsed = projectSchema.parse({ workspaceId, name: field(data, "name"), description: field(data, "description") });
    await db.project.create({ data: parsed });
    revalidatePath("/");
  } catch (error) {
    errorMessage = actionError(error, "Project could not be saved. Retry from the form.");
  }
  if (errorMessage) messagePath(workspaceId, "error", errorMessage);
  messagePath(workspaceId, "notice", "Project created.");
}

export async function createMilestone(data: FormData) {
  const workspaceId = field(data, "workspaceId");
  let errorMessage: string | null = null;
  try {
    await requireRole(workspaceId, ["MANAGER"]);
    const parsed = milestoneSchema.parse({ workspaceId, projectId: field(data, "projectId"), name: field(data, "name"), dueDate: field(data, "dueDate") });
    const projectId = parsed.projectId;
    const project = await db.project.findFirst({ where: { id: projectId, workspaceId }, select: { id: true } });
    if (!project) throw new ActionError("Choose a project in this workspace.");
    await db.milestone.create({ data: { projectId, name: parsed.name, dueDate: parsed.dueDate } });
    revalidatePath("/");
  } catch (error) {
    errorMessage = actionError(error, "Milestone could not be saved.");
  }
  if (errorMessage) messagePath(workspaceId, "error", errorMessage);
  messagePath(workspaceId, "notice", "Milestone created.");
}

export async function addWorkspaceMember(data: FormData) {
  const workspaceId = field(data, "workspaceId");
  let errorMessage: string | null = null;
  try {
    await requireRole(workspaceId, ["MANAGER"]);
    const parsed = membershipSchema.parse({ workspaceId, userId: field(data, "userId"), role: field(data, "role") });
    const { userId, role } = parsed;
    const user = await db.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) throw new ActionError("Choose a team member.");
    await db.$transaction(async (tx) => {
      const existing = await tx.workspaceMembership.findUnique({
        where: { workspaceId_userId: { workspaceId, userId } },
        select: { role: true },
      });
      if (existing?.role === "MANAGER" && role !== "MANAGER") {
        const managerCount = await tx.workspaceMembership.count({ where: { workspaceId, role: "MANAGER" } });
        if (managerCount <= 1) throw new ActionError("Keep at least one manager in this workspace.");
      }
      await tx.workspaceMembership.upsert({
        where: { workspaceId_userId: { workspaceId, userId } },
        update: { role },
        create: { workspaceId, userId, role },
      });
    }, { isolationLevel: "Serializable" });
    revalidatePath("/");
  } catch (error) {
    errorMessage = actionError(error, "Membership could not be saved.");
  }
  if (errorMessage) messagePath(workspaceId, "error", errorMessage);
  messagePath(workspaceId, "notice", "Workspace membership saved.");
}

export async function createTask(data: FormData) {
  const workspaceId = field(data, "workspaceId");
  let errorMessage: string | null = null;
  try {
    await requireRole(workspaceId, ["MANAGER"]);
    const parsed = taskSchema.parse({
      workspaceId, projectId: field(data, "projectId"), milestoneId: field(data, "milestoneId"), assigneeId: field(data, "assigneeId"),
      title: field(data, "title"), description: field(data, "description"), priority: field(data, "priority") || "MEDIUM",
      estimate: field(data, "estimate") || "1", dueDate: field(data, "dueDate"), idempotencyKey: field(data, "idempotencyKey"),
    });
    const { projectId, title, description, priority, estimate, dueDate, idempotencyKey } = parsed;
    const project = await db.project.findFirst({ where: { id: projectId, workspaceId }, select: { id: true } });
    if (!project) throw new ActionError("Choose a project in this workspace.");
    const assigneeId = parsed.assigneeId || null;
    if (assigneeId) {
      const assigned = await db.workspaceMembership.findFirst({ where: { workspaceId, userId: assigneeId, role: { in: ["MANAGER", "MEMBER"] } } });
      if (!assigned) throw new ActionError("Choose a manager or member from this workspace.");
    }
    const milestoneId = parsed.milestoneId || null;
    if (milestoneId && !(await db.milestone.findFirst({ where: { id: milestoneId, projectId } }))) throw new ActionError("Choose a milestone from this project.");
    await db.$transaction(async (tx) => {
      const previous = await tx.taskCreateReceipt.findUnique({ where: { idempotencyKey } });
      if (previous) return;
      const task = await tx.task.create({
        data: {
          projectId, milestoneId, assigneeId, title,
          description, priority, estimate, dueDate,
        },
      });
      await tx.taskCreateReceipt.create({ data: { idempotencyKey, taskId: task.id } });
    });
    revalidatePath("/");
  } catch (error) {
    const key = field(data, "idempotencyKey");
    const receipt = key ? await db.taskCreateReceipt.findUnique({ where: { idempotencyKey: key } }).catch(() => null) : null;
    if (receipt) {
      revalidatePath("/");
      messagePath(workspaceId, "notice", "This task is already on the board. No duplicate was added.");
    }
    errorMessage = actionError(error, "Task could not be saved. Please try again in a moment.");
    if (key) redirect(`/?workspace=${encodeURIComponent(workspaceId)}&retryKey=${encodeURIComponent(key)}&error=${encodeURIComponent(errorMessage)}`);
  }
  if (errorMessage) messagePath(workspaceId, "error", errorMessage);
  messagePath(workspaceId, "notice", "Task created.");
}

export async function updateTask(data: FormData) {
  const workspaceId = field(data, "workspaceId");
  let errorMessage: string | null = null;
  try {
    await requireRole(workspaceId, ["MANAGER"]);
    const taskId = field(data, "taskId");
    const task = await db.task.findFirst({ where: { id: taskId, project: { workspaceId } }, select: { projectId: true } });
    if (!task) throw new ActionError("Task not found in this workspace.");
    const parsed = taskUpdateSchema.parse({
      milestoneId: field(data, "milestoneId"), assigneeId: field(data, "assigneeId"), title: field(data, "title"),
      description: field(data, "description"), priority: field(data, "priority"), estimate: field(data, "estimate"), dueDate: field(data, "dueDate"),
    });
    const { title, description, priority, estimate, dueDate } = parsed;
    const assigneeId = parsed.assigneeId || null;
    if (assigneeId && !(await db.workspaceMembership.findFirst({ where: { workspaceId, userId: assigneeId, role: { in: ["MANAGER", "MEMBER"] } } }))) throw new ActionError("Choose a manager or member from this workspace.");
    const milestoneId = parsed.milestoneId || null;
    if (milestoneId && !(await db.milestone.findFirst({ where: { id: milestoneId, projectId: task.projectId } }))) throw new ActionError("Choose a milestone from this project.");
    await db.task.update({ where: { id: taskId }, data: {
      title, description, assigneeId, priority, estimate, dueDate, milestoneId,
    } });
    revalidatePath("/");
  } catch (error) {
    errorMessage = actionError(error, "Task could not be updated. Retry the save.");
  }
  if (errorMessage) messagePath(workspaceId, "error", errorMessage);
  messagePath(workspaceId, "notice", "Task details updated.");
}

export async function moveTask(data: FormData) {
  const workspaceId = field(data, "workspaceId");
  let errorMessage: string | null = null;
  try {
    const { user } = await requireRole(workspaceId, ["MANAGER", "MEMBER"]);
    const taskId = field(data, "taskId");
    const toStatus = statusSchema.parse(field(data, "toStatus")) as Status;
    await db.$transaction(async (tx) => {
      const task = await tx.task.findFirst({ where: { id: taskId, project: { workspaceId } }, select: { id: true, status: true } });
      if (!task) throw new ActionError("Task not found in this workspace.");
      if (task.status === toStatus) return;
      const updated = await tx.task.updateMany({ where: { id: task.id, status: task.status }, data: { status: toStatus } });
      if (updated.count !== 1) throw new ActionError("Another save moved this task first. Reload the board and choose its next status.");
      await tx.taskActivity.create({ data: { taskId, actorId: user.id, fromStatus: task.status, toStatus } });
    });
    revalidatePath("/");
  } catch (error) {
    errorMessage = actionError(error, "Status could not be saved. Reload and retry.");
  }
  if (errorMessage) messagePath(workspaceId, "error", errorMessage);
  messagePath(workspaceId, "notice", "Status and activity were saved together.");
}

export type AddCommentResult = {
  comment: { id: string; body: string; authorName: string; createdAt: string } | null;
  error: string | null;
};

export async function addComment(data: FormData): Promise<AddCommentResult> {
  try {
    const workspaceId = field(data, "workspaceId");
    const { user } = await requireRole(workspaceId, ["MANAGER", "MEMBER"]);
    const parsed = commentSchema.safeParse({ workspaceId, taskId: field(data, "taskId"), body: field(data, "body") });
    if (!parsed.success) return { comment: null, error: validationMessage(parsed.error) };
    const taskId = parsed.data.taskId;
    if (!(await db.task.findFirst({ where: { id: taskId, project: { workspaceId } }, select: { id: true } }))) {
      return { comment: null, error: "Task not found in this workspace." };
    }
    const comment = await db.taskComment.create({
      data: { taskId, authorId: user.id, body: parsed.data.body },
      select: { id: true, body: true, createdAt: true, author: { select: { name: true } } },
    });
    return {
      comment: { id: comment.id, body: comment.body, authorName: comment.author.name, createdAt: comment.createdAt.toISOString() },
      error: null,
    };
  } catch (error) {
    return { comment: null, error: actionError(error, "Comment could not be saved. Please try again.") };
  }
}
