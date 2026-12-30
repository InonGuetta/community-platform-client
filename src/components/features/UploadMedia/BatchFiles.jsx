import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import LinearProgress from "@mui/material/LinearProgress";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CloseIcon from "@mui/icons-material/Close";
import { mediaTypeLabels } from "../../../utilities/constant";
import { useTranslation } from "react-i18next";

// The files of an upload of several: a title each, what kind it was read as, and
// how it is going.
const BatchFiles = ({ rows, progress, disabled, onRename, onRemove }) => {
  "use no memo"; // reads i18next outside useTranslation's t while rendering: compiled, it would keep the old language
  const { t } = useTranslation("upload");
  const status = (row) => {
    if (row.status === "done") return t("batch.done");
    if (row.status === "failed") return row.error;
    if (row.status !== "uploading") return null;
    return progress > 0 && progress < 100 ? t("uploading", { progress }) : t("processing");
  };
  return (
    <Box component="ul" aria-label={t("batch.files")} sx={{ listStyle: "none", m: 0, p: 0, maxHeight: "38vh", overflowY: "auto" }}>
      {rows.map((row) => (
        <Box component="li" key={row.key} sx={{ py: 1.25, "& + &": { borderTop: 1, borderColor: "divider" } }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <TextField
              size="small"
              fullWidth
              required
              label={t("batch.titleOf", { file: row.file.name })}
              value={row.title}
              onChange={(e) => onRename(row.key, e.target.value)}
              disabled={disabled || row.status === "done"}
              error={!row.title.trim()}
              slotProps={{ htmlInput: { dir: "auto" } }}
            />
            {row.status === "done" ? (
              <CheckCircleIcon sx={{ color: "success.main", m: 1 }} aria-hidden />
            ) : (
              <IconButton size="small" disabled={disabled} aria-label={t("batch.remove", { file: row.file.name })} onClick={() => onRemove(row.key)}>
                <CloseIcon fontSize="small" />
              </IconButton>
            )}
          </Box>
          <Typography variant="caption" component="p" aria-live="polite" color={row.status === "failed" ? "error" : "text.secondary"} sx={{ mt: 0.5 }}>
            {[mediaTypeLabels[row.mediaType], status(row)].filter(Boolean).join(" · ")}
          </Typography>
          {row.status === "uploading" && (
            <LinearProgress variant={progress > 0 && progress < 100 ? "determinate" : "indeterminate"} value={progress} sx={{ borderRadius: 1, height: 6 }} />
          )}
        </Box>
      ))}
    </Box>
  );
};

export default BatchFiles;
