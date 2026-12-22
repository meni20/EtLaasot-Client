import { useEffect, useMemo, useRef, useState } from "react";
import ArrowBackIosNewRoundedIcon from "@mui/icons-material/ArrowBackIosNewRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import {
  Box,
  Button,
  ButtonBase,
  IconButton,
  Tooltip,
  Typography,
} from "@mui/material";
import { useLocation, useNavigate } from "react-router-dom";
import { menuItems, type MenuItem } from "./SideMenu.constants";
import { useSideMenuStyles } from "./SIdeMenu.styles";
import type { SideMenuProps } from "./SideMenu.interface";
import { useAuth } from "../../contexts/useAuth";
import { useBranch } from "../../contexts/useBranch";
import { createServerAxiosInstance } from "../../config/axiosInstance";
import { branding } from "../../config/branding";

const routeIsActive = (pathname: string, path?: string) => {
  if (!path) return false;
  if (path === "/dashboard") return pathname === "/" || pathname === path;
  return pathname === path || pathname.startsWith(`${path}/`);
};

const itemIsActive = (pathname: string, item: MenuItem): boolean =>
  routeIsActive(pathname, item.path) ||
  (item.children?.some((child) => itemIsActive(pathname, child)) ?? false);

const visibleItems = (
  items: MenuItem[],
  roleIds: number[],
  branchId: string | null,
): MenuItem[] =>
  items.flatMap((item) => {
    const allowedByRole =
      !item.allowedRoles ||
      item.allowedRoles.some((id) => roleIds.includes(id));
    const allowedByBranch =
      !item.branchIds || (!!branchId && item.branchIds.includes(branchId));
    if (!allowedByRole || !allowedByBranch) return [];

    const children = visibleItems(item.children ?? [], roleIds, branchId);
    if (item.children && children.length === 0 && !item.path) return [];
    return [{ ...item, children }];
  });

