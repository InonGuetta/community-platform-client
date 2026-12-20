import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import DirectionalIcon from "../DirectionalIcon/DirectionalIcon";

// A month or a year between its two arrows: the date picker's calendars and the
// calendar page move with it.
const Stepper = ({ label, onPrev, onNext, prevLabel, nextLabel, prevDisabled = false, nextDisabled = false }) => (
  <Box sx={{ display: "flex", alignItems: "center", gap: 0.25 }}>
    <IconButton size="small" onClick={onPrev} disabled={prevDisabled} aria-label={prevLabel} sx={{ color: "text.secondary" }}>
      <DirectionalIcon toward="back" shape="chevron" fontSize="small" />
    </IconButton>
    <Typography component="span" sx={{ fontSize: 16, fontWeight: 700, minWidth: 56, textAlign: "center" }} aria-live="polite">
      {label}
    </Typography>
    <IconButton size="small" onClick={onNext} disabled={nextDisabled} aria-label={nextLabel} sx={{ color: "text.secondary" }}>
      <DirectionalIcon toward="forward" shape="chevron" fontSize="small" />
    </IconButton>
  </Box>
);

export default Stepper;
