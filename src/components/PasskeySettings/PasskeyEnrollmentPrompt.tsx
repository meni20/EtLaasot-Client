import { useEffect, useState } from "react";
import FingerprintOutlinedIcon from "@mui/icons-material/FingerprintOutlined";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from "@mui/material";
import { useAuth } from "../../contexts/useAuth";
import { passkeysSupported, passkeyService } from "../../services/passkey.service";
import { PasskeySettings } from "./PasskeySettings";

const OFFER_KEY = "offer-passkey-enrollment";

export const PasskeyEnrollmentPrompt: React.FC = () => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const mobileUser = user?.roles.some((role) => role.roleId === 1 || role.roleId === 2);

  useEffect(() => {
    if (!mobileUser || !passkeysSupported() || sessionStorage.getItem(OFFER_KEY) !== "1") return;
    let active = true;
    void passkeyService
      .list()
      .then((result) => {
        if (active && result.enabled && result.credentials.length === 0) setOpen(true);
        else sessionStorage.removeItem(OFFER_KEY);
      })
      .catch(() => sessionStorage.removeItem(OFFER_KEY));
    return () => {
      active = false;
    };
  }, [mobileUser]);

  const close = () => {
    sessionStorage.removeItem(OFFER_KEY);
    setOpen(false);
  };

  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="xs" dir="rtl">
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1, fontWeight: 800 }}>
        <FingerprintOutlinedIcon color="primary" />
        כניסה מהירה בפעם הבאה
      </DialogTitle>
      <DialogContent>
        <Typography sx={{ mb: 1.5 }}>
          אפשר להפעיל כניסה באמצעות טביעת אצבע, Face ID או נעילת המכשיר. תמיד יהיה אפשר להיכנס גם עם הסיסמה.
        </Typography>
        <PasskeySettings compact onRegistered={close} />
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>לא עכשיו</Button>
      </DialogActions>
    </Dialog>
  );
};
