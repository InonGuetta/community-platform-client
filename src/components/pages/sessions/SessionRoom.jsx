import Box from "@mui/material/Box";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import VideoRoom from "../../features/VideoRoom/VideoRoom";
import { useSessionRoomController } from "./useSessionRoomController";
import { useTranslation } from "react-i18next";
import { viewportBelowHeader } from "../../layout/shellGeometry";
import { sessionTypes } from "../../../utilities/constant";

// The room, reached by session ID rather than by room token.
//
// The token used to be the URL. It travelled on every row of the public sessions
// list, which meant the string ARCHITECTURE.md calls "the capability" was handed
// to everyone who could see the list — and stayed in their history afterwards.
// Now the page asks the server to let it in, and the server answers with a token
// only if it agrees. The rule has not changed (any signed-in user may enter a
// live session); what changed is that a rule now decides it.
//
// The token lives in component state and nowhere else. Not in Redux: it is a
// credential with the lifetime of one room, and the store is inspectable,
// serialised into devtools and kept for the life of the tab. Leaving this page
// drops it.

const SessionRoom = () => {
  const { t } = useTranslation("sessions");
  const {
    entry,
    handleEnd,
    isHost,
    backToSessions,
  } = useSessionRoomController();

  if (entry.status === "joining") {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (entry.status === "refused") {
    return (
      <Box sx={{ maxWidth: 520, mx: "auto" }}>
        <Alert
          severity="info"
          action={<Button color="inherit" size="small" onClick={backToSessions}>{t("backToSessions")}</Button>}
        >
          {entry.error}
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ height: viewportBelowHeader, display: "flex", flexDirection: "column" }}>
      {/* userId is not passed: the server takes the identity from the signed
          token rather than from anything the client claims. */}
      <VideoRoom
        roomToken={entry.roomToken}
        sessionId={entry.session?.id ?? null}
        isHost={isHost}
        lecture={entry.session?.session_type === sessionTypes.webinar}
        onEnd={handleEnd}
      />
    </Box>
  );
};

export default SessionRoom;
