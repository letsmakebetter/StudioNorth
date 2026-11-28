export type TaskStatus = "READY" | "DOING" | "DONE";

export function isOverdue(dueDate: Date | null, status: TaskStatus, today: string) {
  return dueDate !== null && status !== "DONE" && dueDate.toISOString().slice(0, 10) < today;
}
