import { test, expect } from "@playwright/test";

test("super admin lists branch managers and confirms role removal", async ({
  page,
}) => {
  let managers = [
    {
      id: "00000000-0000-4000-8000-000000000021",
      name: "מנהלת בדיקה",
      branchId: "branch-a",
      branchName: "סניף א",
    },
    {
      id: "00000000-0000-4000-8000-000000000022",
      name: "מנהל בדיקה",
      branchId: "branch-b",
      branchName: "סניף ב",
    },
  ];
  let removals = 0;
  let updates = 0;
  let resets = 0;
  await page.route(`**/user/${managers[0].id}`, async (route) => {
    if (route.request().method() === "PATCH") {
      updates++;
      managers[0].name = route.request().postDataJSON().name;
    }
    await route.fulfill({
      json: {
        ...managers[0],
        phoneNumber: "0500000000",
        email: "qa@example.invalid",
        address: "",
        isActive: true,
        userRoles: [{ roleId: 10000 }],
      },
    });
  });
  await page.route(
    `**/user/${managers[0].id}/password-reset`,
    async (route) => {
      resets++;
      await route.fulfill({
        json: {
          temporaryPassword: "Synthetic-only-123",
          temporaryPasswordExpiresAt: "2027-01-01T00:00:00Z",
        },
      });
    },
  );
  await page.route("**/user/branch-managers", async (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(managers),
    }),
  );
  await page.route("**/user/*/remove-branch-admin", async (route) => {
    removals++;
    managers = managers.slice(1);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: "{}",
    });
  });
  await page.goto("/phase4-demo.html?screen=managers");
  await expect(
    page.getByRole("heading", { name: "מנהלי סניפים" }),
  ).toBeVisible();
  await expect(page.getByText("מנהלת בדיקה")).toBeVisible();
  await expect(page.getByText("סניף ב")).toBeVisible();
  await page.getByRole("button", { name: "פתיחת פרטי מנהלת בדיקה" }).click();
  const panel = page.getByRole("complementary", { name: "פרטי מנהל" });
  await expect(panel).toBeVisible();
  await expect(panel.getByText("0500000000", { exact: true })).toBeVisible();
  await panel.getByRole("button", { name: "עריכת פרטי מנהל" }).click();
  const edit = page.getByRole("dialog", { name: "עריכת פרטי מנהל" });
  await edit.getByLabel("שם", { exact: true }).fill("מנהלת מעודכנת");
  await edit.getByRole("button", { name: /שמירה|שמור/ }).click();
  await expect(edit).toBeHidden();
  await expect(panel.getByText("מנהלת מעודכנת", { exact: true })).toBeVisible();
  expect(updates).toBe(1);
  await panel.getByRole("button", { name: "איפוס סיסמה זמנית" }).click();
  await expect(page.getByLabel("סיסמה זמנית", { exact: true })).toHaveValue(
    "Synthetic-only-123",
  );
  expect(resets).toBe(1);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "סגירה", exact: true })
    .click();
  await panel.getByRole("button", { name: "סגור פרטי מנהל" }).click();
  await expect(panel).toBeHidden();
  await page.getByRole("button", { name: "הסרת הרשאת מנהל" }).first().click();
  await expect(page.getByRole("dialog")).toContainText("החשבון והמידע יישמרו");
  await page.getByRole("button", { name: "אישור הסרה" }).click();
  await expect(page.getByText("מנהלת מעודכנת")).toHaveCount(0);
  expect(removals).toBe(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
