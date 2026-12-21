import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import LocalFireDepartmentOutlinedIcon from "@mui/icons-material/LocalFireDepartmentOutlined";
import NightsStayOutlinedIcon from "@mui/icons-material/NightsStayOutlined";
import { useTranslation } from "react-i18next";
import { longDateLabel } from "../../../utilities/calendar";
import { hebrewDateLabel } from "../../../utilities/hebrewCalendar";
import { formatZman } from "../../../utilities/zmanim";
import { RADIUS } from "../../../theme/tokens";
import { holidayLabel, holidayTone, parashaLabel, parashaName } from "./calendarText";

// One day of the month: its number in the calendar the month is laid out by,
// the other calendar's beside it, the Shabbat's portion, the holiday, and when Shabbat or yom tov
// comes in or goes out. On a phone a square has room for the numbers and a dot;
// the rest is in the day's panel and in the list under the month.
const DayCell = ({ cell, selected, isToday, onSelect, city }) => {
  "use no memo"; // dates are worded by Intl in i18next's language while rendering: compiled, they would keep the old one
  const { t } = useTranslation("calendar");
  const { iso, holidays, boundary } = cell;
  const time = boundary && formatZman(boundary.at, boundary.roundUp, city);
  const name = [
    hebrewDateLabel(iso),
    longDateLabel(iso),
    parashaLabel(t, cell.parasha),
    ...holidays.map((h) => holidayLabel(t, h)),
    boundary && `${t(`boundaries.${boundary.id}`)} ${time}`,
  ].filter(Boolean).join(", ");
  const yomTov = holidays.some((h) => h.kind === "yomTov");
  const BoundaryIcon = boundary?.id === "restEnds" ? NightsStayOutlinedIcon : LocalFireDepartmentOutlinedIcon;

  return (
    <Box role="gridcell" sx={{ minWidth: 0, display: "flex" }}>
      <ButtonBase
        onClick={() => onSelect(iso)}
        aria-label={name}
        aria-pressed={selected}
        aria-current={isToday ? "date" : undefined}
        sx={{
          width: "100%",
          minHeight: { xs: 56, sm: 96 },
          p: { xs: 0.5, sm: 0.75 },
          display: "flex",
          flexDirection: "column",
          alignItems: "stretch",
          justifyContent: "flex-start",
          textAlign: "start",
          fontFamily: "inherit",
          borderRadius: `${RADIUS.cover}px`,
          bgcolor: yomTov ? "surface.accentSoft" : cell.shabbat ? "surface.fill2" : "transparent",
          opacity: cell.inMonth ? 1 : 0.4,
          boxShadow: (theme) => `inset 0 0 0 ${selected ? 2 : 1}px ${selected ? theme.palette.primary.main : theme.palette.divider}`,
          "&:hover": { bgcolor: "surface.fill" },
          "&.Mui-focusVisible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: "1px" },
        }}
      >
        <Box sx={{ display: "flex", flexDirection: { xs: "column", sm: "row" }, alignItems: "center", justifyContent: "space-between", columnGap: 0.5 }}>
          <Box
            component="span"
            sx={{
              minWidth: 26,
              height: 26,
              px: 0.5,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: `${RADIUS.pill}px`,
              fontSize: 15,
              fontWeight: 700,
              bgcolor: isToday ? "text.primary" : "transparent",
              color: isToday ? "background.paper" : "text.primary",
            }}
          >
            {cell.day}
          </Box>
          <Box component="span" sx={{ fontSize: { xs: 11, sm: 12 }, color: "text.secondary", minWidth: 0, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {cell.other}
          </Box>
        </Box>
        {cell.parasha.length > 0 && (
          <Box component="span" sx={{ display: { xs: "none", sm: "block" }, mt: 0.25, fontSize: 12, lineHeight: 1.25, fontWeight: 700, overflowWrap: "anywhere" }}>
            {parashaName(t, cell.parasha)}
          </Box>
        )}
        {holidays.length > 0 && (
          <Box
            component="span"
            sx={{ display: { xs: "block", sm: "none" }, width: 6, height: 6, borderRadius: "50%", alignSelf: "center", mt: 0.25, bgcolor: `badge.${holidayTone(holidays[0].kind)}.fg` }}
          />
        )}
        {holidays.slice(0, 2).map((h) => (
          <Box
            key={h.code}
            component="span"
            sx={{
              display: { xs: "none", sm: "-webkit-box" },
              WebkitBoxOrient: "vertical",
              WebkitLineClamp: holidays.length > 1 ? "1" : "2",
              overflow: "hidden",
              flexShrink: 0,
              mt: 0.25,
              fontSize: 12,
              lineHeight: 1.25,
              fontWeight: 600,
              color: `badge.${holidayTone(h.kind)}.fg`,
            }}
          >
            {holidayLabel(t, h)}
          </Box>
        ))}
        {boundary && (
          <Box component="span" sx={{ display: { xs: "none", sm: "flex" }, alignItems: "center", gap: 0.25, mt: "auto", fontSize: 12, color: "text.secondary", fontVariantNumeric: "tabular-nums" }}>
            <BoundaryIcon sx={{ fontSize: 14 }} />
            {time}
          </Box>
        )}
      </ButtonBase>
    </Box>
  );
};

export default DayCell;
