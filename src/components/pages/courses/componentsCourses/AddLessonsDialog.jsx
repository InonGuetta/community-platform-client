import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Typography from "@mui/material/Typography";
import DialogTitle from "../../../features/Dialogs/DialogTitle";
import DialogContent from "../../../features/Dialogs/DialogContent";
import SearchBar from "../../../features/SearchBar/SearchBar";
import StatusBadge from "../../../features/StatusBadge/StatusBadge";
import LoadFailed from "./LoadFailed";
import { mediaTypeLabels } from "../../../../utilities/constant";
import { hasCreatorPage } from "../../../../utilities/creatorPage";
import { lengthLabel } from "../../../../utilities/durationOptions";
import { useAddLessons } from "./useAddLessons";
import { useTranslation } from "react-i18next";

const detailsOf = (lesson) => [
  mediaTypeLabels[lesson.media_type],
  lesson.media_type !== "text" && lengthLabel(lesson.duration_seconds),
  hasCreatorPage(lesson.creator_name) && lesson.creator_name,
].filter(Boolean).join(" · ");

// Lessons already in the archive, into a course. The server offers those the
// reader may file and that are in no course yet.
const AddLessonsDialog = ({ courseId, onAdded, onClose }) => {
  "use no memo"; // reads i18next outside useTranslation's t while rendering: compiled, it would keep the old language
  const { t } = useTranslation(["courses", "common"]);
  const a = useAddLessons({ courseId, onAdded, onClose });
  return (
    <Dialog open onClose={a.saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle onClose={onClose}>{t("addLessons.title")}</DialogTitle>
      <DialogContent>
        {/* A published lesson leaves the general library when it joins a course. */}
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{t("addLessons.intro")}</Typography>
        <SearchBar onSearch={a.setSearch} placeholder={t("addLessons.search")} sx={{ width: "100%", mb: 1 }} />
        {a.status === "loading" && <CircularProgress size={24} sx={{ display: "block", my: 3, marginInline: "auto" }} />}
        {a.status === "failed" && <LoadFailed message={t("addLessons.loadFailed")} onRetry={a.retry} />}
        {a.status === "succeeded" && a.items.length === 0 && (
          <Typography color="text.secondary" sx={{ py: 2 }}>{t(a.searching ? "addLessons.noMatch" : "addLessons.none")}</Typography>
        )}
        <List sx={{ maxHeight: "45vh", overflowY: "auto" }}>
          {a.items.map((lesson) => {
            const chosen = a.chosen.includes(lesson.id);
            return (
              <ListItem key={lesson.id} disablePadding>
                <ListItemButton role="checkbox" aria-checked={chosen} aria-label={lesson.title} dense onClick={() => a.toggle(lesson.id)}>
                  <ListItemIcon sx={{ minWidth: 40 }}>
                    <Checkbox edge="start" checked={chosen} tabIndex={-1} disableRipple slotProps={{ input: { "aria-hidden": true } }} />
                  </ListItemIcon>
                  <ListItemText
                    primary={<bdi>{lesson.title}</bdi>}
                    secondary={detailsOf(lesson)}
                    sx={{ textAlign: "start" }}
                  />
                  {!lesson.is_published && <StatusBadge tone="warning" size="small">{t("track.draft")}</StatusBadge>}
                </ListItemButton>
              </ListItem>
            );
          })}
        </List>
        {a.hasMore && <Typography variant="body2" color="text.secondary">{t("addLessons.more")}</Typography>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} variant="outlined" disabled={a.saving}>{t("common:actions.cancel")}</Button>
        <Button onClick={a.add} variant="contained" disabled={a.saving || a.chosen.length === 0}>
          {a.chosen.length === 0 ? t("addLessons.add") : t("addLessons.addCount", { count: a.chosen.length })}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default AddLessonsDialog;
