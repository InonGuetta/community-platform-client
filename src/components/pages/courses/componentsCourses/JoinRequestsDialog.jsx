import Dialog from "@mui/material/Dialog";
import DialogTitle from "../../../features/Dialogs/DialogTitle";
import DialogContent from "../../../features/Dialogs/DialogContent";
import JoinCodePanel from "./JoinCodePanel";

// Who waits to join a course, answered without leaving "הקורסים שלי": the same
// panel the management screen shows inside an open course.
const JoinRequestsDialog = ({ course, onClose }) => (
  <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
    <DialogTitle onClose={onClose}><bdi>{course.title}</bdi></DialogTitle>
    <DialogContent>
      <JoinCodePanel course={course} />
    </DialogContent>
  </Dialog>
);

export default JoinRequestsDialog;
