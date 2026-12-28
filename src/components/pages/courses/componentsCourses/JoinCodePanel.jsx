import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import LinkIcon from "@mui/icons-material/Link";
import KeyIcon from "@mui/icons-material/VpnKeyOutlined";
import { RADIUS } from "../../../../theme/tokens";
import ConfirmingDeletionDialog from "../../../features/ConfirmingDeletionDialog/ConfirmingDeletionDialog";
import useJoinCodePanel from "./useJoinCodePanel";
import { formatDate } from "../../../../utilities/formatDate";
import { useTranslation, Trans } from "react-i18next";

// "הצטרפות בקוד" in a course's panel (PRD ROST-9). See useJoinCodePanel.

const RequestRow = ({ request, busy, onApprove, onReject }) => {
  "use no memo"; // reads i18next outside useTranslation's t while rendering: compiled, it would keep the old language
  const { t } = useTranslation("courses");
  return (
  <Box sx={{ display: "flex", alignItems: "center", gap: 1, py: 1, borderTop: 1, borderColor: "divider", flexWrap: "wrap" }}>
    <Box sx={{ flex: 1, minWidth: 160 }}>
      <Typography fontWeight={600}>{request.display_name || request.email}</Typography>
      <Typography variant="body2" color="text.secondary">
        {request.display_name ? `${request.email} · ` : ""}{t("joinCode.requestedOn", { date: formatDate(request.created_at) })}
      </Typography>
    </Box>
    {/* One box, so a phone moves the two to the next line together. */}
    <Box sx={{ display: "flex", gap: 1 }}>
      <Button size="small" variant="tinted-success" disabled={busy} onClick={() => onApprove(request.id)}>
        {t("joinCode.approve")}
      </Button>
      <Button size="small" variant="soft" disabled={busy} sx={{ color: "surface.danger" }} onClick={() => onReject(request)}>
        {t("joinCode.reject")}
      </Button>
    </Box>
  </Box>
  );
};

const JoinCodePanel = ({ course }) => {
  const { t } = useTranslation("courses");
  const p = useJoinCodePanel(course);

  return (
    <Paper variant="outlined" sx={{ p: 2.5, mb: 2, borderRadius: `${RADIUS.menu}px`, boxShadow: "none" }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
        <KeyIcon color="primary" fontSize="small" />
        <Typography fontWeight={700}>{t("joinCode.title")}</Typography>
      </Box>

      {/* A closed course answers its code like a wrong one; said here, or the
          lecturer keeps handing out a code that does not work. */}
      {course.is_active === false && <Alert severity="info" sx={{ mb: 2 }}>{t("joinCode.closed")}</Alert>}

      {p.code ? (
        <>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
            <Typography
              component="span"
              dir="ltr"
              data-testid="join-code"
              sx={{ fontFamily: "monospace", fontSize: "1.6rem", fontWeight: 700, letterSpacing: "0.3em", px: 2.5, py: 0.75, borderRadius: `${RADIUS.menu}px`, bgcolor: "text.primary", color: "background.default" }}
            >
              {p.code}
            </Typography>
            <Tooltip title={t("joinCode.copy")}>
              <IconButton onClick={p.copyCode} aria-label={t("joinCode.copy")}><ContentCopyIcon fontSize="small" /></IconButton>
            </Tooltip>
            <Button size="small" variant="soft" endIcon={<LinkIcon />} onClick={p.copyLink}>{t("joinCode.copyLink")}</Button>
            <Box sx={{ flex: 1 }} />
            <Button size="small" disabled={p.busy} onClick={p.askReplace}>{t("joinCode.newCode")}</Button>
            <Button size="small" disabled={p.busy} onClick={p.askRemove} sx={{ color: "surface.danger" }}>{t("joinCode.remove")}</Button>
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            {t("joinCode.howItWorks")}
          </Typography>
        </>
      ) : (
        <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
          <Typography variant="body2" color="text.secondary" sx={{ flex: 1, minWidth: 220 }}>
            {t("joinCode.pitch")}
          </Typography>
          <Button variant="contained" size="small" disabled={p.busy} onClick={p.createCode}>{t("joinCode.create")}</Button>
        </Box>
      )}

      {p.requests.length > 0 && (
        <Box sx={{ mt: 2 }}>
          <Typography fontWeight={700} sx={{ mb: 0.5 }}>
            {t("joinCode.pending", { count: p.requests.length })}
          </Typography>
          {p.requests.map((request) => (
            <RequestRow key={request.id} request={request} busy={p.busy} onApprove={p.approve} onReject={p.askReject} />
          ))}
        </Box>
      )}

      <ConfirmingDeletionDialog
        open={p.confirmReplace}
        onClose={p.cancelReplace}
        onConfirm={p.replaceCode}
        title={t("joinCode.newCode")}
        confirmLabel={t("joinCode.replaceConfirm")}
        message={t("joinCode.replaceWarning")}
      />
      <ConfirmingDeletionDialog
        open={p.confirmRemove}
        onClose={p.cancelRemove}
        onConfirm={p.removeCode}
        title={t("joinCode.remove")}
        confirmLabel={t("joinCode.remove")}
        message={t("joinCode.removeWarning")}
      />
      <ConfirmingDeletionDialog
        open={Boolean(p.rejecting)}
        onClose={p.cancelReject}
        onConfirm={p.reject}
        title={t("joinCode.rejectTitle")}
        confirmLabel={t("joinCode.reject")}
        message={
          p.rejecting && (
            <Trans
              t={t}
              i18nKey="joinCode.rejectQuestion"
              values={{ student: p.rejecting.display_name || p.rejecting.email }}
              components={{ strong: <strong /> }}
            />
          )
        }
      />
    </Paper>
  );
};

export default JoinCodePanel;
