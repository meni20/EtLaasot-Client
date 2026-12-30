import { passwordFlowEnabled } from "./password-flow";
import { useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { createServerAxiosInstance } from "../../config/axiosInstance";

export function ApplicantAdminPasswordReset({
  applicationId,
}: {
  applicationId?: string;
}) {
  const [open, setOpen] = useState(false),
    [verified, setVerified] = useState(false),
    [identifier, setIdentifier] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [result, setResult] = useState<{
    temporaryPassword: string;
    expiresAt: string;
  } | null>(null);
  const environment = import.meta.env.VITE_PARENT_REGISTRATION_ENVIRONMENT;
  const enabled = environment === "production"
    ? passwordFlowEnabled()
    : import.meta.env.VITE_APPLICANT_ADMIN_RESET_ENABLED === "true" &&
      (environment === "dev" || environment === "legacy");
  if (!enabled) return null;
  const close = () => {
    if (!busy) {
      setOpen(false);
      setResult(null);
      setVerified(false);
      setIdentifier("");
      setError("");
    }
  };
  return (
    <>
      <Button size="small" variant="outlined" onClick={() => setOpen(true)}>
        איפוס סיסמה לבקשת הרשמה
      </Button>
      <Dialog open={open} onClose={close} dir="rtl" fullWidth>
        <DialogTitle>איפוס סיסמה לאחר אימות זהות</DialogTitle>
        <DialogContent>
          <Stack gap={2}>
            <Alert severity="info">
              מיועד לבקשת חניך או מתנדב בטיוטה או עם תיקונים נדרשים, גם ללא אימייל.
              יש לאמת זהות בערוץ עצמאי. הפעולה מנתקת כניסות קיימות ושומרת את כל נתוני הבקשה. טיוטה
              ללא סניף דורשת מנהל־על.
            </Alert>
            {!applicationId && !result && (
              <TextField
                label="תעודת זהות הפונה"
                value={identifier}
                onChange={(e) =>
                  setIdentifier(e.target.value.replace(/\D/g, "").slice(0, 9))
                }
                inputProps={{ inputMode: "numeric" }}
                disabled={busy}
              />
            )}
            {!result && (
              <FormControlLabel
                control={
                  <Checkbox
                    checked={verified}
                    onChange={(e) => setVerified(e.target.checked)}
                    disabled={busy}
                  />
                }
                label="אימתתי באופן עצמאי את זהות הפונה"
              />
            )}
            {error && <Alert severity="error">{error}</Alert>}
            {result && (
              <>
                <Alert severity="success">
                  מסרו את הסיסמה לפונה בערוץ שאומת. היא חד־פעמית ותקפה ל־30
                  דקות. הכניסה תחייב בחירת סיסמה אישית.
                </Alert>
                <TextField
                  label="סיסמה זמנית — מוצגת רק כעת"
                  value={result.temporaryPassword}
                  inputProps={{ readOnly: true, dir: "ltr" }}
                />
                <Typography>
                  בתוקף עד {new Date(result.expiresAt).toLocaleString("he-IL")}
                </Typography>
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={close} disabled={busy}>
            סגירה
          </Button>
          {!result && (
            <Button
              variant="contained"
              disabled={
                busy || !verified || (!applicationId && identifier.length < 5)
              }
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  const http = createServerAxiosInstance(
                    "/parent-applications/admin",
                  );
                  const r = await http.post(
                    applicationId
                      ? `/${applicationId}/password-reset`
                      : "/password-reset/by-identity",
                    {
                      identityVerified: true,
                      ...(!applicationId ? { identifier } : {}),
                    },
                  );
                  setResult(r.data);
                } catch {
                  setError(
                    "לא ניתן לאפס. בדקו הרשאות, מצב הבקשה והיעדר מחיקה בטיפול. לאחר תקלה בתקשורת אפשר להנפיק מחדש; סיסמה קודמת תבוטל.",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? "מנפיק…" : "הנפקת סיסמה זמנית"}
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </>
  );
}
