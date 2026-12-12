import { expect, test } from "@playwright/test";

// PRD: Landing → sample data → Dashboard → fix a category → set a budget.
test("demo path", async ({ page, isMobile }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Paisa gaya");
  await page.getByRole("link", { name: "Try with sample data" }).first().click();

  await page.waitForURL("**/dashboard");
  await expect(page.getByText("This is made-up data. Nothing here is real.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Here's where it went." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Spending by category" })).toBeVisible();

  // Fix a category: Rohan Mehta is a person in the sample data.
  await page.getByRole("navigation", { name: "Main" }).filter({ visible: true }).getByRole("link", { name: isMobile ? "Fix" : "Fix categories" }).click();
  await page.waitForURL("**/fix");
  await page.getByRole("button", { name: /Rohan Mehta/ }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: "Food & dining" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Rohan Mehta is now Food & dining." })).toBeVisible();

  // Set a budget low enough to trip an alert.
  await page.getByRole("navigation", { name: "Main" }).filter({ visible: true }).getByRole("link", { name: "Budgets" }).click();
  await page.waitForURL("**/budgets");
  const row = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Food delivery", exact: true }) });
  await row.getByLabel("Monthly limit").fill("1000");
  await row.getByRole("button", { name: "Save" }).click();
  await expect(row.getByText("Over budget")).toBeVisible();
  await expect(row.getByRole("progressbar")).toHaveAttribute("aria-valuenow", /\d+/);

  // The dashboard shows the alert straight away.
  await page.getByRole("navigation", { name: "Main" }).filter({ visible: true }).getByRole("link", { name: "Overview" }).click();
  await expect(page.getByText(/Food delivery is ₹[\d,]+ over your ₹1,000 budget/).filter({ visible: true })).toBeVisible();

  // Guest mode keeps nothing in the browser.
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie])).toEqual([0, 0, ""]);
  expect(await page.context().cookies(), "no cookies at all for guests, httpOnly included").toEqual([]);
});

// Every screen fits a 375 px phone with no sideways scrolling (PRD: works at 375 px).
test("no screen scrolls sideways", async ({ page }) => {
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.getByRole("link", { name: "Try with sample data" }).first().click();
  await page.waitForURL("**/dashboard");
  for (const name of ["Overview", "Fix", "Budgets", "Account"]) {
    const nav = page.getByRole("navigation", { name: "Main" }).filter({ visible: true });
    await nav.getByRole("link", { name: new RegExp(`^${name}`) }).first().click();
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), name).toBeLessThanOrEqual(0);
  }
  for (const path of ["/upload", "/check"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
});
