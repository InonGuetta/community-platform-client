import { useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import MicIcon from "@mui/icons-material/Mic";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import { useTranslation } from "react-i18next";
import ParticipantGrid from "./ParticipantGrid";
import { useMediaElement } from "./useMediaElement";
import { RADIUS, ROOM } from "../../../theme/tokens";

// What everyone looks at in a lecture (PRD LIVE-9): the lecturer, or the page
// the lecturer shares, and under it whoever has the floor. Nobody else has a
// tile, however many came.

// Most connections are made within two seconds. One still missing after this
// long is worth a word about why, rather than "connecting" for ever.
const PATIENCE_MS = 20_000;

const useLate = (waiting) => {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setTimeout(() => setLate(true), PATIENCE_MS);
    return () => {
      clearTimeout(timer);
      setLate(false);
    };
  }, [waiting]);
  return late;
};

const isReached = ({ id, connected, reconnecting }) => id === "local" || (connected && !reconnecting);

// Played wherever it arrives: from the media server, at everyone; with none, at
// the lecturer, whose browser passes it on — and can only while it is playing
// here (voiceRelay.js).
const Voice = ({ peer }) => {
  const { element } = useMediaElement({ stream: peer.stream, audioTrack: peer.audioTrack });
  return <audio ref={element} autoPlay />;
};

const SpeakersStrip = ({ speakers, streams, nameOf, onEndTurn }) => {
  const { t } = useTranslation("sessions");
  return (
    <Box component="ul" aria-label={t("lecture.hasFloor")} sx={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 1, m: 0, p: 0, pt: 1, listStyle: "none" }}>
      {speakers.map(({ socketId }) => {
        const peer = streams.find((s) => s.id === socketId);
        return (
          <Box
            component="li"
            key={socketId}
            sx={{
              display: "flex", alignItems: "center", gap: 0.75, minHeight: 36, minWidth: 0, px: 1.5,
              bgcolor: ROOM.fill, color: ROOM.ink, borderRadius: `${RADIUS.pill}px`,
            }}
          >
            <MicIcon fontSize="small" sx={{ color: ROOM.mute }} />
            <Typography variant="body2" dir="auto" noWrap>{nameOf(socketId)}</Typography>
            {onEndTurn && (
              <Button size="small" color="inherit" sx={{ color: ROOM.ink2, flexShrink: 0 }} onClick={() => onEndTurn(socketId)}>
                {t("lecture.endTurn")}
              </Button>
            )}
            {(peer?.stream || peer?.audioTrack) && <Voice peer={peer} />}
          </Box>
        );
      })}
    </Box>
  );
};

/**
 * @param {object} props
 * @param {typeof import("./lecture").NO_STAGE} props.stage
 * @param {any[]} props.streams   as useVideoRoom has them; "local" is the lecturer's own
 * @param {string | null} props.me  our socket id
 * @param {(id: string) => string} props.nameOf
 * @param {(id: string) => void} [props.onEndTurn]  only the lecturer's to offer
 */
const LectureStage = ({ stage, streams, me, nameOf, onEndTurn }) => {
  const { t } = useTranslation("sessions");
  // The same lecturer may be here from two devices.
  const tiles = [
    ...streams.filter((s) => s.id === "local"),
    ...stage.hosts.filter((id) => id !== me).map((id) => streams.find((s) => s.id === id) ?? { id, label: nameOf(id) }),
  ];
  const late = useLate(tiles.length > 0 && !tiles.some(isReached));

  return (
    <Box sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
      {late && <Alert severity="warning" sx={{ mb: 1 }}>{t("lecture.cannotReach")}</Alert>}
      <Box sx={{ flex: 1, minHeight: 0 }}>
        {tiles.length > 0 ? <ParticipantGrid streams={tiles} whole /> : (
          <Box sx={{
            height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
            gap: 1, textAlign: "center", color: ROOM.mute,
          }}>
            <SchoolOutlinedIcon sx={{ fontSize: 56 }} />
            <Typography sx={{ color: ROOM.ink, fontWeight: 600 }}>{t("lecture.waiting")}</Typography>
            <Typography variant="body2">{t("lecture.waitingText")}</Typography>
          </Box>
        )}
      </Box>
      {stage.speakers.length > 0 && (
        <SpeakersStrip speakers={stage.speakers} streams={streams} nameOf={nameOf} onEndTurn={onEndTurn} />
      )}
    </Box>
  );
};

export default LectureStage;
