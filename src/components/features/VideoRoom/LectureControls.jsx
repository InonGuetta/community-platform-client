import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import Typography from "@mui/material/Typography";
import BackHandIcon from "@mui/icons-material/BackHand";
import BackHandOutlinedIcon from "@mui/icons-material/BackHandOutlined";
import MicIcon from "@mui/icons-material/Mic";
import { useTranslation } from "react-i18next";
import DialogTitle from "../Dialogs/DialogTitle";
import DialogContent from "../Dialogs/DialogContent";
import { ROOM } from "../../../theme/tokens";

// Asking for the floor of a lecture and giving it (PRD LIVE-9). What a listener
// does about it is useSpeakingTurn's; the lecturer's side is one message.

// The lecturer's: whoever raised a hand first, and how many are behind them.
export const HandsBar = ({ stage, nameOf, onFloor }) => {
  const { t } = useTranslation("sessions");
  const [first, ...others] = stage.hands;
  if (!first) return null;
  return (
    <Alert
      severity="info"
      icon={<BackHandOutlinedIcon fontSize="inherit" />}
      // A phone has no room for the name and both answers in one line.
      sx={{ m: 1, flexWrap: "wrap", "& .MuiAlert-message": { flex: "1 1 160px" } }}
      action={(
        <>
          <Button color="inherit" size="small" disabled={stage.full} onClick={() => onFloor(first, true)}>{t("lecture.allow")}</Button>
          <Button color="inherit" size="small" onClick={() => onFloor(first, false)}>{t("lecture.notNow")}</Button>
        </>
      )}
    >
      {t("lecture.hand", { name: nameOf(first) })}
      {others.length > 0 && ` ${t("lecture.moreHands", { count: others.length })}`}
      {stage.full && <Typography variant="caption" sx={{ display: "block" }}>{t("lecture.floorFull")}</Typography>}
    </Alert>
  );
};

// The listener's: raise a hand; then, given the floor, open the microphone or
// not; then say they are done.
export const TurnControls = ({ place, turn, hasMic, connected }) => {
  const { t } = useTranslation("sessions");
  const { opening, done, raiseHand, lowerHand, startSpeaking } = turn;

  if (place === "speaker") {
    return (
      <>
        {hasMic && <Button variant="contained" onClick={lowerHand}>{t("lecture.finish")}</Button>}
        {/* It does not close by a press beside it: that would give the turn back. */}
        <Dialog open={!hasMic && !done} aria-labelledby="lecture-floor-title">
          <DialogTitle><span id="lecture-floor-title">{t("lecture.floorTitle")}</span></DialogTitle>
          <DialogContent>
            <Typography variant="body2">{t("lecture.floorText")}</Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={lowerHand}>{t("lecture.notNow")}</Button>
            {/* No autoFocus: Enter in the chat must not open a microphone. */}
            <Button variant="contained" startIcon={<MicIcon />} disabled={opening} onClick={startSpeaking}>{t("lecture.openMic")}</Button>
          </DialogActions>
        </Dialog>
      </>
    );
  }
  if (place === "waiting") {
    return (
      <Button variant="outlined" color="inherit" startIcon={<BackHandIcon />} sx={{ color: ROOM.ink }} onClick={lowerHand}>
        {t("lecture.lowerHand")}
      </Button>
    );
  }
  return (
    <Button variant="contained" startIcon={<BackHandOutlinedIcon />} disabled={!connected || opening} onClick={raiseHand}>
      {t("lecture.raiseHand")}
    </Button>
  );
};
