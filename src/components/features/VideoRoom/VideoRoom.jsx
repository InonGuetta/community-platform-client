import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Alert from "@mui/material/Alert";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Badge from "@mui/material/Badge";
import MicIcon from "@mui/icons-material/Mic";
import MicOffIcon from "@mui/icons-material/MicOff";
import VideocamIcon from "@mui/icons-material/Videocam";
import VideocamOffIcon from "@mui/icons-material/VideocamOff";
import ScreenShareIcon from "@mui/icons-material/ScreenShare";
import StopScreenShareIcon from "@mui/icons-material/StopScreenShare";
import ChatIcon from "@mui/icons-material/Chat";
import PeopleIcon from "@mui/icons-material/People";
import ParticipantGrid from "./ParticipantGrid";
import ChatPanel from "./ChatPanel";
import LectureStage from "./LectureStage";
import PeoplePanel from "./PeoplePanel";
import { HandsBar, TurnControls } from "./LectureControls";
import { useVideoRoom } from "./useVideoRoom";
import { RecordButton, RecordingIndicator, ConsentDialog } from "./RecordingControls";
import { useTranslation } from "react-i18next";
import { ROOM } from "../../../theme/tokens";

// Presentation only — every piece of signalling lives in useVideoRoom, and the
// peer bookkeeping under it in peerMesh, where it can be tested without a
// browser or a camera.
const controlSx = (active) => ({
  color: active ? ROOM.ink : ROOM.danger,
  bgcolor: active ? ROOM.fill : ROOM.dangerSoft,
  "&:hover": { bgcolor: active ? ROOM.fillHover : ROOM.dangerSoftHover },
});

