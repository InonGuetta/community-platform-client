import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import Typography from "@mui/material/Typography";
import HowToRegOutlinedIcon from "@mui/icons-material/HowToRegOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import { Link as RouterLink } from "react-router-dom";
import StatusBadge from "../../../features/StatusBadge/StatusBadge";
import { RADIUS } from "../../../../theme/tokens";
import { courseName } from "../../../../utilities/courseName";
import { useTranslation } from "react-i18next";

// One course on "הקורסים שלי"; pressing it opens the course's page.
//
// `requestsTo` is given for a course the reader teaches: the card then also
// says how many people wait to join it, as a link to where they are answered —
// or, when nobody waits, in plain grey: there is nothing there to open.
// The link sits below the pressable area, not in it — a link inside a button
// is neither to a keyboard nor to a screen reader.
const CourseCard = ({ course, onOpen, requestsTo = null }) => {
  const { t } = useTranslation("courses");
  const pending = Number(course.pending_join_count) || 0;
  return (
    <Card sx={{ borderRadius: `${RADIUS.card}px`, ...(requestsTo && { display: "flex", flexDirection: "column" }) }}>
      <CardActionArea
        onClick={onOpen}
        sx={{
          p: 3, textAlign: "start", display: "flex", flexDirection: "column", alignItems: "stretch", justifyContent: "flex-start",
          // Square at the foot when the requests' line follows: the hover wash has
          // to meet that line, not round off above it.
          ...(requestsTo ? { flex: 1, borderRadius: `${RADIUS.card}px ${RADIUS.card}px 0 0` } : { height: "100%" }),
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1.5 }}>
          <Box
            sx={{
              width: 40, height: 40, flexShrink: 0, display: "grid", placeItems: "center",
              borderRadius: `${RADIUS.menu}px`, bgcolor: "surface.accentSoft", color: "primary.main",
            }}
          >
            <SchoolOutlinedIcon fontSize="small" />
          </Box>
          <Typography variant="subtitle1" fontWeight={800} dir="auto">
            {courseName(t, course.title)}
          </Typography>
        </Box>

        {course.description && (
          <Typography
            variant="body2"
            color="text.secondary"
            dir="auto"
            sx={{ display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden", mb: 1.5 }}
          >
            {course.description}
          </Typography>
        )}

        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
          {course.is_active === false && <StatusBadge tone="neutral" size="small">{t("closed")}</StatusBadge>}
          {course.lecturer_name && <StatusBadge tone="neutral" size="small">{course.lecturer_name}</StatusBadge>}
          {requestsTo && (
            <StatusBadge tone="success" size="small">{t("students", { count: Number(course.student_count) || 0 })}</StatusBadge>
          )}
          {/* The count comes back with the row — see LIST_COLUMNS in
              servicesCourses — so no request per card is needed. */}
          {course.media_count > 0 && (
            <StatusBadge tone="indigo" size="small">
              {t("lessons", { count: Number(course.media_count) || 0 })}
            </StatusBadge>
          )}
        </Box>
      </CardActionArea>

      {requestsTo && (
        <Box sx={{ px: 3, py: 1.5, borderTop: 1, borderColor: "divider" }}>
          {pending > 0 ? (
            <Button component={RouterLink} to={requestsTo} size="small" variant="contained" startIcon={<HowToRegOutlinedIcon />}>
              {t("joinRequests", { count: pending })}
            </Button>
          ) : (
            // As high as the button, so the cards of one row line up.
            <Typography variant="body2" color="text.secondary" sx={{ minHeight: 36, display: "flex", alignItems: "center" }}>
              {t("joinRequests", { count: 0 })}
            </Typography>
          )}
        </Box>
      )}
    </Card>
  );
};

export default CourseCard;
