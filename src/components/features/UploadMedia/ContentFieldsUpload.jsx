import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Box from "@mui/material/Box";
import Autocomplete from "@mui/material/Autocomplete";
import TagPicker from "../TagPicker/TagPicker";
import {
  mediaTypes,
  mediaTypeLabels,
  creatorLabels,
  creatorNameMaxLength,
  defaultCreatorName,
  MAX_TAGS,
} from "../../../utilities/constant";
import { useTranslation } from "react-i18next";
import { creatorDisplayName } from "../../../utilities/creatorPage";
import { courseName } from "../../../utilities/courseName";

// `courses` may be empty — no courses defined yet, or a student somehow reaching
// this — in which case the field is hidden rather than shown with one useless
// option. An unassigned upload is a valid outcome: it lands in the general
// library, which is where everything predating courses already sits.
// `knownCreators` is the DISTINCT set of names already in the archive, derived
// by the caller from the media it has already loaded — no new endpoint.
//
// It is freeSolo, so it never blocks a name that has not been used before; what
// it prevents is the same person being entered as "הרב כהן", "הרב  כהן" and
// "רב כהן" within a week, which no amount of server-side cleaning can undo
// afterwards and which quietly breaks the filter and the per-lecturer page.
//
// `editing` is the same form opened on a lesson that already exists (the
// archive's "עריכת פרטים"). Two fields drop out there. The media type is decided
// by the stored file — the server checks it against the extension on upload, and
// changing it afterwards would send a recording down the book pipeline. The tags
// have their own dialog, which carries what this form cannot: proposing a new
// tag for approval.
//
// `many` is the form beside a list of files: a title and a type belong to each
// file and are on its row, and a description would be the same for all of them.
const ContentFieldsUpload = ({ values, onChange, courses = [], knownCreators = [], knownTags = [], editing = false, many = false, typeAuto = false }) => {
  "use no memo"; // reads i18next outside useTranslation's t while rendering: compiled, it would keep the old language
  const { t } = useTranslation(["upload", "format"]);
  return (
  <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
    {!many && (
    <>
    <TextField
      label={t("fields.title")}
      value={values.title}
      onChange={(e) => onChange("title", e.target.value)}
      required
      fullWidth
      inputProps={{ dir: "auto" }}
    />
    <TextField
      label={t("fields.description")}
      value={values.description}
      onChange={(e) => onChange("description", e.target.value)}
      multiline
      rows={3}
      fullWidth
      inputProps={{ dir: "auto" }}
    />
    </>
    )}
    {!editing && !many && (
      <TextField
        label={t("fields.type")}
        value={values.mediaType}
        onChange={(e) => onChange("mediaType", e.target.value)}
        select
        fullWidth
        required
        // Said once, while the type is still what the file's own type gave.
        helperText={typeAuto ? t("fields.typeAuto") : undefined}
      >
        {Object.values(mediaTypes).map((type) => (
          <MenuItem key={type} value={type}>{mediaTypeLabels[type] || type}</MenuItem>
        ))}
      </TextField>
    )}
    {/* Attribution. The label follows the media type — a lecture has a מרצה, a
        book has a מחבר — and both write the same column. Optional by design:
        left blank, the server stores "כללי", which is also what every item
        uploaded before this field existed now reads. */}
    {/* Empty is a real value here: "כללי" is only the placeholder. The label
        of nothing is nothing — creatorDisplayName("") is "כללי", and the
        Autocomplete puts the value's label back into the box, so deleting the
        name brought "כללי" straight back. Nor is "כללי" offered as a choice:
        choosing it is the same as leaving the field blank. */}
    <Autocomplete
      freeSolo
      options={knownCreators.filter((name) => name && name !== defaultCreatorName)}
      getOptionLabel={(option) => (option ? creatorDisplayName(option) : "")}
      value={values.creatorName}
      onChange={(_, next) => onChange("creatorName", next ?? "")}
      onInputChange={(_, next) => onChange("creatorName", next)}
      renderInput={(params) => (
        <TextField
          {...params}
          label={creatorLabels[values.mediaType] || creatorLabels.video}
          placeholder={t("format:creatorNone")}
          helperText={t("fields.creatorBlank", { name: t("format:creatorNone") })}
          slotProps={{ htmlInput: { ...params.inputProps, maxLength: creatorNameMaxLength } }}
          fullWidth
        />
      )}
    />
    {/* Tags: what KIND of content this is. Free text with autocomplete over the
        taxonomy — nobody can write the right vocabulary up front, and a wrong
        one pushes people to file things under the nearest wrong heading. These
        are what the archive filter and the search read.

        The picker is shared with the edit dialog: the two must offer the same
        vocabulary and the same cap, or an item edited in one could not be
        reproduced in the other. */}
    {!editing && (
      <TagPicker
        nodes={knownTags}
        value={values.tags}
        onChange={(next) => onChange("tags", next)}
        // Optional, and said out loud rather than enforced. Blocking the upload on
        // it was tried and taken back out: somebody uploading a shiur they have
        // just recorded does not always know where it belongs, and a form that
        // will not submit until they decide is a form they abandon. The archive
        // still needs the tag, so it is asked for again — with suggestions — once
        // the file is safely stored.
        helperText={t(many ? "batch.tagsHelper" : "fields.tagsHelper", { max: MAX_TAGS })}
      />
    )}

    {courses.length > 0 && (
      <TextField
        label={t("fields.course")}
        value={values.courseId}
        onChange={(e) => onChange("courseId", e.target.value)}
        select
        fullWidth
        helperText={t("fields.courseHelper")}
      >
        <MenuItem value="">{t("fields.noCourse")}</MenuItem>
        {courses.map((c) => (
          <MenuItem key={c.id} value={c.id}>{courseName(t, c.title)}</MenuItem>
        ))}
      </TextField>
    )}
  </Box>
  );
};

export default ContentFieldsUpload;
