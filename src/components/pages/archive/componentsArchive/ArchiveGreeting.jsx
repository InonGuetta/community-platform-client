import Box from "@mui/material/Box";
import { Trans, useTranslation } from "react-i18next";
import { useGreeting } from "./useGreeting";

// "בוקר טוב, דנה" / "Good evening, Dana" — the part of the day on the reader's
// clock, in the interface language, with the display name as they wrote it
// (<bdi>: a Hebrew name in an English sentence keeps its own direction; the
// kicker is drawn in capitals, but a name is shown as it was written — UI_UX_FIXES 4.8).
//
// The archive's greeting, PageHeader's `lead`: a large bold line above the
// title, the name in the accent (the owner asked for it more prominent than
// the small kicker Redesign v4 gave it).
const ArchiveGreeting = ({ name }) => {
  const { t } = useTranslation("archive");
  const part = useGreeting();
  const greeting = t(`greeting.${part}`);

  return name ? (
    <Trans t={t} i18nKey="greeting.named" values={{ greeting, name }} components={{ name: <Box component="bdi" sx={{ color: "primary.main" }} /> }} />
  ) : (
    greeting
  );
};

export default ArchiveGreeting;
