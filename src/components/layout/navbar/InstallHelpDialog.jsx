import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Typography from "@mui/material/Typography";
import IosShareIcon from "@mui/icons-material/IosShare";
import { useTranslation, Trans } from "react-i18next";

// Installing by hand (PRD MOB-1), when the browser gives the page no dialog to
// open — so the most the app can do is say where installing is. On an iPhone or
// iPad that is Safari's Share menu, always. Anywhere else the app is either
// installed already or installed from the browser's own menu; a page cannot
// tell which, so both are said.
const InstallHelpDialog = ({ open, ios, onClose }) => {
  const { t } = useTranslation(["nav", "common"]);
  return (
  <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
    <DialogTitle sx={{ textAlign: "start" }}>{t(ios ? "installHelp.title" : "installHelp.browser.title")}</DialogTitle>
    <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      {ios ? (
        <>
          <Typography>
            <Trans t={t} i18nKey="installHelp.step1" components={{ icon: <IosShareIcon fontSize="small" sx={{ verticalAlign: "middle" }} /> }} />
          </Typography>
          <Typography>{t("installHelp.step2")}</Typography>
          <Typography>{t("installHelp.step3")}</Typography>
        </>
      ) : (
        <>
          <Typography>{t("installHelp.browser.installed")}</Typography>
          <Typography>{t("installHelp.browser.notYet")}</Typography>
        </>
      )}
    </DialogContent>
    <DialogActions>
      <Button onClick={onClose} variant="contained">{t("common:actions.gotIt")}</Button>
    </DialogActions>
  </Dialog>
  );
};

export default InstallHelpDialog;
