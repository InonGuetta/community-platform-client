import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Link from "@mui/material/Link";
import Typography from "@mui/material/Typography";
import { Link as RouterLink } from "react-router-dom";
import StatusBadge from "../../../features/StatusBadge/StatusBadge";
import { requestsPath, trackPath } from "../../../../utilities/courseTrack";
import useCoursesTrouble from "./useCoursesTrouble";
import { useTranslation } from "react-i18next";

// "קורסים שדורשים טיפול" (PRD ADM-9): a course with no lecturer, with no
// lessons, or with people who have waited a week to be let in. Each name leads
// to the course's page, where all three are put right.
const TONES = { noLecturer: "warning", noLessons: "neutral", oldRequests: "error" };

const CoursesTrouble = () => {
  const { t } = useTranslation("admin");
  const { rows, status, reload } = useCoursesTrouble();

  if (status === "loading" && !rows) {
    return <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}><CircularProgress size={28} /></Box>;
  }
  if (!rows) {
    return <Alert severity="error" action={<Button color="inherit" size="small" onClick={reload}>{t("ai.retry")}</Button>}>{t("courses.loadFailed")}</Alert>;
  }
  return (
    <Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 2, flexWrap: "wrap", mb: 1 }}>
        <Typography variant="h6" fontWeight={700}>{t("courses.title")}</Typography>
        <Button size="small" variant="soft" onClick={reload} disabled={status === "loading"}>{t("ai.refresh")}</Button>
      </Box>
      {status === "failed" && <Alert severity="warning" sx={{ mb: 1 }}>{t("courses.loadFailed")}</Alert>}
      {rows.length === 0 ? (
        <Typography variant="body2" color="text.secondary">{t("courses.none")}</Typography>
      ) : (
        <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
          {rows.map(({ course, reasons, days }) => (
            <Box
              component="li"
              key={course.id}
              sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", py: 1.25, "& + &": { borderTop: 1, borderColor: "divider" } }}
            >
              <Link
                component={RouterLink}
                to={reasons.includes("oldRequests") ? requestsPath(course.id) : trackPath(course.id)}
                fontWeight={700}
                sx={{ flex: 1, minWidth: 160 }}
              >
                <bdi>{course.title}</bdi>
              </Link>
              {reasons.map((reason) => (
                <StatusBadge key={reason} tone={TONES[reason]} size="small">{t(`courses.${reason}`, { count: days })}</StatusBadge>
              ))}
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
};

export default CoursesTrouble;
