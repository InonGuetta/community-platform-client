import { useCallback, useState } from "react";
import { promptInstall, isStandalone, isIos } from "../../../utilities/installPrompt";

// The menu's "התקנת האפליקציה" (PRD MOB-1): always there, except inside the
// installed app itself. It opens the browser's own dialog — to install the app,
// or to open it where it is installed already (promptInstall). Where the browser
// has no dialog to open — iOS, and browsers that install only from their own
// menu — it explains what to do instead (InstallHelpDialog).
const useInstallPrompt = () => {
  const [helpOpen, setHelpOpen] = useState(false);

  const install = useCallback(async () => {
    if ((await promptInstall()) === "unavailable") setHelpOpen(true);
  }, []);

  return { offer: !isStandalone(), install, ios: isIos(), helpOpen, closeHelp: () => setHelpOpen(false) };
};

export default useInstallPrompt;
