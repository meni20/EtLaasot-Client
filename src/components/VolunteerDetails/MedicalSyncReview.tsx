import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Checkbox,
  FormControlLabel,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
export type SyncMedication = {
  id?: string;
  medicationName: string;
  dosage: string | null;
  frequency: string | null;
  schedule: string | null;
  instructions: string | null;
  notes?: string | null;
};
export type MedicalPlan = {
  source: { kind: string; id: string; versionId: string };
  token: string;
  alreadyApplied: boolean;
  hasChanges: boolean;
  allergies: {
    current: string | null;
    proposed: string | null;
    change: boolean;
    canClear: boolean;
    valid: boolean;
  };
  medications: {
    index: number;
    proposed: SyncMedication;
    status: string;
    candidates: (SyncMedication & { id: string })[];
  }[];
  removable: (SyncMedication & { id: string })[];
};
export type MedicalDecision = {
  token: string;
  confirmed: boolean;
  applyAllergies?: boolean;
  medications?: {
    index: number;
    action: "add" | "update";
    medicationId?: string;
  }[];
  deactivateIds?: string[];
};
const description = (m: SyncMedication) =>
  [m.medicationName, m.dosage, m.schedule || m.frequency, m.instructions]
    .filter(Boolean)
    .join(" · ");
export function MedicalSyncReview({
  plan,
  onChange,
}: {
  plan: MedicalPlan;
  onChange: (decision: MedicalDecision) => void;
}) {
  const [allergies, setAllergies] = useState(false);
  const [selected, setSelected] = useState<Record<number, string>>({});
  const [remove, setRemove] = useState<string[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  useEffect(() => {
    setAllergies(false);
    setSelected({});
    setRemove([]);
    setConfirmed(false);
  }, [plan.token]);
  useEffect(() => {
    onChange({
      token: plan.token,
      confirmed,
      applyAllergies: allergies,
      medications: Object.entries(selected)
        .filter(([, value]) => value)
        .map(([index, value]) =>
          value === "add"
            ? { index: Number(index), action: "add" as const }
            : {
                index: Number(index),
                action: "update" as const,
                medicationId: value,
              },
        ),
      deactivateIds: remove,
    });
  }, [plan.token, confirmed, allergies, selected, remove, onChange]);
  if (plan.alreadyApplied)
    return (
      <Alert severity="info">
        המידע מגרסה זו כבר נבדק. שינויים נוספים יש לבצע בפרופיל.
      </Alert>
    );
  return (
    <Stack gap={2} dir="rtl">
      <Alert severity="info">
        המידע הקיים נשמר כברירת מחדל. יש לבחור במפורש אילו עדכונים להחיל. הטופס
        החתום נשאר ללא שינוי.
      </Alert>
      <Box>
        <Typography fontWeight={700}>אלרגיות</Typography>
        <Typography sx={{ whiteSpace: "pre-wrap" }}>
          בפרופיל: {plan.allergies.current || "לא צוין"}
        </Typography>
        <Typography sx={{ whiteSpace: "pre-wrap" }}>
          בטופס:{" "}
          {plan.allergies.proposed ||
            (plan.allergies.canClear
              ? "הוצהר שאין רגישות למזון"
              : "אין מידע חדש")}
        </Typography>
        {plan.allergies.canClear && (
          <Alert severity="warning">
            היעדר רגישות למזון אינו שולל אלרגיות אחרות. אין למחוק מידע קיים ללא
            בדיקה.
          </Alert>
        )}
        {plan.allergies.change && (
          <FormControlLabel
            control={
              <Checkbox
                checked={allergies}
                disabled={!plan.allergies.valid}
                onChange={(e) => setAllergies(e.target.checked)}
              />
            }
            label={
              plan.allergies.canClear
                ? "אישור מפורש לניקוי שדה האלרגיות בפרופיל"
                : "עדכון האלרגיות מהטופס"
            }
          />
        )}
      </Box>
      <Typography fontWeight={700}>תרופות מהטופס</Typography>
      {plan.medications.length === 0 && (
        <Typography>לא נמסרה רשימת תרופות לעדכון.</Typography>
      )}
      {plan.medications.map((item) => (
        <Box
          key={item.index}
          sx={{
            p: 2,
            border: "1px solid var(--color-border-subtle)",
            borderRadius: 1,
          }}
        >
          <Typography sx={{ whiteSpace: "pre-wrap" }}>
            בטופס: {description(item.proposed)}
          </Typography>
          {item.candidates.map((m) => (
            <Typography key={m.id} color="text.secondary">
              בפרופיל: {description(m)}
            </Typography>
          ))}
          {["new", "conflict"].includes(item.status) ? (
            <TextField
              fullWidth
              select
              label={`בחירת פעולה עבור ${item.proposed.medicationName}`}
              value={selected[item.index] ?? ""}
              onChange={(e) =>
                setSelected((s) => ({ ...s, [item.index]: e.target.value }))
              }
              sx={{ mt: 2 }}
            >
              <MenuItem value="">שמירת המידע הקיים ללא שינוי</MenuItem>
              {item.status === "new" ? (
                <MenuItem value="add">הוספת התרופה</MenuItem>
              ) : (
                item.candidates.map((m) => (
                  <MenuItem key={m.id} value={m.id}>
                    עדכון הרשומה: {description(m)}
                  </MenuItem>
                ))
              )}
            </TextField>
          ) : (
            <Typography variant="body2">
              {item.status === "same"
                ? "כבר קיימת — לא תתווסף כפילות"
                : item.status === "duplicate"
                  ? "רשומה כפולה בטופס — לא תתווסף"
                  : item.status === "inactive"
                    ? "נמצאה תרופה לא פעילה — אין הפעלה אוטומטית; יש לבדוק בפרופיל"
                    : "המידע אינו תואם לשדות הפרופיל — יש לבדוק ידנית"}
            </Typography>
          )}
        </Box>
      ))}
      {plan.removable.length > 0 && (
        <Box>
          <Typography fontWeight={700}>
            תרופות פעילות שלא צוינו בטופס — נשמרות אלא אם תאושר הסרה
          </Typography>
          {plan.removable.map((m) => (
            <FormControlLabel
              key={m.id}
              control={
                <Checkbox
                  checked={remove.includes(m.id)}
                  onChange={(e) =>
                    setRemove((ids) =>
                      e.target.checked
                        ? [...ids, m.id]
                        : ids.filter((id) => id !== m.id),
                    )
                  }
                />
              }
              label={`הסרה מפורשת: ${description(m)}`}
            />
          ))}
        </Box>
      )}
      <FormControlLabel
        control={
          <Checkbox
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
          />
        }
        label="בדקתי את המידע הרפואי ואת העדכונים שנבחרו"
      />
    </Stack>
  );
}
