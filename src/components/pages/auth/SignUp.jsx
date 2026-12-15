import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Alert from "@mui/material/Alert";
import InputAdornment from "@mui/material/InputAdornment";
import IconButton from "@mui/material/IconButton";
import Link from "@mui/material/Link";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";
import MailOutlineRoundedIcon from "@mui/icons-material/MailOutlineRounded";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import { register } from "../../../store/slicesAndThunks/authSlice/authPost";
import { messageForError } from "../../../utilities/apiError";
import { emailProblem } from "../../../utilities/emailShape";
import { roles, roleLabels } from "../../../utilities/constant";
import DirectionalIcon from "../../features/DirectionalIcon/DirectionalIcon";
import SegmentedControl from "../../features/SegmentedControl/SegmentedControl";
import AuthLayout from "./AuthLayout";
import { AuthDivider } from "./AuthParts";
import { EyeIcon, EyeCrossedIcon, authFieldSx, authSubmitSx } from "./authShared";
import SocialSignIn from "./SocialSignIn";
import { useAuthSubmit } from "./useAuthSubmit";
import { useTranslation } from "react-i18next";

const SignUp = () => {
  "use no memo"; // reads i18next outside useTranslation's t while rendering: compiled, it would keep the old language
  const { t } = useTranslation("auth");
  const { t: tc } = useTranslation("common");
  const { error, isSubmitting, submit } = useAuthSubmit(register);
  // requestedRole, not role — this is an APPLICATION. The server creates every
  // account as a student whatever is sent here and stores the request separately;
  // lecturer and admin only take effect once an admin approves.
  const [form, setForm] = useState({
    email: "",
    password: "",
    displayName: "",
    requestedRole: roles.student,
  });
  const [showPassword, setShowPassword] = useState(false);
  // Shown only after the field has been left, not while it is being typed in:
  // a missing-domain error appears on every keystroke otherwise, and an error that
  // is wrong until you finish is an error people learn to ignore.
  const [emailTouched, setEmailTouched] = useState(false);
  const emailError = emailTouched ? emailProblem(form.email) : null;

  const handleChange = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    // Checked again here, because a form can be submitted with Enter without the
    // field ever losing focus. The server checks it a third time — this only
    // saves the round trip.
    setEmailTouched(true);
    if (emailProblem(form.email)) return;
    await submit(form);
  };

  return (
    <AuthLayout tab="signUp" title={t("signUp.welcome", { appName: tc("appName") })} subtitle={t("signUp.subtitle")}>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{messageForError(error, t("signUp.failed"))}</Alert>}

      <Box component="form" onSubmit={handleSubmit} sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
        {/* One choice by construction — a segmented control holds exactly one
            value, so "choose exactly one" is the control's own behaviour and a
            press on the chosen option changes nothing. */}
        <Box>
          <Typography sx={{ mb: 1, fontSize: 14, fontWeight: 700, color: "text.primary" }}>
            {t("signUp.registeringAs")}
          </Typography>
          <SegmentedControl
            label={t("signUp.registeringAs")}
            fullWidth
            value={form.requestedRole}
            onChange={(next) => setForm((prev) => ({ ...prev, requestedRole: next }))}
            options={[roles.student, roles.lecturer, roles.admin].map((role) => ({ value: role, label: roleLabels[role] }))}
          />
          {/* Said before submitting, not after. Somebody who picks "מרצה" and is
              then dropped into a student view with no explanation reads it as a
              bug in the signup rather than as a step that is still pending. */}
          {form.requestedRole !== roles.student && (
            <Alert severity="info" sx={{ mt: 1.5 }}>
              {t("signUp.needsApproval", { role: roleLabels[form.requestedRole] })}
            </Alert>
          )}
        </Box>

        <TextField
          label={t("fields.displayName")}
          name="displayName"
          autoComplete="name"
          placeholder={t("fields.displayNamePlaceholder")}
          value={form.displayName}
          onChange={handleChange}
          required
          fullWidth
          sx={authFieldSx}
          slotProps={{
            input: { startAdornment: <InputAdornment position="start"><PersonOutlineRoundedIcon fontSize="small" /></InputAdornment> },
          }}
        />

        <TextField
          label={t("fields.email")}
          name="email"
          type="email"
          autoComplete="email"
          placeholder={t("fields.emailPlaceholder")}
          value={form.email}
          onChange={handleChange}
          onBlur={() => setEmailTouched(true)}
          error={Boolean(emailError)}
          helperText={emailError || undefined}
          required
          fullWidth
          sx={authFieldSx}
          slotProps={{
            input: { startAdornment: <InputAdornment position="start"><MailOutlineRoundedIcon fontSize="small" /></InputAdornment> },
          }}
        />

        <TextField
          label={t("fields.password")}
          name="password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          placeholder={t("fields.passwordPlaceholder")}
          value={form.password}
          onChange={handleChange}
          required
          fullWidth
          sx={authFieldSx}
          slotProps={{
            input: {
              startAdornment: <InputAdornment position="start"><LockOutlinedIcon fontSize="small" /></InputAdornment>,
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton onClick={() => setShowPassword((v) => !v)} edge="end" aria-label={showPassword ? t("fields.hidePassword") : t("fields.showPassword")} sx={{ color: "text.secondary" }}>
                    {showPassword ? <EyeCrossedIcon /> : <EyeIcon />}
                  </IconButton>
                </InputAdornment>
              ),
            },
          }}
        />

        <Button
          type="submit"
          variant="contained"
          fullWidth
          disabled={isSubmitting}
          endIcon={isSubmitting ? null : <DirectionalIcon toward="forward" aria-hidden />}
          sx={authSubmitSx}
        >
          {isSubmitting ? "..." : t("signUp.submit")}
        </Button>
      </Box>

      <AuthDivider>{t("signUp.orWith")}</AuthDivider>

      <SocialSignIn mode="signUp" />

      <Typography textAlign="center" mt={4} fontSize={14} color="text.secondary">
        {t("signUp.hasAccount")}{" "}
        <Link component={RouterLink} to="/sign-in" sx={{ fontWeight: 700 }}>{t("signUp.toSignIn")}</Link>
      </Typography>
    </AuthLayout>
  );
};

export default SignUp;
