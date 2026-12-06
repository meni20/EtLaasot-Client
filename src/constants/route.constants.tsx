import { lazy } from "react";
import { Navigate } from "react-router-dom";
import { AUTH_ROLES } from "./auth.const";
import { RecurringActivities } from '../pages/DesktopPages/RecurringActivities/RecurringActivities';

const DashboardPage = lazy(() =>
  import("../pages/DesktopPages/DashboardPage/Dashboard").then((module) => ({
    default: module.DashboardPage,
  })),
);
const SuperAdminDashboardPage = lazy(() =>
  import("../pages/DesktopPages/SuperAdminDashboardPage/SuperAdminDashboard").then(
    (module) => ({ default: module.SuperAdminDashboardPage }),
  ),
);
const ManagersPage = lazy(() =>
  import("../pages/DesktopPages/ManagersPage/ManagersPage").then((module) => ({
    default: module.ManagersPage,
  })),
);
const VolunteerPage = lazy(() =>
  import("../pages/DesktopPages/VolunteersPage/VolunteerPage").then(
    (module) => ({ default: module.VolunteerPage }),
  ),
);
const CalendarPage = lazy(() =>
  import("../pages/DesktopPages/CalendarPage/Calendar").then((module) => ({
    default: module.CalendarPage,
  })),
);
const EventPage = lazy(() =>
  import("../pages/DesktopPages/EventPage/Event").then((module) => ({
    default: module.EventPage,
  })),
);
const ActivitiesPage = lazy(() =>
  import("../pages/DesktopPages/ActivitiesPage/ActivitiesPage").then(
    (module) => ({ default: module.ActivitiesPage }),
  ),
);
const TraineePage = lazy(() =>
  import("../pages/DesktopPages/TraineePage/TraineePage").then((module) => ({
    default: module.TraineePage,
  })),
);
const MentorAssignmentPage = lazy(() =>
  import("../pages/DesktopPages/MentorAssignmentPage/MentorAssignment").then(
    (module) => ({ default: module.MentorAssignmentPage }),
  ),
);
const SettingsPage = lazy(() =>
  import("../pages/DesktopPages/SettingsPage/Settings").then((module) => ({
    default: module.SettingsPage,
  })),
);
const FilesPage = lazy(() =>
  import("../pages/DesktopPages/FilesPage/FilesPage").then((module) => ({
    default: module.FilesPage,
  })),
);
const AdministrativePlaceholderPage = lazy(() =>
  import(
    "../pages/DesktopPages/AdministrativePlaceholderPage/AdministrativePlaceholderPage"
  ).then((module) => ({ default: module.AdministrativePlaceholderPage })),
);
const HomeMobile = lazy(() =>
  import("../pages/Mobile/HomePage/HomeMobile").then((module) => ({
    default: module.HomeMobile,
  })),
);
const ActivityMobile = lazy(() =>
  import("../pages/Mobile/ActivityMobile/ActivityMobile").then((module) => ({
    default: module.ActivityMobile,
  })),
);
const EventMobile = lazy(() =>
  import("../pages/Mobile/EventMobile/EventMobile").then((module) => ({
    default: module.EventMobile,
  })),
);
const EventDetailsMobile = lazy(() =>
  import("../pages/Mobile/EventMobile/EventDetailsMobile").then((module) => ({
    default: module.EventDetailsMobile,
  })),
);
const AttendanceCheckinPage = lazy(() =>
  import("../pages/Mobile/AttendanceCheckin/AttendanceCheckin").then(
    (module) => ({ default: module.AttendanceCheckinPage }),
  ),
);
const MyTraineesPage = lazy(() =>
  import("../pages/Mobile/MyTrainees/MyTrainees").then((module) => ({
    default: module.MyTraineesPage,
  })),
);
const ProfilePage = lazy(() =>
  import("../pages/Mobile/ProfilePage/Profile").then((module) => ({
    default: module.ProfilePage,
  })),
);

const ParentRegistrationPage = lazy(
  () => import("../features/parent-registration/LiveRegistrationPage"),
);
const registrationEnabled =
  import.meta.env.VITE_PARENT_REGISTRATION_ENABLED === "true";
const ApplicantAdminPage = lazy(
  () => import("../features/parent-admission/ApplicantAdminPage"),
);

export interface AppRoute {
  path: string;
  element: React.ReactNode;
  allowedRoles?: number[];
}

const ADMIN_ROLE_IDS = [AUTH_ROLES.SUPER_ADMIN.id, AUTH_ROLES.BRANCH_ADMIN.id];

