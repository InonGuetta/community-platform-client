import { useTranslation } from "react-i18next";
import SegmentedControl from "../SegmentedControl/SegmentedControl";
import { CALENDAR_SYSTEMS } from "./calendarSystems";

// "לועזי | עברי": which calendar lays the days out — the date picker's and the
// calendar page's, which share the one remembered choice (calendarSystems.js).
const CalendarKindControl = ({ value, onChange }) => {
  const { t } = useTranslation("common");
  return (
    <SegmentedControl
      semantics="radio"
      size="small"
      label={t("datePicker.calendar")}
      value={value}
      onChange={onChange}
      options={Object.keys(CALENDAR_SYSTEMS).map((kind) => ({ value: kind, label: t(`datePicker.${kind}`) }))}
    />
  );
};

export default CalendarKindControl;
