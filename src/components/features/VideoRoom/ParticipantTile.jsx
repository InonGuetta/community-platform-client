import { useEffect, useRef } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import PersonIcon from "@mui/icons-material/Person";
import VolumeUpIcon from "@mui/icons-material/VolumeUp";
import { useTranslation } from "react-i18next";
import { useMediaElement } from "./useMediaElement";
import { ROOM, WHITE } from "../../../theme/tokens";

const TAG_SX = { position: "absolute", insetInlineEnd: 8, color: WHITE, fontSize: 12, bgcolor: ROOM.label, px: 1, borderRadius: 0.5 };

// A page they share that comes as pictures: a canvas that goes on changing by
// itself (sharedPage.js), put in its place.
const SharedPage = ({ page, label }) => {
  const place = useRef(null);
  useEffect(() => {
    place.current.append(page);
    return () => page.remove();
  }, [page]);
  return (
    <Box
      ref={place}
      role="img"
      aria-label={label}
      sx={{ position: "absolute", inset: 0, bgcolor: ROOM.bar, "& canvas": { width: "100%", height: "100%", objectFit: "contain" } }}
    />
  );
};

// One person in the room. `whole`: never cropped, for the one everybody came to see.
const ParticipantTile = ({ peer, whole = false }) => {
  const { t } = useTranslation("sessions");
  const { id, label, screen, page, videoOff, videoPaused, reconnecting, connected } = peer;
  const { element, blocked } = useMediaElement(peer);

  const status = id !== "local" && !connected ? t("room.connecting")
    : reconnecting ? t("room.reconnecting")
      : videoPaused && !page ? t("room.videoPaused") : null;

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
        ref={element}
        // A shared page is shown whole; a face may be cropped to its tile.
        style={{ width: "100%", height: "100%", objectFit: screen || whole ? "contain" : "cover" }}
      />
      {/* Over the video, not instead of it: the element also plays the voice. */}
      {page && <SharedPage page={page} label={t("lecture.sharedPage")} />}
      {!page && (videoOff || status) && (
        <Box sx={{
          position: "absolute", inset: 0, bgcolor: ROOM.bar, color: ROOM.mute,
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 0.5,
        }}>
          <PersonIcon sx={{ fontSize: 56 }} />
          {status && <Typography variant="caption">{status}</Typography>}
        </Box>
      )}
      {/* What has arrived of a page can still be read. */}
      {page && status && <Typography sx={{ ...TAG_SX, top: 8 }}>{status}</Typography>}
      {/* The browser plays no sound before its page is touched. A press anywhere
          is enough (useMediaElement); this says that one is needed. */}
      {blocked && (
        <Box sx={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", bgcolor: ROOM.label }}>
          <Button variant="contained" size="large" startIcon={<VolumeUpIcon />}>{t("room.enableSound")}</Button>
        </Box>
      )}
      <Typography dir="auto" sx={{ ...TAG_SX, bottom: 8 }}>{label || t("chat.participant")}</Typography>
    </Box>
  );
};

export default ParticipantTile;
