import Typography from "@mui/material/Typography";

// The weekdays' letters over a month's grid, one column header each; `letters`
// is weekdayLetters(weekStart) (utilities/calendar.js), in grid order.
const WeekdayHeader = ({ letters }) =>
  letters.map((letter, i) => (
    <Typography key={i} component="span" role="columnheader" sx={{ textAlign: "center", fontSize: 13, fontWeight: 600, color: "text.secondary", pb: 0.5 }}>
      {letter}
    </Typography>
  ));

export default WeekdayHeader;
