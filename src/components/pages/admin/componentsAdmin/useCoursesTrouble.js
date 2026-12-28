import { coursesApi } from "../../../../api/coursesApi";
import { coursesInTrouble } from "../../../../utilities/courseTrouble";
import useAdminReport from "./useAdminReport";

// The courses that need somebody (PRD ADM-9), read off the course list an admin
// already gets — there is no question here the list does not answer.
const useCoursesTrouble = () => {
  const { report, status, reload } = useAdminReport(coursesApi.getAll);
  return { rows: report ? coursesInTrouble(report) : null, status, reload };
};

export default useCoursesTrouble;
