import { useEffect, useState } from "react";
import FingerprintOutlinedIcon from "@mui/icons-material/FingerprintOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";
import {
  passkeyService,
  passkeysSupported,
  type PasskeyCredentialSummary,
} from "../../services/passkey.service";

export const PasskeySettings: React.FC<{
  compact?: boolean;
  onRegistered?: () => void;
}> = ({ compact = false, onRegistered }) => {
  const supported = passkeysSupported();
  const [credentials, setCredentials] = useState<PasskeyCredentialSummary[]>([]);
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const refresh = async () => {
    try {
      const result = await passkeyService.list();
      setEnabled(result.enabled);
      setCredentials(result.credentials);
    } catch {
      setEnabled(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const register = async () => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await passkeyService.register();
      setMessage("הכניסה הביומטרית הופעלה במכשיר בהצלחה");
      await refresh();
      onRegistered?.();
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "NotAllowedError") {
        setError("הפעולה בוטלה או שהמכשיר לא אישר את האימות");
      } else {
        setError("לא ניתן להפעיל כניסה ביומטרית במכשיר זה");
      }
    } finally {
      setBusy(false);
    }
  };

  const remove = async (credential: PasskeyCredentialSummary) => {
    if (!window.confirm(`להסיר את ${credential.label}? תמיד ניתן להיכנס עם סיסמה.`)) return;
    setBusy(true);
    setError("");
    try {
      await passkeyService.remove(credential.id);
      setCredentials((current) => current.filter((item) => item.id !== credential.id));
      setMessage("מפתח הגישה הוסר");
    } catch {
      setError("לא ניתן להסיר את מפתח הגישה כרגע");
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <CircularProgress size={22} aria-label="טוען הגדרות כניסה ביומטרית" />;
  if (!enabled) return null;

  return (
    <Box dir="rtl" sx={{ py: compact ? 0.5 : 1.5 }}>
      <Stack direction="row" alignItems="center" gap={1} mb={1}>
        <FingerprintOutlinedIcon color="primary" />
        <Box>
          <Typography sx={{ fontWeight: 800 }}>כניסה ביומטרית</Typography>
          <Typography variant="body2" color="text.secondary">
            שימוש ב-Face ID, טביעת אצבע או נעילת המכשיר. הסיסמה תמיד נשארת זמינה.
          </Typography>
        </Box>
      </Stack>
      {!supported && (
        <Alert severity="info">הדפדפן או המכשיר הנוכחי אינם תומכים במפתחות גישה.</Alert>
      )}
      {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
      {message && <Alert severity="success" sx={{ mb: 1 }}>{message}</Alert>}
      <Stack gap={1}>
        {credentials.map((credential) => (
          <Stack
            key={credential.id}
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            sx={{ p: 1.25, border: "1px solid var(--color-border-subtle)", borderRadius: 2 }}
          >
            <Box>
              <Typography sx={{ fontWeight: 700 }}>{credential.label}</Typography>
              <Typography variant="caption" color="text.secondary">
                {credential.backedUp ? "מפתח מסונכרן" : "מפתח במכשיר"}
              </Typography>
            </Box>
            <IconButton
              aria-label={`הסרת ${credential.label}`}
              color="error"
              disabled={busy}
              onClick={() => void remove(credential)}
            >
              <DeleteOutlineOutlinedIcon />
            </IconButton>
          </Stack>
        ))}
        {supported && (
          <Button
            variant={credentials.length ? "outlined" : "contained"}
            startIcon={<FingerprintOutlinedIcon />}
            disabled={busy}
            onClick={() => void register()}
          >
            {busy ? "ממתין לאימות…" : credentials.length ? "הוספת מכשיר נוסף" : "הפעלת כניסה ביומטרית"}
          </Button>
        )}
      </Stack>
    </Box>
  );
};