// `lecture`: only the host is seen and heard, and the others raise a hand to
// speak (PRD LIVE-9). Whoever came to listen has nothing to turn on or share.
const VideoRoom = ({ roomToken, isHost, onEnd, sessionId = null, lecture = false }) => {
  const { t } = useTranslation("sessions");
  const {
    streams, connected, mediaError, roomError, networkWeak, serverLost, endSession, leave,
    micOn, cameraOn, hasMic, hasCamera, sharing, toggleMic, toggleCamera, shareScreen,
    messages, sendMessage,
    recording, mySocketId, recorderStatus, pendingParts, recordNotice,
    startRecording, stopRecording, answerRecording, dismissRecordNotice,
    listening, stage, people, place, turn, giveFloor,
    user,
  } = useVideoRoom({ roomToken, onEnd, sessionId, lecture, isHost });

  const [panel, setPanel] = useState(null); // "chat" | "people", one at a time
  // Set when the chat opens and when it closes, so the badge counts what
  // arrived while it was shut rather than the whole conversation.
  const [seenCount, setSeenCount] = useState(0);
  const unread = panel === "chat" ? 0 : Math.max(0, messages.length - seenCount);

  const togglePanel = (name) => {
    if (name === "chat" || panel === "chat") setSeenCount(messages.length);
    setPanel(panel === name ? null : name);
  };

  const nameOf = (id) => people.find((person) => person.id === id)?.name || t("chat.participant");

  // Ending a session is the host's right, not the lecturer role's: the server
  // ends a session only for its own host (the "AND host_id=$2" in the UPDATE),
  // so a lecturer visiting someone else's room used to get a "סיום מפגש" button
  // that answered 403. They get "עזיבה" instead, which is what they can do.
  const canEndSession = Boolean(isHost);
  // Always counts the local participant, who has no tile when their camera was
  // refused — the old count read "0 משתתפים" to someone who was plainly in the room.
  // In a lecture most of them have no stream here, and the server says who came.
  const participantCount = lecture ? Math.max(1, people.length) : streams.filter((s) => s.id !== "local").length + 1;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", bgcolor: ROOM.stage }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", p: 1, bgcolor: ROOM.bar }}>
        {/* The room token is no longer shown. It is a credential the server hands
            out to enter this room, not a name for it — printing it put it on
            every screenshot of a session. */}
        <Box sx={{ display: "flex", gap: 1.5, alignItems: "center", flexWrap: "wrap", minWidth: 0 }}>
          <Typography variant="body2" sx={{ color: ROOM.mute }}>
            {connected ? t("room.participants", { count: participantCount }) : t("room.connecting")}
          </Typography>
          <RecordingIndicator recording={recording} mySocketId={mySocketId} onAnswer={answerRecording} />
        </Box>

        <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
          {/* Recording is the host's (PRD REC-1): the server takes parts only
              from the session's host, and the mix is made in this browser. */}
          {canEndSession && sessionId && (
            <RecordButton
              recorderStatus={recorderStatus}
              pendingParts={pendingParts}
              onStart={startRecording}
              onStop={stopRecording}
              disabled={!connected}
            />
          )}
          {canEndSession ? (
            <Button size="small" variant="contained" color="error" onClick={endSession}>{t("room.end")}</Button>
          ) : (
            <Button size="small" variant="outlined" color="warning" onClick={leave}>{t("room.leave")}</Button>
          )}
        </Box>
      </Box>

      {roomError && (
        <Box sx={{ p: 2, textAlign: "center" }}>
          <Typography color="error.main" fontWeight={600}>{roomError}</Typography>
          <Button size="small" variant="outlined" onClick={leave} sx={{ mt: 1 }}>
            {t("room.back")}
          </Button>
        </Box>
      )}

      {mediaError && <Alert severity="warning" sx={{ m: 1 }}>{mediaError}</Alert>}
      {serverLost
        ? <Alert severity="warning" sx={{ m: 1 }}>{t("room.serverLost")}</Alert>
        : networkWeak && <Alert severity="info" sx={{ m: 1 }}>{t("room.weakNetwork")}</Alert>}
      {recordNotice && (
        <Alert
          severity={recordNotice.severity}
          onClose={dismissRecordNotice}
          sx={{ m: 1 }}
          action={recordNotice.mediaId ? (
            // A new tab: leaving this page would leave the session.
            <Button color="inherit" size="small" href={`/media/${recordNotice.mediaId}`} target="_blank" rel="noopener">
              {t("room.toLesson")}
            </Button>
          ) : undefined}
        >
          {recordNotice.text}
        </Alert>
      )}
      <ConsentDialog recording={recording} mySocketId={mySocketId} onAnswer={answerRecording} />
      {lecture && canEndSession && <HandsBar stage={stage} nameOf={nameOf} onFloor={giveFloor} />}

      {/* The grid and the chat sit side by side rather than the chat floating
          over the video: in a study session the text IS content, and covering a
          shared page with it is the one thing it must not do. */}
      <Box sx={{ flex: 1, display: "flex", minHeight: 0 }}>
        {/* On a phone the panel takes the whole width: nothing of the stage may
            stay beside it, its own padding included, or both leave the screen. */}
        <Box sx={{ flex: 1, p: { xs: panel ? 0 : 1, sm: 1 }, minWidth: 0, overflow: "hidden" }}>
          {lecture ? (
            <LectureStage
              stage={stage}
              streams={streams}
              me={mySocketId}
              nameOf={nameOf}
              onEndTurn={canEndSession ? (id) => giveFloor(id, false) : undefined}
            />
          ) : <ParticipantGrid streams={streams} />}
        </Box>
        {panel && (
          <Box sx={{ width: { xs: "100%", sm: 320 }, flexShrink: 0, borderInlineStart: "1px solid", borderColor: ROOM.line }}>
            {panel === "chat" ? <ChatPanel messages={messages} onSend={sendMessage} myUserId={user?.id} /> : (
              <PeoplePanel
                people={people}
                stage={stage}
                me={mySocketId}
                unreachable={streams.filter((s) => s.reconnecting).map((s) => s.id)}
                onFloor={canEndSession ? giveFloor : undefined}
              />
            )}
          </Box>
        )}
      </Box>

      {/* Controls at the bottom, where every other video tool in the world puts
          them. Disabled rather than hidden when there is no local media: the
          buttons explain why the room is quiet, which their absence would not. */}
      <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", flexWrap: "wrap", gap: 1, p: 1, bgcolor: ROOM.bar }}>
        {listening && <TurnControls place={place} turn={turn} hasMic={hasMic} connected={connected} />}

        {/* Disabled on the DEVICE, and never on the connection: while the socket
            is reconnecting the others may still hear us, so muting must work.
            A user who joined without a microphone — refused, missing, or busy;
            all supported paths, see mediaErrors.js — was shown a live-looking,
            enabled mic button that did nothing when pressed. The icon went on
            claiming they were transmitting. The button now says what is true,
            and the tooltip says why. (Someone listening to a lecture has one
            only while they are speaking.) */}
        {(!listening || hasMic) && (
          <Tooltip title={!hasMic ? t("room.noMic") : micOn ? t("room.mute") : t("room.unmute")}>
            <span>
              <IconButton
                onClick={toggleMic}
                disabled={!hasMic}
                sx={controlSx(hasMic && micOn)}
                aria-label={!hasMic ? t("room.noMic") : micOn ? t("room.mute") : t("room.unmute")}
              >
                {hasMic && micOn ? <MicIcon /> : <MicOffIcon />}
              </IconButton>
            </span>
          </Tooltip>
        )}

        {!listening && (
          <Tooltip title={!hasCamera ? t("room.noCamera") : cameraOn ? t("room.cameraOff") : t("room.cameraOn")}>
            <span>
              <IconButton
                onClick={toggleCamera}
                disabled={!hasCamera}
                sx={controlSx(hasCamera && cameraOn)}
                aria-label={!hasCamera ? t("room.noCamera") : cameraOn ? t("room.cameraOff") : t("room.cameraOn")}
              >
                {hasCamera && cameraOn ? <VideocamIcon /> : <VideocamOffIcon />}
              </IconButton>
            </span>
          </Tooltip>
        )}

        {/* The one control this platform needs more than the camera: reading a
            page together is what a chavruta does. */}
        {!listening && (
          <Tooltip title={sharing ? t("room.stopShare") : t("room.share")}>
            <span>
              <IconButton onClick={shareScreen} disabled={!connected} sx={controlSx(!sharing)} aria-label={sharing ? t("room.stopShare") : t("room.share")}>
                {sharing ? <StopScreenShareIcon /> : <ScreenShareIcon />}
              </IconButton>
            </span>
          </Tooltip>
        )}

        {lecture && (
          <Tooltip title={t("lecture.people")}>
            <IconButton onClick={() => togglePanel("people")} sx={controlSx(panel !== "people")} aria-label={t("lecture.people")}>
              <Badge badgeContent={stage.hands.length} color="error">
                <PeopleIcon />
              </Badge>
            </IconButton>
          </Tooltip>
        )}

        <Tooltip title={t("room.chat")}>
          <IconButton onClick={() => togglePanel("chat")} sx={controlSx(panel !== "chat")} aria-label={t("room.chat")}>
            <Badge badgeContent={unread} color="error">
              <ChatIcon />
            </Badge>
          </IconButton>
        </Tooltip>
      </Box>
    </Box>
  );
};

export default VideoRoom;
