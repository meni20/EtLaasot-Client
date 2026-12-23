import { test, expect } from "@playwright/test";
const fixture = {
  totals: {
    activeBranches: 2,
    activeVolunteers: 80,
    activeTrainees: 40,
    activeAssignments: 30,
    unassignedTrainees: 10,
    upcomingEvents: 4,
    pwaInstallations: 90,
    pwaUniqueInstallers: 60,
  },
  branches: [
    {
      branchId: "branch-a",
      branchName: "סניף א",
      activeVolunteers: 20,
      activeTrainees: 10,
      activeAssignments: 8,
      unassignedTrainees: 2,
      upcomingEvents: 1,
    },
    {
      branchId: "branch-b",
      branchName: "סניף ב",
      activeVolunteers: 60,
      activeTrainees: 30,
      activeAssignments: 22,
      unassignedTrainees: 8,
      upcomingEvents: 3,
    },
  ],
};
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
  await page.route("**/dashboard/super-admin", (route) =>
    route.fulfill({ json: fixture }),
  );
  await page.route("**/recurring-activities?*", (route) =>
    route.fulfill({
      json: [
        {
          id: "activity-a",
          name: "משחקייה לבדיקה",
          activity_year: 2027,
          archived: false,
        },
      ],
    }),
  );
});
test("combined metrics, count-up, sortable table and card navigation", async ({
  page,
}, testInfo) => {
  await page.goto("/dashboard-demo.html");
  const users = page.getByRole("button", {
    name: "משתמשים פעילים",
    exact: true,
  });
  await expect(users).toContainText("120");
  await users.hover();
  await expect(
    page.getByRole("button", { name: "מתנדבים · 80" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "חניכים · 40" })).toBeVisible();
  await expect(page.getByText("משתמשים שהתקינו · 60")).toBeVisible();
  await expect(page.getByText("25%", { exact: true })).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("desktop.png"),
    fullPage: true,
  });
  const rows = page
    .getByRole("table", { name: "השוואה בין סניפים" })
    .locator("tbody tr");
  await expect(rows.first()).toContainText("סניף א");
  await page.getByRole("button", { name: "מתנדבים", exact: true }).click();
  await page.getByRole("button", { name: "מתנדבים", exact: true }).click();
  await expect(rows.first()).toContainText("סניף ב");
  await page.getByRole("button", { name: "חניכים ללא חונך: 10" }).click();
  await expect(page.getByLabel("מסלול נוכחי")).toHaveText(
    "/mentor-assignments",
  );
  await users.hover();
  await page.getByRole("button", { name: "מתנדבים · 80" }).click();
  await expect(page.getByLabel("מסלול נוכחי")).toHaveText("/volunteers");
});
test("sidebar expand, nested routes, dynamic activities, back and permissions", async ({
  page,
}) => {
  await page.goto("/dashboard-demo.html");
  const aside = page.locator("aside");
  await expect(aside).toHaveAttribute("data-expanded", "false");
  await page.getByRole("button", { name: "הרחבת תפריט", exact: true }).click();
  await expect(aside).toHaveAttribute("data-expanded", "true");
  await aside.getByRole("button", { name: "משתמשים", exact: true }).click();
  await expect(
    aside.getByRole("button", { name: "ניהול הרשמות", exact: true }),
  ).toBeVisible();
  await aside.getByRole("button", { name: "חזרה לתפריט הקודם" }).click();
  await aside.getByRole("button", { name: "פעילויות", exact: true }).click();
  await aside
    .getByRole("button", { name: "פעילויות קבועות", exact: true })
    .click();
  await aside.getByRole("button", { name: "משחקייה לבדיקה · 2027" }).click();
  await expect(page.getByLabel("מסלול נוכחי")).toHaveText(
    "/administration/activities/recurring/activity-a",
  );
  await expect(aside).toHaveAttribute("data-expanded", "false");
  await page.goto("/dashboard-demo.html?branchAdmin=1");
  await expect(
    aside.getByRole("button", { name: "סקירה ארגונית", exact: true }),
  ).toHaveCount(0);
  await expect(
    aside.getByRole("button", { name: "תקציב", exact: true }),
  ).toBeVisible();
});
test("touch, reduced motion, narrow viewport and branch chart navigation", async ({
  browser,
}, testInfo) => {
  const context = await browser.newContext({
    hasTouch: true,
    baseURL: "http://127.0.0.1:5198",
  });
  const page = await context.newPage();
  await page.route("**/dashboard/super-admin", (route) =>
    route.fulfill({ json: fixture }),
  );
  await page.route("**/recurring-activities?*", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard-demo.html");
  const users = page.getByRole("button", {
    name: "משתמשים פעילים",
    exact: true,
  });
  await expect(users).toContainText("120");
  await users.tap();
  await page.screenshot({
    path: testInfo.outputPath("mobile.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "חניכים · 40" }).click();
  await expect(page.getByLabel("מסלול נוכחי")).toHaveText("/trainee");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole("list", { name: "השוואת משתמשים בין סניפים" })
    .getByRole("button", { name: "סניף ב", exact: true })
    .click();
  await expect(page.getByLabel("סניף נוכחי")).toHaveText("branch-b");
  await expect(page.getByLabel("מסלול נוכחי")).toHaveText("/dashboard");
  await context.close();
});
test("zero trainees has a finite zero percentage", async ({ page }) => {
  await page.route("**/dashboard/super-admin", (route) =>
    route.fulfill({
      json: {
        totals: { ...fixture.totals, activeTrainees: 0, unassignedTrainees: 0 },
        branches: [],
      },
    }),
  );
  await page.goto("/dashboard-demo.html");
  await expect(page.getByText("0%", { exact: true })).toBeVisible();
  await expect(page.getByText("NaN%")).toHaveCount(0);
});
