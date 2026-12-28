import ConfirmingDeletionDialog from "../../../features/ConfirmingDeletionDialog/ConfirmingDeletionDialog";
import { useTranslation, Trans } from "react-i18next";

// "לסגור את הקורס?" (PRD ROST-15) — what stays open and what stops.
const CloseCourseDialog = ({ course, onClose, onConfirm }) => {
  const { t } = useTranslation("courses");
  return (
    <ConfirmingDeletionDialog
      open
      onClose={onClose}
      onConfirm={onConfirm}
      title={t("close.action")}
      confirmLabel={t("close.action")}
      message={<Trans t={t} i18nKey="close.question" values={{ course: course.title }} components={{ strong: <strong /> }} />}
    />
  );
};

export default CloseCourseDialog;
