import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import DialogTitle from "../../../features/Dialogs/DialogTitle";
import DialogContent from "../../../features/Dialogs/DialogContent";
import { MAX_PEOPLE } from "../../../../utilities/peopleList";
import { usePasteStudents } from "./usePasteStudents";
import { useTranslation } from "react-i18next";

// Adding a class from a list of names or addresses. Two steps: the list, then
// who on it was found — and what is wrong with each of the others.

const PROBLEMS = [["enrolled", "info"], ["ambiguous", "warning"], ["unknown", "warning"]];

const PasteStudentsDialog = ({ courseId, onEnroll, onClose }) => {
  const { t } = useTranslation(["courses", "common"]);
  const p = usePasteStudents({ courseId, onEnroll, onClose });
  return (
    <Dialog open onClose={p.busy ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle onClose={onClose}>{t("paste.title")}</DialogTitle>
      <DialogContent>
        {p.checked ? (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
            <Typography fontWeight={700}>{t("paste.found", { count: p.people.length })}</Typography>
            {p.people.length > 0 && (
              <Box component="ul" sx={{ m: 0, paddingInlineStart: 3, maxHeight: 240, overflowY: "auto" }}>
                {p.people.map((person) => (
                  <li key={person.id}>
                    <bdi>{person.display_name || person.email}</bdi>{" "}
                    <Typography component="bdi" variant="body2" color="text.secondary">{person.email}</Typography>
                  </li>
                ))}
              </Box>
            )}
            {PROBLEMS.map(([status, severity]) => {
              const entries = p.entriesThat(status);
              return entries.length > 0 && (
                <Alert key={status} severity={severity}>
                  <Typography variant="body2" fontWeight={700}>{t(`paste.${status}`)}</Typography>
                  <Box sx={{ maxHeight: 120, overflowY: "auto" }}>
                    {entries.map((entry) => <div key={entry}><bdi>{entry}</bdi></div>)}
                  </Box>
                </Alert>
              );
            })}
          </Box>
        ) : (
          <TextField
            autoFocus
            fullWidth
            multiline
            minRows={6}
            maxRows={14}
            label={t("paste.list")}
            value={p.text}
            onChange={(e) => p.setText(e.target.value)}
            error={p.tooMany}
            helperText={p.tooMany ? t("paste.tooMany", { max: MAX_PEOPLE, n: p.entries.length }) : t("paste.help")}
            slotProps={{ htmlInput: { dir: "auto" } }}
          />
        )}
      </DialogContent>
      <DialogActions>
        {p.checked ? (
          <>
            <Button onClick={p.back} variant="outlined" disabled={p.busy}>{t("paste.back")}</Button>
            <Button onClick={p.add} variant="contained" disabled={p.busy || p.people.length === 0}>
              {t("roster.addCount", { count: p.people.length })}
            </Button>
          </>
        ) : (
          <>
            <Button onClick={onClose} variant="outlined" disabled={p.busy}>{t("common:actions.cancel")}</Button>
            <Button onClick={p.check} variant="contained" disabled={p.busy || p.tooMany || p.entries.length === 0}>
              {t("paste.check")}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default PasteStudentsDialog;
