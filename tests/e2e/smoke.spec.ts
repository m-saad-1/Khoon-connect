import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test("loads a complete demo workspace without Supabase credentials", async ({ page }) => {
  await expect(page.getByRole("heading", { name: "A blood donor is closer than you think." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Donor profile", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Patient profile", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Coordinator workspace" }).click();
  await expect(page.getByRole("heading", { name: "Coordinator dashboard" })).toBeVisible();
  await page.getByRole("button", { name: "Donors", exact: true }).click();
  await expect(page.getByText("Amina Khan")).toBeVisible();
  await expect(page.getByText("Saad Ali")).toBeVisible();
});

test("main page opens donor and patient profile forms", async ({ page }) => {
  await page.getByRole("button", { name: "Donor profile", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Add donor" })).toBeVisible();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.getByRole("button", { name: "Patient profile", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Add recurring patient" })).toBeVisible();
});

test("creates a request, simulates a donor reply, and records a donation", async ({ page }) => {
  await page.getByRole("button", { name: "Requests", exact: true }).click();
  await page.getByRole("button", { name: "New request" }).click();
  await page.getByLabel("Patient name").fill("Local workflow patient");
  await page.getByLabel("Blood group").selectOption("B-");
  await page.getByLabel("Units").fill("1");
  await page.getByLabel("Urgency").selectOption("Urgent");
  await page.getByLabel("Hospital").fill("Lady Reading Hospital");
  await page.getByLabel("Contact phone").fill("03000000000");
  await page.getByRole("button", { name: "Create and match" }).click();
  await expect(page.getByRole("heading", { name: "Request details" })).toBeVisible();
  await expect(page.getByText("Amina Khan")).toBeVisible();

  await page.getByRole("button", { name: "Simulator" }).click();
  await page.getByRole("button", { name: "Accept" }).first().click();
  await expect(page.getByText("Accepted").first()).toBeVisible();

  await page.getByRole("button", { name: "Requests", exact: true }).click();
  await page.getByRole("button", { name: /Local workflow patient/ }).click();
  await page.getByRole("button", { name: "Record donation" }).click();
  await expect(page.getByText("Fulfilled").first()).toBeVisible();
});

test("persists newly added donors after reloading", async ({ page }) => {
  await page.getByRole("button", { name: "Donors" }).click();
  await page.getByLabel("Full name").fill("Local Test Donor");
  await page.getByLabel("Blood group").selectOption("AB+");
  await page.getByLabel("Area").fill("Hayatabad");
  await page.getByLabel("Phone").fill("03000000001");
  await page.getByRole("button", { name: "Add donor" }).click();
  await expect(page.getByText("Local Test Donor")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Donors" }).click();
  await expect(page.getByText("Local Test Donor")).toBeVisible();
});
