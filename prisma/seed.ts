import { PrismaPg } from "@prisma/adapter-pg";
import { scryptSync } from "node:crypto";
import { PrismaClient } from "../src/generated/prisma/client";

const adapter = new PrismaPg(process.env.DATABASE_URL!);
const prisma = new PrismaClient({ adapter });
const demoPassword = "StudioNorth475!";
const dayFromToday = (offset: number) => {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + offset);
  return date;
};
const previousFriday = () => {
  const today = dayFromToday(0);
  const daysBack = (today.getUTCDay() + 2) % 7 || 7;
  return dayFromToday(-daysBack);
};
const passwordRecords = (email: string) => {
  const passwordSalt = `SFWE475-local-demo:${email}`;
  return { passwordSalt, passwordHash: scryptSync(demoPassword, passwordSalt, 64).toString("hex") };
};

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Demo seed data cannot be created in production.");
  }
  const homepageDueDate = previousFriday();
  const availabilityDueDate = dayFromToday(5);
  const reviewDueDate = dayFromToday(-7);
  const discoveryDueDate = dayFromToday(7);
  const harborHandoffDueDate = dayFromToday(14);
  const harborTaskDueDate = dayFromToday(12);
  const manager = await prisma.user.upsert({
    where: { email: "manager@studionorth.local" },
    update: { name: "Alex Morgan", ...passwordRecords("manager@studionorth.local") },
    create: { name: "Alex Morgan", email: "manager@studionorth.local", ...passwordRecords("manager@studionorth.local") },
  });
  const member = await prisma.user.upsert({
    where: { email: "member@studionorth.local" },
    update: { name: "Sam Lee", ...passwordRecords("member@studionorth.local") },
    create: { name: "Sam Lee", email: "member@studionorth.local", ...passwordRecords("member@studionorth.local") },
  });
  const observer = await prisma.user.upsert({
    where: { email: "observer@studionorth.local" },
    update: { name: "Taylor Reed", ...passwordRecords("observer@studionorth.local") },
    create: { name: "Taylor Reed", email: "observer@studionorth.local", ...passwordRecords("observer@studionorth.local") },
  });

  const workspace = await prisma.workspace.upsert({
    where: { id: "demo-studio-north" },
    update: { name: "Studio North", description: "Client work and delivery planning." },
    create: { id: "demo-studio-north", name: "Studio North", description: "Client work and delivery planning." },
  });
  const secondWorkspace = await prisma.workspace.upsert({
    where: { id: "demo-harbor-works" },
    update: { name: "Harbor Works", description: "Client projects and delivery planning." },
    create: { id: "demo-harbor-works", name: "Harbor Works", description: "Client projects and delivery planning." },
  });

  for (const target of [workspace, secondWorkspace]) {
    await prisma.workspaceMembership.upsert({
      where: { workspaceId_userId: { workspaceId: target.id, userId: manager.id } },
      update: { role: "MANAGER" }, create: { workspaceId: target.id, userId: manager.id, role: "MANAGER" },
    });
    await prisma.workspaceMembership.upsert({
      where: { workspaceId_userId: { workspaceId: target.id, userId: member.id } },
      update: { role: "MEMBER" }, create: { workspaceId: target.id, userId: member.id, role: "MEMBER" },
    });
    await prisma.workspaceMembership.upsert({
      where: { workspaceId_userId: { workspaceId: target.id, userId: observer.id } },
      update: { role: "OBSERVER" }, create: { workspaceId: target.id, userId: observer.id, role: "OBSERVER" },
    });
  }

  const project = await prisma.project.upsert({
    where: { id: "demo-client-portal" },
    update: { name: "Client Portal Refresh", workspaceId: workspace.id },
    create: { id: "demo-client-portal", name: "Client Portal Refresh", description: "Plan and deliver a clearer client portal.", workspaceId: workspace.id },
  });
  const milestone = await prisma.milestone.upsert({
    where: { id: "demo-discovery" },
    update: { name: "Discovery and structure", projectId: project.id, dueDate: discoveryDueDate },
    create: { id: "demo-discovery", name: "Discovery and structure", projectId: project.id, dueDate: discoveryDueDate },
  });
  const secondProject = await prisma.project.upsert({
    where: { id: "demo-harbor-site" },
    update: { name: "Harbor site launch", workspaceId: secondWorkspace.id },
    create: { id: "demo-harbor-site", name: "Harbor site launch", description: "A task that must stay in its own workspace.", workspaceId: secondWorkspace.id },
  });
  const secondMilestone = await prisma.milestone.upsert({
    where: { id: "demo-harbor-handoff" },
    update: { name: "Launch handoff", projectId: secondProject.id, dueDate: harborHandoffDueDate },
    create: { id: "demo-harbor-handoff", name: "Launch handoff", projectId: secondProject.id, dueDate: harborHandoffDueDate },
  });

  const tasks = [
    { id: "demo-task-homepage", title: "Map the homepage content", status: "DOING" as const, priority: "HIGH" as const, estimate: 5, dueDate: homepageDueDate, description: "Agree on the information hierarchy before visual design." },
    { id: "demo-task-availability", title: "Confirm Thursday availability", status: "READY" as const, priority: "URGENT" as const, estimate: 2, dueDate: availabilityDueDate, description: "Check the team's availability before confirming the client review." },
    { id: "demo-task-review", title: "Prepare the first design review", status: "DONE" as const, priority: "MEDIUM" as const, estimate: 3, dueDate: reviewDueDate, description: "Collect feedback and record the decision." },
  ];
  for (const task of tasks) {
    await prisma.task.upsert({
      where: { id: task.id },
      update: { ...task, projectId: project.id, milestoneId: milestone.id, assigneeId: member.id },
      create: { ...task, projectId: project.id, milestoneId: milestone.id, assigneeId: member.id },
    });
  }
  await prisma.task.upsert({
    where: { id: "demo-task-harbor-home" },
    update: {
      title: "Review the harbor landing page", projectId: secondProject.id, milestoneId: secondMilestone.id,
      assigneeId: member.id, status: "READY", priority: "MEDIUM", estimate: 4,
      dueDate: harborTaskDueDate, description: "Review the key content and layout before the launch handoff.",
    },
    create: {
      id: "demo-task-harbor-home", title: "Review the harbor landing page", projectId: secondProject.id,
      milestoneId: secondMilestone.id, assigneeId: member.id, status: "READY", priority: "MEDIUM", estimate: 4,
      dueDate: harborTaskDueDate, description: "Review the key content and layout before the launch handoff.",
    },
  });
  await prisma.taskComment.upsert({
    where: { id: "demo-comment-homepage" },
    update: { body: "The client moved the review after the team found no Thursday time that worked for everyone." },
    create: { id: "demo-comment-homepage", taskId: "demo-task-homepage", authorId: manager.id, body: "The client moved the review after the team found no Thursday time that worked for everyone." },
  });
  await prisma.taskActivity.upsert({
    where: { id: "demo-activity-homepage" },
    update: { fromStatus: "READY", toStatus: "DOING", actorId: manager.id },
    create: { id: "demo-activity-homepage", taskId: "demo-task-homepage", actorId: manager.id, fromStatus: "READY", toStatus: "DOING" },
  });
}

main()
  .catch((error: unknown) => { console.error(error); process.exitCode = 1; })
  .finally(async () => { await prisma.$disconnect(); });
