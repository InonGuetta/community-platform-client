import { useCallback, useState } from "react";
import { canPromptInstall, promptInstall, isStandalone, isIos } from "../../../utilities/installPrompt";

// The menu's "התקנת האפליקציה" (PRD MOB-1): always there, except inside the
// installed app itself. It opens the browser's own install dialog when the
// browser has offered one. It offers none on iOS, in browsers that install only
// from their own menu, after the reader dismissed it, and where the app is
// already installed — and a page cannot tell those apart. The item used to
// disappear then, which read as "this app cannot be installed"; now it explains
// what to do instead (InstallHelpDialog).
const useInstallPrompt = () => {
  const [helpOpen, setHelpOpen] = useState(false);

  const install = useCallback(async () => {
    if (canPromptInstall()) await promptInstall();
    else setHelpOpen(true);
  }, []);

  return { offer: !isStandalone(), install, ios: isIos(), helpOpen, closeHelp: () => setHelpOpen(false) };
};

export default useInstallPrompt;
