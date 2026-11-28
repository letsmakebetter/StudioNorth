import { expect, test } from "@playwright/test";

async function signIn(page: import("@playwright/test").Page, email: string) {
  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("StudioNorth475!");
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("manager can switch between isolated workspace boards", async ({ page }) => {
  await signIn(page, "manager@studionorth.local");
  await expect(page.getByRole("heading", { name: "Studio North", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Confirm Thursday availability" })).toBeVisible();

  await page.getByRole("link", { name: /Harbor Works/ }).click();
  await expect(page.getByRole("heading", { name: "Harbor Works", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Review the harbor landing page" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Confirm Thursday availability" })).toHaveCount(0);
});

test("Observer can view a board without edit controls", async ({ page }) => {
  await signIn(page, "observer@studionorth.local");
  await expect(page.getByRole("heading", { name: "Studio North", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit task" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Move →" })).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "Add a comment" })).toHaveCount(0);
});

test("a saved comment appears in its task without a document reload", async ({ page }) => {
  test.skip(!process.env.CI, "This flow writes test data and runs only against the disposable CI database.");

  await signIn(page, "member@studionorth.local");
  const task = page.locator(".task-card").filter({ has: page.getByRole("heading", { name: "Confirm Thursday availability" }) });
  await task.locator("summary").filter({ hasText: "Comments & activity" }).click();

  const comment = `Browser smoke check ${Date.now()}`;
  await page.evaluate(() => { (window as Window & { __studioDocumentMarker?: string }).__studioDocumentMarker = "same-document"; });
  await task.getByRole("textbox", { name: "Add a comment" }).fill(comment);
  await task.getByRole("button", { name: "Comment" }).click();

  await expect(task.getByText(comment, { exact: true })).toBeVisible();
  await expect(task.getByRole("status")).toHaveText("Comment added.");
  expect(await page.evaluate(() => (window as Window & { __studioDocumentMarker?: string }).__studioDocumentMarker)).toBe("same-document");
});
