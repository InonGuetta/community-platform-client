import Dialog from "@mui/material/Dialog";
import Button from "@mui/material/Button";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import LinearProgress from "@mui/material/LinearProgress";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import DialogTitle from "../Dialogs/DialogTitle";
import DialogContent from "../Dialogs/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import BatchFiles from "./BatchFiles";
import ContentFieldsUpload from "./ContentFieldsUpload";
import SuggestTagsDialog from "../TagPicker/SuggestTagsDialog";
import { useUploadMedia } from "./useUploadMedia";
import { useTranslation } from "react-i18next";

// Layout only: what the dialog loads, sends and asks afterwards is useUploadMedia's.
// `courseId` files the lesson in that course unless the person chooses another;
// `onUploaded` is told of each lesson stored.
const UploadMedia = ({ open, courseId, onUploaded }) => {
  const { t } = useTranslation(["upload", "common"]);
  const {
    progress, courses, knownCreators, knownTags, batch, file, fields, uploading,
    justUploaded, suggestions, savingTags, typeAuto, dragging, dropProps,
    handleClose, handleDialogClose, handleFieldChange, handleFileChange, handleSubmit,
    handleSkipTags, handleSaveTags,
  } = useUploadMedia({ open, courseId, onUploaded });
  const many = batch.rows.length > 0;
  const sendable = many ? batch.ready : Boolean(file && fields.title.trim() && fields.mediaType);

  return (
    <>
    <Dialog open={open} onClose={handleDialogClose} maxWidth="sm" fullWidth>
      <DialogTitle onClose={uploading ? undefined : handleClose}>{t(courseId ? "titleLesson" : "title")}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <Box
            sx={{
              border: "2px dashed", borderColor: dragging ? "primary.main" : "surface.lineStrong", borderRadius: 2,
              bgcolor: dragging ? "action.hover" : "transparent",
              p: 3, textAlign: "center", cursor: "pointer",
              "&:hover": { borderColor: "primary.main", bgcolor: "action.hover" },
            }}
            // A drop area as well as a button: dragging a file onto it picks
            // the file, as choosing it in the dialog does (UI_UX_FIXES 4.12).
            {...dropProps}
            role="button"
            tabIndex={0}
            onClick={() => document.getElementById("media-file-input").click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                document.getElementById("media-file-input").click();
              }
            }}
          >
            <CloudUploadIcon sx={{ fontSize: 40, color: "text.secondary", mb: 1 }} />
            <Typography color="text.secondary">
              {many ? t("batch.addMore") : file ? file.name : t("chooseFile")}
            </Typography>
            <input
              id="media-file-input"
              type="file"
              hidden
              multiple
              disabled={uploading}
              accept="video/*,audio/*,.pdf,.txt,.doc,.docx"
              onChange={handleFileChange}
            />
          </Box>
          {many && (
            <>
              <BatchFiles rows={batch.rows} progress={progress} disabled={uploading} onRename={batch.rename} onRemove={batch.remove} />
              <Typography variant="body2" color="text.secondary">{t("batch.shared")}</Typography>
            </>
          )}
          <ContentFieldsUpload
            many={many}
            values={fields}
            onChange={handleFieldChange}
            courses={courses}
            knownCreators={knownCreators}
            knownTags={knownTags}
            typeAuto={typeAuto}
          />

          {uploading && !many && (
            <Box>
              <LinearProgress
                variant={progress > 0 ? "determinate" : "indeterminate"}
                value={progress}
                sx={{ borderRadius: 1, height: 8 }}
              />
              <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: "block" }}>
                {progress > 0 && progress < 100
                  ? t("uploading", { progress })
                  : t("processing")}
              </Typography>
            </Box>
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        {uploading && many
          ? <Button onClick={batch.stop} variant="outlined" disabled={batch.stopping}>{t(batch.stopping ? "batch.stopping" : "batch.stop")}</Button>
          : <Button onClick={handleClose} variant="outlined" disabled={uploading}>{t("common:actions.cancel")}</Button>}
        <Button onClick={handleSubmit} variant="contained" disabled={uploading || !sendable}>
          {uploading ? t("uploadingShort") : many && batch.retrying ? t("batch.retry") : t("upload")}
        </Button>
      </DialogActions>
    </Dialog>

      {/* Outside the upload dialog, and after it: the file is already stored, so
          this is a question rather than a step that can fail the upload. */}
      <SuggestTagsDialog
        open={Boolean(justUploaded)}
        item={justUploaded}
        suggestions={suggestions}
        nodes={knownTags}
        saving={savingTags}
        onSkip={handleSkipTags}
        onSave={handleSaveTags}
      />
    </>
  );
};

export default UploadMedia;
