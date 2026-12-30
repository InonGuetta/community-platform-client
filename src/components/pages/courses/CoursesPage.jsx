import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Accordion from "@mui/material/Accordion";
import AccordionSummary from "@mui/material/AccordionSummary";
import AccordionDetails from "@mui/material/AccordionDetails";
import IconButton from "@mui/material/IconButton";
import CircularProgress from "@mui/material/CircularProgress";
import Tooltip from "@mui/material/Tooltip";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import CourseFormDialog from "./componentsCourses/CourseFormDialog";
import DeleteCourseDialog from "./componentsCourses/DeleteCourseDialog";
import LoadFailed from "./componentsCourses/LoadFailed";
import CloseCourseDialog from "./componentsCourses/CloseCourseDialog";
import CourseStudents from "./componentsCourses/CourseStudents";
import JoinCodePanel from "./componentsCourses/JoinCodePanel";
import { Link as RouterLink } from "react-router-dom";
import { trackPath } from "../../../utilities/courseTrack";
import { courseName } from "../../../utilities/courseName";
import PageHeader from "../../features/PageHeader/PageHeader";
import EmptyState from "../../features/EmptyState/EmptyState";
import StatusBadge from "../../features/StatusBadge/StatusBadge";
import SegmentedControl from "../../features/SegmentedControl/SegmentedControl";
import { DOCK, RADIUS } from "../../../theme/tokens";
import SearchBar from "../../features/SearchBar/SearchBar";
import useCoursesPageController from "./useCoursesPageController";
import { statuses } from "../../../utilities/constant";
import { oldRequestDays } from "../../../utilities/courseTrouble";
import { useTranslation } from "react-i18next";

