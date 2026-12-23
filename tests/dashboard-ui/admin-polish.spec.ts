import { test, expect } from "@playwright/test";

for (const branchAdmin of [false, true]) {
  test(`document page cards, private previews, fallback and permissions (${branchAdmin ? "branch" : "super"})`, async ({
    page,
  }) => {
    const documents = [
      { id: "image", name: "נוהל English.png", mime: "image/png" },
      { id: "pdf", name: "טופס.pdf", mime: "application/pdf" },
      {
        id: "word",
        name: "מסמך.docx",
        mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      },
    ].map((doc) => ({ ...doc, size: 100, updatedAt: "2026-12-01T00:00:00Z" }));
    const views: string[] = [];
    await page.route("**/recurring-activities?*", (route) =>
      route.fulfill({ json: [] }),
    );
    await page.route("**/association-documents**", (route) => {
      const url = new URL(route.request().url());
      expect(url.searchParams.get("category")).toBe("forms-and-procedures");
      if (url.pathname.endsWith("/view")) {
        views.push(url.pathname);
        return route.fulfill({
          json: {
            url: url.pathname.includes("/image/")
              ? "/test-image.png"
              : "about:blank",
          },
        });
      }
      return route.fulfill({ json: documents });
    });
    await page.route("**/test-image.png", (route) =>
      route.fulfill({
        contentType: "image/png",
        body: Buffer.from(
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6QAAAABJRU5ErkJggg==",
          "base64",
        ),
      }),
    );
    await page.goto(
      `/dashboard-demo.html?view=documents${branchAdmin ? "&branchAdmin=1" : ""}`,
    );
    const image = page.getByRole("img", {
      name: "תצוגה מקדימה של נוהל English.png",
    });
    await expect(image).toBeVisible();
    await expect(image).toHaveJSProperty("naturalWidth", 1);
    await expect(
      page.getByText("תצוגה מקדימה אינה זמינה", { exact: false }),
    ).toBeVisible();
    expect(views.some((path) => path.includes("/word/"))).toBe(false);
    if (await page.evaluate(() => navigator.pdfViewerEnabled))
      await expect(page.getByTitle("עמוד ראשון של טופס.pdf")).toHaveAttribute(
        "src",
        /#page=1&view=Fit/,
      );
    await expect(
      page.getByRole("button", { name: "מחיקה", exact: true }),
    ).toHaveCount(branchAdmin ? 0 : 3);
    await expect(page.getByRole("button", { name: "העלאת קובץ" })).toHaveCount(
      branchAdmin ? 0 : 1,
    );
    await page
      .getByRole("button", {
        name: "תצוגה מקדימה של נוהל English.png",
        exact: true,
      })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("dialog").getByRole("img")).toHaveAttribute(
      "src",
      "/test-image.png",
    );
    await page.getByRole("button", { name: "סגירה", exact: true }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}

test("administrator list includes protected super admins and keeps personal details entry", async ({
  page,
}) => {
  await page.route("**/recurring-activities?*", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.route("**/user/branch-managers", (route) =>
    route.fulfill({
      json: [
        {
          id: "super",
          name: "מנהל על לבדיקה",
          branchId: null,
          branchName: "",
          isSuperAdmin: true,
        },
        {
          id: "branch",
          name: "מנהל סניף לבדיקה",
          branchId: "b",
          branchName: "סניף א",
          isSuperAdmin: false,
        },
      ],
    }),
  );
  await page.route("**/user/super", (route) =>
    route.fulfill({ status: 503, json: {} }),
  );
  await page.goto("/dashboard-demo.html?view=managers");
  await expect(
    page.getByRole("button", { name: "פתיחת פרטי מנהל על לבדיקה" }),
  ).toBeVisible();
  await expect(page.getByText("מנהל על", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "הסרת הרשאת מנהל", exact: true }),
  ).toHaveCount(1);
  const request = page.waitForRequest("**/user/super");
  await page.getByRole("button", { name: "פתיחת פרטי מנהל על לבדיקה" }).click();
  await request;
  await expect(page.getByText("לא ניתן לטעון את פרטי המנהל.")).toBeVisible();
});
