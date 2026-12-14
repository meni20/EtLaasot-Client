import AssignmentIndOutlinedIcon from "@mui/icons-material/AssignmentIndOutlined";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import DashboardCustomizeOutlinedIcon from "@mui/icons-material/DashboardCustomizeOutlined";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import FolderOutlinedIcon from "@mui/icons-material/FolderOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import LocalActivityOutlinedIcon from "@mui/icons-material/LocalActivityOutlined";
import PaidOutlinedIcon from "@mui/icons-material/PaidOutlined";
import RequestQuoteOutlinedIcon from "@mui/icons-material/RequestQuoteOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import VolunteerActivismOutlinedIcon from "@mui/icons-material/VolunteerActivismOutlined";
import { AUTH_ROLES } from "../../constants/auth.const";

export interface MenuItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  path?: string;
  allowedRoles?: number[];
  anchoredToBottom?: boolean;
  children?: MenuItem[];
  /** Reserved for branch-specific recurring activities. Omit for all branches. */
  branchIds?: string[];
}

const ADMIN_ROLE_IDS = [AUTH_ROLES.SUPER_ADMIN.id, AUTH_ROLES.BRANCH_ADMIN.id];

// Starter entries only. A future source can add or limit activities per branch
// through branchIds without changing the recursive menu component.
export const recurringActivityMenuItems: MenuItem[] = [
  { id: 'recurring-management', label: 'ניהול פעילויות קבועות', icon: <AssignmentOutlinedIcon />, path: '/administration/activities/recurring', allowedRoles: ADMIN_ROLE_IDS },
];

export const menuItems: MenuItem[] = [
  { id: "home", label: "בית", icon: <HomeOutlinedIcon />, path: "/dashboard" },
  { id: "organization-overview", label: "סקירה ארגונית", icon: <DashboardCustomizeOutlinedIcon />, path: "/super-admin-dashboard", allowedRoles: [AUTH_ROLES.SUPER_ADMIN.id] },
  {
    id: "users", label: "משתמשים", icon: <GroupsOutlinedIcon />,
    children: [
      { id: "volunteers", label: "מתנדבים", icon: <VolunteerActivismOutlinedIcon />, path: "/volunteers" },
      { id: "trainees", label: "חניכים וטפסים", icon: <SchoolOutlinedIcon />, path: "/trainee" },
      ...(import.meta.env.VITE_APPLICANT_REGISTRATION_ENABLED === "true" && import.meta.env.VITE_PARENT_REGISTRATION_ENABLED !== "true" ? [{ id: "registration-requests", label: "בקשות הרשמה", icon: <AssignmentOutlinedIcon />, path: "/parent-applications-admin", allowedRoles: ADMIN_ROLE_IDS }] : []),
      ...(import.meta.env.VITE_PARENT_REGISTRATION_ENABLED === "true" ? [{ id: "registration-management", label: "ניהול הרשמות", icon: <AssignmentOutlinedIcon />, path: "/parent-registration", allowedRoles: ADMIN_ROLE_IDS }] : []),
      { id: "mentor-assignments", label: "שיבוץ חונכים", icon: <AssignmentIndOutlinedIcon />, path: "/mentor-assignments" },
    ],
  },
  { id: "files", label: "קבצים", icon: <FolderOutlinedIcon />, path: "/files" },
  { id: "volunteer-activity-reports", label: "דיווחי פעילות", icon: <AssignmentOutlinedIcon />, path: "/activities" },
  { id: "archive", label: "ארכיון", icon: <Inventory2OutlinedIcon />, path: "/administration/archive", allowedRoles: ADMIN_ROLE_IDS },
  { id: "incident-reports", label: "דוחות אירוע", icon: <DescriptionOutlinedIcon />, path: "/administration/incident-reports", allowedRoles: ADMIN_ROLE_IDS },
  { id: "price-quotes", label: "הצעות מחיר", icon: <RequestQuoteOutlinedIcon />, path: "/administration/price-quotes", allowedRoles: ADMIN_ROLE_IDS },
  { id: "forms-and-procedures", label: "טפסי עמותה ונהלים", icon: <DescriptionOutlinedIcon />, path: "/administration/forms-and-procedures", allowedRoles: ADMIN_ROLE_IDS },
  { id: "food-baskets-and-vouchers", label: "סלי מזון ותווי קנייה", icon: <LocalActivityOutlinedIcon />, path: "/administration/food-baskets-and-vouchers", allowedRoles: ADMIN_ROLE_IDS },
  {
    id: "ngo-activities", label: "פעילויות", icon: <CalendarMonthOutlinedIcon />, allowedRoles: ADMIN_ROLE_IDS,
    children: [
      { id: "variable-activities", label: "פעילויות משתנות", icon: <CalendarMonthOutlinedIcon />, path: "/events", allowedRoles: ADMIN_ROLE_IDS },
      { id: "recurring-activities", label: "פעילויות קבועות", icon: <AssignmentOutlinedIcon />, allowedRoles: ADMIN_ROLE_IDS, children: recurringActivityMenuItems },
    ],
  },
  { id: "general-procurement", label: "גיוס ציוד וספקים כללי", icon: <Inventory2OutlinedIcon />, path: "/administration/general-procurement", allowedRoles: ADMIN_ROLE_IDS },
  {
    id: "budget", label: "תקציב", icon: <PaidOutlinedIcon />, allowedRoles: ADMIN_ROLE_IDS,
    children: [
      { id: "suppliers-and-in-kind", label: "ספקים ושווה כסף", icon: <RequestQuoteOutlinedIcon />, path: "/administration/budget/suppliers-and-in-kind", allowedRoles: ADMIN_ROLE_IDS },
      { id: "petty-cash", label: "קופה קטנה", icon: <PaidOutlinedIcon />, path: "/administration/budget/petty-cash", allowedRoles: ADMIN_ROLE_IDS },
      { id: "annual-budget", label: "תקציב שנתי", icon: <PaidOutlinedIcon />, path: "/administration/budget/annual", allowedRoles: ADMIN_ROLE_IDS },
      { id: "in-kind", label: "שווה כסף", icon: <LocalActivityOutlinedIcon />, path: "/administration/budget/in-kind", allowedRoles: ADMIN_ROLE_IDS },
      { id: "annual-activity-rates", label: "תעריפי פעילות שנתית", icon: <RequestQuoteOutlinedIcon />, path: "/administration/annual-activity-rates", allowedRoles: ADMIN_ROLE_IDS },
    ],
  },
  { id: "settings", label: "הגדרות", icon: <SettingsOutlinedIcon />, path: "/settings", allowedRoles: ADMIN_ROLE_IDS, anchoredToBottom: true },
];

export const flattenMenuItems = (items: MenuItem[]): MenuItem[] =>
  items.flatMap((item) => [item, ...flattenMenuItems(item.children ?? [])]);
