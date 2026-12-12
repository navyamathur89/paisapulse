import { expect, test } from "@playwright/test";
import { E2E_SECRET } from "../playwright.config";

// Signed-in path with the local-only test login: data saves to the account, survives a new
// visit, and "Delete my account and all data" removes every row.
const API = "http://localhost:8000";
const AUTH = { Authorization: `Bearer test:${E2E_SECRET}:e2e-user` };

const CSV = [
  "date,description,amount,direction",
  "03/11/2026,Paid to Swiggy,240,debit",
  "04/11/2026,Paid to Ramesh Yadav,60,debit",
  "05/11/2026,Paid to Ramesh Yadav,45,debit",
  "06/11/2026,Paid to Blinkit,310,debit",
  "07/11/2026,Received from Test Parent,5000,credit",
].join("\n");

test.describe.configure({ mode: "serial" });

test("sign in, save, come back, delete", async ({ page, request, browser }) => {
  test.skip(test.info().project.name !== "desktop", "one run is enough: it shares one test account");
  await request.delete(`${API}/me`, { headers: AUTH });

  await page.goto("/account");
  await page.getByRole("button", { name: "Test login (local only)" }).click();
  await expect(page.getByText("Signed in with Google")).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => ((window as unknown as { __ppEvents?: { event: string; props: { is_new_user?: boolean } }[] }).__ppEvents ?? []).find((e) => e.event === "signed_in")?.props.is_new_user))
    .toBe(true);

  // Upload, confirm totals: the statement is saved to the account.
  await page.goto("/upload");
  await page.locator("input[type=file]").setInputFiles({ name: "other.csv", mimeType: "text/csv", buffer: Buffer.from(CSV) });
  await page.getByRole("button", { name: "Read my statement" }).click();
  await page.waitForURL("**/check");
  await expect(page.getByText("₹655.00")).toBeVisible();
  await page.getByRole("button", { name: "These match my statement" }).click();
  await page.waitForURL("**/dashboard");
  await expect.poll(async () => (await (await request.get(`${API}/me/transactions`, { headers: AUTH })).json()).transactions.length).toBe(5);

  // A fix and a budget are saved too.
  await page.getByRole("navigation", { name: "Main" }).filter({ visible: true }).getByRole("link", { name: "Fix categories" }).click();
  await page.getByRole("button", { name: /Ramesh Yadav/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cabs & travel" }).click();
  await expect.poll(async () => (await (await request.get(`${API}/me/overrides`, { headers: AUTH })).json()).overrides).toEqual({ "ramesh yadav": "Cabs & travel" });

  await page.getByRole("navigation", { name: "Main" }).filter({ visible: true }).getByRole("link", { name: "Budgets" }).click();
  const row = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Cabs & travel", exact: true }) });
  await row.getByLabel("Monthly limit").fill("100");
  await row.getByRole("button", { name: "Save" }).click();
  await expect(row.getByText("Over budget")).toBeVisible();
  await expect.poll(async () => (await (await request.get(`${API}/me/budgets`, { headers: AUTH })).json()).budgets).toEqual({ "Cabs & travel": 100 });

  // A fresh visit (new tab, same sign-in cookie) brings it all back.
  const second = await page.context().newPage();
  await second.goto("/dashboard");
  await expect(second.getByText(/Cabs & travel is ₹5 over your ₹100 budget/)).toBeVisible();
  await second.close();

  // Delete everything.
  await page.goto("/account");
  await page.getByRole("button", { name: "Delete my account and all data" }).click();
  await page.getByRole("button", { name: "Yes, delete it all" }).click();
  await expect(page.getByText("Your account and everything in it is gone.")).toBeVisible();
  const ev = await page.evaluate(() => ((window as unknown as { __ppEvents?: { event: string }[] }).__ppEvents ?? []).map((e) => e.event));
  expect(ev).toContain("account_deleted");
  const after = await (await request.get(`${API}/me/transactions`, { headers: AUTH })).json();
  expect(after.transactions).toEqual([]);
  const ovr = await (await request.get(`${API}/me/overrides`, { headers: AUTH })).json();
  expect(ovr.overrides).toEqual({});
  await request.delete(`${API}/me`, { headers: AUTH }); // the GETs above re-created an empty user

  // Signed out again: guest mode, nothing kept.
  const fresh = await browser.newPage();
  await fresh.goto("/account");
  await expect(fresh.getByText("Guest mode")).toBeVisible();
  await fresh.close();
});
