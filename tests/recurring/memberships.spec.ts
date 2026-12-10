import { test, expect } from "@playwright/test";
for (const role of [1, 2])
  test(`personal details and registration share memberships for role ${role}`, async ({
    page,
  }) => {
    const userId = "11111111-1111-4111-8111-111111111111";
    const activities = [
      {
        id: "22222222-2222-4222-8222-222222222222",
        name: "משחקיית שני",
        kind: "playroom",
      },
      {
        id: "33333333-3333-4333-8333-333333333333",
        name: "משחקיית רביעי",
        kind: "playroom",
      },
      {
        id: "44444444-4444-4444-8444-444444444444",
        name: "חונכות קבועה",
        kind: "home-mentoring",
      },
    ];
    let members = new Set<string>();
    const mutations: string[] = [];
    const person = {
      id: userId,
      name: "משתתף בדיקה",
      branchId: "branch-a",
      isActive: true,
      phoneNumber: "0501234567",
      email: null,
      address: "",
      userRoles: [{ roleId: role, resourceId: "branch-a" }],
    };
    await page.route("**/*", async (route) => {
      const request = route.request(),
        url = new URL(request.url());
      if (url.pathname === "/auth/me")
        return route.fulfill({
          json: {
            userId: "admin",
            name: "מנהל",
            roles: [
              { roleId: 10000, branchId: "branch-a", branchName: "סניף א" },
            ],
            activeBranch: "branch-a",
          },
        });
      if (
        url.pathname === "/user/get-all-volunteers" ||
        url.pathname === "/user/get-all-trainees"
      )
        return route.fulfill({ json: [person] });
      if (url.pathname === `/recurring-activities/members/${userId}`) {
        expect(
          request.method() === "GET"
            ? url.searchParams.get("branchId")
            : request.postDataJSON().branchId,
        ).toBe("branch-a");
        if (request.method() === "PUT") {
          const body = request.postDataJSON();
          expect([...body.expectedActivityIds].sort()).toEqual(
            [...members].sort(),
          );
          members = new Set(body.activityIds);
          mutations.push("members");
          return route.fulfill({ json: { ok: true } });
        }
        return route.fulfill({
          json: activities.map((activity) => ({
            ...activity,
            registered: members.has(activity.id),
          })),
        });
      }
      if (url.pathname === `/recurring-activities/${activities[0].id}`)
        return route.fulfill({
          json: {
            activity: {
              ...activities[0],
              branch_id: "branch-a",
              activity_year: 2026,
              weekday: 1,
              archived: false,
            },
            roster: members.has(activities[0].id)
              ? [{ id: "member", userId, user: person }]
              : [],
            candidates: [{ id: userId, name: person.name, roleId: role }],
            participants: { paired: [] },
            sessions: [],
          },
        });
      if (url.pathname.endsWith("/actions")) {
        const body = request.postDataJSON();
        expect(body.action).toBe("unregister");
        members.delete(activities[0].id);
        mutations.push("unregister");
        return route.fulfill({ json: { ok: true } });
      }
      if (url.pathname === "/recurring-activities")
        return route.fulfill({ json: [] });
      if (url.hostname !== "127.0.0.1") return route.fulfill({ json: [] });
      return route.continue();
    });
    const open = async () => {
      await page.goto(role === 1 ? "/volunteers" : "/trainee");
      await page.getByRole("row").filter({ hasText: person.name }).click();
      const section = page
        .locator("section")
        .filter({
          has: page.getByRole("heading", {
            name: "שיוך לפעילויות קבועות",
            exact: true,
          }),
        });
      await expect(section).toBeVisible();
      return section;
    };
    let section = await open();
    await section
      .getByRole("checkbox", { name: "משחקייה", exact: true })
      .check();
    await expect(
      section.getByRole("checkbox", { name: "משחקיית שני", exact: true }),
    ).toBeVisible();
    await section
      .getByRole("checkbox", { name: "משחקיית שני", exact: true })
      .check();
    await section
      .getByRole("checkbox", { name: "חונכות בית", exact: true })
      .check();
    await section
      .getByRole("button", { name: "שמירת שיוך", exact: true })
      .click();
    await expect(section.getByText("השיוך לפעילויות נשמר")).toBeVisible();
    expect([...members].sort()).toEqual(
      [activities[0].id, activities[2].id].sort(),
    );
    await page.goto(`/administration/activities/recurring/${activities[0].id}`);
    await expect(page.getByText(person.name, { exact: true })).toBeVisible();
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "הסרה", exact: true }).click();
    await expect.poll(() => members.has(activities[0].id)).toBe(false);
    section = await open();
    await expect(
      section.getByRole("checkbox", { name: "משחקייה", exact: true }),
    ).not.toBeChecked();
    await expect(
      section.getByRole("checkbox", { name: "חונכות בית", exact: true }),
    ).toBeChecked();
    expect(mutations).toEqual(["members", "unregister"]);
  });
