import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import BackHandIcon from "@mui/icons-material/BackHand";
import CloseIcon from "@mui/icons-material/Close";
import MicIcon from "@mui/icons-material/Mic";
import MicOffIcon from "@mui/icons-material/MicOff";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import { useTranslation } from "react-i18next";
import { placeOf } from "./lecture";
import { ROOM } from "../../../theme/tokens";

// Everyone in a lecture (PRD LIVE-9), where nobody but the lecturer has a tile:
// the raised hands first, in the order they went up, then who is on the stage.

const ORDER = ["waiting", "host", "speaker", "listener"];
const ICONS = { waiting: BackHandIcon, host: SchoolOutlinedIcon, speaker: MicIcon, listener: PersonOutlineIcon };

const RowButton = ({ label, icon: Icon, disabled = false, onClick }) => (
  <Tooltip title={label}>
    <span>
      <IconButton size="small" aria-label={label} disabled={disabled} onClick={onClick} sx={{ color: ROOM.ink2, "&.Mui-disabled": { color: ROOM.placeholder } }}>
        <Icon fontSize="small" />
      </IconButton>
    </span>
  </Tooltip>
);

/**
 * @param {object} props
 * @param {{ id: string, name: string | null }[]} props.people
 * @param {typeof import("./lecture").NO_STAGE} props.stage
 * @param {string | null} props.me  our socket id
 * @param {string[]} [props.unreachable]  whose connection to this browser is down
 * @param {(id: string, allowed: boolean) => void} [props.onFloor]  only the lecturer's to offer
 */
const PeoplePanel = ({ people, stage, me, unreachable = [], onFloor }) => {
  const { t } = useTranslation("sessions");
  const rows = people
    .map((person) => ({ ...person, place: placeOf(stage, person.id) }))
    .sort((a, b) => ORDER.indexOf(a.place) - ORDER.indexOf(b.place) || stage.hands.indexOf(a.id) - stage.hands.indexOf(b.id));
  const words = { waiting: t("lecture.handUp"), host: t("lecture.lecturer"), speaker: t("lecture.hasFloor") };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", bgcolor: ROOM.bar }}>
      <Typography variant="subtitle2" sx={{ p: 1.5, color: ROOM.ink2, borderBottom: "1px solid", borderColor: ROOM.line }}>
        {t("lecture.people")}
      </Typography>
      <Box component="ul" sx={{ flex: 1, overflowY: "auto", m: 0, p: 0, listStyle: "none" }}>
        {rows.map(({ id, name, place }) => {
          const Icon = ICONS[place];
          const about = [id === me && t("room.me"), words[place], unreachable.includes(id) && t("lecture.unreachable")].filter(Boolean);
          return (
            <Box component="li" key={id} sx={{ display: "flex", alignItems: "center", gap: 1, px: 1.5, minHeight: 48, color: ROOM.ink }}>
              <Icon fontSize="small" sx={{ color: ROOM.mute }} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="body2" noWrap><bdi>{name || t("chat.participant")}</bdi></Typography>
                {about.length > 0 && (
                  <Typography variant="caption" sx={{ display: "block", color: ROOM.mute }}>{about.join(" · ")}</Typography>
                )}
              </Box>
              {onFloor && (place === "waiting" || place === "listener") && (
                <RowButton label={t("lecture.allow")} icon={MicIcon} disabled={stage.full} onClick={() => onFloor(id, true)} />
              )}
              {onFloor && place === "waiting" && (
                <RowButton label={t("lecture.notNow")} icon={CloseIcon} onClick={() => onFloor(id, false)} />
              )}
              {onFloor && place === "speaker" && (
                <RowButton label={t("lecture.endTurn")} icon={MicOffIcon} onClick={() => onFloor(id, false)} />
              )}
            </Box>
          );
        })}
      </Box>
    </Box>
  );
};

export default PeoplePanel;