// Every course on the site, for an admin (PRD ROST): finding one, editing,
// closing and deleting it, and its roster. A lecturer has their own courses on
// "הקורסים שלי" (MyCoursesPage), and runs each from its page.
const CoursesPage = () => {
  const { t } = useTranslation("courses");
  const {
    courses, totalCourses, status,
    setSearch, show, setShow,
    createOpen, setCreateOpen, createInitial, lecturerOptions,
    editCourse, setEditCourse,
    failed, retry,
    deleteTarget, askDelete, cancelDelete,
    closeTarget, closing,
    rosterCourseId, setRosterCourseId,
    handleCreate, handleUpdate, handleDeleteConfirm,
  } = useCoursesPageController();

  if (status === statuses.loading && totalCourses === 0) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <PageHeader
        title={t("title")}
        actions={
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreateOpen(true)}>
            {t("newCourse")}
          </Button>
        }
      />


      {/* One course needs no finding. */}
      {totalCourses > 1 && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap", mb: 3 }}>
          <SearchBar onSearch={setSearch} placeholder={t("find.search")} sx={{ flex: { xs: "1 1 100%", md: "0 1 320px" } }} />
          <SegmentedControl
            value={show}
            onChange={setShow}
            label={t("find.show")}
            options={["all", "open", "closed", "waiting"].map((value) => ({ value, label: t(`find.${value}`) }))}
          />
        </Box>
      )}

      {failed ? (
        <LoadFailed message={t("loadFailed")} onRetry={retry} />
      ) : totalCourses === 0 ? (
        <EmptyState
          icon={SchoolOutlinedIcon}
          title={t("noneDefined")}
          action={{ label: t("newCourse"), onClick: () => setCreateOpen(true) }}
        />
      ) : courses.length === 0 ? (
        <Typography color="text.secondary">{t("find.none")}</Typography>
      ) : (
        courses.map((course) => (
          <Accordion
            key={course.id}
            expanded={rosterCourseId === course.id}
            onChange={(_, open) => setRosterCourseId(open ? course.id : null)}
            disableGutters
            // The heading MUI puts around the first child would take in the
            // buttons beside it; the course's name has one of its own instead.
            slots={{ heading: "div" }}
            sx={{
              mb: 2,
              borderRadius: `${RADIUS.card}px !important`,
              "&::before": { display: "none" },
              overflow: "hidden",
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center" }}>
              <Box component="h2" sx={{ flex: 1, minWidth: 0, m: 0, font: "inherit" }}>
                <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ px: { xs: 2, sm: 3 }, py: 1 }}>
                  <Box
                    aria-hidden
                    sx={{
                      width: 48, height: 48, flexShrink: 0, display: "grid", placeItems: "center",
                      borderRadius: `${RADIUS.menu}px`, background: DOCK.gradient.myCourses, color: "common.white",
                      marginInlineEnd: 2,
                    }}
                  >
                    <SchoolOutlinedIcon />
                  </Box>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexGrow: 1, flexWrap: "wrap" }}>
                    <Typography fontWeight={800} fontSize={18} sx={{ marginInlineEnd: 1 }}><bdi>{courseName(t, course.title)}</bdi></Typography>
                    {!course.is_active && <StatusBadge tone="neutral">{t("closed")}</StatusBadge>}
                    <StatusBadge tone="neutral">{course.lecturer_name || t("noLecturer")}</StatusBadge>
                    <StatusBadge tone="indigo">{t("students", { count: Number(course.student_count) || 0 })}</StatusBadge>
                    <StatusBadge tone="success">{t("lessons", { count: Number(course.media_count) || 0 })}</StatusBadge>
                    {/* PRD ROST-9 */}
                    {course.pending_join_count > 0 && (
                      <StatusBadge tone="warning">{t("joinRequests", { count: course.pending_join_count })}</StatusBadge>
                    )}
                    {oldRequestDays(course) > 0 && (
                      <StatusBadge tone="error">{t("find.oldRequest", { count: oldRequestDays(course) })}</StatusBadge>
                    )}
                  </Box>
                </AccordionSummary>
              </Box>
              {/* Beside the header, not in it: the header is itself a button,
                  and a button inside one is reachable by neither a keyboard
                  nor a screen reader. */}
              <Box sx={{ display: "flex", gap: 0.5, flexShrink: 0, paddingInlineEnd: { xs: 1, sm: 2 } }}>
                  <Tooltip title={t("edit")}>
                    <IconButton size="small" onClick={() => setEditCourse(course)}>
                      <EditIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title={t("delete")}>
                    <IconButton size="small" sx={{ "&:hover": { color: "surface.danger" } }} onClick={() => askDelete(course)}>
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
              </Box>
            </Box>

            <AccordionDetails sx={{ px: 3, pb: 3 }}>
              {/* The course as students follow it, where its lecturer also sets
                  the order of its lessons (PRD CRS-1). A banner on the soft
                  accent, as the mockup draws it. */}
              <Box
                sx={{
                  display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, flexWrap: "wrap",
                  p: 2, mb: 2, borderRadius: `${RADIUS.menu}px`, bgcolor: "surface.accentSoft",
                }}
              >
                {course.description ? (
                  <Typography variant="body2" color="text.secondary" dir="auto" sx={{ flex: 1, minWidth: 200 }}>
                    {course.description}
                  </Typography>
                ) : <Box sx={{ flex: 1 }} />}
                {course.is_active
                  ? <Button size="small" variant="outlined" onClick={() => closing.ask(course)}>{t("close.action")}</Button>
                  : <Button size="small" variant="outlined" onClick={() => closing.reopen(course)}>{t("close.reopen")}</Button>}
                <Button component={RouterLink} to={trackPath(course.id)} size="small" variant="contained">
                  {t("page")}
                </Button>
              </Box>
              {/* Mounted only for the open course: it reads that course's queue
                  of names and addresses, which no other course needs. */}
              {rosterCourseId === course.id && (
                <>
                  <JoinCodePanel course={course} />
                  <CourseStudents course={course} />
                </>
              )}
            </AccordionDetails>
          </Accordion>
        ))
      )}

      {/* Mounted per opening, so a form cancelled or saved does not come back
          with what was typed in it. */}
      {createOpen && (
        <CourseFormDialog
          open
          onClose={() => setCreateOpen(false)}
          onSubmit={handleCreate}
          {...lecturerOptions}
          initial={createInitial}
        />
      )}
      {editCourse && (
        <CourseFormDialog
          open
          onClose={() => setEditCourse(null)}
          onSubmit={handleUpdate}
          {...lecturerOptions}
          initial={editCourse}
        />
      )}


      {deleteTarget && (
        <DeleteCourseDialog
          course={deleteTarget}
          isAdmin
          onClose={cancelDelete}
          onDelete={handleDeleteConfirm}
          onCloseCourse={() => closing.close(deleteTarget)}
        />
      )}
      {closeTarget && (
        <CloseCourseDialog course={closeTarget} onClose={closing.cancel} onConfirm={() => closing.close(closeTarget)} />
      )}
    </Box>
  );
};

export default CoursesPage;
