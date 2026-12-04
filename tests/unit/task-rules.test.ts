import { describe, expect, it } from "vitest";
import { daysUntilDue, isOverdue } from "../../src/lib/task-rules";

describe("isOverdue", () => {
  const today = "2026-11-28";

  it("marks a past-due open task overdue", () => {
    expect(isOverdue(new Date("2026-11-27T00:00:00.000Z"), "DOING", today)).toBe(true);
  });

  it("does not mark a task due today overdue", () => {
    expect(isOverdue(new Date("2026-11-28T00:00:00.000Z"), "READY", today)).toBe(false);
  });

  it("does not mark a completed task overdue", () => {
    expect(isOverdue(new Date("2026-11-27T00:00:00.000Z"), "DONE", today)).toBe(false);
  });

  it("does not mark a task without a due date overdue", () => {
    expect(isOverdue(null, "DOING", today)).toBe(false);
  });
});

describe("daysUntilDue", () => {
  const today = "2026-11-28";

  it("returns the number of calendar days remaining", () => {
    expect(daysUntilDue(new Date("2026-11-30T00:00:00.000Z"), today)).toBe(2);
  });

  it("returns zero for a deadline today and a negative number for a past date", () => {
    expect(daysUntilDue(new Date("2026-11-28T00:00:00.000Z"), today)).toBe(0);
    expect(daysUntilDue(new Date("2026-11-27T00:00:00.000Z"), today)).toBe(-1);
  });

  it("returns null when no due date is set", () => {
    expect(daysUntilDue(null, today)).toBeNull();
  });
});
