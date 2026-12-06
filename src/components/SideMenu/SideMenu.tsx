import { useEffect, useMemo, useState } from "react";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import {
  Collapse,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Tooltip,
} from "@mui/material";
import { useLocation, useNavigate } from "react-router-dom";
import { menuItems, type MenuItem } from "./SideMenu.constants";
import { useSideMenuStyles } from "./SIdeMenu.styles";
import { type SideMenuProps } from "./SideMenu.interface";
import { useAuth } from "../../contexts/useAuth";
import { useBranch } from "../../contexts/useBranch";
import { createServerAxiosInstance } from '../../config/axiosInstance';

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
      !item.allowedRoles || item.allowedRoles.some((id) => roleIds.includes(id));
    const allowedByBranch =
      !item.branchIds || (!!branchId && item.branchIds.includes(branchId));
    if (!allowedByRole || !allowedByBranch) return [];

    const children = visibleItems(item.children ?? [], roleIds, branchId);
    if (item.children && children.length === 0 && !item.path) return [];
    return [{ ...item, children }];
  });

const activeParentIds = (pathname: string, items: MenuItem[]): string[] =>
  items.flatMap((item) => {
    const childIds = activeParentIds(pathname, item.children ?? []);
    const containsActiveChild =
      item.children?.some((child) => itemIsActive(pathname, child)) ?? false;
    return containsActiveChild ? [item.id, ...childIds] : childIds;
  });

export const SideMenu: React.FC<SideMenuProps> = ({
  open,
  onClose,
  persistent = false,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const classes = useSideMenuStyles();
  const { user } = useAuth();
  const { activeBranch } = useBranch();
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [activities,setActivities] = useState<Array<{id:string;name:string;activity_year:number;archived:boolean}>>([]);
  useEffect(()=>{
    let active=true;
    const refresh=()=>{
      setActivities([]);
      if(activeBranch && user?.roles.some(role=>[10000,10001].includes(role.roleId))) void createServerAxiosInstance('/recurring-activities').get('',{params:{branchId:activeBranch}}).then(({data})=>{if(active)setActivities(data);}).catch(()=>{});
    };
    refresh();window.addEventListener('recurring:changed',refresh);
    return ()=>{active=false;window.removeEventListener('recurring:changed',refresh);};
  },[activeBranch,user?.roles]);
  const collapsed = persistent && !open;
  const drawerOpen = persistent || open;
  const userRoleIds = useMemo(
    () => user?.roles?.map((role) => role.roleId) ?? [],
    [user?.roles],
  );
  const filteredItems = useMemo(
    () => {
      const configure=(items:MenuItem[]):MenuItem[]=>items.map(item=>item.id==='recurring-activities'?{...item,children:[...(item.children??[]),...activities.filter(activity=>!activity.archived).map(activity=>({id:activity.id,label:`${activity.name} · ${activity.activity_year}`,icon:item.icon,path:`/administration/activities/recurring/${activity.id}`,allowedRoles:[10000,10001]}))]}:{...item,children:item.children?configure(item.children):undefined});
      return visibleItems(configure(menuItems),userRoleIds,activeBranch);
    },
    [activeBranch, userRoleIds, activities],
  );

  useEffect(() => {
    const parents = activeParentIds(location.pathname, filteredItems);
    if (parents.length === 0) return;
    setExpandedIds((current) => new Set([...current, ...parents]));
  }, [filteredItems, location.pathname]);

  const toggleExpanded = (id: string) => {
    setExpandedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const renderItem = (item: MenuItem, depth = 0): React.ReactNode => {
    const hasChildren = !!item.children?.length;
    const isExpanded = expandedIds.has(item.id);
    const isActive = itemIsActive(location.pathname, item);
    const button = (
      <ListItemButton
        className={`${classes.listItemButton} ${
          isActive ? classes.activeListItem : ""
        } ${collapsed ? classes.collapsedListItemButton : ""} ${
          item.anchoredToBottom ? classes.bottomListItem : ""
        } ${depth > 0 ? classes.nestedListItemButton : ""}`}
        sx={!collapsed && depth > 0 ? { paddingInlineStart: `${14 + depth * 18}px` } : undefined}
        selected={isActive}
        aria-label={item.label}
        aria-current={item.path && routeIsActive(location.pathname, item.path) ? "page" : undefined}
        aria-expanded={hasChildren ? isExpanded : undefined}
        onClick={() => {
          if (hasChildren) {
            toggleExpanded(item.id);
            return;
          }
          if (item.path) navigate(item.path);
          if (!persistent) onClose();
        }}
      >
        <ListItemIcon
          className={`${classes.listItemIcon} ${
            collapsed ? classes.collapsedListItemIcon : ""
          }`}
        >
          {item.icon}
        </ListItemIcon>
        <ListItemText
          primary={item.label}
          className={`${classes.listItemText} ${
            collapsed ? classes.collapsedListItemText : ""
          }`}
        />
        {hasChildren && !collapsed && (
          isExpanded ? <ExpandLessIcon className={classes.expandIcon} /> : <ExpandMoreIcon className={classes.expandIcon} />
        )}
      </ListItemButton>
    );

    return (
      <li
        key={item.id}
        className={`${classes.menuItemContainer} ${
          item.anchoredToBottom ? classes.bottomMenuItem : ""
        }`}
      >
        <Tooltip title={collapsed ? item.label : ""} placement="left">
          {button}
        </Tooltip>
        {hasChildren && !collapsed && (
          <Collapse in={isExpanded} timeout="auto" unmountOnExit>
            <List component="ul" disablePadding className={classes.nestedList}>
              {item.children!.map((child) => renderItem(child, depth + 1))}
            </List>
          </Collapse>
        )}
      </li>
    );
  };

  return (
    <Drawer
      anchor="right"
      open={drawerOpen}
      onClose={onClose}
      variant={persistent ? "persistent" : "temporary"}
      PaperProps={{
        id: "app-side-menu",
        component: "nav",
        "aria-label": "ניווט ראשי",
        className: `${classes.drawerPaper} ${
          collapsed ? classes.collapsedDrawerPaper : ""
        }`,
      }}
      SlideProps={{ direction: "left" }}
      ModalProps={{ keepMounted: true }}
    >
      <List
        aria-label="עמודי המערכת"
        className={`${classes.list} ${collapsed ? classes.collapsedList : ""}`}
      >
        {filteredItems.map((item) => renderItem(item))}
      </List>
    </Drawer>
  );
};
