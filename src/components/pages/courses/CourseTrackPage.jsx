import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import PageHeader from "../../features/PageHeader/PageHeader";
import BackLink from "../../features/BackLink/BackLink";
import StatusBadge from "../../features/StatusBadge/StatusBadge";
import { RADIUS } from "../../../theme/tokens";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import TimelapseIcon from "@mui/icons-material/Timelapse";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import DragIndicatorIcon from "@mui/icons-material/DragIndicator";
import AddIcon from "@mui/icons-material/Add";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";
import EditIcon from "@mui/icons-material/Edit";
import RemoveCircleOutlineIcon from "@mui/icons-material/RemoveCircleOutline";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import { useCourseTrackPageController } from "./useCourseTrackPageController";
import { STUDENTS_ID } from "./useCourseManagement";
import AddLessonsDialog from "./componentsCourses/AddLessonsDialog";
import DeleteCourseDialog from "./componentsCourses/DeleteCourseDialog";
import AnnouncementDialog from "./componentsCourses/AnnouncementDialog";
import CloseCourseDialog from "./componentsCourses/CloseCourseDialog";
import CourseFormDialog from "./componentsCourses/CourseFormDialog";
import CourseReport from "./componentsCourses/CourseReport";
import CourseStudents from "./componentsCourses/CourseStudents";
import FirstSteps from "./componentsCourses/FirstSteps";
import JoinCodePanel from "./componentsCourses/JoinCodePanel";
import JoinRequestsDialog from "./componentsCourses/JoinRequestsDialog";
import LoadFailed from "./componentsCourses/LoadFailed";
import ConfirmingDeletionDialog from "../../features/ConfirmingDeletionDialog/ConfirmingDeletionDialog";
import UploadMedia from "../../features/UploadMedia/UploadMedia";
import { useDragReorder, dropIndicatorSx } from "../../../utilities/useDragReorder";
import { lessonStatus, progressText, progressPercent } from "../../../utilities/courseTrack";
import { formatTime } from "../../../utilities/formatTime";
import { courseName } from "../../../utilities/courseName";
import { useTranslation, Trans } from "react-i18next";

// A course as a track (PRD CRS-1, CRS-2): its lessons in the lecturer's order,
// how far this reader has got, and where to carry on. The course's lecturer
// arranges the order here, by dragging a row or with the arrow keys on it —
// and runs the rest of the course here too (PRD CRS-7): its details, students,
// join code, lessons and messages. A student sees none of that.

const LESSON_DRAG_MIME = "application/x-community-lesson";

const STATUS = {
  done: { Icon: CheckCircleIcon, color: "success.main" },
  started: { Icon: TimelapseIcon, color: "warning.main" },
  new: { Icon: RadioButtonUncheckedIcon, color: "text.disabled" },
  book: { Icon: MenuBookOutlinedIcon, color: "primary.main" },
};

const LessonRow = ({ lesson, index, canArrange, drag, onOpen, onRemove }) => {
  const { t } = useTranslation("courses");
  const status = lessonStatus(lesson);
  const { Icon, color } = STATUS[status];
  const label = t(`track.status.${status}`);
  const detail = [
    status === "started" && lesson.last_position_seconds > 0 && t("track.reached", { time: formatTime(lesson.last_position_seconds) }),
    lesson.duration_seconds > 0 && formatTime(lesson.duration_seconds),
  ].filter(Boolean).join(" · ");

  return (
    <Paper
      {...(canArrange && { ...drag.itemProps(lesson.id), ...drag.keyProps(lesson.id) })}
      tabIndex={canArrange ? 0 : undefined}
      aria-label={canArrange ? t("track.dragHint", { index, title: lesson.title }) : undefined}
      sx={{
        display: "flex", alignItems: "center", gap: 1.5, p: 2, borderRadius: `${RADIUS.menu}px`,
        opacity: drag?.isDragging(lesson.id) ? 0.4 : 1,
        ...(canArrange && dropIndicatorSx(drag.markerFor(lesson.id))),
        "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main" },
      }}
    >
      {canArrange && <DragIndicatorIcon sx={{ color: "text.disabled", cursor: "grab" }} aria-hidden />}
      <Typography sx={{ width: 28, textAlign: "center", fontWeight: 700, color: "text.secondary" }}>{index}</Typography>
      <Box component="span" title={label} sx={{ display: "flex", color }}>
        <Icon aria-label={label} />
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography
          component="button"
          dir="auto"
          onClick={() => onOpen(lesson.id)}
          sx={{ all: "unset", cursor: "pointer", fontWeight: 700, "&:hover": { textDecoration: "underline" }, "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main" } }}
        >
          {lesson.title}
        </Typography>
        {detail && <Typography variant="body2" color="text.secondary">{detail}</Typography>}
      </Box>
      {lesson.is_published === false && <StatusBadge tone="warning" size="small">{t("track.draft")}</StatusBadge>}
      {onRemove && (
        // The row's own keys move it, so a key pressed on the button must not.
        <Box component="span" onKeyDown={(e) => e.stopPropagation()}>
          <Tooltip title={t("removeLesson.title")}>
            <IconButton size="small" aria-label={t("removeLesson.of", { title: lesson.title })} onClick={() => onRemove(lesson)}>
              <RemoveCircleOutlineIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      )}
    </Paper>
  );
};

