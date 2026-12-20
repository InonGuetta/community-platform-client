import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import ShareOutlinedIcon from "@mui/icons-material/ShareOutlined";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ShareDialog from "./ShareDialog";
import DownloadMenu from "../../../features/DownloadMenu/DownloadMenu";
import SaveMenu from "./SaveMenu";
import usePublicLink from "../usePublicLink";
// The same icons the personal shelves are labelled with — a button and the shelf
// it fills have to look like the same thing, and two independent imports stayed
// matched only for as long as nobody changed one of them.
import { likeIcons, saveIcons, SAVE_COLOUR } from "../../../layout/personalShelves";
import { RADIUS } from "../../../../theme/tokens";
import { useTranslation } from "react-i18next";

// The like / save / download / share row, and the overlays behind it.
//
// One component rather than one per screen: the media page and the notebook's
// floating source preview show the SAME bar, so the styling below is the single
// place it is described. A change here lands on both, which is the point — two
// copies of a pill row drift the first time one of them is adjusted.
//
// Redesign v4 (screen 20): a row of `soft` pills under a hairline. Four equal
// cells across the whole width (UI_UX_FIXES 1.5), on one line that never wraps.
// "אהבתי" turns `tinted-success` once pressed (D-25).
//
// Its size follows the ROW's own width, not the window's (D-154): on a wide
// screen the row sits in a narrow column, and sized by the window its save pill
// cut its own bookmark off. See rowSx.

// Saving is a split control: the wide half toggles the general save, the narrow
// half opens the lists. One soft pill drawn on the CONTAINER rather than on each
// half, so the two read as one control and not as two buttons that happen to
// touch. The bookmark is the saved shelf's purple (palette.personal, D-25) — the
// mark that means "saved" on this site — and is drawn filled once saved.
const savePillSx = {
  display: "flex",
  alignItems: "stretch",
  overflow: "hidden",
  borderRadius: `${RADIUS.pill}px`,
  bgcolor: "surface.fill",
  color: "text.primary",
};

// The smallest and largest text, in px, with the icon beside the label and with
// it above. Every other measure of the row is in em, so it all scales together.
const BESIDE = { min: 13, max: 15 };
const ABOVE = { min: 9, max: 13 };
// The row's width in em, measured in Chrome in the five languages: what a
// letter of the labels takes, plus the icons, paddings, gaps and caret.
const EM_PER_LETTER = 0.55;
const BESIDE_EM = 17;
const ABOVE_EM = 5.8;

const fitText = (em, { min, max }) => `clamp(${min}px, ${(100 / em).toFixed(2)}cqi, ${max}px)`;

// Where the icon goes beside the label: from the width at which these labels
// still fit that way. It depends on the language — "Télécharger" is twice
// "הורדה" — so it is worked out from the labels and not a fixed number.
const besideQuery = (letters) =>
  `@container (min-width: ${Math.ceil((letters * EM_PER_LETTER + BESIDE_EM) * BESIDE.min)}px)`;

// Four equal cells; one grows past its quarter only when its own content needs
// it (the save pill, which also holds the caret), so nothing is ever cut.
const rowSx = (letters) => ({
  display: "grid",
  gridTemplateColumns: "repeat(4, minmax(max-content, 1fr))",
  gap: "0.5em",
  fontSize: fitText(letters * EM_PER_LETTER + ABOVE_EM, ABOVE),
  [besideQuery(letters)]: {
    gap: "0.7em",
    fontSize: fitText(letters * EM_PER_LETTER + BESIDE_EM, BESIDE),
  },
});

// What every cell of the row shares.
const cellSx = (letters) => ({
  minWidth: 0,
  fontSize: "inherit",
  whiteSpace: "nowrap",
  flexDirection: "column",
  gap: "0.2em",
  paddingInline: "0.3em",
  "& .MuiButton-startIcon": { margin: 0 },
  "& .MuiButton-startIcon > *:nth-of-type(1)": { fontSize: "1.6em" },
  [besideQuery(letters)]: {
    flexDirection: "row",
    gap: "0.4em",
    paddingInline: "0.75em",
    "& .MuiButton-startIcon > *:nth-of-type(1)": { fontSize: "1.35em" },
  },
});

// Both halves light up on their own under the pointer, so it is visible that
// the caret is a target of its own and a click there will not toggle the save.
const saveHalfSx = {
  borderRadius: 0,
  color: "inherit",
  "&:hover": { bgcolor: "surface.fillHover" },
};

