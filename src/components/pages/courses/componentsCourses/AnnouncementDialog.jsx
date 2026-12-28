import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import DialogTitle from "../../../features/Dialogs/DialogTitle";
import DialogContent from "../../../features/Dialogs/DialogContent";
import { MAX_ANNOUNCEMENT_CHARS } from "../../../../utilities/constant";
import { useAnnouncement } from "./useAnnouncement";
import { useTranslation } from "react-i18next";

// A lecturer's message to all of a course's students (PRD CRS-9) — one way:
// the dialog says where it arrives and that nobody can answer it here.
const AnnouncementDialog = ({ course, onClose }) => {
  const { t } = useTranslation(["courses", "common"]);
  const { message, setMessage, sending, send } = useAnnouncement(course.id, onClose);
  return (
    <Dialog open onClose={sending ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle onClose={onClose}>{t("announce.title")}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {t("announce.intro", { count: Number(course.student_count) || 0 })}
        </Typography>
        <TextField
          autoFocus
          fullWidth
          multiline
          minRows={4}
          maxRows={12}
          label={t("announce.message")}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          inputProps={{ dir: "auto", maxLength: MAX_ANNOUNCEMENT_CHARS }}
          helperText={t("announce.length", { used: message.length, max: MAX_ANNOUNCEMENT_CHARS })}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} variant="outlined" disabled={sending}>{t("common:actions.cancel")}</Button>
        <Button onClick={send} variant="contained" disabled={sending || !message.trim()}>
          {sending ? t("announce.sending") : t("announce.send")}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default AnnouncementDialog;