const placeholderRoutes: Array<{
  path: string;
  title: string;
  parents?: string[];
}> = [
  { path: "/administration/archive", title: "ארכיון" },
  { path: "/administration/incident-reports", title: "דוחות אירוע" },
  { path: "/administration/price-quotes", title: "הצעות מחיר" },
  { path: "/administration/publication-materials", title: "חומרים לפרסום" },
  { path: "/administration/forms-and-procedures", title: "טפסי עמותה ונהלים" },
  { path: "/administration/food-baskets-and-vouchers", title: "סלי מזון ותווי קנייה" },
  { path: "/administration/general-procurement", title: "גיוס ציוד וספקים כללי" },
  { path: "/administration/budget/suppliers-and-in-kind", title: "ספקים ושווה כסף", parents: ["תקציב"] },
  { path: "/administration/budget/petty-cash", title: "קופה קטנה", parents: ["תקציב"] },
  { path: "/administration/budget/annual", title: "תקציב שנתי", parents: ["תקציב"] },
  { path: "/administration/budget/in-kind", title: "שווה כסף", parents: ["תקציב"] },
  { path: "/administration/annual-activity-rates", title: "תעריפי פעילות שנתית" },
];

export const DESKTOP_ROUTES: AppRoute[] = [
  ...['monday-playroom','wednesday-playroom','home-mentoring'].map(slug=>({path:`/administration/activities/recurring/${slug}`,element:<Navigate to="/administration/activities/recurring" replace />,allowedRoles:ADMIN_ROLE_IDS})),
  { path: '/administration/activities/recurring', element: <RecurringActivities />, allowedRoles: ADMIN_ROLE_IDS },
  { path: '/administration/activities/recurring/:id', element: <RecurringActivities />, allowedRoles: ADMIN_ROLE_IDS },
  ...(import.meta.env.VITE_APPLICANT_REGISTRATION_ENABLED === "true"
    ? [
        {
          path: "/parent-applications-admin",
          element: <ApplicantAdminPage />,
          allowedRoles: [AUTH_ROLES.SUPER_ADMIN.id, AUTH_ROLES.BRANCH_ADMIN.id],
        },
      ]
    : []),
  ...(registrationEnabled
    ? [
        {
          path: "/parent-registration",
          element: <ParentRegistrationPage />,
          allowedRoles: [AUTH_ROLES.SUPER_ADMIN.id, AUTH_ROLES.BRANCH_ADMIN.id],
        },
      ]
    : []),
  { path: "/", element: <DashboardPage /> },
  { path: "/dashboard", element: <DashboardPage /> },
  {
    path: "/super-admin-dashboard",
    element: <SuperAdminDashboardPage />,
    allowedRoles: [AUTH_ROLES.SUPER_ADMIN.id],
  },
  {
    path: "/managers",
    element: <ManagersPage />,
    allowedRoles: [AUTH_ROLES.SUPER_ADMIN.id],
  },
  { path: "/home", element: <Navigate to="/dashboard" replace /> },
  { path: "/volunteers", element: <VolunteerPage /> },
  { path: "/calendar", element: <CalendarPage /> },
  { path: "/events", element: <EventPage /> },
  { path: "/activities", element: <ActivitiesPage /> },
  { path: "/trainee", element: <TraineePage /> },
  { path: "/mentor-assignments", element: <MentorAssignmentPage /> },
  {
    path: "/files",
    element: <FilesPage />,
    allowedRoles: [AUTH_ROLES.SUPER_ADMIN.id, AUTH_ROLES.BRANCH_ADMIN.id],
  },
  {
    path: "/settings",
    element: <SettingsPage />,
    allowedRoles: [AUTH_ROLES.SUPER_ADMIN.id, AUTH_ROLES.BRANCH_ADMIN.id],
  },
  ...placeholderRoutes.map(({ path, title, parents = [] }) => ({
    path,
    element: (
      <AdministrativePlaceholderPage
        title={title}
        breadcrumbs={[...parents, title].map((label) => ({ label }))}
      />
    ),
    allowedRoles: ADMIN_ROLE_IDS,
  })),
];

export const MOBILE_ROUTES: AppRoute[] = [
  ...(registrationEnabled
    ? [
        {
          path: "/parent-registration",
          element: <ParentRegistrationPage />,
          allowedRoles: [AUTH_ROLES.TRAINEE.id],
        },
      ]
    : []),
  { path: "/", element: <HomeMobile /> },
  { path: "/home", element: <HomeMobile /> },
  {
    path: "/activity",
    element: <ActivityMobile />,
    allowedRoles: [AUTH_ROLES.VOLUNTEER.id],
  },
  { path: "/events", element: <EventMobile /> },
  { path: "/events/:eventId", element: <EventDetailsMobile /> },
  {
    path: "/events/:eventId/attendance",
    element: <AttendanceCheckinPage />,
    allowedRoles: [AUTH_ROLES.VOLUNTEER.id],
  },
  {
    path: "/trainees",
    element: <MyTraineesPage />,
    allowedRoles: [AUTH_ROLES.VOLUNTEER.id],
  },
  { path: "/profile", element: <ProfilePage /> },
];

export const DESKTOP_ROLE_IDS = [
  AUTH_ROLES.SUPER_ADMIN.id,
  AUTH_ROLES.BRANCH_ADMIN.id,
];

export const MOBILE_ROLE_IDS = [AUTH_ROLES.VOLUNTEER.id, AUTH_ROLES.TRAINEE.id];
