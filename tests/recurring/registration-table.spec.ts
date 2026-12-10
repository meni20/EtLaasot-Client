import { test, expect } from "@playwright/test";

test("registration table uses permanent assignments and preserves registration actions", async ({
  page,
}) => {
  const person = (id: string, name: string, roleId: number, extra = {}) => ({
    id,
    name,
    branchId: "branch-a",
    phoneNumber: "0501234567",
    userRoles: [{ roleId, resourceId: "branch-a" }],
    ...extra,
  });
  const trainee = person("trainee", "כהן דני", 2, {
    parentName: "אמא כהן",
    notes: "הערת חניך",
  });
  const mentor = person("mentor", "לוי רונית", 1, { notes: "הערת חונך" });
  const unassigned = person("unassigned", "ישראלי יעל", 2);
  const extraMentor = person("extra", "משה דוד", 1);
  const counterpart = person("counterpart", "הדר אורי", 2);
  let registered = [trainee, mentor, unassigned, extraMentor];
  const mutations: unknown[] = [];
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
    if (url.pathname === "/recurring-activities/activity-a")
      return route.fulfill({
        json: {
          activity: {
            id: "activity-a",
            name: "משחקיית שני",
            branch_id: "branch-a",
            activity_year: 2026,
            weekday: 1,
            kind: "playroom",
            archived: false,
          },
          roster: registered.map((user) => ({
            id: `member-${user.id}`,
            userId: user.id,
            user,
          })),
          candidates: [...registered, counterpart].map((user) => ({
            id: user.id,
            name: user.name,
            roleId: user.userRoles[0].roleId,
          })),
          participants: {
            paired: [
              {
                id: "temporary",
                mentor: { name: "זיווג זמני" },
                trainee: { name: "אחר" },
              },
            ],
          },
          sessions: [],
        },
      });
    if (url.pathname === "/mentor-assignment/branch-a")
      return route.fulfill({
        json: [
          {
            id: "permanent",
            mentorId: mentor.id,
            traineeId: trainee.id,
            mentor,
            trainee,
            isActive: true,
          },
          {
            id: "outside",
            mentorId: extraMentor.id,
            traineeId: counterpart.id,
            mentor: extraMentor,
            trainee: counterpart,
            isActive: true,
          },
        ],
      });
    if (url.pathname === "/user/get-all-trainees")
      return route.fulfill({ json: [trainee, unassigned, counterpart] });
    if (url.pathname === "/user/get-all-volunteers")
      return route.fulfill({ json: [mentor, extraMentor] });
    if (url.pathname === "/recurring-activities/activity-a/actions") {
      const body = request.postDataJSON();
      mutations.push(body);
      registered = registered.filter((user) => user.id !== body.userId);
      return route.fulfill({ json: { ok: true } });
    }
    if (url.pathname === "/recurring-activities")
      return route.fulfill({ json: [] });
    if (url.hostname !== "127.0.0.1") return route.fulfill({ json: [] });
    return route.continue();
  });
  await page.goto("/administration/activities/recurring/activity-a");
  const table = page.getByRole("table", {
    name: "רישום לפעילות ושיוכים קבועים",
  });
  await expect(table).toBeVisible();
  await expect(
    table.getByRole("columnheader", { name: "חניך", exact: true }),
  ).toHaveAttribute("colspan", "6");
  await expect(
    table.getByRole("columnheader", { name: "חונך", exact: true }),
  ).toHaveAttribute("colspan", "5");
  const paired = table.getByRole("row").filter({ hasText: trainee.name });
  await expect(paired).toContainText(mentor.name);
  await expect(paired).toContainText("אמא כהן");
  await expect(paired).toContainText("הערת חניך");
  await expect(paired).toContainText("הערת חונך");
  await expect(paired.getByRole("cell").nth(2)).toContainText("0501234567");
  await expect(paired.getByRole("cell").nth(3)).toBeEmpty();
  const alone = table.getByRole("row").filter({ hasText: unassigned.name });
  await expect(alone.getByRole("cell").nth(5)).toBeEmpty();
  const external = table.getByRole("row").filter({ hasText: counterpart.name });
  await expect(external).toContainText("לא רשום בפעילות");
  await expect(
    external.getByRole("button", { name: "הסרה", exact: true }),
  ).toHaveCount(1);
  await expect(table).not.toContainText("זיווג זמני");
  await expect(
    table.getByRole("button", { name: "הסרה", exact: true }),
  ).toHaveCount(4);
  page.once("dialog", (dialog) => dialog.accept());
  await alone.getByRole("button", { name: "הסרה", exact: true }).click();
  await expect(alone).toHaveCount(0);
  expect(mutations).toEqual([{ action: "unregister", userId: "unassigned" }]);
});
