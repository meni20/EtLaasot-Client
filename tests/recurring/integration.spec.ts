import { test, expect } from "@playwright/test";
for (const multiple of [false, true])
  test(`mobile recurring selection and start ${multiple ? "multiple" : "single"}`, async ({
    page,
  }) => {
    const recurring = [
      {
        id: "11111111-1111-4111-8111-111111111111",
        name: "משחקייה ראשונה",
        kind: "playroom",
        branchId: "branch-a",
        year: 2026,
        traineeId: "22222222-2222-4222-8222-222222222222",
        traineeName: "חניך ראשון",
        date: "2026-12-10",
      },
    ];
    if (multiple)
      recurring.push({
        ...recurring[0],
        id: "33333333-3333-4333-8333-333333333333",
        name: "חונכות בית",
        kind: "home-mentoring",
        traineeId: "44444444-4444-4444-8444-444444444444",
        traineeName: "חניך שני",
      });
    let active: object | null = null;
    let body: Record<string, unknown> | undefined;
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/auth/me")
        return route.fulfill({
          json: {
            userId: "volunteer",
            name: "מתנדב",
            roles: [{ roleId: 1, branchId: "branch-a", branchName: "סניף א" }],
            activeBranch: "branch-a",
          },
        });
      if (
        url.pathname.startsWith("/parent-registration") &&
        url.pathname.endsWith("/status")
      )
        return route.fulfill({ json: { accessBlocked: false } });
      if (url.pathname === "/activity/my-recurring")
        return route.fulfill({ json: recurring });
      if (url.pathname === "/activity/my-active")
        return route.fulfill({ json: active });
      if (url.pathname === "/activity/my-yearly-summary")
        return route.fulfill({
          json: {
            totalMinutes: 0,
            totalHoursDecimal: 0,
            formatted: "0m",
            year: 2026,
          },
        });
      if (url.pathname === "/activity/start") {
        body = route.request().postDataJSON();
        active = {
          id: "report",
          volunteerId: "volunteer",
          traineeId: body!.traineeId,
          eventId: "session",
          status: "ACTIVE",
          startTime: new Date().toISOString(),
          timezone: "Asia/Jerusalem",
          event: { name: "מפגש קבוע" },
        };
        return route.fulfill({ json: active });
      }
      if (url.pathname.startsWith("/branch"))
        return route.fulfill({ json: [{ id: "branch-a", name: "סניף א" }] });
      if (url.pathname.startsWith("/event"))
        return route.fulfill({
          json: [
            {
              id: "ordinary",
              name: "אירוע רגיל",
              startDate: "2099-01-01T12:00:00Z",
              endDate: "2099-01-01T14:00:00Z",
              branchId: "branch-a",
              eventType: "general",
              audience: "ALL",
              attendees: [],
            },
          ],
        });
      if (url.hostname !== "127.0.0.1") return route.fulfill({ json: [] });
      return route.continue();
    });
    await page.goto("/home");
    await page
      .getByRole("button", { name: "התחלת פעילות", exact: true })
      .click();
    const choice = page.getByLabel("פעילות / אירוע");
    if (multiple) {
      await choice.click();
      await expect(
        page.getByRole("option", { name: /אירוע רגיל/ }),
      ).toBeVisible();
      await page.getByRole("option", { name: /חונכות בית/ }).click();
    } else await expect(choice).toContainText("משחקייה ראשונה");
    await expect(page.getByLabel("חניך", { exact: true })).toContainText(
      multiple ? "חניך שני" : "חניך ראשון",
    );
    if (multiple)
      await page
        .getByRole("checkbox", { name: "אני מאשר/ת שגם החניך נוכח במפגש" })
        .check();
    await page
      .getByRole("button", { name: "התחלת פעילות", exact: true })
      .click();
    await expect
      .poll(() => body?.recurringActivityId)
      .toBe(recurring[multiple ? 1 : 0].id);
    expect(body?.confirmTrainee).toBe(multiple);
    expect(body?.eventId).toBeUndefined();
    expect(body?.requestId).toMatch(/^[0-9a-f-]{36}$/);
    await expect(page.getByText("יש פעילות פתוחה")).toBeVisible();
  });

test("open admin attendance refreshes mobile start and end without reloading", async ({
  page,
}) => {
  const id = "11111111-1111-4111-8111-111111111111";
  let stage = 0;
  const member = {
    id: "attendee",
    userId: "volunteer",
    user: { name: "מתנדב מהנייד" },
    checkedIn: true,
    pairedTrainee: { name: "חניך משובץ" },
    reports: [] as object[],
  };
  const detail = {
    activity: {
      id,
      branch_id: "branch-a",
      activity_year: 2026,
      name: "פעילות מסונכרנת",
      weekday: 1,
      kind: "playroom",
      archived: false,
    },
    roster: [],
    candidates: [],
    participants: { paired: [] },
    sessions: [],
  };
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/auth/me")
      return route.fulfill({
        json: {
          userId: "admin",
          name: "מנהל",
          roles: [{ roleId: 10000, branchId: "branch-a" }],
          activeBranch: "branch-a",
        },
      });
    if (url.pathname === `/recurring-activities/${id}`)
      return route.fulfill({ json: detail });
    if (url.pathname === `/recurring-activities/${id}/attendance`)
      return route.fulfill({
        json: stage
          ? [
              {
                ...member,
                reports: [
                  {
                    id: "report",
                    startTime: "2026-12-10T10:00:00Z",
                    endTime: stage === 2 ? "2026-12-10T11:00:00Z" : null,
                    durationMinutes: stage === 2 ? 60 : 0,
                  },
                ],
              },
            ]
          : [],
      });
    if (url.hostname !== "127.0.0.1") return route.fulfill({ json: [] });
    return route.continue();
  });
  await page.goto(`/administration/activities/recurring/${id}`);
  await page.getByRole("tab", { name: "נוכחות", exact: true }).click();
  stage = 1;
  await expect(page.getByText("חניך משובץ", { exact: false })).toBeVisible({
    timeout: 10000,
  });
  await expect(page.getByText(/סיום: פעילות פעילה/)).toBeVisible();
  stage = 2;
  await expect(page.getByText(/משך: 60 דקות/)).toBeVisible({ timeout: 10000 });
});
