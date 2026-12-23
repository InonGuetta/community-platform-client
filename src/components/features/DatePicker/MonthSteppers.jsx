import { useTranslation } from "react-i18next";
import Stepper from "./Stepper";

// The month and the year, each between its arrows, for a view of one calendar
// system: the date picker's calendars put the year first, the calendar page the
// month (`yearFirst`). `steps` is stepsOf(…) (calendarSystems.js) — where each
// arrow lands, and which is greyed at the edge; `onView` takes the new view.
const MonthSteppers = ({ monthLabel, yearLabel, steps, onView, yearFirst = false }) => {
  const { t } = useTranslation("common");
  const year = (
    <Stepper
      key="year"
      label={yearLabel}
      onPrev={() => onView(steps.year(-1))}
      onNext={() => onView(steps.year(1))}
      prevDisabled={steps.atStart}
      nextDisabled={steps.atEnd}
      prevLabel={t("datePicker.prevYear")}
      nextLabel={t("datePicker.nextYear")}
    />
  );
  const month = (
    <Stepper
      key="month"
      label={monthLabel}
      onPrev={() => onView(steps.month(-1))}
      onNext={() => onView(steps.month(1))}
      prevDisabled={steps.atStart}
      nextDisabled={steps.atEnd}
      prevLabel={t("datePicker.prevMonth")}
      nextLabel={t("datePicker.nextMonth")}
    />
  );
  return yearFirst ? [year, month] : [month, year];
};

export default MonthSteppers;
