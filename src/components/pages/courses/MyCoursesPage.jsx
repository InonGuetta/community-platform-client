import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import AddIcon from "@mui/icons-material/Add";
import VpnKeyOutlinedIcon from "@mui/icons-material/VpnKeyOutlined";
import HourglassEmptyIcon from "@mui/icons-material/HourglassEmpty";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import PageHeader from "../../features/PageHeader/PageHeader";
import EmptyState from "../../features/EmptyState/EmptyState";
import CourseCard from "./componentsCourses/CourseCard";
import CourseFormDialog from "./componentsCourses/CourseFormDialog";
import JoinCourseDialog from "./componentsCourses/JoinCourseDialog";
import LoadFailed from "./componentsCourses/LoadFailed";
import JoinRequestsDialog from "./componentsCourses/JoinRequestsDialog";
import { RADIUS } from "../../../theme/tokens";
import { trackPath } from "../../../utilities/courseTrack";
import { useMyCoursesPageController } from "./useMyCoursesPageController";
import { useTranslation } from "react-i18next";

// "הקורסים שלי": what the reader is enrolled in — and, for whoever teaches, the
// courses they teach above it, with a way to open a new one.
//
// Deliberately not CoursesPage with the controls hidden. That page is a
// management screen: it edits, deletes and enrols, and its every row is an
// Accordion holding a roster. "What am I in, and what do I teach" is a short
// list of cards; the two pieces both screens need (the course form and the
// join requests) are the same components.

const cardsGrid = { display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", lg: "1fr 1fr 1fr" } };

const SectionTitle = ({ children }) => (
  <Typography variant="display" component="h2" sx={{ display: "block", fontSize: { xs: 24, md: 28 }, mb: 3 }}>
    {children}
  </Typography>
);

const MyCoursesPage = () => {
  const { t } = useTranslation("courses");
  const {
    courses,
    teaching,
    navigate,
    loadingFirstTime,
    failed,
    retry,
    pendingRequests,
    cancelRequest,
    join,
    openJoin,
  } = useMyCoursesPageController();

  if (loadingFirstTime) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <PageHeader
        title={t("mine.title")}
        // Two lists under one count would say neither; each has its heading.
        subtitle={!teaching.teaches && courses.length > 0 ? t("mine.count", { count: courses.length }) : undefined}
        actions={
          <>
            {teaching.teaches && (
              <Button variant="contained" startIcon={<AddIcon />} onClick={teaching.openCreate}>{t("newCourse")}</Button>
            )}
            {/* PRD ROST-9. */}
            <Button variant={teaching.teaches ? "outlined" : "contained"} endIcon={<VpnKeyOutlinedIcon />} onClick={openJoin}>
              {t("mine.join")}
            </Button>
          </>
        }
      />

      {teaching.teaches && (
        <>
          <Box component="section" sx={{ mb: 6 }}>
            <SectionTitle>{t("mine.teaching")}</SectionTitle>
            {teaching.courses.length === 0 ? (
              teaching.failed
                ? <LoadFailed message={t("mine.teachingFailed")} onRetry={teaching.retry} />
                : <Typography color="text.secondary">{t("mine.teachingNone")}</Typography>
            ) : (
              <Box sx={cardsGrid}>
                {teaching.courses.map((course) => (
                  <CourseCard
                    key={course.id}
                    course={course}
                    onOpen={() => navigate(trackPath(course.id))}
                    requestsTo={teaching.requestsLink(course)}
                  />
                ))}
              </Box>
            )}
          </Box>
          <SectionTitle>{t("mine.learning")}</SectionTitle>
        </>
      )}

      {/* Requests the lecturer has not answered yet — so a student who typed
          a code sees that it went somewhere, until the course itself appears. */}
      {pendingRequests.length > 0 && (
        <Paper sx={{ p: 2.5, mb: 3, borderRadius: `${RADIUS.card}px` }}>
          <Typography fontWeight={700} sx={{ mb: 1 }}>{t("mine.awaiting")}</Typography>
          {pendingRequests.map((request) => (
            <Box key={request.id} sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.5 }}>
              <HourglassEmptyIcon fontSize="small" color="warning" />
              <Typography sx={{ flex: 1 }}>
                {request.course_title}
                {request.lecturer_name && <Typography component="span" color="text.secondary"> · {request.lecturer_name}</Typography>}
              </Typography>
              <Button size="small" variant="soft" onClick={() => cancelRequest(request.id)}>{t("mine.cancelRequest")}</Button>
            </Box>
          ))}
        </Paper>
      )}

      {failed ? (
        <LoadFailed message={t("loadFailed")} onRetry={retry} />
      ) : courses.length === 0 ? (
        // Joining by code is the way in a student can take themselves; the
        // archive's general library is still open to them meanwhile.
        <EmptyState
          icon={SchoolOutlinedIcon}
          title={t("mine.none")}
          text={t("mine.noneText")}
          action={{ label: t("mine.join"), onClick: openJoin }}
        />
      ) : (
        <Box sx={cardsGrid}>
          {courses.map((course) => (
            <CourseCard key={course.id} course={course} onOpen={() => navigate(trackPath(course.id))} />
          ))}
        </Box>
      )}

      <JoinCourseDialog {...join} />
      {/* Mounted per opening, so a second course starts from an empty form. */}
      {teaching.form.open && <CourseFormDialog {...teaching.form} />}
      {teaching.requestsCourse && (
        <JoinRequestsDialog course={teaching.requestsCourse} onClose={teaching.closeRequests} />
      )}
    </Box>
  );
};

export default MyCoursesPage;
