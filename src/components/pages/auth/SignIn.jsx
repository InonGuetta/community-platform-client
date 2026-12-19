import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Alert from "@mui/material/Alert";
import InputAdornment from "@mui/material/InputAdornment";
import IconButton from "@mui/material/IconButton";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import Link from "@mui/material/Link";
import MailOutlineRoundedIcon from "@mui/icons-material/MailOutlineRounded";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import { login } from "../../../store/slicesAndThunks/authSlice/authPost";
import { messageForError } from "../../../utilities/apiError";
import DirectionalIcon from "../../features/DirectionalIcon/DirectionalIcon";
import AuthLayout from "./AuthLayout";
import { AuthDivider } from "./AuthParts";
import { EyeIcon, EyeCrossedIcon, authFieldSx, authSubmitSx } from "./authShared";
import SocialSignIn from "./SocialSignIn";
import { useAuthSubmit } from "./useAuthSubmit";
import { useOAuthError } from "./useOAuthError";
import { useTranslation } from "react-i18next";

const SignIn = () => {
  const { t } = useTranslation("auth");
  const { t: tc } = useTranslation("common");
  const { error, isSubmitting, submit } = useAuthSubmit(login);
  // `remember` is "זכור אותי": unchecked, the session ends with the browser;
  // checked, it lasts 30 days (the server's sessionTerm).
  const [form, setForm] = useState({ email: "", password: "", remember: false });
  const [showPassword, setShowPassword] = useState(false);
  // A provider sign-in that came back refused or not set up. The form's own
  // error, once there is one, is the newer news and replaces it.
  const oauthError = useOAuthError();

  const handleChange = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    await submit(form);
  };

  return (
    <AuthLayout tab="signIn" title={t("signIn.welcome", { appName: tc("appName") })} subtitle={t("signIn.subtitle")}>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{messageForError(error, t("signIn.failed"))}</Alert>}
      {!error && oauthError && <Alert severity="warning" sx={{ mb: 2 }}>{oauthError}</Alert>}

      <Box component="form" onSubmit={handleSubmit} sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
        <TextField
          label={t("fields.email")}
          name="email"
          type="email"
          autoComplete="email"
          placeholder={t("fields.emailPlaceholder")}
          value={form.email}
          onChange={handleChange}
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
          autoComplete="current-password"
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

        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, mt: -0.5 }}>
          <FormControlLabel
            control={
              <Checkbox
                name="remember"
                size="small"
                checked={form.remember}
                onChange={(e) => setForm((prev) => ({ ...prev, remember: e.target.checked }))}
              />
            }
            label={t("signIn.remember")}
            sx={{ m: 0, "& .MuiFormControlLabel-label": { fontSize: 14, fontWeight: 600 } }}
          />
          {/* The way back in for someone who cannot get in, which is the one
              place it is any use — a user who has forgotten their password is
              looking at this screen when they find out. */}
          <Link component={RouterLink} to="/forgot-password" sx={{ fontSize: 14 }}>
            {t("signIn.forgot")}
          </Link>
        </Box>

        <Button
          type="submit"
          variant="contained"
          fullWidth
          disabled={isSubmitting}
          endIcon={isSubmitting ? null : <DirectionalIcon toward="forward" aria-hidden />}
          sx={authSubmitSx}
        >
          {isSubmitting ? "..." : t("signIn.submit")}
        </Button>
      </Box>

      <AuthDivider>{t("signIn.orWith")}</AuthDivider>

      <SocialSignIn mode="signIn" />

      <Typography textAlign="center" mt={4} fontSize={14} color="text.secondary">
        {t("signIn.noAccount")}{" "}
        <Link component={RouterLink} to="/sign-up" sx={{ fontWeight: 700 }}>{t("signIn.toSignUp")}</Link>
      </Typography>
    </AuthLayout>
  );
};

export default SignIn;
