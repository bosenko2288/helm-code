// fork: runs the layout sync with the Helm folder: at start, when the window gets focus, and
// every half minute (Syncthing may have delivered a newer file).
import { useEffect } from "react";

import { useHelmSidebar } from "./useHelmSidebar";
import { getClientSettings } from "../../hooks/useSettings";
import { helmLayoutActions } from "./helmLayoutActions";
import { parseHelmLayout } from "./helmLayoutModel";
import { usePrimaryEnvironmentId } from "../../state/environments";
import { moveHelmIconsToFiles, setHelmLocalEnvironmentId, syncHelmLayout } from "./helmSyncFiles";

const POLL_MS = 30_000;

export function HelmSyncRunner() {
  const helm = useHelmSidebar();
  const environmentId = usePrimaryEnvironmentId();
  const enabled = helm.enabled && environmentId !== null;

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- polls a file and listens to window focus, which only the outside world can report
  useEffect(() => {
    if (!enabled) return;
    setHelmLocalEnvironmentId(environmentId);
    let cancelled = false;
    const run = () => {
      void syncHelmLayout();
    };
    void (async () => {
      await syncHelmLayout();
      if (cancelled) return;
      await moveHelmIconsToFiles(
        parseHelmLayout(getClientSettings().helmSidebarLayout),
        (id, icon) => helmLayoutActions.setStyle(id, { icon }),
      );
    })();
    const timer = setInterval(run, POLL_MS);
    window.addEventListener("focus", run);
    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener("focus", run);
    };
  }, [enabled, environmentId]);

  return null;
}
