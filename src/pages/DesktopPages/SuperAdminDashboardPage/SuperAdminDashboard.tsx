import { useEffect, useState, type ReactNode } from "react";
import {
  Box,
  Button,
  ButtonBase,
  CircularProgress,
  Collapse,
  LinearProgress,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  Typography,
  useMediaQuery,
} from "@mui/material";
import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import CorporateFareOutlinedIcon from "@mui/icons-material/CorporateFareOutlined";
import EventOutlinedIcon from "@mui/icons-material/EventOutlined";
import PersonOffOutlinedIcon from "@mui/icons-material/PersonOffOutlined";
import InstallMobileRoundedIcon from "@mui/icons-material/InstallMobileRounded";
import GroupOutlinedIcon from "@mui/icons-material/GroupOutlined";
import AdminPanelSettingsOutlinedIcon from "@mui/icons-material/AdminPanelSettingsOutlined";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useBranch } from "../../../contexts/useBranch";
import dashboardService from "../../../services/dashboard.service";
import type {
  ISuperAdminBranchSummary,
  ISuperAdminDashboardData,
} from "../../../interfaces/dashboard.interface";
import { useSuperAdminDashboardStyles } from "./SuperAdminDashboard.styles";

const columns = [
  ["branchName", "סניף"],
  ["activeVolunteers", "מתנדבים"],
  ["activeTrainees", "חניכים"],
  ["activeAssignments", "חונכויות"],
  ["unassignedTrainees", "ללא חונך"],
  ["upcomingEvents", "אירועים קרובים"],
] as const;
type SortKey = (typeof columns)[number][0];
const format = new Intl.NumberFormat("he-IL");

export const SuperAdminDashboardPage = () => {
  const classes = useSuperAdminDashboardStyles();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["dashboard", "super-admin"],
    queryFn: () => dashboardService.getSuperAdminDashboard(),
  });
  if (isLoading)
    return (
      <Box className={classes.root}>
        <Box className={classes.state}>
          <CircularProgress size={32} />
          <Typography>טוען נתונים ארגוניים...</Typography>
        </Box>
      </Box>
    );
  if (isError || !data)
    return (
      <Box className={classes.root}>
        <Box className={classes.state} role="alert">
          <Typography>לא הצלחנו לטעון את נתוני הסקירה הארגונית.</Typography>
          <Button onClick={() => refetch()}>ניסיון נוסף</Button>
        </Box>
      </Box>
    );
  return <DashboardContent data={data} />;
};

