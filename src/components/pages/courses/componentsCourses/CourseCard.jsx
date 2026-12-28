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
import { useTranslation } from "react-i18next";

// One course on "הקורסים שלי"; pressing it opens the course's page.
//
// `requestsTo` is given for a course the reader teaches: the card then also
// says how many people wait to join it, as a link to where they are answered.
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
          ...(requestsTo ? { flex: 1 } : { height: "100%" }),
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
            {course.title}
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
          {requestsTo && !course.is_active && <StatusBadge tone="neutral" size="small">{t("inactive")}</StatusBadge>}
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
          <Button
            component={RouterLink}
            to={requestsTo}
            size="small"
            variant={pending > 0 ? "contained" : "text"}
            startIcon={<HowToRegOutlinedIcon />}
          >
            {t("joinRequests", { count: pending })}
          </Button>
        </Box>
      )}
    </Card>
  );
};

export default CourseCard;
