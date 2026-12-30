import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import { RADIUS } from "../../../../theme/tokens";
import { useTranslation } from "react-i18next";

// What a new course still needs before it can be taught (PRD CRS-7): a lesson,
// a student, and a code others can join with. Each is ticked as it is done.
//
//   steps   [{ key, done, onStart, onFromArchive? }] — `key` names the words, courses:steps.<key>
const FirstSteps = ({ steps }) => {
  const { t } = useTranslation("courses");
  return (
    <Paper component="section" aria-label={t("steps.title")} sx={{ p: 3, mb: 3, borderRadius: `${RADIUS.card}px` }}>
      <Typography variant="h6" component="h2" fontWeight={800}>{t("steps.title")}</Typography>
      <Box component="ul" sx={{ listStyle: "none", m: 0, mt: 1, p: 0 }}>
        {steps.map(({ key, done, onStart, onFromArchive }) => (
          <Box
            component="li"
            key={key}
            sx={{ display: "flex", alignItems: "center", gap: 1.5, py: 1.25, flexWrap: "wrap", "& + &": { borderTop: 1, borderColor: "divider" } }}
          >
            {done
              ? <CheckCircleIcon sx={{ color: "success.main" }} aria-label={t("steps.done")} />
              : <RadioButtonUncheckedIcon sx={{ color: "text.disabled" }} aria-hidden />}
            <Box sx={{ flex: 1, minWidth: 180 }}>
              <Typography fontWeight={700}>{t(`steps.${key}.title`)}</Typography>
              <Typography variant="body2" color="text.secondary">{t(`steps.${key}.text`)}</Typography>
            </Box>
            {!done && onFromArchive && (
              <Button size="small" onClick={onFromArchive}>{t("addLessons.open")}</Button>
            )}
            {!done && onStart && (
              <Button size="small" variant="soft" onClick={onStart}>{t(`steps.${key}.action`)}</Button>
            )}
          </Box>
        ))}
      </Box>
    </Paper>
  );
};

export default FirstSteps;
