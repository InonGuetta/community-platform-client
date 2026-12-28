import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import { useTranslation } from "react-i18next";

// A list of courses that could not be read, said as that — not as an empty one.
const LoadFailed = ({ message, onRetry }) => {
  const { t } = useTranslation("courses");
  return (
    <Alert severity="error" action={<Button color="inherit" size="small" onClick={onRetry}>{t("retry")}</Button>}>
      {message}
    </Alert>
  );
};

export default LoadFailed;