/**
 * `transcript` is optional — it only decides whether the download menu offers a
 * PDF; `isText` turns off sharing a timestamp, since a book has no playhead.
 * Likes and saves are passed in rather than read here so the owner of the screen
 * keeps one story about its data (see useMediaLike / useMediaSave, which both
 * callers use).
 */
const MediaActionsBar = ({
  media,
  transcript,
  currentTime = 0,
  isText = false,
  isLiked = false,
  onToggleLike,
  isSaved = false,
  onToggleSave,
}) => {
  const { t } = useTranslation("lesson");
  const [shareOpen, setShareOpen] = useState(false);
  // A lesson its manager made public is shared by its public link (PRD COM-3b).
  const publicLink = usePublicLink(media);
  const [downloadAnchor, setDownloadAnchor] = useState(null);
  const [saveAnchor, setSaveAnchor] = useState(null);

  // Counted over the longer word of each pair, so pressing like or save never
  // changes the size of the row.
  const longer = (a, b) => Math.max(t(a).length, t(b).length);
  const letters =
    longer("actions.like", "actions.liked") +
    longer("actions.save", "actions.saved") +
    t("actions.download").length +
    t("actions.share").length;
  const cell = cellSx(letters);

  return (
    <>
      {/* flexShrink: 0 so that, pinned under a scrolling panel, a long summary
          or chapter list never pushes these actions out of reach. */}
      <Divider sx={{ mt: 3, flexShrink: 0 }} />
      <Box sx={{ containerType: "inline-size", pt: 2.5, flexShrink: 0 }}>
        <Box sx={rowSx(letters)}>
          <Button
            onClick={onToggleLike}
            variant={isLiked ? "tinted-success" : "soft"}
            aria-pressed={isLiked}
            startIcon={isLiked ? <likeIcons.on /> : <likeIcons.off />}
            fullWidth
            sx={cell}
          >
            {isLiked ? t("actions.liked") : t("actions.like")}
          </Button>

          {/* Saving is two actions that belong together, so they share one pill
              rather than taking two slots in the row: the common case (keep this
              lecture) is a single click on the wide half, and filing it into a
              list of the user's own is the caret next to it. A menu on the whole
              pill would have put a choice in front of the common case every time;
              two separate pills would have said they were unrelated. */}
          <Box sx={savePillSx}>
            <Button
              onClick={onToggleSave}
              aria-pressed={isSaved}
              startIcon={isSaved ? <saveIcons.on /> : <saveIcons.off />}
              sx={{
                ...cell,
                ...saveHalfSx,
                flex: 1,
                "& .MuiButton-startIcon svg": { color: SAVE_COLOUR },
              }}
            >
              {isSaved ? t("actions.saved") : t("actions.save")}
            </Button>
            <Divider orientation="vertical" flexItem sx={{ my: 1.25 }} />
            <Tooltip title={t("actions.addToList")}>
              <IconButton
                onClick={(e) => setSaveAnchor(e.currentTarget)}
                aria-haspopup="menu"
                aria-label={t("actions.addToList")}
                sx={{ ...saveHalfSx, fontSize: "inherit", paddingBlock: 0, paddingInlineStart: "0.2em", paddingInlineEnd: "0.5em" }}
              >
                <ExpandLessIcon sx={{ fontSize: "1.5em" }} />
              </IconButton>
            </Tooltip>
          </Box>

          <Button
            onClick={(e) => setDownloadAnchor(e.currentTarget)}
            aria-haspopup="menu"
            variant="soft"
            startIcon={<FileDownloadOutlinedIcon />}
            fullWidth
            sx={cell}
          >
            {t("actions.download")}
          </Button>
          <Button
            onClick={() => setShareOpen(true)}
            variant="soft"
            startIcon={<ShareOutlinedIcon />}
            fullWidth
            sx={cell}
          >
            {t("actions.share")}
          </Button>
        </Box>
      </Box>

      <SaveMenu
        anchorEl={saveAnchor}
        open={Boolean(saveAnchor)}
        onClose={() => setSaveAnchor(null)}
        mediaId={media.id}
      />

      <DownloadMenu
        anchorEl={downloadAnchor}
        open={Boolean(downloadAnchor)}
        onClose={() => setDownloadAnchor(null)}
        media={media}
        transcript={transcript}
      />

      {/* The link is built from the lecture's own route rather than from where
          the user happens to be standing: this bar also renders inside the
          notebook, whose URL is /notebook and would have been shared as such. */}
      <ShareDialog
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title={media.title}
        path={`/media/${media.id}`}
        currentTime={currentTime}
        canShareTime={!isText}
        publicLink={publicLink}
      />
    </>
  );
};

export default MediaActionsBar;
