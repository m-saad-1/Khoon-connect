import { existsSync } from "node:fs";
import { test, expect, chromium } from "@playwright/test";

const browserInstalled = existsSync(chromium.executablePath());
const supabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
);

test("public landing explains the agent workflow", async ({ page }) => {
  test.skip(!browserInstalled, "Chromium is not installed; run npx playwright install chromium to enable browser tests.");
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Every drop,/ })).toBeVisible();
  await expect(page.getByText("LLM for language, deterministic rules for medical safety.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Try the demo" })).toBeVisible();
});

test("coordinator creates a request, donor accepts, and coordinator records donation", async ({ page }) => {
  test.skip(!browserInstalled, "Chromium is not installed; run npx playwright install chromium to enable browser tests.");
  test.skip(!supabaseConfigured, "Supabase is not configured; seed the demo coordinator and database to run the full workflow.");

  await page.goto("/login?demo=1");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  await page.goto("/requests/new");
  await page.getByLabel("Blood request message").fill(
    "B- chahiye, Lady Reading Hospital, tomorrow 10am, 1 unit",
  );
  await page.getByRole("button", { name: "Parse message" }).click();
  await expect(page.getByRole("button", { name: "Confirm & start matching" })).toBeVisible();
  await page.getByRole("button", { name: "Confirm & start matching" }).click();
  await expect(page).toHaveURL(/\/requests\/[0-9a-f-]+/);

  const requestUrl = page.url();
  await page.goto("/simulator");
  await page.getByRole("button", { name: "Accept" }).first().click();
  await page.goto(requestUrl);
  await expect(page.getByText("confirmed", { exact: false }).first()).toBeVisible();
  await page.getByRole("button", { name: /Donated/ }).first().click();
  await expect(page.getByText("fulfilled", { exact: false }).first()).toBeVisible();
});

test("demo mode escalates to a larger donor radius after wave timeout", async ({ page }) => {
  test.skip(!browserInstalled, "Chromium is not installed; run npx playwright install chromium to enable browser tests.");
  test.skip(!supabaseConfigured, "Supabase is not configured; seed the demo coordinator and database to run escalation checks.");

  await page.goto("/login?demo=1");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/demo");
  const demoMode = page.getByRole("checkbox", { name: /Demo mode/ });
  if (!(await demoMode.isChecked())) await demoMode.check();
  const autoReplies = page.getByRole("checkbox", { name: /Auto-simulate donor replies/ });
  if (await autoReplies.isChecked()) await autoReplies.uncheck();
  await page.getByRole("button", { name: "Start scripted demo" }).click();
  await expect(page).toHaveURL(/\/requests\/[0-9a-f-]+/);
  await expect(page.getByText("Wave 1", { exact: false })).toBeVisible();
  await page.waitForTimeout(50_000);
  await page.getByRole("button", { name: "Run agent now" }).click();
  await expect(page.getByText("Wave 2", { exact: false })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/radius/i).first()).toBeVisible();
});
