import Accordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import AddIcon from "@mui/icons-material/Add";
import VpnKeyOutlinedIcon from "@mui/icons-material/VpnKeyOutlined";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import HourglassEmptyIcon from "@mui/icons-material/HourglassEmpty";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import PageHeader from "../../features/PageHeader/PageHeader";
import EmptyState from "../../features/EmptyState/EmptyState";
import CourseCard from "./componentsCourses/CourseCard";
import CourseFormDialog from "./componentsCourses/CourseFormDialog";
import JoinCourseDialog from "./componentsCourses/JoinCourseDialog";
import LoadFailed from "./componentsCourses/LoadFailed";
import MyStudents from "./componentsCourses/MyStudents";
import JoinRequestsDialog from "./componentsCourses/JoinRequestsDialog";
import { RADIUS } from "../../../theme/tokens";
import { trackPath } from "../../../utilities/courseTrack";
import { useMyCoursesPageController } from "./useMyCoursesPageController";
import { useTranslation } from "react-i18next";

// "הקורסים שלי": what the reader is enrolled in — and, for whoever teaches, the
// courses they teach above it, with a way to open a new one, everybody who
// learns with them, and what their colleagues teach.
//
// It is a lecturer's one list of courses: running each is done on the course's
// own page. "ניהול קורסים" (CoursesPage) is every course on the site, an admin's.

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

      {teaching.students && (
        <Box sx={{ mt: 6 }}><MyStudents students={teaching.students} /></Box>
      )}

      {/* Closed until asked for: a lecturer planning a course wants to see what
          exists, but not mixed into what they run. */}
      {teaching.others.length > 0 && (
        <Accordion disableGutters slotProps={{ transition: { unmountOnExit: true } }} sx={{ mt: 4, borderRadius: `${RADIUS.card}px !important`, overflow: "hidden", "&::before": { display: "none" } }}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ px: 3, py: 1 }}>
            <Typography component="span" fontWeight={800} fontSize={18}>{t("mine.others", { n: teaching.others.length })}</Typography>
          </AccordionSummary>
          <AccordionDetails sx={{ px: 3, pb: 3 }}>
            <Box sx={cardsGrid}>
              {teaching.others.map((course) => (
                <CourseCard key={course.id} course={course} onOpen={() => navigate(trackPath(course.id))} />
              ))}
            </Box>
          </AccordionDetails>
        </Accordion>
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
