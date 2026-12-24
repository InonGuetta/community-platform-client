import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import InputAdornment from "@mui/material/InputAdornment";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import SearchIcon from "@mui/icons-material/Search";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import { formatTime } from "../../../utilities/formatTime";
import { creatorPrefixes } from "../../../utilities/constant";
import { useSmartSearch } from "./useSmartSearch";
import { useTranslation } from "react-i18next";
import { creatorDisplayName } from "../../../utilities/creatorPage";
import EmptyState from "../EmptyState/EmptyState";
import { RADIUS } from "../../../theme/tokens";

const SMART_SEARCH_SHADOW = "0 10px 40px -14px rgba(79,70,229,.3)";

// ts_headline returns the snippet with <b>…</b> around matches; render as plain
// text to avoid injecting transcript-derived HTML into the DOM.
const stripTags = (s = "") => s.replace(/<[^>]+>/g, "");

// Colour each result by the ACTUAL relevance the server returns (0–1). In
// hybrid mode this is GPT-4o's rerank score — a meaningful, calibrated judgment
// of how well the segment matches the query's meaning (not raw cosine, which
// sits in a narrow band). So a query with only weak matches shows no green.
const STRONG_THRESHOLD = 0.7; // green  — clearly on-topic
const MEDIUM_THRESHOLD = 0.4; // amber  — partially relevant

const tierOf = (sim) => {
  const s = Number(sim);
  if (!Number.isFinite(s)) return "normal";
  if (s >= STRONG_THRESHOLD) return "strong";
  if (s >= MEDIUM_THRESHOLD) return "medium";
  return "normal";
};
const TITLE_COLOR = { strong: "success.main", medium: "warning.main", normal: "text.primary" };
const BORDER_COLOR = { strong: "success.main", medium: "warning.main", normal: "transparent" };

// "Smart deep search" over transcripts: hybrid (meaning + keyword). Fires on
// Enter / the search button — NOT per keystroke, since each query embeds the
// text via OpenAI on the server. Clicking a result jumps to the player at the
// matching segment's start_time (onOpenResult is wired by the page).
const SmartSearch = ({ onOpenResult }) => {
  "use no memo"; // reads i18next outside useTranslation's t while rendering: compiled, it would keep the old language
  const { t } = useTranslation("archive");
  const { results, value, setValue, loading, searched, runSearch, searchFor, handleKeyDown } = useSmartSearch();

  return (
    <Box>
      <TextField
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={t("smartSearch.placeholder")}
        fullWidth
        // A placeholder is not a name, and is gone once something is typed.
        inputProps={{ "aria-label": t("smartSearch.placeholder") }}
        // One magnifier, at the start (UI_UX_FIXES 4.3): it is also the button.
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <IconButton onClick={runSearch} aria-label={t("smartSearch.run")} disabled={loading}>
                {loading ? <CircularProgress size={20} /> : <SearchIcon />}
              </IconButton>
            </InputAdornment>
          ),
        }}
        // Mockup 03 (D-33): one large field, centred — a white pill 64 high
        // with a line and an indigo glow, 18px text.
        sx={(theme) => ({
          display: "flex",
          maxWidth: 768,
          mx: "auto",
          mb: { xs: 4, md: 5 },
          "& .MuiOutlinedInput-root": {
            minHeight: 64,
            fontSize: 18,
            borderRadius: `${RADIUS.pill}px`,
            bgcolor: "background.paper",
            border: `1px solid ${theme.palette.divider}`,
            boxShadow: SMART_SEARCH_SHADOW,
            paddingInline: "12px",
            "&.Mui-focused": { borderColor: theme.palette.primary.main },
          },
          "& .MuiInputAdornment-root": { color: "text.secondary", marginInlineEnd: 0.5 },
        })}
      />

      {/* Before the first search: what this is, and three ways to try it. */}
      {!loading && !searched && results.length === 0 && (
        <EmptyState
          icon={SearchIcon}
          title={t("smartSearch.introTitle")}
          text={t("smartSearch.introText")}
          titleComponent="h3"
          sx={{ py: { xs: 5, md: 6 }, mb: 3 }}
          action={
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, justifyContent: "center" }}>
              {t("smartSearch.examples", { returnObjects: true }).map((example) => (
                <Chip key={example} label={example} variant="outlined" onClick={() => searchFor(example)} />
              ))}
            </Box>
          }
        />
      )}

      {loading && (
        <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
          <CircularProgress />
        </Box>
      )}

      {!loading && searched && results.length === 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
          {t("smartSearch.none")}
        </Typography>
      )}

      <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
        {!loading &&
          results.map((r) => {
            const tier = tierOf(r.similarity);
            return (
            <Paper
              key={`${r.media_id}-${r.chunk_index}`}
              onClick={() => onOpenResult(r.media_id, r.start_time)}
              sx={{
                p: 2,
                cursor: "pointer",
                borderInlineEnd: "4px solid",
                borderInlineEndColor: BORDER_COLOR[tier],
                transition: "box-shadow 0.15s, transform 0.15s",
                "&:hover": { boxShadow: 4, transform: "translateY(-1px)" },
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 0.5, gap: 1 }}>
                {/* minWidth 0, or the flex item refuses to shrink and noWrap
                    pushes the chips off the row instead of truncating. */}
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="subtitle1" fontWeight={700} color={TITLE_COLOR[tier]} noWrap dir="auto">
                    {r.media_title}
                  </Typography>
                  {/* Who said it, labelled the way the archive card labels it — two
                      shiurim with the same title are otherwise one line twice. */}
                  {r.creator_name && (
                    <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block" }}>
                      {`${creatorPrefixes[r.media_type] || creatorPrefixes.video}: ${creatorDisplayName(r.creator_name)}`}
                    </Typography>
                  )}
                </Box>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexShrink: 0 }}>
                  {/* TEMP (calibration): the rerank relevance score, shown so we
                      can verify the colour thresholds against real values. Decide
                      whether to keep as a "match %" feature or remove. */}
                  {/* null for a lesson found by its title, description or
                      tags (QA §2): Number(null) is 0, and "0%" would say the
                      match was worthless. */}
                  {r.similarity != null && Number.isFinite(Number(r.similarity)) && (
                    <Typography variant="caption" color="text.secondary">
                      {Math.round(Number(r.similarity) * 100)}%
                    </Typography>
                  )}
                  {/* A hit inside a book has no timestamp — start_time is null,
                      since a document has no timeline. Showing "00:00" next to a
                      play icon would promise a seek that cannot happen, so the
                      chip is simply absent for those results. */}
                  {Number.isFinite(Number(r.start_time)) && r.start_time !== null && (
                    <Chip
                      icon={<PlayArrowIcon />}
                      label={formatTime(r.start_time)}
                      size="small"
                      color="secondary"
                      variant="outlined"
                    />
                  )}
                </Box>
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{
                display: "-webkit-box",
                WebkitLineClamp: 3,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }}>
                {stripTags(r.headline)}
              </Typography>
            </Paper>
            );
          })}
      </Box>
    </Box>
  );
};

export default SmartSearch;
