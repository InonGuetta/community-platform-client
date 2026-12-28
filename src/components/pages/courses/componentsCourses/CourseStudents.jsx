import CourseRoster from "./CourseRoster";
import ConfirmingDeletionDialog from "../../../features/ConfirmingDeletionDialog/ConfirmingDeletionDialog";
import { useCourseStudents } from "./useCourseStudents";
import { useTranslation, Trans } from "react-i18next";

// The roster of a course the reader manages, with everything that can be done to
// it — on the course's own page and in the list of courses alike. Mounted only
// for such a course: the server refuses anybody else's roster.
const CourseStudents = ({ course, onChange }) => {
  const { t } = useTranslation("courses");
  const s = useCourseStudents(course, onChange);
  return (
    <>
      <CourseRoster courseId={course.id} canEnroll onEnroll={s.enroll} onUnenroll={s.askRemove} onExport={s.exportRoster} />
      <ConfirmingDeletionDialog
        open={Boolean(s.removing)}
        onClose={s.cancelRemove}
        onConfirm={s.confirmRemove}
        title={t("unenroll.title")}
        confirmLabel={t("unenroll.confirm")}
        message={
          s.removing && (
            <Trans
              t={t}
              i18nKey="unenroll.question"
              values={{ student: s.removing.display_name || s.removing.email, course: course.title }}
              components={{ strong: <strong /> }}
            />
          )
        }
      />
    </>
  );
};

export default CourseStudents;
