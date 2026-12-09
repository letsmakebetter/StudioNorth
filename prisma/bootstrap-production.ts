import { randomBytes, scryptSync } from "node:crypto";
import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { z } from "zod";
import { PrismaClient } from "../src/generated/prisma/client";

config({ path: ".env.production.local", override: true });

const required = (name: string) => process.env[name] ?? "";
const accountSchema = z.object({
  managerName: z.string().trim().min(2).max(100),
  managerEmail: z.email(),
  managerPassword: z.string().min(16).max(128),
  memberName: z.string().trim().min(2).max(100),
  memberEmail: z.email(),
  memberPassword: z.string().min(16).max(128),
  observerName: z.string().trim().min(2).max(100),
  observerEmail: z.email(),
  observerPassword: z.string().min(16).max(128),
}).superRefine((value, context) => {
  const emails = [value.managerEmail, value.memberEmail, value.observerEmail].map((email) => email.toLowerCase());
  if (new Set(emails).size !== emails.length) context.addIssue({ code: "custom", message: "Use three different email addresses." });
});

function passwordFields(password: string) {
  const passwordSalt = randomBytes(16).toString("hex");
  return { passwordSalt, passwordHash: scryptSync(password, passwordSalt, 64).toString("hex") };
}

function dateFromToday(offset: number) {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + offset);
  return date;
}

async function main() {
  if (process.env.NODE_ENV !== "production") {
    throw new Error("Production bootstrap only runs when NODE_ENV=production.");
  }
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required.");
  const parsed = accountSchema.safeParse({
    managerName: required("BOOTSTRAP_MANAGER_NAME"), managerEmail: required("BOOTSTRAP_MANAGER_EMAIL").toLowerCase(), managerPassword: required("BOOTSTRAP_MANAGER_PASSWORD"),
    memberName: required("BOOTSTRAP_MEMBER_NAME"), memberEmail: required("BOOTSTRAP_MEMBER_EMAIL").toLowerCase(), memberPassword: required("BOOTSTRAP_MEMBER_PASSWORD"),
    observerName: required("BOOTSTRAP_OBSERVER_NAME"), observerEmail: required("BOOTSTRAP_OBSERVER_EMAIL").toLowerCase(), observerPassword: required("BOOTSTRAP_OBSERVER_PASSWORD"),
  });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Check the bootstrap account settings.");

  const adapter = new PrismaPg(connectionString);
  const prisma = new PrismaClient({ adapter });
  try {
    const existing = await prisma.user.findMany({
      where: { email: { in: [parsed.data.managerEmail, parsed.data.memberEmail, parsed.data.observerEmail] } },
      select: { email: true },
    });
    if (existing.length) throw new Error("A bootstrap email already exists. The one-time setup stopped without changing data.");

    await prisma.$transaction(async (tx) => {
      const manager = await tx.user.create({ data: { name: parsed.data.managerName, email: parsed.data.managerEmail, ...passwordFields(parsed.data.managerPassword) } });
      const member = await tx.user.create({ data: { name: parsed.data.memberName, email: parsed.data.memberEmail, ...passwordFields(parsed.data.memberPassword) } });
      const observer = await tx.user.create({ data: { name: parsed.data.observerName, email: parsed.data.observerEmail, ...passwordFields(parsed.data.observerPassword) } });

      const workspace = await tx.workspace.create({ data: { name: "Studio North", description: "Client work and delivery planning." } });
      const secondWorkspace = await tx.workspace.create({ data: { name: "Harbor Works", description: "A separate workspace for another client team." } });
      for (const target of [workspace, secondWorkspace]) {
        await tx.workspaceMembership.createMany({ data: [
          { workspaceId: target.id, userId: manager.id, role: "MANAGER" },
          { workspaceId: target.id, userId: member.id, role: "MEMBER" },
          { workspaceId: target.id, userId: observer.id, role: "OBSERVER" },
        ] });
      }

      const project = await tx.project.create({ data: { workspaceId: workspace.id, name: "Client Portal Refresh", description: "Plan and deliver a clearer client portal." } });
      const milestone = await tx.milestone.create({ data: { projectId: project.id, name: "Discovery and structure", dueDate: dateFromToday(7) } });
      const secondProject = await tx.project.create({ data: { workspaceId: secondWorkspace.id, name: "Harbor Site Launch", description: "A separate client delivery plan." } });
      const secondMilestone = await tx.milestone.create({ data: { projectId: secondProject.id, name: "Launch handoff", dueDate: dateFromToday(14) } });

      const overdueTask = await tx.task.create({ data: {
        projectId: project.id, milestoneId: milestone.id, assigneeId: member.id,
        title: "Map the homepage content", description: "Agree on the information hierarchy before visual design.",
        status: "DOING", priority: "HIGH", estimate: 5, dueDate: dateFromToday(-3),
      } });
      await tx.task.create({ data: {
        projectId: project.id, milestoneId: milestone.id, assigneeId: member.id,
        title: "Confirm Thursday availability", description: "Check the team schedule before confirming the client review.",
        status: "READY", priority: "URGENT", estimate: 2, dueDate: dateFromToday(5),
      } });
      await tx.task.create({ data: {
        projectId: project.id, milestoneId: milestone.id, assigneeId: manager.id,
        title: "Prepare the first design review", description: "Collect feedback and record the decision.",
        status: "DONE", priority: "MEDIUM", estimate: 3, dueDate: dateFromToday(-7),
      } });
      await tx.task.create({ data: {
        projectId: secondProject.id, milestoneId: secondMilestone.id, assigneeId: member.id,
        title: "Review the harbor landing page", description: "Review key content before the launch handoff.",
        status: "READY", priority: "MEDIUM", estimate: 4, dueDate: dateFromToday(12),
      } });
      await tx.taskComment.create({ data: {
        taskId: overdueTask.id, authorId: manager.id,
        body: "The client moved the review after the team found no Thursday time that worked for everyone.",
      } });
      await tx.taskActivity.create({ data: {
        taskId: overdueTask.id, actorId: manager.id, fromStatus: "READY", toStatus: "DOING",
      } });
    });
    console.info("Production workspace and manager, member, and observer accounts were created.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Production bootstrap failed.");
  process.exitCode = 1;
});