function DashboardContent({ data }: { data: ISuperAdminDashboardData }) {
  const classes = useSuperAdminDashboardStyles();
  const navigate = useNavigate();
  const { switchBranch } = useBranch();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [progress, setProgress] = useState(0);
  const [sortKey, setSortKey] = useState<SortKey>("branchName");
  const [direction, setDirection] = useState<"asc" | "desc">("asc");
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pinned, setPinned] = useState(false);
  const usersOpen = hovered || focused || pinned;

  useEffect(() => {
    if (reducedMotion) return;
    let frame: number;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = Math.min(1, (now - start) / 900);
      setProgress(1 - Math.pow(1 - elapsed, 3));
      if (elapsed < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [data, reducedMotion]);

  const fraction = reducedMotion ? 1 : progress;
  const count = (value: number) => format.format(Math.round(value * fraction));
  const { totals } = data;
  const percentage =
    totals.activeTrainees > 0
      ? Math.min(
          100,
          Math.max(
            0,
            (totals.unassignedTrainees / totals.activeTrainees) * 100,
          ),
        )
      : 0;
  const branches = [...data.branches].sort((a, b) => {
    const left = a[sortKey],
      right = b[sortKey];
    const comparison =
      typeof left === "string" && typeof right === "string"
        ? left.localeCompare(right, "he")
        : Number(left) - Number(right);
    return (
      (direction === "asc" ? comparison : -comparison) ||
      a.branchName.localeCompare(b.branchName, "he")
    );
  });
  const maxParticipants = Math.max(
    1,
    ...data.branches.flatMap((branch) => [
      branch.activeVolunteers,
      branch.activeTrainees,
    ]),
  );
  const openBranch = (branchId: string) => {
    switchBranch(branchId);
    navigate("/dashboard");
  };
  const sort = (key: SortKey) => {
    setDirection(sortKey === key && direction === "asc" ? "desc" : "asc");
    setSortKey(key);
  };
  const card = (
    label: string,
    value: number,
    icon: ReactNode,
    color: string,
    action: () => void,
  ) => (
    <ButtonBase
      className={classes.summaryCard}
      onClick={action}
      aria-label={`${label}: ${value}`}
      style={{ borderTopColor: color }}
    >
      <Box className={classes.summaryIcon} style={{ color }}>
        {icon}
      </Box>
      <Typography className={classes.summaryValue}>{count(value)}</Typography>
      <Typography className={classes.summaryLabel}>{label}</Typography>
    </ButtonBase>
  );

  return (
    <Box className={classes.root}>
      <Box className={classes.header}>
        <Typography component="h1" className={classes.title}>
          סקירה ארגונית
        </Typography>
        <Button
          variant="outlined"
          startIcon={<AdminPanelSettingsOutlinedIcon />}
          onClick={() => navigate("/managers")}
        >
          מנהלים
        </Button>
      </Box>
      <Box className={classes.summaryGrid}>
        <Paper
          className={classes.summaryCard}
          elevation={0}
          style={{ borderTopColor: "var(--color-primary)" }}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocus={() => setFocused(true)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget))
              setFocused(false);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setPinned(false);
              setHovered(false);
              setFocused(false);
            }
          }}
        >
          <ButtonBase
            className={classes.usersToggle}
            onClick={() => setPinned((value) => !value)}
            aria-expanded={usersOpen}
            aria-controls="active-user-options"
            aria-label="משתמשים פעילים"
          >
            <Box className={classes.summaryIcon}>
              <GroupOutlinedIcon />
            </Box>
            <Typography className={classes.summaryValue}>
              {count(totals.activeVolunteers + totals.activeTrainees)}
            </Typography>
            <Typography className={classes.summaryLabel}>
              משתמשים פעילים
            </Typography>
          </ButtonBase>
          <Collapse in={usersOpen} timeout={reducedMotion ? 0 : 160}>
            <Box id="active-user-options" className={classes.userOptions}>
              <Button onClick={() => navigate("/volunteers")}>
                מתנדבים · {count(totals.activeVolunteers)}
              </Button>
              <Button onClick={() => navigate("/trainee")}>
                חניכים · {count(totals.activeTrainees)}
              </Button>
            </Box>
          </Collapse>
        </Paper>
        {card(
          "סניפים פעילים",
          totals.activeBranches,
          <CorporateFareOutlinedIcon />,
          "#296f6b",
          () =>
            document
              .getElementById("branch-comparison")
              ?.scrollIntoView({
                behavior: reducedMotion ? "instant" : "smooth",
              }),
        )}
        {card(
          "חונכויות פעילות",
          totals.activeAssignments,
          <AccountTreeOutlinedIcon />,
          "#4965a3",
          () => navigate("/mentor-assignments"),
        )}
        {card(
          "חניכים ללא חונך",
          totals.unassignedTrainees,
          <PersonOffOutlinedIcon />,
          "#a45722",
          () => navigate("/mentor-assignments"),
        )}
        {card(
          "אירועים קרובים",
          totals.upcomingEvents,
          <EventOutlinedIcon />,
          "#7a3e6b",
          () => navigate("/events"),
        )}
        <Paper
          className={classes.summaryCard}
          elevation={0}
          style={{ borderTopColor: "#296f6b" }}
        >
          <Box className={classes.summaryIcon}>
            <InstallMobileRoundedIcon />
          </Box>
          <Typography className={classes.summaryLabel}>
            התקנות אפליקציה
          </Typography>
          <Typography className={classes.summaryValue}>
            {count(totals.pwaInstallations ?? 0)}
          </Typography>
          <Typography className={classes.summaryLabel}>
            משתמשים שהתקינו · {count(totals.pwaUniqueInstallers ?? 0)}
          </Typography>
        </Paper>
      </Box>

      <Box className={classes.visualGrid}>
        <Paper className={classes.visualCard} elevation={0}>
          <Typography component="h2" className={classes.sectionTitle}>
            משתמשים פעילים לפי סניף
          </Typography>
          <Box className={classes.legend}>
            <span style={{ color: "#7a3e6b" }}>● מתנדבים</span>
            <span style={{ color: "#296f6b" }}>● חניכים</span>
          </Box>
          {data.branches.length === 0 && (
            <Typography>אין סניפים פעילים להצגה</Typography>
          )}
          <Box
            className={classes.chart}
            role="list"
            aria-label="השוואת משתמשים בין סניפים"
          >
            {data.branches.map((branch) => (
              <Box
                key={branch.branchId}
                role="listitem"
                className={classes.chartRow}
              >
                <ButtonBase
                  className={classes.chartBranch}
                  onClick={() => openBranch(branch.branchId)}
                >
                  {branch.branchName}
                </ButtonBase>
                <Box className={classes.bars}>
                  {(
                    [
                      [branch.activeVolunteers, "מתנדבים", "#7a3e6b"],
                      [branch.activeTrainees, "חניכים", "#296f6b"],
                    ] as const
                  ).map(([value, label, color]) => (
                    <Box
                      key={label}
                      className={classes.barTrack}
                      aria-label={`${branch.branchName}, ${label}: ${value}`}
                    >
                      <Box
                        className={classes.bar}
                        style={{
                          width: `${(value / maxParticipants) * 100 * fraction}%`,
                          background: color,
                        }}
                      />
                      <span>{count(value)}</span>
                    </Box>
                  ))}
                </Box>
              </Box>
            ))}
          </Box>
        </Paper>
        <Paper className={classes.visualCard} elevation={0}>
          <Typography component="h2" className={classes.sectionTitle}>
            חניכים ללא חונך
          </Typography>
          <Typography className={classes.percentage}>
            {(percentage * fraction).toLocaleString("he-IL", {
              maximumFractionDigits: 1,
            })}
            %
          </Typography>
          <LinearProgress
            variant="determinate"
            value={percentage}
            aria-label="אחוז החניכים ללא חונך"
            sx={{
              height: 10,
              borderRadius: 2,
              backgroundColor: "#f3e7dd",
              "& .MuiLinearProgress-bar": {
                backgroundColor: "#a45722",
                transition: "none",
              },
            }}
          />
          <Typography sx={{ mt: 2, color: "var(--color-text-secondary)" }}>
            {count(totals.unassignedTrainees)} מתוך{" "}
            {count(totals.activeTrainees)} חניכים פעילים
          </Typography>
          <Button
            sx={{ mt: 2 }}
            onClick={() => navigate("/mentor-assignments")}
          >
            מעבר לשיבוץ חונכים
          </Button>
        </Paper>
      </Box>

      <Paper
        id="branch-comparison"
        className={classes.tableSection}
        elevation={0}
      >
        <Box className={classes.tableHeader}>
          <Typography component="h2" className={classes.sectionTitle}>
            השוואה בין סניפים
          </Typography>
        </Box>
        {branches.length === 0 ? (
          <Box className={classes.state}>אין סניפים פעילים להצגה</Box>
        ) : (
          <TableContainer>
            <Table
              size="small"
              aria-label="השוואה בין סניפים"
              sx={{ minWidth: 650 }}
            >
              <TableHead>
                <TableRow>
                  {columns.map(([key, label]) => (
                    <TableCell
                      key={key}
                      align="right"
                      sortDirection={sortKey === key ? direction : false}
                    >
                      <TableSortLabel
                        active={sortKey === key}
                        direction={sortKey === key ? direction : "asc"}
                        onClick={() => sort(key)}
                      >
                        {label}
                      </TableSortLabel>
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {branches.map((branch: ISuperAdminBranchSummary) => (
                  <TableRow key={branch.branchId} hover>
                    {columns.map(([key]) => (
                      <TableCell key={key} align="right">
                        {key === "branchName" ? (
                          <ButtonBase
                            className={classes.branchButton}
                            onClick={() => openBranch(branch.branchId)}
                            aria-label={`מעבר לדשבורד ${branch.branchName}`}
                          >
                            {branch.branchName}
                          </ButtonBase>
                        ) : (
                          count(branch[key])
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>
    </Box>
  );
}
