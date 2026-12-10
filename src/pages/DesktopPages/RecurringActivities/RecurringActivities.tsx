import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import { createServerAxiosInstance } from "../../../config/axiosInstance";
import { useBranch } from "../../../contexts/useBranch";

type Activity = {
  id: string;
  branch_id: string;
  activity_year: number;
  name: string;
  weekday: number;
  kind: string;
  archived: boolean;
};
type Member = {
  id: string;
  userId: string;
  checkedIn: boolean;
  attendanceManual?: boolean;
  pairedTrainee?: { name: string } | null;
  reports?: Array<{
    id: string;
    startTime: string;
    endTime: string | null;
    durationMinutes: number | null;
    trainee?: { name: string };
  }>;
  user: { name: string; roles?: { roleId: number }[] };
};
type Detail = {
  activity: Activity;
  roster: Member[];
  candidates: { id: string; name: string; roleId: number }[];
  participants: {
    paired: {
      id: string;
      mentor: { name: string };
      trainee: { name: string };
    }[];
  };
  sessions: { date: string }[];
};
const api = createServerAxiosInstance("/recurring-activities");
const days = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
const tabs = [
  "רישום",
  "שיבוץ",
  "נוכחות",
  "מעקב טלפוני",
  "טיפול בהיעדרויות",
  "פעילות",
  "מפעילי חוץ",
];
export function RecurringActivities() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { activeBranch, availableBranches, switchBranch } = useBranch();
  const [rows, setRows] = useState<Activity[]>([]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [year, setYear] = useState(new Date().getFullYear());
  const [tab, setTab] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<{
    id?: string;
    name: string;
    year: number;
    weekday: number;
    kind: string;
    archived: boolean;
  } | null>(null);
  const [userId, setUserId] = useState("");
  const [mentorId, setMentorId] = useState("");
  const [traineeId, setTraineeId] = useState("");
  const [date, setDate] = useState("");
  const [attendance, setAttendance] = useState<Member[]>([]);
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jerusalem",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const defaultAttendanceDate = detail
    ? Number(today.slice(0, 4)) === detail.activity.activity_year
      ? today
      : (detail.sessions[0]?.date ?? `${detail.activity.activity_year}-01-01`)
    : "";
  useEffect(
    () => setDate(defaultAttendanceDate),
    [detail?.activity.id, defaultAttendanceDate],
  );
  const load = useCallback(async () => {
    if (id) {
      const { data } = await api.get<Detail>(`/${id}`);
      setDetail(data);
    } else if (activeBranch)
      setRows(
        (await api.get<Activity[]>("", { params: { branchId: activeBranch } }))
          .data,
      );
  }, [id, activeBranch]);
  useEffect(() => {
    setDetail(null);
    setTab(0);
    setAttendance([]);
    setDate("");
    setError("");
    void load().catch(() => setError("טעינת הפעילויות נכשלה"));
  }, [load]);
  useEffect(()=>{
    if(tab!==0||busy||!id)return;
    const refresh=()=>void load().catch(()=>setError('רענון הרישום נכשל'));
    window.addEventListener('recurring:changed',refresh);window.addEventListener('focus',refresh);
    const timer=window.setInterval(refresh,10000);
    return ()=>{window.removeEventListener('recurring:changed',refresh);window.removeEventListener('focus',refresh);window.clearInterval(timer);};
  },[load,tab,busy,id]);
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await work();
      await load();
      window.dispatchEvent(new Event("recurring:changed"));
    } catch {
      setError("הפעולה נכשלה. יש לבדוק את הנתונים וההרשאות ולנסות שוב.");
    } finally {
      setBusy(false);
    }
  };
  const act = (body: Record<string, unknown>) =>
    api.post<Member[]>(`/${id}/actions`, body);
  useEffect(() => {
    if (tab !== 2 || !id || !date || busy) return;
    let active = true;
    const refresh = async () => {
      try {
        const [members, current] = await Promise.all([
          api.get<Member[]>(`/${id}/attendance`, { params: { date } }),
          api.get<Detail>(`/${id}`),
        ]);
        if (active) {
          setAttendance(members.data);
          setDetail(current.data);
        }
      } catch {
        /* An unopened session has no attendance yet. */
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [id, date, tab, busy]);
  const activity = detail?.activity;
  const disabled = busy || !!activity?.archived;
  const people = (role: number) =>
    detail?.roster.filter((member) =>
      detail.candidates.some(
        (person) => person.id === member.userId && person.roleId === role,
      ),
    ) ?? [];
  return (
    <Box
      dir="rtl"
      sx={{
        p: 3,
        pt: 11,
        "& .MuiPaper-root, & .MuiButton-root, & .MuiOutlinedInput-root": {
          borderRadius: "4px",
        },
      }}
    >
      <Typography component="h1" variant="h5" mb={2}>
        {activity
          ? `${activity.name} · ${activity.activity_year}`
          : "פעילויות קבועות"}
      </Typography>
      {error && <Alert severity="error">{error}</Alert>}
      <Stack direction="row" gap={2} flexWrap="wrap" mb={2}>
        <Button component={Link} to="/administration/activities/recurring">
          כל הפעילויות
        </Button>
        {!id && (
          <>
            <TextField
              select
              label="סניף"
              value={activeBranch ?? ""}
              onChange={(event) => switchBranch(event.target.value)}
              sx={{ minWidth: 180 }}
            >
              {availableBranches.map((branch) => (
                <MenuItem key={branch.id} value={branch.id}>
                  {branch.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              type="number"
              label="שנת פעילות"
              value={year}
              onChange={(event) => setYear(Number(event.target.value))}
            />
            <Button
              disabled={!activeBranch || busy}
              variant="contained"
              onClick={() =>
                setEdit({
                  name: "",
                  year,
                  weekday: 1,
                  kind: "playroom",
                  archived: false,
                })
              }
            >
              יצירת פעילות
            </Button>
          </>
        )}
        {activity && (
          <>
            <Typography>
              {activity.kind === "playroom" ? "משחקייה" : "חונכויות בית"} · יום{" "}
              {days[activity.weekday]}
              {activity.archived ? " · בארכיון" : ""}
            </Typography>
            <Button
              disabled={busy}
              onClick={() =>
                setEdit({
                  id: activity.id,
                  name: activity.name,
                  year: activity.activity_year,
                  weekday: activity.weekday,
                  kind: activity.kind,
                  archived: activity.archived,
                })
              }
            >
              עריכת פעילות
            </Button>
          </>
        )}
      </Stack>
      {!id &&
        rows
          .filter((row) => row.activity_year === year)
          .map((row) => (
            <Paper key={row.id} sx={{ p: 2, mb: 1 }}>
              <Button
                onClick={() =>
                  navigate(`/administration/activities/recurring/${row.id}`)
                }
              >
                {row.name} · יום {days[row.weekday]}{" "}
                {row.archived ? "· בארכיון" : ""}
              </Button>
            </Paper>
          ))}
      {activity && detail && (
        <>
          <Tabs
            value={tab}
            onChange={(_, value) => setTab(value)}
            variant="scrollable"
          >
            {tabs
              .slice(0, activity.kind === "playroom" ? 7 : 5)
              .map((label) => (
                <Tab key={label} label={label} />
              ))}
          </Tabs>
          <Paper sx={{ p: 2, mt: 2 }}>
            {tab === 0 && (
              <>
                <Stack direction="row" gap={1}>
                  <TextField
                    select
                    label="משתתף קיים"
                    value={userId}
                    onChange={(event) => setUserId(event.target.value)}
                    sx={{ minWidth: 250 }}
                  >
                    {[
                      ...new Map(
                        detail.candidates
                          .filter(
                            (person) =>
                              !detail.roster.some(
                                (member) => member.userId === person.id,
                              ),
                          )
                          .map((person) => [person.id, person]),
                      ).values(),
                    ].map((person) => (
                      <MenuItem key={person.id} value={person.id}>
                        {person.name} · {person.roleId === 1 ? "מתנדב" : "חניך"}
                      </MenuItem>
                    ))}
                  </TextField>
                  <Button
                    disabled={disabled || !userId}
                    onClick={() =>
                      void run(async () => {
                        await act({ action: "register", userId });
                        setUserId("");
                      })
                    }
                  >
                    הוספה
                  </Button>
                </Stack>
                {detail.roster.map((member) => (
                  <Stack
                    key={member.id}
                    direction="row"
                    alignItems="center"
                    gap={2}
                  >
                    <Typography>{member.user.name}</Typography>
                    <Button
                      disabled={disabled}
                      color="error"
                      onClick={() => {
                        if (
                          window.confirm(
                              "להסיר מהרישום? השיבוצים והנוכחות הקודמת יישמרו.",
                          )
                        )
                          void run(() =>
                            act({
                              action: "unregister",
                              userId: member.userId,
                            }),
                          );
                      }}
                    >
                      הסרה
                    </Button>
                  </Stack>
                ))}
              </>
            )}
            {tab === 1 && (
              <>
                <Stack direction="row" gap={1} flexWrap="wrap">
                  {[
                    [mentorId, setMentorId, 1, "מתנדב"],
                    [traineeId, setTraineeId, 2, "חניך"],
                  ].map(([value, setValue, role, label]) => (
                    <TextField
                      key={String(role)}
                      select
                      label={String(label)}
                      value={value as string}
                      onChange={(event) =>
                        (setValue as (value: string) => void)(
                          event.target.value,
                        )
                      }
                      sx={{ minWidth: 220 }}
                    >
                      {people(Number(role)).map((member) => (
                        <MenuItem key={member.id} value={member.userId}>
                          {member.user.name}
                        </MenuItem>
                      ))}
                    </TextField>
                  ))}
                  <Button
                    disabled={disabled || !mentorId || !traineeId}
                    onClick={() =>
                      void run(() =>
                        act({ action: "pair", mentorId, traineeId }),
                      )
                    }
                  >
                    שיבוץ
                  </Button>
                </Stack>
                {detail.participants.paired.map((pair) => (
                  <Stack
                    direction="row"
                    alignItems="center"
                    gap={2}
                    key={pair.id}
                  >
                    <Typography>
                      {pair.mentor.name} ← {pair.trainee.name}
                    </Typography>
                    <Button
                      disabled={disabled}
                      onClick={() =>
                        void run(() =>
                          act({ action: "unpair", pairingId: pair.id }),
                        )
                      }
                    >
                      ביטול שיבוץ
                    </Button>
                  </Stack>
                ))}
              </>
            )}
            {tab === 2 && (
              <>
                <Stack direction="row" gap={1}>
                  <TextField
                    type="date"
                    disabled={busy}
                    label="תאריך מפגש"
                    value={date}
                    onChange={(event) => {
                      setDate(event.target.value);
                      setAttendance([]);
                    }}
                    slotProps={{ inputLabel: { shrink: true } }}
                  />
                  <Button
                    disabled={busy || !date}
                    onClick={() =>
                      void run(async () => {
                        setAttendance(
                          (await act({ action: "session", date })).data,
                        );
                      })
                    }
                  >
                    פתיחה / יצירת מפגש
                  </Button>
                </Stack>
                <Typography variant="body2">
                  מפגש חדש מקבל את רשימת הנרשמים הנוכחית. מפגשים קיימים שומרים
                  את הרישום ההיסטורי.
                </Typography>
                <Typography variant="caption">
                  מפגשים קיימים:{" "}
                  {detail.sessions.map((session) => session.date).join(" · ")}
                </Typography>
                <Typography variant="caption">
                  המסך מתעדכן אוטומטית כל 5 שניות. סימון ידני נשמר גם לאחר דיווח
                  מהנייד.
                </Typography>
                {attendance.map((member) => (
                  <Box
                    key={member.id}
                    sx={{
                      borderBottom: "1px solid var(--color-border-subtle)",
                      py: 1,
                    }}
                  >
                    <FormControlLabel
                      key={member.id}
                      label={`${member.user.name} · ${member.checkedIn ? "נוכח/ת" : "טרם סומנה נוכחות"}${member.attendanceManual ? " · תיקון ידני" : ""}`}
                      control={
                        <Checkbox
                          disabled={disabled}
                          checked={member.checkedIn}
                          onChange={(_, present) =>
                            void run(async () =>
                              setAttendance(
                                (
                                  await act({
                                    action: "attendance",
                                    date,
                                    userId: member.userId,
                                    present,
                                  })
                                ).data,
                              ),
                            )
                          }
                        />
                      }
                    />
                    {member.pairedTrainee && (
                      <Typography variant="body2">
                        חניך משובץ: {member.pairedTrainee.name}
                      </Typography>
                    )}
                    {member.reports?.map((report) => (
                      <Typography key={report.id} variant="body2">
                        התחלה:{" "}
                        {new Date(report.startTime).toLocaleString("he-IL", {
                          timeZone: "Asia/Jerusalem",
                        })}{" "}
                        · סיום:{" "}
                        {report.endTime
                          ? new Date(report.endTime).toLocaleString("he-IL", {
                              timeZone: "Asia/Jerusalem",
                            })
                          : "פעילות פעילה"}{" "}
                        · משך:{" "}
                        {report.durationMinutes !== null
                          ? `${report.durationMinutes} דקות`
                          : "בתהליך"}
                      </Typography>
                    ))}
                  </Box>
                ))}
              </>
            )}
            {tab > 2 && <Typography>התוכן יתווסף בשלב הבא</Typography>}
          </Paper>
        </>
      )}
      <Dialog
        open={!!edit}
        onClose={() => {
          if (!busy) setEdit(null);
        }}
        dir="rtl"
        fullWidth
        maxWidth="sm"
        PaperProps={{
          sx: {
            borderRadius: "4px",
            "& .MuiButton-root, & .MuiOutlinedInput-root": {
              borderRadius: "4px",
            },
          },
        }}
      >
        <DialogTitle>{edit?.id ? "עריכת פעילות" : "יצירת פעילות"}</DialogTitle>
        <DialogContent>
          <Stack gap={2} mt={1}>
            <TextField
              label="שם פעילות"
              value={edit?.name ?? ""}
              onChange={(event) =>
                setEdit(
                  (current) =>
                    current && { ...current, name: event.target.value },
                )
              }
            />
            <TextField
              disabled={!!edit?.id}
              label="שנת פעילות"
              type="number"
              value={edit?.year ?? year}
              onChange={(event) =>
                setEdit(
                  (current) =>
                    current && { ...current, year: Number(event.target.value) },
                )
              }
            />
            <TextField
              select
              label="יום בשבוע"
              value={edit?.weekday ?? 1}
              onChange={(event) =>
                setEdit(
                  (current) =>
                    current && {
                      ...current,
                      weekday: Number(event.target.value),
                    },
                )
              }
            >
              {days.map((day, index) => (
                <MenuItem key={day} value={index}>
                  {day}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="סוג פעילות"
              value={edit?.kind ?? "playroom"}
              onChange={(event) =>
                setEdit(
                  (current) =>
                    current && { ...current, kind: event.target.value },
                )
              }
            >
              <MenuItem value="playroom">משחקייה</MenuItem>
              <MenuItem value="home-mentoring">חונכויות בית</MenuItem>
            </TextField>
            <FormControlLabel
              label="בארכיון"
              control={
                <Checkbox
                  checked={edit?.archived ?? false}
                  onChange={(_, archived) =>
                    setEdit((current) => current && { ...current, archived })
                  }
                />
              }
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setEdit(null)}>
            ביטול
          </Button>
          <Button
            disabled={busy || !edit?.name.trim()}
            onClick={() =>
              void run(async () => {
                if (!edit) return;
                const { id: editing, ...payload } = edit;
                const body = {
                  ...payload,
                  branchId: activity?.branch_id ?? activeBranch,
                };
                if (editing) await api.patch(`/${editing}`, body);
                else await api.post("", body);
                setEdit(null);
                setTab(0);
              })
            }
          >
            שמירה
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
