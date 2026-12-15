import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from "@mui/material";
import { createServerAxiosInstance } from "../../../config/axiosInstance";
import assignmentsService from "../../../services/mentorAssignment.service";

type Person = { id: string; name: string };
type Member = { userId: string; user: Person; checkedIn: boolean; attendanceManual?: boolean; notes?: string; pairedTrainee?: Person; reports?: { id: string; startTime: string; endTime: string | null; durationMinutes: number | null }[] };
type Session = { date: string; topic?: string | null; members: Member[] };
type Detail = { roster: Member[]; candidates: { id: string; roleId: number }[]; sessions: { date: string; topic?: string | null }[] };
const api = createServerAxiosInstance("/recurring-activities");
const dateLabel = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString("he-IL", { timeZone: "Asia/Jerusalem" });
export function RecurringAttendanceTable({ activityId, branchId, disabled, refreshKey }: { activityId: string; branchId: string; disabled: boolean; refreshKey: object }) {
  const [edit, setEdit] = useState<{ date: string; member: Member; present: boolean; notes: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const query = useQuery({
    queryKey: ["recurring-attendance-matrix", activityId, branchId, refreshKey],
    queryFn: async () => {
      const detail = (await api.get<Detail>(`/${activityId}`)).data;
      const [assignments, sessions] = await Promise.all([
        assignmentsService.getAssignmentsByBranch(branchId),
        Promise.all(detail.sessions.map(async (session): Promise<Session> => ({ ...session, members: (await api.get<Member[]>(`/${activityId}/attendance`, { params: { date: session.date } })).data }))),
      ]);
      return { detail, assignments, sessions: sessions.sort((a, b) => a.date.localeCompare(b.date)) };
    },
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  });
  const data = query.data;
  const sessions = data?.sessions ?? [];
  const people = new Map<string, Person>();
  for (const member of [...(data?.detail.roster ?? []), ...sessions.flatMap(s => s.members)]) people.set(member.userId, { ...member.user, id: member.userId });
  const covered = new Set<string>();
  const rows: { key: string; trainee?: Person; mentor?: Person; other?: Person }[] = [];
  for (const pair of data?.assignments ?? []) {
    if (pair.isActive === false || !people.has(pair.traineeId) || !people.has(pair.mentorId)) continue;
    rows.push({ key: pair.id, trainee: people.get(pair.traineeId), mentor: people.get(pair.mentorId) });
    covered.add(pair.traineeId); covered.add(pair.mentorId);
  }
  for (const [id, person] of people) if (!covered.has(id)) rows.push({ key: id, ...(data?.detail.candidates.some(c => c.id === id && c.roleId === 1) || sessions.some(s => s.members.some(m => m.userId === id && (m.pairedTrainee || m.reports?.length))) ? { mentor: person } : data?.detail.candidates.some(c => c.id === id && c.roleId === 2) ? { trainee: person } : { other: person }) });
  const cell = (person: Person | undefined, session: Session, role: string) => {
    const member = person && session.members.find(m => m.userId === person.id);
    if (!member) return null;
    return <Button size="small" disabled={saving} aria-label={`${role} ${person.name} ${session.date}`} onClick={() => { setError(""); setEdit({ date: session.date, member, present: member.checkedIn, notes: member.notes ?? "" }); }} sx={{ display: "block", minWidth: 0, textAlign: "right", fontSize: 12 }}>
      {role}: {member.checkedIn ? "נוכח/ת" : member.attendanceManual ? "נעדר/ת" : "טרם סומן"}
      {member.notes && <Typography component="span" display="block" variant="caption">{member.notes}</Typography>}
      {member.attendanceManual && <Typography component="span" display="block" variant="caption">תיקון ידני</Typography>}
      {member.reports?.map(r => <Typography component="span" display="block" variant="caption" key={r.id}>{new Date(r.startTime).toLocaleTimeString("he-IL", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit" })}–{r.endTime ? new Date(r.endTime).toLocaleTimeString("he-IL", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit" }) : "פעיל"}{r.durationMinutes !== null ? ` · ${r.durationMinutes} דקות` : ""}</Typography>)}
    </Button>;
  };
  return <>
    {(query.isError || error) && <Alert severity="error">{error || "טעינת הנוכחות נכשלה; הנתונים הקודמים נשמרו"}</Alert>}
    {query.isPending && <Typography>טעינת נוכחות…</Typography>}
    <Typography variant="caption">השיוך המוצג הוא השיוך הקבוע הנוכחי. משתתפי כל מפגש נשמרים לפי הרישום ההיסטורי.</Typography>
    <TableContainer dir="rtl" sx={{ overflowX: "auto", maxHeight: "65vh", mt: 1 }}>
      <Table size="small" aria-label="מעקב נוכחות לפי מפגשים" sx={{ width: "max-content", minWidth: "100%", "& th, & td": { border: "1px solid var(--color-border-subtle)", px: 1, py: 0.5, textAlign: "right", verticalAlign: "top" }, "& th": { bgcolor: "var(--color-primary-soft)" } }}>
        <TableHead><TableRow><TableCell scope="col">חניך</TableCell><TableCell scope="col">חונך</TableCell><TableCell scope="col">הסעות</TableCell>{sessions.map(s => <TableCell scope="col" key={s.date} sx={{ minWidth: 160 }}><Typography variant="caption" display="block">{s.topic ?? ""}</Typography><strong>{dateLabel(s.date)}</strong></TableCell>)}</TableRow></TableHead>
        <TableBody>{rows.map(row => <TableRow key={row.key}><TableCell><bdi>{row.trainee?.name ?? row.other?.name}</bdi></TableCell><TableCell><bdi>{row.mentor?.name}</bdi></TableCell><TableCell />{sessions.map(s => <TableCell key={s.date}>{cell(row.other, s, "משתתף")}{cell(row.trainee, s, "חניך")}{cell(row.mentor, s, "חונך")}</TableCell>)}</TableRow>)}{!rows.length && <TableRow><TableCell colSpan={3 + sessions.length}>אין משתתפים להצגה</TableCell></TableRow>}</TableBody>
      </Table>
    </TableContainer>
    <Dialog open={!!edit} onClose={() => { if (!saving) setEdit(null); }} dir="rtl" fullWidth maxWidth="sm">
      <DialogTitle>נוכחות: {edit?.member.user.name} · {edit && dateLabel(edit.date)}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error">{error}</Alert>}
        {edit?.member.pairedTrainee && <Typography>חניך משובץ במפגש: {edit.member.pairedTrainee.name}</Typography>}
        <FormControlLabel label="נוכח/ת" control={<Checkbox checked={edit?.present ?? false} disabled={saving || disabled} onChange={(_, present) => setEdit(e => e && { ...e, present })} />} />
        <TextField fullWidth multiline label="סיבת היעדרות / הערות" value={edit?.notes ?? ""} disabled={saving || disabled} inputProps={{ maxLength: 2000 }} onChange={e => setEdit(current => current && { ...current, notes: e.target.value })} />
      </DialogContent>
      <DialogActions><Button disabled={saving} onClick={() => setEdit(null)}>ביטול</Button><Button disabled={saving || disabled} onClick={async () => { if (!edit) return; setSaving(true); try { await api.post(`/${activityId}/actions`, { action: "attendance", date: edit.date, userId: edit.member.userId, present: edit.present, notes: edit.notes }); setEdit(null); await query.refetch(); } catch { setError("שמירת הנוכחות נכשלה"); } finally { setSaving(false); } }}>שמירה</Button></DialogActions>
    </Dialog>
  </>;
}
