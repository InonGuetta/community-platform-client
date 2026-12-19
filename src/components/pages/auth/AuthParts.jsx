import { Link as RouterLink } from "react-router-dom";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";
import { RADIUS } from "../../../theme/tokens";

// The pieces the sign-in family shares beside its layout (D-151).

const TABS = [
  { key: "signIn", to: "/sign-in" },
  { key: "signUp", to: "/sign-up" },
];

// "התחברות | הרשמה" at the top of the panel. Two LINKS, not a tab widget: each
// is a page with its own address, and the current one says so with
// aria-current rather than aria-selected.
/** @param {{ current: "signIn" | "signUp" }} props */
export const AuthTabs = ({ current }) => {
  const { t } = useTranslation("auth");
  return (
    <Box
      component="nav"
      aria-label={t("tabs.label")}
      sx={{
        display: "flex",
        gap: 0.5,
        p: 0.5,
        borderRadius: `${RADIUS.pill}px`,
        bgcolor: "background.paper",
        border: 1,
        borderColor: "divider",
      }}
    >
      {TABS.map(({ key, to }) => {
        const selected = key === current;
        return (
          <Box
            key={key}
            component={RouterLink}
            to={to}
            aria-current={selected ? "page" : undefined}
            sx={{
              flex: 1,
              py: 1,
              textAlign: "center",
              borderRadius: `${RADIUS.pill}px`,
              fontSize: 14,
              fontWeight: 700,
              textDecoration: "none",
              color: selected ? "primary.contrastText" : "text.secondary",
              bgcolor: selected ? "primary.main" : "transparent",
              transition: "background-color .15s, color .15s",
              "&:hover": { color: selected ? "primary.contrastText" : "text.primary" },
            }}
          >
            {t(`${key}.title`)}
          </Box>
        );
      })}
    </Box>
  );
};

// A line, a few words, a line: "או התחבר באמצעות".
export const AuthDivider = ({ children }) => (
  <Box sx={{ display: "flex", alignItems: "center", gap: 2, my: 3 }}>
    <Divider sx={{ flex: 1 }} />
    <Typography component="span" sx={{ fontSize: 13, color: "text.secondary" }}>
      {children}
    </Typography>
    <Divider sx={{ flex: 1 }} />
  </Box>
);
