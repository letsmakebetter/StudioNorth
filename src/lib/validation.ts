import { z } from "zod";

const date = z.union([z.literal(""), z.iso.date()]).transform((value) => value ? new Date(`${value}T00:00:00.000Z`) : null);

export const loginSchema = z.object({ email: z.email(), password: z.string().min(1).max(128) });
export const workspaceSchema = z.object({ name: z.string().trim().min(2).max(80), description: z.string().trim().max(300) });
export const projectSchema = z.object({ workspaceId: z.string().min(1), name: z.string().trim().min(2).max(100), description: z.string().trim().max(400) });
export const workspaceUpdateSchema = workspaceSchema.extend({ workspaceId: z.string().min(1) });
export const projectUpdateSchema = projectSchema.extend({ projectId: z.string().min(1) });
export const milestoneSchema = z.object({ workspaceId: z.string().min(1), projectId: z.string().min(1), name: z.string().trim().min(2).max(100), dueDate: date });
export const membershipSchema = z.object({ workspaceId: z.string().min(1), userId: z.string().min(1), role: z.enum(["MANAGER", "MEMBER", "OBSERVER"]) });
export const memberUpdateSchema = membershipSchema.extend({
  name: z.string().trim().min(2).max(100),
  password: z.union([z.literal(""), z.string().min(16).max(128)]),
});
export const taskSchema = z.object({
  workspaceId: z.string().min(1), projectId: z.string().min(1), milestoneId: z.string(), assigneeId: z.string(),
  title: z.string().trim().min(2).max(140), description: z.string().trim().max(1200),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]), estimate: z.coerce.number().int().min(1).max(500), dueDate: date,
  idempotencyKey: z.uuid(),
});
export const taskUpdateSchema = taskSchema.omit({ workspaceId: true, idempotencyKey: true });
export const statusSchema = z.enum(["READY", "DOING", "DONE"]);
export const commentSchema = z.object({ taskId: z.string().min(1), workspaceId: z.string().min(1), body: z.string().trim().min(2).max(1000) });

export function validationMessage(error: z.ZodError) {
  return error.issues[0]?.message ?? "Check the submitted values and try again.";
}
