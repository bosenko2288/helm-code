// fork: reads and edits the Helm sidebar layout stored in the client settings.
import { useSyncExternalStore } from "react";

import {
  getClientSettings,
  updateClientSettings,
  useClientSettings,
} from "../../hooks/useSettings";
import { randomUUID } from "../../lib/utils";
import { scheduleHelmLayoutWrite } from "./helmSyncFiles";
import {
  addHelmFolder,
  moveHelmNode,
  moveHelmNodeToRoot,
  parseHelmLayout,
  removeHelmFolder,
  renameHelmFolder,
  serializeHelmLayout,
  setAllHelmFoldersCollapsed,
  setHelmNodeStyle,
  setHelmFolderCollapsed,
  type HelmDropZone,
  type HelmLayout,
  type HelmNodeRef,
} from "./helmLayoutModel";

export function useHelmLayout(): HelmLayout {
  const raw = useClientSettings((settings) => settings.helmSidebarLayout);
  return parseHelmLayout(raw);
}

// Edits read the latest stored layout, so two quick edits do not overwrite each other.
function edit(change: (layout: HelmLayout) => HelmLayout): void {
  const current = parseHelmLayout(getClientSettings().helmSidebarLayout);
  const changed = change(current);
  if (changed === current) return;
  const next = { ...changed, updatedAt: Date.now() }; // fork: the newer copy wins when syncing
  void updateClientSettings({ helmSidebarLayout: serializeHelmLayout(next) });
  scheduleHelmLayoutWrite();
}

let editingFolderId: string | null = null;
const editingListeners = new Set<() => void>();

function setEditingFolderId(id: string | null): void {
  if (editingFolderId === id) return;
  editingFolderId = id;
  for (const listener of editingListeners) listener();
}

export function useEditingHelmFolderId(): string | null {
  return useSyncExternalStore(
    (listener) => {
      editingListeners.add(listener);
      return () => {
        editingListeners.delete(listener);
      };
    },
    () => editingFolderId,
    () => null,
  );
}

export const helmLayoutActions = {
  /** Adds a folder, at the top level or inside `parentId`, and opens its name for editing. */
  createFolder(parentId: string | null, name: string): void {
    const id = randomUUID();
    edit((layout) => addHelmFolder(layout, { id, name, parentId }));
    setEditingFolderId(id);
  },
  startRename: (id: string) => setEditingFolderId(id),
  stopRename: () => setEditingFolderId(null),
  rename(id: string, name: string): void {
    edit((layout) => renameHelmFolder(layout, id, name));
    setEditingFolderId(null);
  },
  remove: (id: string) => edit((layout) => removeHelmFolder(layout, id)),
  setCollapsed: (id: string, collapsed: boolean) =>
    edit((layout) => setHelmFolderCollapsed(layout, id, collapsed)),
  setStyle: (
    id: string,
    change: { color?: string | null; emoji?: string | null; icon?: string | null },
  ) => edit((layout) => setHelmNodeStyle(layout, id, change)),
  setAllCollapsed: (collapsed: boolean) =>
    edit((layout) => setAllHelmFoldersCollapsed(layout, collapsed)),
  drop: (
    dragged: HelmNodeRef,
    target: HelmNodeRef,
    zone: HelmDropZone,
    projectKeys: readonly string[],
  ) => edit((layout) => moveHelmNode(layout, dragged, target, zone, projectKeys)),
  dropOnRoot: (dragged: HelmNodeRef, projectKeys: readonly string[]) =>
    edit((layout) => moveHelmNodeToRoot(layout, dragged, projectKeys)),
};
