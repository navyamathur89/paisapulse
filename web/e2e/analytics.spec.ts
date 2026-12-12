import { expect, test, type Page } from "@playwright/test";

// PRD: every event fires after one click-through, and none carries amounts, names or dates.
type Ev = { event: string; props: Record<string, unknown> };
const events = (page: Page) => page.evaluate(() => (window as unknown as { __ppEvents?: Ev[] }).__ppEvents ?? []);
const nav = (page: Page) => page.getByRole("navigation", { name: "Main" }).filter({ visible: true });

const CSV = "date,description,amount,direction\n03/11/2026,Paid to Swiggy,240,debit\n07/11/2026,Received from Test Parent,5000,credit\n";

test("events fire and carry no personal data", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "one run is enough");
  await page.goto("/");
  await page.getByRole("link", { name: "Try with sample data" }).first().click();
  await page.waitForURL("**/dashboard");
  await page.getByRole("button", { name: "All months" }).click();
  await nav(page).getByRole("link", { name: "Fix categories" }).click();
  await page.getByRole("button", { name: /Rohan Mehta/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Food & dining" }).click();
  await nav(page).getByRole("link", { name: "Budgets" }).click();
  const row = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Shopping", exact: true }) });
  await row.getByLabel("Monthly limit").fill("100");
  await row.getByRole("button", { name: "Save" }).click();
  await nav(page).getByRole("link", { name: "Overview" }).click();
  await page.getByRole("button", { name: "Nov" }).click();
  await expect(page.getByText(/Shopping is ₹[\d,]+ over/).filter({ visible: true })).toBeVisible();
  await nav(page).getByRole("link", { name: "Budgets" }).click();
  await row.getByRole("button", { name: "Remove" }).click();
  await nav(page).getByRole("link", { name: "Account" }).click();
  await page.getByRole("button", { name: "Clear everything now" }).click();

  // Upload path, in the same tab.
  await page.getByRole("link", { name: "PaisaPulse home" }).or(page.getByRole("link", { name: "PaisaPulse" })).first().click();
  await page.getByRole("link", { name: "Upload statement" }).first().click();
  await page.locator("input[type=file]").setInputFiles({ name: "s.csv", mimeType: "text/csv", buffer: Buffer.from(CSV) });
  await page.getByRole("button", { name: "Read my statement" }).click();
  await page.waitForURL("**/check");
  await page.getByRole("button", { name: "Something looks wrong" }).click();
  await page.getByRole("button", { name: "These match my statement" }).click();
  await page.waitForURL("**/dashboard");

  const got = await events(page);
  const names = new Set(got.map((e) => e.event));
  for (const n of ["app_opened", "demo_loaded", "insight_viewed", "month_changed", "category_fixed", "budget_set",
    "budget_alert_shown", "budget_removed", "data_cleared", "statement_uploaded", "parse_completed",
    "parse_reported_wrong", "totals_confirmed"]) {
    expect(names, n).toContain(n);
  }
  expect(got.filter((e) => e.event === "app_opened")).toHaveLength(1);
  expect(got.find((e) => e.event === "parse_completed")?.props).toMatchObject({ status: "success", source_app: "CSV", txn_count: "1-25" });

  // Nothing from a statement: no rupee amounts, no names, no dates.
  const blob = JSON.stringify(got);
  for (const bad of ["₹", "Rohan", "Swiggy", "Test Parent", "2026-", "/11/", "240", "5000", "100"]) {
    expect(blob, `events must not contain ${bad}`).not.toContain(bad);
  }
});
