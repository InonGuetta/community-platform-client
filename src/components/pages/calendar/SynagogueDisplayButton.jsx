import SynagogueOutlinedIcon from "@mui/icons-material/SynagogueOutlined";
import TvRoundedIcon from "@mui/icons-material/TvRounded";
import Button from "@mui/material/Button";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import { createSvgIcon } from "@mui/material/utils";
import { useState } from "react";
import { useTranslation } from "react-i18next";

// A screen stood on end, with arrows up and down: what is on it rolls.
const RollingScreenIcon = createSvgIcon(
  <path d="M7 1h10a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2Zm0 2v18h10V3H7Zm5 2.5 3.5 4h-2.5v5h2.5l-3.5 4-3.5-4H11v-5H8.5l3.5-4Z" />,
  "RollingScreen",
);

const OPTIONS = [
  { rolling: false, label: "zmanim.displayRegular", Icon: TvRoundedIcon },
  { rolling: true, label: "zmanim.displayRolling", Icon: RollingScreenIcon },
];

// Opens the synagogue display, asking first which of the two it should be.
const SynagogueDisplayButton = ({ onChoose }) => {
  const { t } = useTranslation("calendar");
  const [anchor, setAnchor] = useState(null);

  return (
    <>
      <Button
        variant="outlined"
        startIcon={<SynagogueOutlinedIcon />}
        onClick={(e) => setAnchor(e.currentTarget)}
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        sx={{ minHeight: 48 }}
      >
        {t("zmanim.display")}
      </Button>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        transformOrigin={{ vertical: "top", horizontal: "center" }}
      >
        {OPTIONS.map(({ rolling, label, Icon }) => (
          <MenuItem key={label} onClick={() => { setAnchor(null); onChoose({ rolling }); }} sx={{ minHeight: 48 }}>
            <ListItemIcon><Icon /></ListItemIcon>
            <ListItemText>{t(label)}</ListItemText>
          </MenuItem>
        ))}
      </Menu>
    </>
  );
};

export default SynagogueDisplayButton;
