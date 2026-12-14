import { test, expect } from "@playwright/test";

const activityId = "11111111-1111-4111-8111-111111111111";
for (const width of [1280, 390]) {
  test(`admin tile navigation preserves hierarchy and routes at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/auth/me")
        return route.fulfill({ json: {
          userId: "admin", name: "מנהל בדיקה",
          roles: [{ roleId: 10000, role: "BRANCH_ADMIN", branchId: "branch-a", branchName: "סניף בדיקה" }],
          activeBranch: "branch-a",
        } });
      if (url.pathname === "/recurring-activities")
        return route.fulfill({ json: [
          { id: activityId, name: "משחקיית בדיקה", activity_year: 2026, archived: false },
          { id: "archived", name: "פעילות בארכיון", activity_year: 2025, archived: true },
        ] });
      if (url.hostname !== "127.0.0.1") return route.fulfill({ json: [] });
      return route.continue();
    });
    await page.goto("/administration/archive");
    const trigger = page.getByRole("button", { name: "פתיחת תפריט", exact: true });
    await expect(trigger).toBeVisible();
    const main = await page.locator("main").boundingBox();
    expect(main!.width).toBe(width);
    await trigger.click();
    const dialog = page.getByRole("dialog");
    const nav = dialog.getByRole("navigation", { name: "ניווט ראשי" });
    await expect(dialog.getByRole("heading", { name: "תפריט ראשי" })).toBeVisible();
    const bounds = await dialog.boundingBox();
    expect(bounds!.width).toBe(width);
    expect(bounds!.height).toBe(900);
    expect(await dialog.evaluate((element) => getComputedStyle(element).direction)).toBe("rtl");
    expect(await nav.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    for (const label of ["בית", "משתמשים", "קבצים", "דיווחי פעילות", "ארכיון", "דוחות אירוע", "הצעות מחיר", "טפסי עמותה ונהלים", "סלי מזון ותווי קנייה", "פעילויות", "גיוס ציוד וספקים כללי", "תקציב", "הגדרות"])
      await expect(nav.getByRole("button", { name: label, exact: true })).toHaveCount(1);
    for (const label of ["מתנדבים", "חניכים וטפסים", "ניהול הרשמות", "שיבוץ חונכים", "תעריפי פעילות שנתית", "חומרים לפרסום"])
      await expect(nav.getByRole("button", { name: label, exact: true })).toHaveCount(0);
    await expect(nav.getByRole("button", { name: "סקירה ארגונית" })).toHaveCount(0);
    const tiles = nav.locator("li > button");
    for (const tile of await tiles.all()) {
      const rect = await tile.boundingBox();
      expect(Math.abs(rect!.width - rect!.height)).toBeLessThan(1);
      await expect(tile.locator("svg")).not.toHaveCount(0);
    }
    await expect(nav.getByRole("button", { name: "ארכיון", exact: true })).toHaveAttribute("aria-current", "page");
    await page.screenshot({ path: `../.tmp/navigation-grid-${width}.png`, fullPage: true });
    await nav.getByRole("button", { name: "משתמשים", exact: true }).click();
    await expect(nav.getByRole("button")).toHaveCount(4);
    for (const label of ["מתנדבים", "חניכים וטפסים", "ניהול הרשמות", "שיבוץ חונכים"])
      await expect(nav.getByRole("button", { name: label, exact: true })).toBeVisible();
    await nav.getByRole("button", { name: "חניכים וטפסים", exact: true }).click();
    await expect(page).toHaveURL(/\/trainee$/);
    await expect(dialog).toBeHidden();
    await trigger.click();
    await nav.getByRole("button", { name: "פעילויות", exact: true }).click();
    await expect(dialog.getByRole("heading", { name: "פעילויות", exact: true })).toBeFocused();
    await expect(nav.getByRole("button")).toHaveCount(2);
    await expect(nav.getByRole("button", { name: "פעילויות משתנות" })).toBeVisible();
    await nav.getByRole("button", { name: "פעילויות קבועות", exact: true }).click();
    await expect(nav.getByRole("button", { name: "ניהול פעילויות קבועות" })).toBeVisible();
    await expect(nav.getByRole("button", { name: "משחקיית בדיקה · 2026", exact: true })).toBeVisible();
    await expect(nav.getByRole("button", { name: /פעילות בארכיון/ })).toHaveCount(0);
    await dialog.getByRole("button", { name: "חזרה לתפריט הקודם" }).click();
    await expect(dialog.getByRole("heading", { name: "פעילויות", exact: true })).toBeVisible();
    await nav.getByRole("button", { name: "פעילויות משתנות" }).click();
    await expect(page).toHaveURL(/\/events$/);
    await expect(dialog).toBeHidden();
    await trigger.click();
    await nav.getByRole("button", { name: "תקציב", exact: true }).click();
    await expect(nav.getByRole("button")).toHaveCount(5);
    await nav.getByRole("button", { name: "תעריפי פעילות שנתית", exact: true }).click();
    await expect(page).toHaveURL(/\/administration\/annual-activity-rates$/);
    await trigger.click();
    await dialog.getByRole("button", { name: "סגירת תפריט" }).click();
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await expect(dialog.getByRole("heading", { name: "תפריט ראשי" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });
}

test("super administrator retains organization overview and configured activity links", async ({ page }) => {
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/auth/me") return route.fulfill({ json: {
      userId: "super-admin", name: "מנהל על בדיקה",
      roles: [{ roleId: 10001, role: "SUPER_ADMIN", branchId: "branch-b", branchName: "סניף ב" }], activeBranch: "branch-b",
    } });
    if (url.pathname === "/branch/all") return route.fulfill({ json: [{ id: "branch-b", name: "סניף ב" }] });
    if (url.pathname === "/recurring-activities") {
      expect(url.searchParams.get("branchId")).toBe("branch-b");
      return route.fulfill({ json: [{ id: activityId, name: "חונכות בית בדיקה", activity_year: 2026, archived: false }] });
    }
    if (url.pathname === `/recurring-activities/${activityId}`) return route.fulfill({ json: {
      activity: { id: activityId, name: "חונכות בית בדיקה", activity_year: 2026, kind: "home-mentoring", branch_id: "branch-b" },
      roster: [], participants: { paired: [] }, candidates: [], sessions: [],
    } });
    if (url.hostname !== "127.0.0.1") return route.fulfill({ json: [] });
    return route.continue();
  });
  await page.goto("/administration/archive");
  await page.getByRole("button", { name: "פתיחת תפריט", exact: true }).click();
  const nav = page.getByRole("navigation", { name: "ניווט ראשי" });
  await expect(nav.getByRole("button", { name: "סקירה ארגונית" })).toBeVisible();
  await nav.getByRole("button", { name: "פעילויות", exact: true }).click();
  await nav.getByRole("button", { name: "פעילויות קבועות", exact: true }).click();
  await nav.getByRole("button", { name: "חונכות בית בדיקה · 2026", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/administration/activities/recurring/${activityId}$`));
  await expect(page.getByRole("dialog")).toBeHidden();
});
