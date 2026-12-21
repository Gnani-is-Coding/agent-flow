import { expect, test } from "@playwright/test";
import { E2E_EMAIL_PREFIX } from "./constants";

// the rule-based generator turns this into manual trigger -> 5s delay: no outside service is called
const PROMPT = "wait a moment";
const RUN_TIMEOUT_MS = 30_000;

test("register, generate a workflow, save, run it and watch it complete", async ({ page }) => {
  await page.goto("/register");
  await page.getByLabel("Name").fill("E2E Operator");
  await page.getByLabel("Email").fill(`${E2E_EMAIL_PREFIX}${Date.now()}@example.com`);
  await page.getByLabel("Password").fill("e2e-password-123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto("/workflows/builder");
  await page.getByLabel("Describe your automation").fill(PROMPT);
  await page.getByRole("button", { name: "Generate" }).click();
  await page.getByRole("button", { name: "Save & open editor" }).click();
  await expect(page).toHaveURL(/\/workflows\/[0-9a-f-]{36}$/);

  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page).toHaveURL(/\/executions\/[0-9a-f-]{36}$/);

  await expect(page.getByRole("status").filter({ hasText: "completed" })).toBeVisible({ timeout: RUN_TIMEOUT_MS });
  await expect(page.getByText("Delay done")).toBeVisible();
  await expect(page.locator(".react-flow__node").filter({ hasText: "done" })).toHaveCount(2);
});
