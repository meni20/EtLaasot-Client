import { MedicalSyncReview, type MedicalDecision } from "../../components/VolunteerDetails/MedicalSyncReview";
import { VolunteerApplicationDetails } from "../parent-admission/VolunteerApplicationDetails";
import type { VolunteerData } from "../volunteer-registration/contracts";
import { useReloadGuard } from "../../hooks/useReloadGuard";
import { useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import {
  Alert,
  useMediaQuery,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import PictureAsPdfOutlined from "@mui/icons-material/PictureAsPdfOutlined";
import {
  type FormDetail,
  type FormStatus,
  type RegistrationApi,
  canApprove,
  statuses,
} from "./api";
import {
  useRegistrationAction,
  useRegistrationDetail,
  useRegistrationList,
  useRegistrationYears,
} from "./hooks";

export interface AdminBranch {
  id: string;
  name: string;
}
export interface AdminTrainee {
  id: string;
  name: string;
}
const openingLabel = import.meta.env.VITE_VOLUNTEER_ANNUAL_RENEWAL_ENABLED === "true"
  ? "פתיחת רישום שנתי לחניכים ולמתנדבים"
  : "פתיחת רישום שנתי לחניכים";
const statusKeys = Object.keys(statuses) as FormStatus[];
export function RegistrationAdmin({
  api,
  branches,
  trainees,
  onBranchChange,
}: {
  api: RegistrationApi;
  branches: AdminBranch[];
  trainees: AdminTrainee[];
  onBranchChange?: (branchId: string) => void;
}) {
  const compactDialog = useMediaQuery("(max-width:767px)");
  const years = useRegistrationYears(api);
  const [branch, setBranch] = useState(branches[0]?.id ?? "");
  const [selectedYear, setYear] = useState("");
  const year =
    selectedYear ||
    years.data?.find((y) => y.isActive)?.id ||
    years.data?.[0]?.id ||
    "";
  const [status, setStatus] = useState<FormStatus | "">("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState("");
  const detail = useRegistrationDetail(api, selected);
  const params = {
    branchId: branch,
    activityYearId: year,
    status: status || undefined,
    page,
    pageSize: 25,
  };
  const list = useRegistrationList(api, params);
  const period = useQuery({
    queryKey: ["registration", "period", branch, year],
    queryFn: () => api.periodStatus(branch, year),
    enabled: !!branch && !!year,
    retry: false,
  });
  const counts = useQueries({
    queries: statusKeys.map((key) => ({
      queryKey: ["registration", "count", branch, year, key],
      queryFn: () => api.list({ ...params, status: key, page: 1, pageSize: 1 }),
      enabled: !!branch && !!year,
      retry: false,
      gcTime: 0,
    })),
  });
  const [dialog, setDialog] = useState<
    "annual" | "close" | "renew" | "changes" | "reject" | "approve" | null
  >(null);
  useReloadGuard(!!dialog);
  const [reason, setReason] = useState("");
  const [trainee, setTrainee] = useState("");
  const [blocking, setBlocking] = useState(false);
  const [validation, setValidation] = useState("");
  const [success, setSuccess] = useState("");
  const [medicalDecision,setMedicalDecision]=useState<MedicalDecision>();
  const action = useRegistrationAction(async (_: void) => {
    if (!branches.some((b) => b.id === branch) || !year)
      throw new Error("יש לבחור סניף ושנת פעילות מורשים");
    if (dialog === "annual") return api.openPeriod(branch, year);
    if (dialog === "close") return api.closePeriod(branch, year);
    if (dialog === "renew")
      return api.renew(trainee, {
        reason: reason.trim(),
        blocksAccess: blocking,
        branchId: branch,
        activityYearId: year,
      });
    if (dialog === "changes")
      return api.requestChanges(selected, reason.trim());
    if (dialog === "reject") return api.reject(selected, reason.trim());
    if (dialog === "approve" && detail.data && canApprove(detail.data)) {
      const latest = [...detail.data.versions].sort(
        (a, b) => b.versionNumber - a.versionNumber,
      )[0];
      return api.approve(selected, latest.id, medicalDecision);
    }
    throw new Error("הפעולה אינה זמינה במצב הטופס הנוכחי");
  });
  const open = (value: typeof dialog) => {
    action.reset();
    setMedicalDecision(undefined);
    setReason("");
    setValidation("");
    setSuccess("");
    setDialog(value);
  };
  const confirm = async () => {
    if ((dialog === "renew" || dialog === "changes" || dialog === "reject") && !reason.trim()) {
      setValidation("חובה להזין סיבה");
      return;
    }
    if (dialog === "renew" && !trainees.some((t) => t.id === trainee)) {
      setValidation("יש לבחור חניך/ה מהסניף הנוכחי");
      return;
    }
    try {
      await action.mutateAsync();
      setSuccess(
        api.mode === "demo"
          ? "הפעולה הודגמה בזיכרון המקומי בלבד."
          : "הפעולה הושלמה",
      );
      setDialog(null);
    } catch {
      /* Sanitized API error is rendered below. */
    }
  };
  const changeScope = (nextBranch: string, nextYear: string) => {
    setBranch(nextBranch);
    setYear(nextYear);
    setSelected("");
    setPage(1);
    setDialog(null);
    setSuccess("");
    setSearch("");
    onBranchChange?.(nextBranch);
  };
  const userName = (row: { userName?: string | null; traineeUuid: string }) =>
    row.userName !== undefined
      ? row.userName
      : trainees.find((trainee) => trainee.id === row.traineeUuid)?.name;
  const rows =
    list.data?.rows.filter((row) =>
      `${userName(row) ?? ""} ${row.traineeUuid}`.includes(
        search.trim(),
      ),
    ) ?? [];
  const openPdf = (formId: string, documentId: string) => {
    const url = new URL("/registration-pdf", window.location.origin);
    url.searchParams.set("source", "RENEWAL");
    url.searchParams.set("formId", formId);
    url.searchParams.set("documentId", documentId);
    const pdfTab = window.open(url.toString(), "_blank");
    if (!pdfTab) {
      window.alert(
        "הדפדפן חסם את פתיחת ה-PDF. יש לאפשר חלונות קופצים ולנסות שוב.",
      );
      return;
    }
    pdfTab.opener = null;
  };
  return (
    <Box
      dir="rtl"
      sx={{ maxWidth: 1250, mx: "auto", p: { xs: 3, md: 6 }, color: "var(--color-brand-ink, #303050)" }}
    >
      <Stack gap={5}>
        <Typography variant="overline" color="primary" fontWeight={700}>
          עת לעשות · ניהול סניף
        </Typography>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          justifyContent="space-between"
          gap={3}
        >
          <Box>
            <Typography component="h1" variant="h4" fontWeight={700}>
              תקופות רישום וחידושים
            </Typography>
          </Box>
          <Stack direction={{ xs: "column", sm: "row" }} gap={2}>
            <Button
              variant="outlined"
              disabled={!branch || !year}
              onClick={() => open("renew")}
            >
              בקשת חידוש אישי
            </Button>
            <Button
              variant="contained"
              disabled={!branch || !year || !period.isSuccess}
              onClick={() => open(period.data?.status === "OPEN" ? "close" : "annual")}
            >
              {period.data?.status === "OPEN" ? "סגירת רישום שנתי" : openingLabel}
            </Button>
          </Stack>
        </Stack>
        {success && <Alert severity="success">{success}</Alert>}
        {period.isError && (
          <Alert severity="error" action={<Button onClick={() => void period.refetch()}>ניסיון נוסף</Button>}>
            לא ניתן לטעון את מצב תקופת הרישום.
          </Alert>
        )}
        <Paper
          variant="outlined"
          sx={{ p: 4, borderColor: "var(--color-primary-border, #D9BFD2)", borderRadius: 4 }}
        >
          <Stack direction={{ xs: "column", sm: "row" }} gap={4}>
            <TextField
              select
              label="סניף מורשה"
              value={branch}
              onChange={(e) => changeScope(e.target.value, year)}
              fullWidth
            >
              {branches.map((b) => (
                <MenuItem key={b.id} value={b.id}>
                  {b.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="שנת פעילות"
              value={year}
              onChange={(e) => changeScope(branch, e.target.value)}
              fullWidth
            >
              {years.data?.map((y) => (
                <MenuItem key={y.id} value={y.id}>
                  {y.name}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
        </Paper>
        {years.error && (
          <Alert
            severity="error"
            action={
              <Button onClick={() => void years.refetch()}>ניסיון נוסף</Button>
            }
          >
            {years.error.message}
          </Alert>
        )}
        {!branches.length && (
          <Alert severity="warning">
            לא נמצאו סניפים מורשים. אין גישה לטפסים.
          </Alert>
        )}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "repeat(2,minmax(0,1fr))", md: "repeat(4,1fr)" },
            gap: { xs: 1.5, sm: 4 },
          }}
        >
          {statusKeys.map((key, index) => (
            <Paper
              variant="outlined"
              key={key}
              sx={{
                p: { xs: 1.5, sm: 4 },
                overflowWrap: "anywhere",
                borderColor: status === key ? "var(--color-primary, #7A3E6B)" : "var(--color-primary-border, #D9BFD2)",
                borderRadius: 4,
                bgcolor: status === key ? "var(--color-primary-soft, #F7F1F5)" : "white",
              }}
            >
              <Typography color="text.secondary">{statuses[key]}</Typography>
              <Typography variant="h4">
                {counts[index].isError
                  ? "—"
                  : (counts[index].data?.count ?? "…")}
              </Typography>
              <Button
                size="small"
                onClick={() => {
                  setStatus(status === key ? "" : key);
                  setPage(1);
                }}
              >
                הצגת טפסים
              </Button>
            </Paper>
          ))}
        </Box>
        {counts.some((q) => q.isError) && (
          <Alert severity="warning">חלק מספירות הסטטוסים לא נטענו.</Alert>
        )}
        <Stack direction={{ xs: "column", sm: "row" }} gap={4}>
          <TextField
            label="חיפוש בשם או מזהה בעמוד הנוכחי"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            fullWidth
            helperText="החיפוש חל על העמוד הנוכחי בלבד."
          />
          <TextField
            select
            label="סינון סטטוס"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as FormStatus | "");
              setPage(1);
            }}
            sx={{ minWidth: 200 }}
          >
            <MenuItem value="">כל הסטטוסים</MenuItem>
            {statusKeys.map((key) => (
              <MenuItem key={key} value={key}>
                {statuses[key]}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
        {list.error && (
          <Alert
            severity="error"
            action={
              <Button onClick={() => void list.refetch()}>ניסיון נוסף</Button>
            }
          >
            {list.error.message}
          </Alert>
        )}
        <TableContainer
          component={Paper}
          variant="outlined"
          sx={{ borderRadius: 4, borderColor: "var(--color-primary-border, #D9BFD2)" }}
        >
          <Table aria-label="טפסי רישום" sx={{
            "@media (max-width:767px)": {
              display: "block",
              "& thead": { position: "absolute", insetInlineStart: 0, display: "block", width: "1px", height: "1px", overflow: "hidden", clipPath: "inset(50%)" },
              "& tbody": { display: "grid", gap: 1, p: 1 },
              "& tbody tr": { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", border: "1px solid", borderColor: "divider", borderRadius: 2, p: 1 },
              "& tbody td": { display: "block", minWidth: 0, overflowWrap: "anywhere", border: 0, p: 1 },
              "& tbody td:first-of-type, & tbody td:last-of-type": { gridColumn: "1 / -1" },
                "& tbody td:first-of-type": { fontWeight: 700 },
                "& tbody td[data-label]::before": {
                  content: "attr(data-label)", display: "block",
                  color: "text.secondary", fontSize: "0.8rem",
                },
            },
          }}>
            <TableHead>
              <TableRow>
                {["משתמש/ת", "סוג בקשה", "סטטוס", "מסמך PDF", ""].map(
                  (label, index) => (
                    <TableCell key={index} align="right">
                      {label}
                    </TableCell>
                  ),
                )}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell align="right">
                    {userName(row) || "שם לא זמין"}
                  </TableCell>
                  <TableCell align="right" data-label="סוג בקשה">
                    {row.registrationType === "VOLUNTEER" ? "מתנדבים" : "חניכים"} · {row.requestType === "YEARLY" ? "שנתי" : "אישי"}
                  </TableCell>
                  <TableCell align="right">
                    <Chip size="small" label={statuses[row.status]} />
                  </TableCell>
                  <TableCell align="right" data-label="מסמך PDF">
                    {row.documentStatus === "READY"
                      ? "מוכן"
                      : row.documentStatus === "FAILED"
                        ? "ההפקה נכשלה"
                        : "בהכנה"}
                  </TableCell>
                  <TableCell>
                    <Stack direction="row" alignItems="center" gap={1}>
                      <Button onClick={() => setSelected(row.id)}>
                        פתיחת טופס
                      </Button>
                      {row.pdfDocumentId && (
                        <Tooltip title="פתיחת PDF בחלון חדש">
                          <IconButton
                            size="small"
                            color="primary"
                            aria-label={`פתיחת PDF הרישום של ${
                              userName(row) || "המשתמש/ת"
                            }`}
                            onClick={() =>
                              openPdf(row.id, row.pdfDocumentId!)
                            }
                            sx={{ width: 40, height: 40 }}
                          >
                            <PictureAsPdfOutlined fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
              {!rows.length && (
                <TableRow>
                  <TableCell colSpan={5} align="center">
                    {list.isFetching
                      ? "טוען טפסים…"
                      : "לא נמצאו טפסים בתצוגה זו"}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
        >
          <Button
            disabled={page === 1}
            onClick={() => {
              setPage(page - 1);
              setSelected("");
            }}
          >
            עמוד קודם
          </Button>
          <Typography>
            עמוד {page} · {list.data?.count ?? "…"} טפסים
          </Typography>
          <Button
            disabled={!list.data || page * 25 >= list.data.count}
            onClick={() => {
              setPage(page + 1);
              setSelected("");
            }}
          >
            עמוד הבא
          </Button>
        </Stack>
        {selected && (
          <Paper
            component="section"
            aria-label="פרטי טופס חתום"
            variant="outlined"
            sx={{
              p: { xs: 4, md: 6 },
              borderRadius: 4,
              borderColor: "var(--color-primary-border, #D9BFD2)",
            }}
          >
            <Stack gap={4}>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="h5" component="h2">
                  בדיקת טופס
                </Typography>
                <Button onClick={() => setSelected("")}>סגירת פרטים</Button>
              </Stack>
              {detail.error && (
                <Alert severity="error">
                  {detail.error.message}
                  <Button onClick={() => void detail.refetch()}>
                    ניסיון נוסף
                  </Button>
                </Alert>
              )}
              {detail.isFetching && (
                <Typography role="status">טוען פרטים…</Typography>
              )}
              {detail.data && (
                <>
                  <DetailView
                    detail={detail.data}
                    api={api}
                    reload={() => detail.refetch()}
                  />
                  <Stack direction="row" gap={3} flexWrap="wrap">
                    <Button
                      variant="outlined"
                      disabled={!["PENDING_REVIEW", "REJECTED"].includes(detail.data.form.status)}
                      onClick={() => open("changes")}
                    >
                      בקשת תיקונים
                    </Button>
                    <Button
                      variant="outlined"
                      color="error"
                      disabled={detail.data.form.status !== "PENDING_REVIEW"}
                      onClick={() => open("reject")}
                    >
                      דחיית הטופס
                    </Button>
                    <Button
                      variant="contained"
                      disabled={!canApprove(detail.data)}
                      onClick={() => open("approve")}
                    >
                      אישור הטופס
                    </Button>
                  </Stack>
                  {!canApprove(detail.data) &&
                    detail.data.form.status === "PENDING_REVIEW" && (
                      <Typography color="text.secondary">
                        אפשר לאשר לאחר שהמסמך החתום והמאומת של ההגשה העדכנית יהיה מוכן.
                      </Typography>
                    )}
                </>
              )}
            </Stack>
          </Paper>
        )}
      </Stack>
      <Dialog
        open={!!dialog}
        disableScrollLock={compactDialog}
        onClose={() => {
          if (!action.isPending) setDialog(null);
        }}
        fullWidth
        maxWidth="sm"
        dir="rtl"
      >
        <DialogTitle>
          {dialog === "reject" ? "דחיית הטופס" : dialog === "annual"
            ? openingLabel
            : dialog === "close"
              ? "סגירת רישום שנתי"
            : dialog === "renew"
              ? "בקשת חידוש אישי"
              : dialog === "changes"
                ? "החזרת הטופס לתיקון"
                : "אישור טופס חתום"}
        </DialogTitle>
        <DialogContent>
          <Stack gap={4} sx={{ pt: 3 }}>
            <Typography>
              {branches.find((b) => b.id === branch)?.name} ·{" "}
              {years.data?.find((y) => y.id === year)?.name}
            </Typography>
            {dialog === "annual" && (
              <Alert severity="info">
                פתיחת הרישום תחייב אישור שנתי למשתמשים הרלוונטיים בסניף. אם הגבלת הגישה
                מופעלת, משתמשים ללא אישור יוגבלו מיידית ללא תקופת חסד. בקשה חדשה
                שכבר אושרה לשנת הפעילות הנוכחית נחשבת לרישום מאושר.
              </Alert>
            )}
            {dialog === "close" && (
              <Alert severity="info">
                סגירת התקופה תפסיק יצירת דרישות רישום שנתיות חדשות. טפסים פעילים ובקשות חידוש קיימות יישארו בתוקף.
              </Alert>
            )}
            {dialog === "renew" && (
              <>
                <TextField
                  select
                  label="חניך/ה מהסניף"
                  value={trainee}
                  onChange={(e) => setTrainee(e.target.value)}
                >
                  {trainees.map((t) => (
                    <MenuItem key={t.id} value={t.id}>
                      {t.name}
                    </MenuItem>
                  ))}
                </TextField>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={blocking}
                      onChange={(_, v) => setBlocking(v)}
                    />
                  }
                  label="בקשה חוסמת עד לאישור"
                />
              </>
            )}
            {(dialog === "renew" || dialog === "changes" || dialog === "reject") && (
              <TextField
                label="סיבה"
                required
                multiline
                minRows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                slotProps={{ htmlInput: { maxLength: 2000 } }}
              />
            )}
            {dialog === "approve" && (
              detail.data?.medicalSyncPlan ? <MedicalSyncReview plan={detail.data.medicalSyncPlan} onChange={setMedicalDecision}/> : <Typography>האישור יחול על גרסת ההגשה שנבדקה בלבד.</Typography>
            )}
            {validation && <Alert severity="error">{validation}</Alert>}
            {action.error && (
              <Alert severity="error">{action.error.message}</Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={action.isPending} onClick={() => setDialog(null)}>
            ביטול
          </Button>
          <Button
            variant="contained"
            disabled={action.isPending || (dialog==="approve" && !!detail.data?.medicalSyncPlan && !detail.data.medicalSyncPlan.alreadyApplied && !medicalDecision?.confirmed)}
            onClick={() => void confirm()}
          >
            {action.isPending
              ? "מבצע…"
              : dialog === "reject"
                ? "דחיית הטופס"
              : dialog === "annual"
                ? openingLabel
                : dialog === "close"
                  ? "סגירת רישום שנתי"
                : dialog === "renew"
                  ? "שליחת בקשת חידוש"
                  : dialog === "changes"
                    ? "החזרת הטופס לתיקון"
                    : "אישור הטופס"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
const fieldLabels: Record<string, string> = {
  trainee: "חניך/ה",
  parent1: "אב",
  parent2: "אם",
  notApplicable: "לא רלוונטי",
  contacts: "אנשי קשר",
  medical: "רפואה",
  development: "התפתחות",
  name: "שם",
  familyName: "שם משפחה",
  nationalId: "תעודת זהות",
  phone: "טלפון",
  phoneNumber: "טלפון",
  parentName: "שם ההורה",
  occupation: "עיסוק",
  nickname: "כינוי",
  siblings: "מספר אחים",
  customShirtSize: "פירוט מידת חולצה",
  schoolPhone: "טלפון מסגרת חינוכית",
  schoolCounselor: "יועץ/ת המסגרת",
  schoolCounselorPhone: "טלפון יועץ/ת",
  restrictionDetails: "פירוט מגבלות השתתפות",
  toiletingDetails: "פירוט קשיים בשירותים",
  dosage: "מינון",
  frequency: "תדירות",
  instructions: "הנחיות",
  physicianSummaryDocumentId: "מזהה סיכום רפואי",
  dateOfBirth: "תאריך לידה",
  email: "דואר אלקטרוני",
  address: "כתובת",
  gender: "מין",
  school: "מסגרת חינוכית",
  healthFund: "קופת חולים",
  shirtSize: "מידת חולצה",
  pantsSize: "מידת מכנסיים",
  familyStatus: "מצב משפחתי",
  emergencyName: "איש קשר לחירום",
  emergencyPhone: "טלפון חירום",
  emergencyRelationship: "קרבה",
  conditions: "מצבים רפואיים",
  medications: "תרופות",
  allergies: "אלרגיות",
  physicianName: "שם רופא",
  physicianPhone: "טלפון רופא",
  physicianHealthFund: "קופת רופא",
  details: "פירוט",
  level: "רמה",
  signatures: "חתימות",
  declarationVersion: "גרסת הצהרות",
  declarationAcceptances: "אישורי הצהרות",
  hasConditions: "מגבלות בריאות",
  participationRestricted: "הגבלת השתתפות",
  takesMedication: "נטילת תרופות",
  hasFoodAllergies: "אלרגיה למזון",
  eatsIndependently: "אכילה עצמאית",
  hasToiletingDifficulties: "קשיים בשירותים",
  usesDiapers: "שימוש בטיטולים",
};
function label(path: string) {
  return path
    .split(".")
    .map((key) => fieldLabels[key] ?? key)
    .join(" · ");
}
function display(value: unknown, path = ""): string {
  if (value === undefined || value === null || value === "") return "—";
  if (typeof value === "boolean") return value ? "כן" : "לא";
  if (path.includes("nationalId")) return `•••••${String(value).slice(-4)}`;
  if (path === "declarationAcceptances" && Array.isArray(value))
    return `${value.filter(Boolean).length} מתוך ${value.length} הצהרות אושרו`;
  if (value === "male") return "זכר";
  if (value === "female") return "נקבה";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}
function flatten(value: unknown, prefix = ""): [string, unknown][] {
  if (Array.isArray(value) && prefix !== "declarationAcceptances")
    return value.flatMap((child, index) =>
      flatten(child, `${prefix}.${index + 1}`),
    );
  if (value && typeof value === "object" && !Array.isArray(value))
    return Object.entries(value).flatMap(([key, child]) =>
      flatten(child, prefix ? `${prefix}.${key}` : key),
    );
  return [[prefix, value]];
}
function DetailView({
  detail,
  api,
  reload,
}: {
  detail: FormDetail;
  api: RegistrationApi;
  reload: () => Promise<unknown>;
}) {
  const [versionId, setVersionId] = useState("");
  const versions = [...detail.versions].sort(
    (a, b) => b.versionNumber - a.versionNumber,
  );
  const version = versions.find((v) => v.id === versionId) ?? versions[0];
  return (
    <Stack gap={4}>
      <Alert severity="info">
        הנתונים החתומים מוצגים לקריאה בלבד. אין עריכת פרטים על ידי המנהל/ת.
      </Alert>
      {(detail.feedbackReason || detail.requestReason) && (
        <Typography>
          סיבת בקשה / תיקון: {detail.feedbackReason || detail.requestReason}
        </Typography>
      )}
      {detail.form.registrationType !== "VOLUNTEER" && <>
      <Alert severity="warning">
        עדכון המידע הרפואי נבדק בחלון האישור. המידע הקיים נשמר אלא אם נבחרו עדכונים מפורשים.
      </Alert>
      <Typography>
        אלרגיות בפרופיל הקיים: {detail.existingAllergies || "לא צוינו"}
      </Typography>
      <Typography>
        תרופות בפרופיל הקיים:{" "}
        {detail.existingMedications
          .map((m) => `${m.medicationName} ${m.dosage}`)
          .join(", ") || "לא צוינו"}
      </Typography>
      <Typography variant="h6" component="h3">
        השוואה לפרופיל הקיים (גרסה אחרונה)
      </Typography>
      <TableContainer>
        <Table size="small" aria-label="השוואת פרטי רישום">
          <TableHead>
            <TableRow>
              <TableCell>שדה</TableCell>
              <TableCell>בפרופיל</TableCell>
              <TableCell>בטופס שהוגש</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {detail.differences.map((diff) => (
              <TableRow key={diff.field}>
                <TableCell>{label(diff.field)}</TableCell>
                <TableCell>{display(diff.currentValue, diff.field)}</TableCell>
                <TableCell>{display(diff.proposedValue, diff.field)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      </>}
      <Typography variant="h6" component="h3">
        היסטוריית הגשות
      </Typography>
      {version ? (
        <>
          <TextField
            select
            label="גרסת הגשה"
            value={version.id}
            onChange={(e) => setVersionId(e.target.value)}
          >
            {versions.map((v) => (
              <MenuItem key={v.id} value={v.id}>
                גרסה {v.versionNumber} ·{" "}
                {new Date(v.submittedAt).toLocaleString("he-IL")}
              </MenuItem>
            ))}
          </TextField>
          {detail.form.registrationType === "VOLUNTEER" ? (
            <VolunteerApplicationDetails detail={{ application: detail.form, branch: null, versions: [{ ...version, data: version.data as VolunteerData }] }} />
          ) : (
          <Box
            component="dl"
            sx={{
              m: 0,
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "minmax(160px,1fr) 2fr" },
              gap: 2,
              overflowWrap: "anywhere",
            }}
          >
            {flatten(version.data)
              .filter(([path]) => !path.startsWith("signatures."))
              .map(([path, value]) => (
                <Box key={path} sx={{ display: "contents" }}>
                  <Typography component="dt" fontWeight={600}>
                    {label(path)}
                  </Typography>
                  <Typography component="dd" sx={{ m: 0 }}>
                    {display(value, path)}
                  </Typography>
                </Box>
              ))}
          </Box>
          )}
          <Typography variant="h6" component="h3">
            הצהרות בגרסה החתומה
          </Typography>
          <Box component="ol" sx={{ paddingInlineStart: 6 }}>
            {version.declarations.map((text) => (
              <li key={text}>
                <Typography sx={{ mb: 3, lineHeight: 1.85 }}>{text}</Typography>
              </li>
            ))}
          </Box>
        </>
      ) : (
        <Typography>הטיוטה טרם הוגשה. אין עדיין גרסה חתומה לצפייה.</Typography>
      )}
      {api.document &&
        detail.documents
          .filter((d) => !d.versionId || d.versionId === version?.id)
          .map((d) => (
            <Button
              key={d.id}
              onClick={() =>
                void api.document!(detail.form.id, d.id)
                  .then((blob) => {
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download =
                      d.kind === "REGISTRATION_PDF"
                        ? "registration.pdf"
                        : `evidence.${d.mimeType === "application/pdf" ? "pdf" : d.mimeType === "image/png" ? "png" : "jpg"}`;
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(url), 60000);
                  })
                  .catch(() =>
                    window.alert(
                      "אין אפשרות לפתוח את הקובץ. יש לבדוק הרשאה וזמינות.",
                    ),
                  )
              }
            >
              הורדת{" "}
              {d.kind === "REGISTRATION_PDF"
                ? "PDF הרישום"
                : d.kind === "PHYSICIAN_SUMMARY"
                  ? "סיכום רפואי"
                  : d.kind === "POLICE_CLEARANCE" ? "אישור משטרה" : "חתימה"}
            </Button>
          ))}
      {api.adminRetryPdf &&
        detail.form.status === "PENDING_REVIEW" &&
        detail.form.documentStatus !== "READY" && (
          <Button
            onClick={() =>
              void api.adminRetryPdf!(detail.form.id)
                .then(reload)
                .catch(() => window.alert("ההגשה נשמרה; הפקת PDF נכשלה."))
            }
          >
            ניסיון נוסף להפקת PDF
          </Button>
        )}
      <Typography>
        מסמכים:{" "}
        {detail.documents.length
          ? `${detail.documents.length} מסמכים פרטיים`
          : "אין מסמכים זמינים"}
        . PDF:{" "}
        {detail.form.documentStatus === "READY"
          ? "מוכן"
          : detail.form.documentStatus === "FAILED"
            ? "ההפקה נכשלה"
            : "בהכנה"}
        .
      </Typography>
    </Stack>
  );
}