// The lecturer's buttons, level with the course's name.
const ManageActions = ({ course, manage }) => {
  const { t } = useTranslation("courses");
  return (
    <>
      <Button variant="outlined" startIcon={<EditIcon />} onClick={manage.edit.onOpen}>{t("edit")}</Button>
      {/* Nobody to write to is said by the first steps below. */}
      {manage.hasStudents && (
        <Button variant="outlined" startIcon={<CampaignOutlinedIcon />} onClick={manage.openAnnounce}>{t("announce.title")}</Button>
      )}
      {course.is_active
        ? <Button variant="outlined" onClick={() => manage.closing.ask(course)}>{t("close.action")}</Button>
        : <Button variant="contained" onClick={() => manage.closing.reopen(course)}>{t("close.reopen")}</Button>}
      {manage.canDelete && <Button variant="outlined" color="error" onClick={manage.askDelete}>{t("delete")}</Button>}
    </>
  );
};

const SectionTitle = ({ children }) => (
  <Typography variant="h6" component="h2" fontWeight={800} fontSize={22}>{children}</Typography>
);

const CourseTrackPage = () => {
  "use no memo"; // reads i18next outside useTranslation's t while rendering: compiled, it would keep the old language
  const { t } = useTranslation("courses");
  const c = useCourseTrackPageController();
  const { manages, manage } = c;
  const drag = useDragReorder({
    ids: c.lessons.map((l) => l.id),
    onReorder: c.reorder,
    disabled: !manages,
    mime: LESSON_DRAG_MIME,
  });

  if (c.status === "loading") {
    return <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}><CircularProgress /></Box>;
  }

  return (
    <Box>
      <BackLink onClick={c.goToMyCourses} sx={{ mb: 3 }}>
        {t("track.myCourses")}
      </BackLink>

      {c.status === "failed" ? (
        <Alert severity={c.failure === "forbidden" ? "info" : "error"}>
          {t(`track.${c.failure}`)}
        </Alert>
      ) : (
        <>
          <PageHeader
            title={courseName(t, c.course.title)}
            subtitle={c.course.lecturer_name || (manages ? t("noLecturer") : undefined)}
            actions={manages && manage.course && <ManageActions course={manage.course} manage={manage} />}
          />
          {c.course.description && <Typography dir="auto" sx={{ mb: 3, mt: -2, color: "text.secondary" }}>{c.course.description}</Typography>}

          {c.course.is_active === false && <Alert severity="info" sx={{ mb: 3 }}>{t("track.closed")}</Alert>}

          {manage.steps && <FirstSteps steps={manage.steps} />}

          {c.summary.total > 0 && (
            <Paper sx={{ p: 3, mb: 3, borderRadius: `${RADIUS.card}px` }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
                <Box sx={{ flex: 1, minWidth: 220 }}>
                  <Typography fontWeight={700} data-testid="track-progress">{progressText(c.summary)}</Typography>
                  <LinearProgress
                    variant="determinate"
                    value={progressPercent(c.summary)}
                    aria-label={t("track.progress")}
                    sx={{ mt: 1, height: 8, borderRadius: 4 }}
                  />
                </Box>
                {c.next && (
                  <Button variant="contained" endIcon={<PlayArrowRoundedIcon />} onClick={() => c.openLesson(c.next.id)}>
                    {t(c.summary.completed > 0 || c.next.last_position_seconds > 0 ? "track.continue" : "track.start", { title: c.next.title })}
                  </Button>
                )}
              </Box>
            </Paper>
          )}

          {manages && (
            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, flexWrap: "wrap", mb: 1.5 }}>
              <SectionTitle>{t("track.lessons")}</SectionTitle>
              {/* While the first steps above offer it, not a second time. */}
              {manage.canAddLesson && (c.lessons.length > 0 || !manage.steps) && (
                <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                  <Button size="small" variant="outlined" onClick={manage.chooseLessons}>{t("addLessons.open")}</Button>
                  <Button size="small" variant="contained" startIcon={<AddIcon />} onClick={manage.addLesson}>{t("track.addLesson")}</Button>
                </Box>
              )}
            </Box>
          )}
          {manages && c.lessons.length > 1 && (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              {t("track.arrangeHint")}
            </Typography>
          )}

          {c.lessons.length === 0 ? (
            <Typography color="text.secondary">{t("track.empty")}</Typography>
          ) : (
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
              {c.lessons.map((lesson, i) => (
                <LessonRow key={lesson.id} lesson={lesson} index={i + 1} canArrange={manages} drag={drag} onOpen={c.openLesson} onRemove={manages ? manage.askRemoveLesson : undefined} />
              ))}
            </Box>
          )}

          {manages && (
            <Paper component="section" id={STUDENTS_ID} sx={{ p: 3, mt: 4, borderRadius: `${RADIUS.card}px`, scrollMarginTop: 96 }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
                <SectionTitle>{t("track.students")}</SectionTitle>
                {manage.hasStudents && <StatusBadge tone="indigo">{manage.course.student_count}</StatusBadge>}
              </Box>
              {manage.loading && <CircularProgress size={24} />}
              {manage.failed && <LoadFailed message={t("track.studentsFailed")} onRetry={manage.retry} />}
              {manage.course && (
                <>
                  {manage.showJoinCode && <JoinCodePanel course={manage.course} />}
                  <CourseStudents course={manage.course} />
                </>
              )}
            </Paper>
          )}

          {/* PRD CRS-4. Read again when a lesson or a student came or went. */}
          {manages && (
            <CourseReport
              key={`${c.lessons.length}-${manage.course?.student_count ?? ""}`}
              courseId={c.course.id}
              courseTitle={c.course.title}
            />
          )}

          {manages && <UploadMedia open={manage.uploadOpen} courseId={c.course.id} onUploaded={c.reload} />}
          {manages && manage.choosingLessons && (
            <AddLessonsDialog courseId={c.course.id} onAdded={manage.lessonsAdded} onClose={manage.closeChooseLessons} />
          )}
          {manages && manage.course && manage.deleting && (
            <DeleteCourseDialog
              course={manage.course}
              isAdmin={manage.isAdmin}
              onClose={manage.cancelDelete}
              onDelete={manage.confirmDelete}
              onCloseCourse={async () => {
                await manage.closing.close(manage.course);
                manage.cancelDelete();
              }}
            />
          )}
          {manages && manage.course && manage.edit.open && (
            <CourseFormDialog
              open
              onClose={manage.edit.onClose}
              onSubmit={manage.edit.onSubmit}
              lecturers={manage.edit.lecturers}
              canAssignLecturer={manage.edit.canAssignLecturer}
              initial={manage.course}
            />
          )}
          {manage.closing.target !== null && (
            <CloseCourseDialog course={c.course} onClose={manage.closing.cancel} onConfirm={() => manage.closing.close(c.course)} />
          )}
          {manage.announcing && manage.course && <AnnouncementDialog course={manage.course} onClose={manage.closeAnnounce} />}
          {manage.requestsOpen && <JoinRequestsDialog course={manage.course} onClose={manage.closeRequests} />}
          <ConfirmingDeletionDialog
            open={Boolean(manage.removing)}
            onClose={manage.cancelRemoveLesson}
            onConfirm={manage.removeLesson}
            title={t("removeLesson.title")}
            confirmLabel={t("removeLesson.confirm")}
            message={manage.removing && (
              <Trans t={t} i18nKey="removeLesson.question" values={{ title: manage.removing.title }} components={{ strong: <strong /> }} />
            )}
          />
        </>
      )}
    </Box>
  );
};

export default CourseTrackPage;
