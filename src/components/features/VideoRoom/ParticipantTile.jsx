import { useEffect, useRef } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import PersonIcon from "@mui/icons-material/Person";
import { useTranslation } from "react-i18next";
import { ROOM, WHITE } from "../../../theme/tokens";

// One person in the room.
//
// Their media arrives in one of two forms: a stream (a mesh, and our own
// preview), or tracks of the media server's library, which have to be attached
// through it — that is how it knows how large the tile is, and so what to send.
//
// Set in effects, never on every render: giving a <video> the stream it already
// has restarts it, and the room re-renders on every chat message.
const ParticipantTile = ({ peer }) => {
  const { t } = useTranslation("sessions");
  const { id, stream, audioTrack, videoTrack, label, screen, videoOff, videoPaused, reconnecting } = peer;
  const video = useRef(null);
  const throughServer = audioTrack !== undefined || videoTrack !== undefined;

  useEffect(() => {
    if (throughServer || !video.current) return;
    video.current.srcObject = stream ?? null;
  }, [stream, throughServer]);

  useEffect(() => {
    const element = video.current;
    if (!element || !audioTrack) return undefined;
    audioTrack.attach(element);
    return () => { audioTrack.detach(element); };
  }, [audioTrack]);

  useEffect(() => {
    const element = video.current;
    if (!element || !videoTrack) return undefined;
    videoTrack.attach(element);
    return () => { videoTrack.detach(element); };
  }, [videoTrack]);

  const status = reconnecting ? t("room.reconnecting") : videoPaused ? t("room.videoPaused") : null;

  return (
    <Box sx={{
      position: "relative", bgcolor: ROOM.bar, borderRadius: 1, overflow: "hidden", minHeight: 0,
      // Something to read together takes the width of the room, and comes first.
      ...(screen && { gridColumn: "1 / -1", gridRow: "span 3", order: -1 }),
    }}>
      <video
        autoPlay
        playsInline
        muted={id === "local"}
        ref={video}
        // A shared page is shown whole; a face may be cropped to its tile.
        style={{ width: "100%", height: "100%", objectFit: screen ? "contain" : "cover" }}
      />
      {/* Over the video, not instead of it: the element also plays the voice. */}
      {(videoOff || status) && (
        <Box sx={{
          position: "absolute", inset: 0, bgcolor: ROOM.bar, color: ROOM.mute,
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 0.5,
        }}>
          <PersonIcon sx={{ fontSize: 56 }} />
          {status && <Typography variant="caption">{status}</Typography>}
        </Box>
      )}
      <Typography dir="auto" sx={{ position: "absolute", bottom: 8, insetInlineEnd: 8, color: WHITE, fontSize: 12, bgcolor: ROOM.label, px: 1, borderRadius: 0.5 }}>
        {label || t("chat.participant")}
      </Typography>
    </Box>
  );
};

export default ParticipantTile;
