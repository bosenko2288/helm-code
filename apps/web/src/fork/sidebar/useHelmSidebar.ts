// fork: Helm Code sidebar settings and the visit-time lookup the rows use.
import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { useCallback } from "react";

import { resolveThreadLastVisitedAt } from "../../components/Sidebar.logic";
import { useClientSettings } from "../../hooks/useSettings";
import { useUiStateStore } from "../../uiStateStore";

export function useHelmSidebar() {
  const enabled = useClientSettings((settings) => settings.helmSidebarEnabled);
  const allChats = useClientSettings((settings) => settings.helmSidebarAllChats);
  const localLastVisitedAtById = useUiStateStore((state) => state.threadLastVisitedAtById);
  const visitedAt = useCallback(
    (thread: EnvironmentThreadShell) =>
      resolveThreadLastVisitedAt(
        thread.lastVisitedAt,
        localLastVisitedAtById[scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id))],
      ),
    [localLastVisitedAtById],
  );
  return { enabled, allChats, visitedAt };
}
