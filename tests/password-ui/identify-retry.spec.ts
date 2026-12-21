import { test, expect } from "@playwright/test";

for (const failure of ["timeout", "network", "unavailable", "rate-limit"]) {
  test(`identify ${failure} stops loading and permits an explicit retry`, async ({
    page,
  }) => {
    let attempts = 0;
    await page.route("**/auth/identify", async (route) => {
      attempts++;
      expect(route.request().postDataJSON()).toEqual({
        identifier: "123456782",
        flow: "PASSWORD",
      });
      if (attempts === 1) {
        if (failure === "timeout") return; // Deliberately leave the request pending.
        if (failure === "network") return route.abort("failed");
        return route.fulfill({
          status: failure === "rate-limit" ? 429 : 503,
          json: { message: "private diagnostic" },
        });
      }
      await route.fulfill({ status: 201, json: { next: "PASSWORD" } });
    });
    await page.goto("/password-demo.html");
    await page.getByLabel(/^תעודת זהות\s*\*?$/).fill("123456782");
    const started = Date.now();
    await page.getByRole("button", { name: "המשך", exact: true }).click();
    const retry = page.getByRole("button", {
      name: "ניסיון נוסף",
      exact: true,
    });
    await expect(retry).toBeEnabled({ timeout: 9000 });
    if (failure === "timeout") expect(Date.now() - started).toBeLessThan(8500);
    await expect(retry.locator('[role="progressbar"]')).toHaveCount(0);
    await expect(
      page
        .getByRole("alert")
        .filter({ hasText: failure === "rate-limit" ? "ניסיונות" : "נסו שוב" }),
    ).toBeVisible();
    await expect(page.getByText("private diagnostic")).toHaveCount(0);
    await expect(page.getByLabel(/^תעודת זהות\s*\*?$/)).toHaveValue(
      "123456782",
    );
    expect(attempts).toBe(1);
    await retry.click();
    await expect(
      page.getByRole("heading", { name: "הזנת סיסמה" }),
    ).toBeVisible();
    expect(attempts).toBe(2);
  });
}
