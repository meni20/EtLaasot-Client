import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { isAxiosError } from "axios";
import { createServerAxiosInstance } from "../../config/axiosInstance";
import { useReloadGuard } from "../../hooks/useReloadGuard";

const api = createServerAxiosInstance("/recurring-activities");
const types = [
  { kind: "playroom", label: "משחקייה" },
  { kind: "home-mentoring", label: "חונכות בית" },
];
type Activity = { id: string; name: string; kind: string; registered: boolean };
type Draft = { ids: string[]; expected: string[]; kinds: string[] };
export function RecurringMembershipsSection({
  userId,
  branchId,
}: {
  userId: string;
  branchId: string;
}) {
  const queryClient = useQueryClient();
  const [year, setYear] = useState(() =>
    Number(
      new Intl.DateTimeFormat("en", {
        timeZone: "Asia/Jerusalem",
        year: "numeric",
      }).format(new Date()),
    ),
  );
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const query = useQuery({
    queryKey: ["recurring-user-memberships", userId, branchId, year],
    queryFn: async () =>
      (
        await api.get<Activity[]>(`/members/${userId}`, {
          params: { branchId, year },
        })
      ).data,
    enabled: !!branchId && year >= 2000 && year <= 2200,
    refetchInterval: draft ? false : 10000,
    refetchOnWindowFocus: !draft,
  });
  const rows = query.data ?? [];
  const registered = rows.filter((row) => row.registered).map((row) => row.id);
  const selected = draft?.ids ?? registered;
  const kinds =
    draft?.kinds ??
    types
      .filter((type) =>
        rows.some((row) => row.kind === type.kind && row.registered),
      )
      .map((type) => type.kind);
  const blocked = busy || query.isError || !query.data || !branchId;
  const invalid = kinds.some(
    (kind) =>
      !rows.some((row) => row.kind === kind && selected.includes(row.id)),
  );
  useReloadGuard(!!draft);
  const update = (ids: string[], enabledKinds = kinds) =>
    setDraft((current) => ({
      ids,
      kinds: enabledKinds,
      expected: current?.expected ?? registered,
    }));
  const save = async () => {
    if (!draft) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api.put(`/members/${userId}`, {
        branchId,
        year,
        activityIds: draft.ids,
        expectedActivityIds: draft.expected,
      });
      await query.refetch();
      setDraft(null);
      setMessage("השיוך לפעילויות נשמר");
      void queryClient.invalidateQueries({
        queryKey: ["activity", "my-recurring"],
      });
      window.dispatchEvent(new Event("recurring:changed"));
    } catch (caught) {
      setError(
        isAxiosError(caught) && caught.response?.status === 409
          ? "הרישום השתנה ממסך אחר. יש לרענן ולבחור מחדש."
          : "שמירת השיוך נכשלה. יש לבדוק הרשאות ולנסות שוב.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <Box
      component="section"
      dir="rtl"
      sx={{
        p: 2,
        border: "1px solid var(--color-border-subtle)",
        borderRadius: "4px",
        "& .MuiOutlinedInput-root,& .MuiButton-root": { borderRadius: "4px" },
      }}
    >
      <Typography component="h3" sx={{ fontWeight: 700, mb: 1 }}>
        שיוך לפעילויות קבועות
      </Typography>
      <TextField
        size="small"
        type="number"
        label="שנת פעילות"
        value={year}
        disabled={busy || !!draft}
        onChange={(event) => {
          setYear(Number(event.target.value));
          setMessage("");
          setError("");
        }}
        inputProps={{ min: 2000, max: 2200 }}
        sx={{ mb: 1 }}
      />
      <Typography variant="body2" color="text.secondary">
        פעילויות פעילות בסניף לשנה שנבחרה. ניתן לבחור אחד או שני סוגים.
      </Typography>
      {query.isLoading && (
        <CircularProgress size={20} aria-label="טוען שיוכים" />
      )}
      {query.isError && (
        <Alert severity="error">לא ניתן לטעון שיוכים בסניף זה</Alert>
      )}
      {error && <Alert severity="error">{error}</Alert>}
      {message && <Alert severity="success">{message}</Alert>}
      {types.map((type) => {
        const activities = rows.filter((row) => row.kind === type.kind);
        const checked = kinds.includes(type.kind);
        return (
          <Box key={type.kind} sx={{ mt: 1 }}>
            <FormControlLabel
              label={type.label}
              control={
                <Checkbox
                  checked={checked}
                  disabled={blocked || !activities.length}
                  onChange={(_, enabled) => {
                    const ids = selected.filter(
                      (id) =>
                        !activities.some((activity) => activity.id === id),
                    );
                    if (enabled && activities.length === 1)
                      ids.push(activities[0].id);
                    update(
                      ids,
                      enabled
                        ? [...kinds, type.kind]
                        : kinds.filter((kind) => kind !== type.kind),
                    );
                    setMessage("");
                  }}
                />
              }
            />
            {!query.isLoading && !activities.length && (
              <Typography variant="caption" display="block">
                לא הוגדרו פעילויות מסוג זה לשנה שנבחרה
              </Typography>
            )}
            {checked && activities.length === 1 && (
              <Typography variant="body2" sx={{ ps: 4 }}>
                {activities[0].name}
              </Typography>
            )}
            {checked && activities.length > 1 && (
              <Stack sx={{ ps: 3 }}>
                {activities.map((activity) => (
                  <FormControlLabel
                    key={activity.id}
                    label={activity.name}
                    control={
                      <Checkbox
                        checked={selected.includes(activity.id)}
                        disabled={blocked}
                        onChange={(_, enabled) =>
                          update(
                            enabled
                              ? [...selected, activity.id]
                              : selected.filter((id) => id !== activity.id),
                          )
                        }
                      />
                    }
                  />
                ))}
              </Stack>
            )}
          </Box>
        );
      })}
      {invalid && (
        <Typography variant="caption" color="error">
          יש לבחור פעילות אחת לפחות מכל סוג שסומן
        </Typography>
      )}
      <Stack direction="row" gap={1} mt={1}>
        <Button
          variant="contained"
          disabled={blocked || !draft || invalid}
          onClick={() => void save()}
        >
          שמירת שיוך
        </Button>
        <Button
          disabled={busy || !draft}
          onClick={() => {
            setDraft(null);
            setError("");
          }}
        >
          ביטול שינויים
        </Button>
        <Button
          disabled={busy}
          onClick={() => {
            setDraft(null);
            setError("");
            void query.refetch();
          }}
        >
          רענון
        </Button>
      </Stack>
    </Box>
  );
}
