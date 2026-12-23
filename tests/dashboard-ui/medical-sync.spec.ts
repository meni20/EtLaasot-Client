import { test, expect } from "@playwright/test";
const plan = {
  source: { kind: "renewal", id: "form", versionId: "version" },
  token: "a".repeat(64),
  alreadyApplied: false,
  hasChanges: true,
  allergies: {
    current: "אלרגיה קיימת",
    proposed: "מידע חדש",
    change: true,
    canClear: false,
    valid: true,
  },
  medications: [
    {
      index: 0,
      proposed: {
        medicationName: "תרופה חדשה",
        dosage: "טקסט מינון",
        frequency: "CUSTOM",
        schedule: "תדירות מקורית",
        instructions: null,
      },
      status: "new",
      candidates: [],
    },
    {
      index: 1,
      proposed: {
        medicationName: "תרופה ישנה",
        dosage: "מידע מעודכן",
        frequency: null,
        schedule: null,
        instructions: null,
      },
      status: "conflict",
      candidates: [
        {
          id: "old",
          medicationName: "תרופה ישנה",
          dosage: "מינון קיים",
          frequency: null,
          schedule: null,
          instructions: null,
        },
      ],
    },
  ],
  removable: [
    {
      id: "omit",
      medicationName: "תרופה שלא נמסרה",
      dosage: null,
      frequency: null,
      schedule: null,
      instructions: null,
    },
  ],
};
test.beforeEach(async ({ page }) => {
  await page.route("**/recurring-activities?*", (route) =>
    route.fulfill({ json: [] }),
  );
});
test("review keeps current medical data by default and sends only explicit choices", async ({
  page,
}) => {
  let saved: any;
  await page.route("**/trainee/*/medical-sync", async (route) => {
    if (route.request().method() === "POST") {
      saved = route.request().postDataJSON();
      return route.fulfill({ json: { alreadyApplied: false } });
    }
    return route.fulfill({ json: plan });
  });
  await page.goto("/dashboard-demo.html?view=medical-sync");
  await page
    .getByRole("button", { name: "עדכון מידע מהטופס", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("checkbox", { name: "עדכון האלרגיות מהטופס" }),
  ).not.toBeChecked();
  await expect(
    dialog.getByRole("button", { name: "אישור העדכונים שנבחרו" }),
  ).toBeDisabled();
  await expect(dialog.getByText("בפרופיל: אלרגיה קיימת")).toBeVisible();
  await dialog.getByRole("checkbox", { name: "עדכון האלרגיות מהטופס" }).check();
  await dialog
    .getByRole("combobox", { name: "בחירת פעולה עבור תרופה חדשה" })
    .click();
  await page.getByRole("option", { name: "הוספת התרופה" }).click();
  await dialog
    .getByRole("checkbox", {
      name: "בדקתי את המידע הרפואי ואת העדכונים שנבחרו",
    })
    .check();
  await dialog.getByRole("button", { name: "אישור העדכונים שנבחרו" }).click();
  await expect(page.getByLabel("medical updates")).toHaveText("1");
  expect(saved).toEqual({
    token: plan.token,
    confirmed: true,
    applyAllergies: true,
    medications: [{ index: 0, action: "add" }],
    deactivateIds: [],
  });
});
test("stale update shows safe retry and a refreshed plan clears prior confirmation", async ({
  page,
}) => {
  let refresh = false;
  await page.route("**/trainee/*/medical-sync", (route) => {
    if (route.request().method() === "POST") {
      refresh = true;
      return route.fulfill({ status: 409, json: { message: "safe conflict" } });
    }
    return route.fulfill({
      json: { ...plan, token: refresh ? "b".repeat(64) : plan.token },
    });
  });
  await page.goto("/dashboard-demo.html?view=medical-sync");
  await page
    .getByRole("button", { name: "עדכון מידע מהטופס", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByRole("checkbox", {
      name: "בדקתי את המידע הרפואי ואת העדכונים שנבחרו",
    })
    .check();
  await dialog.getByRole("button", { name: "אישור העדכונים שנבחרו" }).click();
  await expect(
    dialog.getByText("לא ניתן לשמור.", { exact: false }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "רענון", exact: true }).click();
  await expect(
    dialog.getByRole("checkbox", {
      name: "בדקתי את המידע הרפואי ואת העדכונים שנבחרו",
    }),
  ).not.toBeChecked();
  await expect(
    dialog.getByRole("button", { name: "אישור העדכונים שנבחרו" }),
  ).toBeDisabled();
});
test("button is hidden without an approved source and repeated import is disabled", async ({
  page,
}) => {
  await page.route("**/trainee/*/medical-sync", (route) =>
    route.fulfill({ json: null }),
  );
  await page.goto("/dashboard-demo.html?view=medical-sync");
  await expect(page.getByLabel("medical updates")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "עדכון מידע מהטופס", exact: true }),
  ).toHaveCount(0);
  await page.route("**/trainee/*/medical-sync", (route) =>
    route.fulfill({ json: { ...plan, alreadyApplied: true } }),
  );
  await page.reload();
  await page
    .getByRole("button", { name: "עדכון מידע מהטופס", exact: true })
    .click();
  await expect(
    page.getByText("המידע מגרסה זו כבר נבדק.", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "אישור העדכונים שנבחרו" }),
  ).toBeDisabled();
});
