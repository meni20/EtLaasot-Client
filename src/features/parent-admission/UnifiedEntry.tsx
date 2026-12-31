import { PasswordRecoveryRequest } from "./PasswordRecovery";
import { useRef, useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  IconButton,
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import Visibility from "@mui/icons-material/Visibility";
import VisibilityOff from "@mui/icons-material/VisibilityOff";
import EditOutlined from "@mui/icons-material/EditOutlined";
import FingerprintOutlinedIcon from "@mui/icons-material/FingerprintOutlined";
import { branding } from "../../config/branding";
import { useAuth } from "../../contexts/useAuth";
import { useStyles } from "../../pages/Mobile/LoginPage/Login.styles";
import { isValidIsraeliId } from "../../utils/data.utillity";
import { RegistrationError } from "../parent-registration/api";
import type { ApplicantClient } from "./api";
import type { RegistrationType } from "./registration-type";
import { passwordApplicantClient } from "./password-flow";
import { passkeysSupported } from "../../services/passkey.service";
import { usePasskeyVisibility } from "../../components/PasskeySettings/usePasskeyVisibility";

export function UnifiedEntry({
  client: supplied,
  onApplicantAuthenticated,
  notice,
}: {
  client?: ApplicantClient<RegistrationType>;
  onApplicantAuthenticated?: () => Promise<void>;
  notice?: string;
}) {
  const styles = useStyles(),
    { login, loginWithPasskey } = useAuth(),
    navigate = useNavigate();
  const client = supplied ?? passwordApplicantClient();
  const [step, setStep] = useState<
    | "ID"
    | "PASSWORD"
    | "REGISTER"
    | "APPLICANT_PASSWORD"
    | "LEGACY_RECOVERY"
    | "CHANGE_PASSWORD"
  >("ID");
  const [identifier, setIdentifier] = useState(""),
    [email, setEmail] = useState("");
  const [password, setPassword] = useState(""),
    [confirmation, setConfirmation] = useState("");
  const [type, setType] = useState<RegistrationType>("TRAINEE");
  const [visible, setVisible] = useState(false),
    [confirmVisible, setConfirmVisible] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const inFlight = useRef(false);
  const [forgot, setForgot] = useState(false);
  const [changeToken, setChangeToken] = useState("");
  const [passwordNotice, setPasswordNotice] = useState("");
  const passkeyVisible = usePasskeyVisibility(identifier, step === "PASSWORD");
  const reset = () => {
    setStep("ID");
    setPassword("");
    setConfirmation("");
    setEmail("");
    setError("");
    setChangeToken("");
    setVisible(false);
    setConfirmVisible(false);
  };
  const next = async () => {
    if (inFlight.current || !client) return;
    setError("");
    if (!isValidIsraeliId(identifier)) {
      setError("תעודת הזהות אינה תקינה");
      return;
    }
    if (step === "REGISTER" || step === "CHANGE_PASSWORD") {
      if (
        step === "REGISTER" &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      ) {
        setError("יש להזין כתובת אימייל תקינה");
        return;
      }
      if (password !== confirmation) {
        setError("אימות הסיסמה אינו תואם");
        return;
      }
      if (
        password.trim() !== password ||
        password.length < 6 ||
        password.length > 128 ||
        [
          "123456",
          "111111",
          "000000",
          "password",
          "qwerty",
          identifier,
        ].includes(password.toLowerCase())
      ) {
        setError(
          "יש לבחור סיסמה באורך 6–128 תווים, ללא רווח בתחילה או בסוף, שאינה נפוצה או תעודת הזהות",
        );
        return;
      }
    }
    inFlight.current = true;
    setBusy(true);
    try {
      if (step === "CHANGE_PASSWORD") {
        if (!client.changeTemporaryPassword) throw new Error();
        await client.changeTemporaryPassword({
          changeToken,
          password,
          confirmation,
        });
        setChangeToken("");
        setPassword("");
        setConfirmation("");
        setStep("APPLICANT_PASSWORD");
        setPasswordNotice(
          "הסיסמה עודכנה. היכנסו עם הסיסמה החדשה כדי להמשיך בטיוטה.",
        );
        return;
      }
      if (step === "ID") {
        const result = await client.identify(identifier, true);
        setStep(result.next);
        return;
      }
      if (step === "PASSWORD") {
        await login(identifier, password);
        setPassword("");
        return;
      }
      if (step === "REGISTER") {
        if (!client.passwordSignup) throw new Error();
        await client.passwordSignup({
          identifier,
          email: email.trim().toLowerCase(),
          password,
          passwordConfirmation: confirmation,
          registrationType: type,
        });
      } else if (step === "APPLICANT_PASSWORD") {
        if (!client.passwordLogin) throw new Error();
        const result = await client.passwordLogin({ identifier, password });
        if ("passwordChangeRequired" in result) {
          setChangeToken(result.changeToken);
          setStep("CHANGE_PASSWORD");
          setPassword("");
          setConfirmation("");
          setPasswordNotice(
            "יש לבחור סיסמה אישית לפני גישה לטיוטה. הסיסמה הזמנית חד־פעמית; יש להשלים כעת את ההחלפה.",
          );
          return;
        }
      } else return;
      setPassword("");
      setConfirmation("");
      if (onApplicantAuthenticated) await onApplicantAuthenticated();
      else navigate("/apply", { replace: true });
    } catch (e) {
      setError(
        e instanceof RegistrationError && e.status === 429
          ? "בוצעו ניסיונות רבים מדי. יש להמתין ולנסות שוב."
          : e instanceof RegistrationError && e.status === 409
            ? "לא ניתן לפתוח בקשה נוספת. נסו להיכנס מחדש או פנו למנהל הסניף."
            : e instanceof RegistrationError && e.status === 400
              ? "בדקו את הפרטים ואת דרישות הסיסמה ונסו שוב."
              : step === "ID"
                ? "לא ניתן לבדוק את תעודת הזהות כרגע. נסו שוב."
                : "לא ניתן להמשיך עם הפרטים שהוזנו. בדקו אותם ונסו שוב.",
      );
      setPassword("");
      setConfirmation("");
    } finally {
      setBusy(false);
      inFlight.current = false;
    }
  };
  const authenticateWithPasskey = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      await loginWithPasskey(step === "ID" ? undefined : identifier);
    } catch (caught) {
      setError(
        caught instanceof DOMException && caught.name === "NotAllowedError"
          ? "האימות הביומטרי בוטל. אפשר להמשיך עם הסיסמה."
          : "לא נמצא מפתח גישה מתאים. אפשר להמשיך עם הסיסמה.",
      );
    } finally {
      setBusy(false);
      inFlight.current = false;
    }
  };
  const visibility = (shown: boolean, toggle: () => void, label: string) => (
    <InputAdornment position="end">
      <IconButton
        type="button"
        aria-label={`${shown ? "הסתרת" : "הצגת"} ${label}`}
        aria-pressed={shown}
        onClick={toggle}
        sx={{ minWidth: 44, minHeight: 44 }}
      >
        {shown ? <VisibilityOff /> : <Visibility />}
      </IconButton>
    </InputAdornment>
  );
  if (forgot)
    return (
      <PasswordRecoveryRequest
        identifier={identifier}
        onBack={() => setForgot(false)}
      />
    );
  return (
    <Box className={styles.container} dir="rtl">
      <Box
        component="form"
        className={styles.card}
        onSubmit={(e) => {
          e.preventDefault();
          void next();
        }}
      >
        <Box
          component="img"
          src={branding.loginLogo}
          alt="עת לעשות"
          className={styles.logo}
        />
        <Typography component="h1" className={styles.subtitle}>
          {step === "ID"
            ? "כניסה והרשמה"
            : step === "REGISTER"
              ? "יצירת פרטי כניסה"
              : step === "LEGACY_RECOVERY"
                ? "המשך הרשמה קודמת"
                : "הזנת סיסמה"}
        </Typography>
        <Stack gap={3}>
          {notice && <Alert severity="info">{notice}</Alert>}
          {passwordNotice && <Alert severity="info">{passwordNotice}</Alert>}
          {error && (
            <Alert severity="error" role="alert">
              {error}
            </Alert>
          )}
          {!client && <Alert severity="error">הכניסה אינה זמינה כרגע.</Alert>}
          {step === "ID" && passkeysSupported() && (
            <Button
              type="button"
              variant="outlined"
              startIcon={<FingerprintOutlinedIcon />}
              disabled={busy}
              onClick={() => void authenticateWithPasskey()}
            >
              כניסה עם מפתח גישה
            </Button>
          )}
          <TextField
            autoFocus={step === "ID"}
            fullWidth
            required
            label="תעודת זהות"
            autoComplete="username"
            value={identifier}
            disabled={busy}
            InputProps={{
              readOnly: step !== "ID",
              endAdornment: step !== "ID" && (
                <InputAdornment position="end">
                  <IconButton
                    type="button"
                    size="small"
                    aria-label="שינוי תעודת זהות"
                    disabled={busy}
                    onClick={reset}
                  >
                    <EditOutlined fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ),
            }}
            onChange={(e) =>
              setIdentifier(e.target.value.replace(/\D/g, "").slice(0, 9))
            }
            inputProps={{ inputMode: "numeric", maxLength: 9, dir: "ltr" }}
          />
          {step === "REGISTER" && (
            <>
              <TextField
                select
                label="אני נרשם כ..."
                value={type}
                disabled={busy}
                onChange={(e) => setType(e.target.value as RegistrationType)}
              >
                <MenuItem value="TRAINEE">חניך</MenuItem>
                {import.meta.env.VITE_VOLUNTEER_REGISTRATION_ENABLED ===
                  "true" && <MenuItem value="VOLUNTEER">מתנדב</MenuItem>}
              </TextField>
              <TextField
                autoFocus
                fullWidth
                required
                label="כתובת אימייל"
                type="email"
                autoComplete="email"
                value={email}
                disabled={busy}
                onChange={(e) => setEmail(e.target.value)}
                inputProps={{ dir: "ltr", maxLength: 254 }}
                helperText="כתובת ליצירת קשר בענייני הכניסה והרישום. אפשר להשתמש באימייל המשפחתי."
              />
            </>
          )}
          {step === "PASSWORD" && passkeyVisible && (
            <Button
              type="button"
              variant="outlined"
              startIcon={<FingerprintOutlinedIcon />}
              disabled={busy}
              onClick={() => void authenticateWithPasskey()}
            >
              כניסה ביומטרית
            </Button>
          )}
          {[
            "REGISTER",
            "PASSWORD",
            "APPLICANT_PASSWORD",
            "CHANGE_PASSWORD",
          ].includes(step) && (
            <TextField
              autoFocus={step !== "REGISTER"}
              fullWidth
              required
              label="סיסמה"
              type={visible ? "text" : "password"}
              autoComplete={
                step === "REGISTER" || step === "CHANGE_PASSWORD"
                  ? "new-password"
                  : "current-password"
              }
              value={password}
              disabled={busy}
              onChange={(e) => setPassword(e.target.value)}
              inputProps={{ dir: "ltr", maxLength: 128 }}
              InputProps={{
                endAdornment: visibility(
                  visible,
                  () => setVisible((v) => !v),
                  "סיסמה",
                ),
              }}
              helperText={
                step === "REGISTER"
                  ? "לפחות 6 תווים. אין לבחור סיסמה נפוצה או את תעודת הזהות."
                  : undefined
              }
            />
          )}
          {["PASSWORD", "APPLICANT_PASSWORD"].includes(step) && (
            <Button
              type="button"
              disabled={busy}
              onClick={() => {
                setPassword("");
                setForgot(true);
              }}
            >
              שכחתי סיסמה
            </Button>
          )}
          {(step === "REGISTER" || step === "CHANGE_PASSWORD") && (
            <TextField
              fullWidth
              required
              label="אימות סיסמה"
              type={confirmVisible ? "text" : "password"}
              autoComplete="new-password"
              value={confirmation}
              disabled={busy}
              onChange={(e) => setConfirmation(e.target.value)}
              inputProps={{ dir: "ltr", maxLength: 128 }}
              InputProps={{
                endAdornment: visibility(
                  confirmVisible,
                  () => setConfirmVisible((v) => !v),
                  "אימות סיסמה",
                ),
              }}
            />
          )}
          {step === "LEGACY_RECOVERY" ? (
            <>
              <Typography>
                לבקשות שנפתחו בעבר, אפשר להמשיך עם קוד השחזור שנשמר.
              </Typography>
              <Button
                component={RouterLink}
                to="/apply?legacy=1"
                variant="contained"
              >
                המשך עם קוד הרשמה קודם
              </Button>
            </>
          ) : (
            <Button
              type="submit"
              variant="contained"
              disabled={busy || !client}
            >
              {busy
                ? "ממשיך…"
                : error && step === "ID"
                  ? "ניסיון נוסף"
                  : "המשך"}
            </Button>
          )}
        </Stack>
      </Box>
    </Box>
  );
}
