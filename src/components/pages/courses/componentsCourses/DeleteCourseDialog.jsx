import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import Typography from "@mui/material/Typography";
import DialogTitle from "../../../features/Dialogs/DialogTitle";
import DialogContent from "../../../features/Dialogs/DialogContent";
import ConfirmingDeletionDialog from "../../../features/ConfirmingDeletionDialog/ConfirmingDeletionDialog";
import { useTranslation, Trans } from "react-i18next";

// Deleting a course (PRD ROST-15). An empty one — opened by mistake — is the
// ordinary question. One in use says what is in it and what happens to that,
// and offers closing it instead; a lecturer is offered only that, since the
// server lets nobody but an admin delete a course people study in.
const DeleteCourseDialog = ({ course, isAdmin, onClose, onDelete, onCloseCourse }) => {
  const { t } = useTranslation(["courses", "common"]);
  const students = Number(course.student_count) || 0;
  const lessons = Number(course.media_count) || 0;

  if (students === 0 && lessons === 0) {
    return <ConfirmingDeletionDialog open onClose={onClose} onConfirm={onDelete} itemName={course.title} type="course" />;
  }
  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle onClose={onClose}>{t("deleteCourse.title")}</DialogTitle>
      <DialogContent>
        <Typography>
          <Trans t={t} i18nKey="deleteCourse.has" values={{ course: course.title }} components={{ strong: <strong /> }} />
        </Typography>
        <Typography component="ul" sx={{ my: 1, paddingInlineStart: 3 }}>
          {students > 0 && <li>{t("students", { count: students })}</li>}
          {lessons > 0 && <li>{t("lessons", { count: lessons })}</li>}
        </Typography>
        <Typography>{isAdmin ? t("deleteCourse.effect") : t("deleteCourse.adminOnly")}</Typography>
        {course.is_active && <Typography sx={{ mt: 1.5 }}>{t("deleteCourse.closeInstead")}</Typography>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} variant="outlined">{t("common:actions.cancel")}</Button>
        {isAdmin && <Button onClick={onDelete} variant="contained" color="error">{t("common:actions.delete")}</Button>}
        {course.is_active && <Button onClick={onCloseCourse} variant="contained">{t("close.action")}</Button>}
      </DialogActions>
    </Dialog>
  );
};

export default DeleteCourseDialog;
