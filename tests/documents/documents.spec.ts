import { test, expect } from "@playwright/test";

for (const roleId of [10001, 10000]) {
  test(`association documents permissions and actions for ${roleId}`, async ({
    page,
  }) => {
    const document = {
      id: "11111111-1111-4111-8111-111111111111",
      name: "נוהל.pdf",
      mime: "application/pdf",
      size: 100,
      updatedAt: new Date().toISOString(),
    };
    let rows = [document];
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/auth/me")
        return route.fulfill({
          json: {
            userId: "test",
            name: "מנהל",
            roles: [{ roleId, branchId: "test" }],
            activeBranch: "test",
          },
        });
      if (url.pathname.startsWith("/association-documents")) {
        if (url.pathname.endsWith("/view"))
          return route.fulfill({ json: { url: "about:blank" } });
        if (url.pathname.endsWith("/download"))
          return route.fulfill({
            json: { url: "data:application/pdf;base64,JVBERi0xLjc=" },
          });
        const method = route.request().method();
        if (method === "PATCH")
          rows = rows.map((row) => ({
            ...row,
            name: route.request().postDataJSON().name,
          }));
        if (method === "DELETE") rows = [];
        if (method === "POST")
          rows = [
            ...rows,
            {
              ...document,
              id: "22222222-2222-4222-8222-222222222222",
              name: "חדש.pdf",
            },
          ];
        return route.fulfill({ json: method === "GET" ? rows : { ok: true } });
      }
      if (url.hostname !== "127.0.0.1" || url.pathname.startsWith("/branch"))
        return route.fulfill({ json: [] });
      return route.continue();
    });
    await page.goto("/administration/forms-and-procedures");
    await expect(
      page.getByRole("heading", { name: "טפסי עמותה ונהלים", exact: true }),
    ).toBeVisible();
    await expect(page.getByText("נוהל.pdf", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "הורדה", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "תצוגה מקדימה" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "סגירה", exact: true }).click();
    if (roleId === 10000) {
      await expect(
        page.getByRole("button", { name: "העלאת קובץ" }),
      ).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "מחיקה", exact: true }),
      ).toHaveCount(0);
      return;
    }
    await page.getByRole("button", { name: "שינוי שם", exact: true }).click();
    await page
      .getByRole("textbox", { name: "שם מסמך", exact: true })
      .fill("חדש.pdf");
    await page.getByRole("button", { name: "אישור", exact: true }).click();
    await expect(page.getByText("חדש.pdf", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "מחיקה", exact: true }).click();
    await page.getByRole("button", { name: "ביטול", exact: true }).click();
    await expect(page.getByText("חדש.pdf", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "מחיקה", exact: true }).click();
    await page.getByRole("button", { name: "אישור", exact: true }).click();
    await expect(page.getByText("אין מסמכים להצגה")).toBeVisible();
    await page
      .locator("input[type=file]")
      .first()
      .setInputFiles({
        name: "חדש.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.7\n"),
      });
    await expect(page.getByText("חדש.pdf", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "החלפה", exact: true }).click();
    await page
      .locator("input[type=file]")
      .nth(1)
      .setInputFiles({
        name: "מחליף.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.7\n"),
      });
    await expect(page.getByRole("dialog")).toContainText("החלפת קובץ");
    await page.getByRole("button", { name: "אישור", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
}

for (const [path, category, title, scoped] of [
  ["price-quotes", "price-quotes", "הצעות מחיר", true],
  ["publication-materials", "publication-materials", "חומרים לפרסום", true],
  [
    "annual-activity-rates",
    "annual-activity-rates",
    "תעריפי פעילות שנתית",
    false,
  ],
] as const) {
  test(`category scope and mixed Hebrew filename on ${path}`, async ({
    page,
  }) => {
    const name = "הצעה Quote 2026.pdf";
    let requestedScope: URL | undefined;
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/auth/me")
        return route.fulfill({
          json: {
            userId: "test",
            name: "מנהל",
            roles: [
              { roleId: 10000, branchId: "branch-a", branchName: "סניף א" },
            ],
            activeBranch: "branch-a",
          },
        });
      if (url.pathname === "/association-documents") {
        requestedScope = url;
        return route.fulfill({
          json: [
            {
              id: "11111111-1111-4111-8111-111111111111",
              name,
              mime: "application/pdf",
              size: 100,
              updatedAt: new Date().toISOString(),
            },
          ],
        });
      }
      if (url.pathname.endsWith("/view"))
        return route.fulfill({ json: { url: "about:blank" } });
      if (url.pathname.endsWith("/download"))
        return route.fulfill({
          json: { url: "http://127.0.0.1:5179/mock-document.pdf" },
        });
      if (url.pathname === "/mock-document.pdf")
        return route.fulfill({
          contentType: "application/pdf",
          body: "%PDF-1.7\n",
        });
      if (url.hostname !== "127.0.0.1") return route.fulfill({ json: [] });
      return route.continue();
    });
    await page.goto(`/administration/${path}`);
    await expect(
      page.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
    await expect(page.getByText(name, { exact: true })).toBeVisible();
    expect(requestedScope?.searchParams.get("category")).toBe(category);
    expect(requestedScope?.searchParams.get("branchId")).toBe(
      scoped ? "branch-a" : null,
    );
    await expect(page.getByRole("button", { name: "העלאת קובץ" })).toHaveCount(
      scoped ? 1 : 0,
    );
    await page.getByRole("button", { name: "תצוגה מקדימה" }).click();
    await expect(page.getByRole("dialog")).toContainText(name);
    await page.getByRole("button", { name: "סגירה", exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const downloaded = page.waitForEvent('download');
    await page.getByRole("button", { name: "הורדה", exact: true }).click();
    expect((await downloaded).suggestedFilename()).toBe(name);
  });
}
