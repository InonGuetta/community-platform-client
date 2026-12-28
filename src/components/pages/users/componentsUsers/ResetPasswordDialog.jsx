import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import FormControlLabel from "@mui/material/FormControlLabel";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";
import DialogTitle from "../../../features/Dialogs/DialogTitle";
import DialogContent from "../../../features/Dialogs/DialogContent";
import { MIN_PASSWORD_LENGTH, RESET_WAYS, useResetUserPassword } from "./useResetUserPassword";

// The link comes first and is chosen already: with it the member picks a
// password nobody else knows. Typing one is for a member without their mail.
const ResetPasswordDialog = ({ user, onClose }) => {
  const { t } = useTranslation(["users", "common"]);
  const { way, chooseWay, byLink, password, setPassword, tooShort, canSubmit, busy, error, done, handleSubmit } =
    useResetUserPassword(user);
  const name = user.display_name || user.email;

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle onClose={onClose}>{t("resetPassword.title", { name })}</DialogTitle>
      <Box component="form" onSubmit={handleSubmit} sx={{ display: "contents" }}>
        <DialogContent>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            {error && <Alert severity="error">{error}</Alert>}
            {done && (
              <Alert severity="success">
                {byLink ? t("resetPassword.linkSent", { email: user.email }) : t("resetPassword.passwordSet")}
              </Alert>
            )}
            {!done && (
              <RadioGroup value={way} onChange={(e) => chooseWay(e.target.value)} aria-label={t("resetPassword.ways")}>
                <FormControlLabel value={RESET_WAYS.link} control={<Radio />} label={t("resetPassword.byLink")} disabled={busy} />
                <FormControlLabel value={RESET_WAYS.password} control={<Radio />} label={t("resetPassword.byPassword")} disabled={busy} />
              </RadioGroup>
            )}
            {/* Shown as typed: the admin has to pass it on, and still can once
                it is saved. */}
            {!byLink && (
              <TextField
                label={t("resetPassword.newPassword")}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={tooShort}
                helperText={t("resetPassword.minLength", { n: MIN_PASSWORD_LENGTH })}
                autoComplete="off"
                fullWidth
                required
                disabled={busy}
                slotProps={{ htmlInput: { dir: "ltr", readOnly: done, spellCheck: false } }}
              />
            )}
            {!done && (
              <Typography variant="body2" color="text.secondary">
                {byLink ? t("resetPassword.linkHint", { email: user.email }) : t("resetPassword.passwordHint")}
              </Typography>
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} variant={done ? "contained" : "outlined"}>
            {done ? t("common:actions.close") : t("common:actions.cancel")}
          </Button>
          {!done && (
            <Button type="submit" variant="contained" disabled={!canSubmit}>
              {byLink ? t("resetPassword.sendLink") : t("resetPassword.save")}
            </Button>
          )}
        </DialogActions>
      </Box>
    </Dialog>
  );
};

export default ResetPasswordDialog;