export const SideMenu: React.FC<SideMenuProps> = ({
  open,
  onClose,
  onExpand,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const classes = useSideMenuStyles();
  const { user } = useAuth();
  const { activeBranch } = useBranch();
  const [parentIds, setParentIds] = useState<string[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const scrollArea = useRef<HTMLDivElement>(null);
  const [activities, setActivities] = useState<
    Array<{
      id: string;
      name: string;
      activity_year: number;
      archived: boolean;
    }>
  >([]);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      setActivities([]);
      if (
        activeBranch &&
        user?.roles.some((role) => [10000, 10001].includes(role.roleId))
      )
        void createServerAxiosInstance("/recurring-activities")
          .get("", { params: { branchId: activeBranch } })
          .then(({ data }) => {
            if (active) setActivities(data);
          })
          .catch(() => {});
    };
    refresh();
    window.addEventListener("recurring:changed", refresh);
    return () => {
      active = false;
      window.removeEventListener("recurring:changed", refresh);
    };
  }, [activeBranch, user?.roles]);

  const userRoleIds = useMemo(
    () => user?.roles?.map((role) => role.roleId) ?? [],
    [user?.roles],
  );
  const filteredItems = useMemo(() => {
    const configure = (items: MenuItem[]): MenuItem[] =>
      items.map((item) =>
        item.id === "recurring-activities"
          ? {
              ...item,
              children: [
                ...(item.children ?? []),
                ...activities
                  .filter((activity) => !activity.archived)
                  .map((activity) => ({
                    id: activity.id,
                    label: `${activity.name} · ${activity.activity_year}`,
                    icon: item.icon,
                    path: `/administration/activities/recurring/${activity.id}`,
                    allowedRoles: [10000, 10001],
                  })),
              ],
            }
          : {
              ...item,
              children: item.children ? configure(item.children) : undefined,
            },
      );
    return visibleItems(configure(menuItems), userRoleIds, activeBranch);
  }, [activeBranch, userRoleIds, activities]);

  // Resolve against the current permission-filtered tree, including branch changes.
  const parents: MenuItem[] = [];
  let currentItems = filteredItems;
  for (const id of parentIds) {
    const parent = currentItems.find(
      (item) => item.id === id && item.children?.length,
    );
    if (!parent) break;
    parents.push(parent);
    currentItems = parent.children!;
  }
  const title = parents.at(-1)?.label ?? "תפריט ראשי";

  useEffect(() => {
    if (!open) return;
    heading.current?.focus();
    scrollArea.current?.scrollTo({ top: 0 });
  }, [open, parentIds]);

  const close = () => {
    setParentIds([]);
    onClose();
  };

  return (
    <Box
      component="aside"
      dir="rtl"
      className={classes.paper}
      data-expanded={open}
      aria-labelledby="navigation-title"
      onKeyDown={(event) => {
        if (event.key === "Escape") close();
      }}
    >
      <Box component="header" className={classes.header}>
        <Box className={classes.toolbar}>
          <Tooltip
            title={open ? "צמצום תפריט" : "הרחבת תפריט"}
            placement="left"
          >
            <IconButton
              onClick={open ? close : onExpand}
              aria-label={open ? "צמצום תפריט" : "הרחבת תפריט"}
              aria-expanded={open}
              aria-controls="app-side-menu"
              className={classes.closeButton}
            >
              {open ? (
                <ArrowForwardRoundedIcon />
              ) : (
                <ArrowBackIosNewRoundedIcon />
              )}
            </IconButton>
          </Tooltip>
          {open && (
            <Box
              component="img"
              src={branding.navbarLogo}
              alt={branding.navbarAlt}
              className={classes.logo}
            />
          )}
        </Box>
        <Box className={classes.headingRow}>
          {parents.length > 0 && (
            <Button
              onClick={() =>
                setParentIds(parents.slice(0, -1).map((item) => item.id))
              }
              className={classes.backButton}
              aria-label="חזרה לתפריט הקודם"
            >
              <ArrowForwardRoundedIcon fontSize="small" />
              {open && "חזרה"}
            </Button>
          )}
          <Typography
            id="navigation-title"
            component="h2"
            ref={heading}
            tabIndex={-1}
            className={classes.title}
            sx={
              !open
                ? {
                    position: "absolute",
                    width: 1,
                    height: 1,
                    overflow: "hidden",
                    clipPath: "inset(50%)",
                  }
                : undefined
            }
          >
            {title}
          </Typography>
        </Box>
      </Box>
      <Box
        component="nav"
        id="app-side-menu"
        aria-label="ניווט ראשי"
        ref={scrollArea}
        className={classes.scrollArea}
      >
        <Box
          component="ul"
          id="navigation-tiles"
          aria-label={title}
          className={classes.grid}
        >
          {currentItems.map((item) => {
            const hasChildren = !!item.children?.length;
            const active = itemIsActive(location.pathname, item);
            return (
              <li key={item.id} className={classes.gridItem}>
                <Tooltip title={open ? "" : item.label} placement="left">
                  <ButtonBase
                    className={`${classes.tile} ${active ? classes.activeTile : ""}`}
                    aria-label={item.label}
                    aria-current={
                      item.path && routeIsActive(location.pathname, item.path)
                        ? "page"
                        : undefined
                    }
                    aria-controls={hasChildren ? "navigation-tiles" : undefined}
                    onClick={() => {
                      if (hasChildren) {
                        onExpand?.();
                        setParentIds([
                          ...parents.map((parent) => parent.id),
                          item.id,
                        ]);
                        return;
                      }
                      if (item.path) navigate(item.path);
                      close();
                    }}
                  >
                    <Box component="span" className={classes.icon}>
                      {item.icon}
                    </Box>
                    {open && (
                      <Typography component="span" className={classes.label}>
                        {item.label}
                      </Typography>
                    )}
                    {hasChildren && open && (
                      <ArrowBackIosNewRoundedIcon
                        className={classes.categoryArrow}
                      />
                    )}
                  </ButtonBase>
                </Tooltip>
              </li>
            );
          })}
        </Box>
      </Box>
    </Box>
  );
};
