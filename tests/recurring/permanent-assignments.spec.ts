import { test, expect } from "@playwright/test";

test("recurring and branch pages share permanent assignments with activity filtering", async ({
  page,
}) => {
  const mentor = { id: "mentor", name: "חונך רשום" };
  const outsideMentor = { id: "outside-mentor", name: "חונך מחוץ לפעילות" };
  const trainee = { id: "trainee", name: "חניך רשום" };
  const outsideTrainee = { id: "outside-trainee", name: "חניך מחוץ לפעילות" };
  const otherTrainee = { id: "other-trainee", name: "חניך משויך לחונך אחר" };
  const registered = [mentor, trainee, otherTrainee];
  let assignments = [
    {
      id: "outside-assignment",
      mentorId: outsideMentor.id,
      traineeId: otherTrainee.id,
      mentor: outsideMentor,
      trainee: otherTrainee,
    },
  ];
  const writes: { path: string; method: string; body?: unknown }[] = [];
  let forbidden = false;
  let archived = false;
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
      request.method() !== "GET" &&
      (url.pathname.startsWith("/mentor-assignment/") ||
        url.pathname.startsWith("/recurring-activities/"))
    ) {
      writes.push({
        path: url.pathname,
        method: request.method(),
        ...(request.postData() ? { body: request.postDataJSON() } : {}),
      });
    }
    if (url.pathname.startsWith("/mentor-assignment/") && forbidden)
      return route.fulfill({ status: 403, json: { message: "Forbidden" } });
    if (url.pathname === "/mentor-assignment/branch-a")
      return route.fulfill({ json: assignments });
    if (url.pathname === "/mentor-assignment/branch-a/unassigned")
      return route.fulfill({
        json: [trainee, outsideTrainee].filter(
          (user) => !assignments.some((a) => a.traineeId === user.id),
        ),
      });
    if (url.pathname === "/mentor-assignment/assign") {
      expect(request.postDataJSON()).toEqual({
        mentorId: mentor.id,
        traineeId: trainee.id,
        branchId: "branch-a",
      });
      const assignment = {
        id: "new",
        mentorId: mentor.id,
        traineeId: trainee.id,
        mentor,
        trainee,
      };
      assignments.push(assignment);
      return route.fulfill({ json: assignment });
    }
    if (
      url.pathname === "/mentor-assignment/new" &&
      request.method() === "DELETE"
    ) {
      assignments = assignments.filter((a) => a.id !== "new");
      return route.fulfill({ json: { ok: true } });
    }
    if (url.pathname === "/user/get-all-volunteers")
      return route.fulfill({ json: [mentor, outsideMentor] });
    if (url.pathname === "/user/get-all-trainees")
      return route.fulfill({ json: [trainee, outsideTrainee, otherTrainee] });
    if (url.pathname === "/recurring-activities/activity-a")
      return route.fulfill({
        json: {
          activity: {
            id: "activity-a",
            name: "משחקייה",
            branch_id: "branch-a",
            activity_year: 2026,
            weekday: 1,
            kind: "playroom",
            archived,
          },
          roster: registered.map((user) => ({
            id: user.id,
            userId: user.id,
            user,
          })),
          candidates: [],
          participants: {
            paired: [
              {
                id: "historical",
                mentor: { name: "חונך זמני היסטורי" },
                trainee: { name: "חניך זמני היסטורי" },
              },
            ],
          },
          sessions: [{ date: "2026-01-01" }],
        },
      });
    if (url.pathname === "/recurring-activities")
      return route.fulfill({ json: [] });
    if (url.hostname !== "127.0.0.1") return route.fulfill({ json: [] });
    return route.continue();
  });
  const openRecurring = async () => {
    await page.goto("/administration/activities/recurring/activity-a");
    await page.getByRole("tab", { name: "שיבוץ", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "הקצאות חונך-חניך" }),
    ).toBeVisible({ timeout: 15000 });
  };
  const assign = async () => {
    await page.getByRole("button", { name: "הקצאה חדשה" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("combobox", { name: "חונך", exact: true }).click();
    await page.getByRole("option", { name: mentor.name, exact: true }).click();
    await dialog.getByRole("combobox", { name: "חניך", exact: true }).click();
    await page.getByRole("option", { name: trainee.name, exact: true }).click();
    await dialog.getByRole("button", { name: "הקצה", exact: true }).click();
    await expect(dialog).not.toBeVisible();
  };
  await openRecurring();
  await expect(
    page.getByText("אין הקצאות עדיין", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("חונך זמני היסטורי", { exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "הקצאה חדשה" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox", { name: "חונך", exact: true }).click();
  await expect(page.getByRole("option")).toHaveText([mentor.name]);
  await page.keyboard.press("Escape");
  await dialog.getByRole("combobox", { name: "חניך", exact: true }).click();
  await expect(page.getByRole("option")).toHaveText([trainee.name]);
  await page.keyboard.press("Escape");
  await dialog.getByRole("button", { name: "ביטול" }).click();
  await assign();
  await expect(
    page.getByRole("button", { name: `הסרת ההקצאה של ${trainee.name}` }),
  ).toBeVisible();
  await page.goto("/mentor-assignments");
  await page
    .getByRole("button", { name: `הסרת ההקצאה של ${trainee.name}` })
    .click();
  await expect(
    page.getByRole("button", { name: `הסרת ההקצאה של ${trainee.name}` }),
  ).toHaveCount(0);
  await openRecurring();
  await expect(
    page.getByText("אין הקצאות עדיין", { exact: true }),
  ).toBeVisible();
  await page.goto("/mentor-assignments");
  await assign();
  await openRecurring();
  await page
    .getByRole("button", { name: `הסרת ההקצאה של ${trainee.name}` })
    .click();
  await expect(
    page.getByText("אין הקצאות עדיין", { exact: true }),
  ).toBeVisible();
  expect(writes.map((w) => [w.method, w.path])).toEqual([
    ["POST", "/mentor-assignment/assign"],
    ["DELETE", "/mentor-assignment/new"],
    ["POST", "/mentor-assignment/assign"],
    ["DELETE", "/mentor-assignment/new"],
  ]);
  archived = true;
  await openRecurring();
  await expect(page.getByRole("button", { name: "הקצאה חדשה" })).toBeDisabled();
  archived = false;
  forbidden = true;
  await openRecurring();
  await expect(
    page.getByText("טעינת ההקצאות נכשלה. יש לבדוק הרשאות ולנסות שוב."),
  ).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole("button", { name: "הקצאה חדשה" })).toBeDisabled();
});
