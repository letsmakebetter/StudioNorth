export type TaskStatus = "READY" | "DOING" | "DONE";

export function isOverdue(dueDate: Date | null, status: TaskStatus, today: string) {
  return dueDate !== null && status !== "DONE" && dueDate.toISOString().slice(0, 10) < today;
}

export function daysUntilDue(dueDate: Date | null, today: string) {
  if (!dueDate) return null;
  const dueDay = Date.parse(`${dueDate.toISOString().slice(0, 10)}T00:00:00.000Z`);
  const todayDay = Date.parse(`${today}T00:00:00.000Z`);
  return Math.floor((dueDay - todayDay) / 86_400_000);
}
