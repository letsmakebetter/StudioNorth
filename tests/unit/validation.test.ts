import { describe, expect, it } from "vitest";
import { commentSchema, statusSchema, taskSchema } from "../../src/lib/validation";

describe("server input schemas", () => {
  it("trims a valid comment body", () => {
    expect(commentSchema.parse({ workspaceId: "workspace-1", taskId: "task-1", body: "  Looks good.  " }).body).toBe("Looks good.");
  });

  it("rejects a comment that becomes empty after trimming", () => {
    expect(commentSchema.safeParse({ workspaceId: "workspace-1", taskId: "task-1", body: "  " }).success).toBe(false);
  });

  it("accepts only the board's supported statuses", () => {
    expect(statusSchema.safeParse("DOING").success).toBe(true);
    expect(statusSchema.safeParse("BLOCKED").success).toBe(false);
  });

  it("rejects non-positive task estimates", () => {
    const result = taskSchema.safeParse({
      workspaceId: "workspace-1", projectId: "project-1", milestoneId: "", assigneeId: "",
      title: "Valid task", description: "", priority: "MEDIUM", estimate: 0, dueDate: "",
      idempotencyKey: "8f8df9f9-41a4-4d0f-aeb4-cf5fe77ee40b",
    });
    expect(result.success).toBe(false);
  });
});
