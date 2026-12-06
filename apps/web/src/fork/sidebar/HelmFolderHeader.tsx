// fork: the header row of a Helm folder (a free group of projects), not a project itself.
import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import type { ContextMenuSource } from "@t3tools/contracts";
import { ChevronDownIcon, FolderIcon, FolderOpenIcon } from "lucide-react";
import { useGT } from "gt-react";
import { memo, useState, type KeyboardEvent } from "react";

import { cn } from "~/lib/utils";
import { contextMenuSourceOf } from "../../contextMenuSource";
import { readLocalApi } from "../../localApi";
import { useUiStateStore } from "../../uiStateStore";
import {
  resolveSidebarFolderDot,
  resolveThreadLastVisitedAt,
} from "../../components/Sidebar.logic";
import { HELM_DROP_CLASS, helmDragProps, helmDropProps } from "./helmDnd";
import { helmLayoutActions, useEditingHelmFolderId } from "./helmLayoutActions";
import type { HelmFolderRow, HelmNodeStyle } from "./helmLayoutModel";
import { HelmNodeGlyph, hasHelmGlyph } from "./HelmNodeGlyph";
import { HelmRails } from "./HelmRails";
import { helmStylePicker } from "./helmStylePickerStore";
import { useHelmDropLabels, useHelmPictureFromFile } from "./helmPicture";

const DOT_CLASS = {
  attention: "bg-warning",
  failed: "bg-error",
  unread: "bg-success",
  working: "bg-info",
} as const;

export const HelmFolderHeader = memo(function HelmFolderHeader(props: {
  row: HelmFolderRow;
  /** Line colours from the top folder down to this one. */
  rails: readonly string[];
  /** Own picture or emoji, shown instead of the folder icon. */
  nodeStyle: HelmNodeStyle | undefined;
  /** Every chat below this folder, for the closed-folder count and status dot. */
  threads: readonly EnvironmentThreadShell[];
  /** Keys of all projects, so a drop can place projects the layout has not seen yet. */
  projectKeys: readonly string[];
}) {
  const gt = useGT();
  const { row, rails } = props;
  const editing = useEditingHelmFolderId() === row.id;
  const [draft, setDraft] = useState(row.name);
  const localLastVisitedAtById = useUiStateStore((state) => state.threadLastVisitedAtById);
  const color = rails[rails.length - 1];
  const dot =
    row.collapsed && props.threads.length > 0
      ? resolveSidebarFolderDot(
          props.threads.map((thread) => ({
            ...thread,
            lastVisitedAt: resolveThreadLastVisitedAt(
              thread.lastVisitedAt,
              localLastVisitedAtById[
                scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id))
              ],
            ),
          })),
        )
      : null;
  const ref = { type: "folder", id: row.id } as const;
  const drag = helmDragProps(ref, !editing);
  const pictureFromFile = useHelmPictureFromFile();
  const labelsFor = useHelmDropLabels();
  const drop = helmDropProps(
    {
      kind: "folder",
      ref,
      collapsed: row.collapsed || !row.hasChildren,
      labels: labelsFor(row.name),
      onHoverOpen: row.collapsed ? () => helmLayoutActions.setCollapsed(row.id, false) : undefined,
      onPicture: (file) => void pictureFromFile(row.id, file),
    },
    props.projectKeys,
  );

  const commit = () => helmLayoutActions.rename(row.id, draft);
  const onInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commit();
    } else if (event.key === "Escape") {
      event.preventDefault();
      helmLayoutActions.stopRename();
    }
  };

  const openMenu = (position: { x: number; y: number }, source: ContextMenuSource) => {
    const api = readLocalApi();
    if (!api) return;
    void api.contextMenu
      .show(
        [
          { id: "new-folder", label: gt`New folder inside` },
          { id: "rename", label: gt`Rename` },
          { id: "style", label: gt`Colour and icon` },
          { id: "remove", label: gt`Delete folder (projects stay)` },
        ],
        position,
        source,
      )
      .then((clicked) => {
        if (clicked === "new-folder") helmLayoutActions.createFolder(row.id, gt`New folder`);
        else if (clicked === "rename") {
          setDraft(row.name);
          helmLayoutActions.startRename(row.id);
        } else if (clicked === "style") helmStylePicker.open(row.id, position);
        else if (clicked === "remove") helmLayoutActions.remove(row.id);
      });
  };

  const hasCount = row.collapsed && props.threads.length > 0;
  const ownRail = !row.collapsed && row.hasChildren;
  return (
    <li
      data-testid="sidebar-helm-folder"
      className={cn(
        "group/helm-folder relative list-none first:mt-0",
        row.depth > 0 ? "pt-2" : "mt-2",
        HELM_DROP_CLASS,
      )}
      {...drag}
      {...drop}
    >
      <HelmRails
        colors={ownRail ? rails : rails.slice(0, -1)}
        ownTop={ownRail ? (row.depth > 0 ? "2rem" : "1.5rem") : undefined}
      />
      <div
        data-sidebar-row={`helm-folder:${row.id}`}
        role="button"
        tabIndex={0}
        aria-expanded={!row.collapsed}
        onClick={() => {
          if (!editing) helmLayoutActions.setCollapsed(row.id, !row.collapsed);
        }}
        onKeyDown={(event) => {
          if (editing) return;
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            helmLayoutActions.setCollapsed(row.id, !row.collapsed);
          }
        }}
        onDoubleClick={() => {
          setDraft(row.name);
          helmLayoutActions.startRename(row.id);
        }}
        onContextMenu={(event) => {
          event.preventDefault();
          openMenu({ x: event.clientX, y: event.clientY }, contextMenuSourceOf(event));
        }}
        style={{ paddingLeft: `calc(var(--sidebar-row-content-inset) + ${row.depth}rem)` }}
        className="flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-(--control-radius) px-(--sidebar-row-content-inset) text-left outline-none hover:bg-sidebar-row-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        {hasHelmGlyph(props.nodeStyle) ? (
          <HelmNodeGlyph style={props.nodeStyle} />
        ) : row.collapsed ? (
          <FolderIcon aria-hidden className="size-4 shrink-0" style={{ color }} />
        ) : (
          <FolderOpenIcon aria-hidden className="size-4 shrink-0" style={{ color }} />
        )}
        {editing ? (
          <input
            autoFocus
            value={draft}
            aria-label={gt`Folder name`}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onInputKeyDown}
            onBlur={commit}
            onClick={(event) => event.stopPropagation()}
            onFocus={(event) => event.currentTarget.select()}
            className="min-w-0 flex-1 rounded-sm bg-sidebar-row-hover px-1 text-sm font-medium text-sidebar-foreground outline-none ring-1 ring-ring"
          />
        ) : (
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-sidebar-foreground/90">
            {row.name}
          </span>
        )}
        {dot ? <span className={cn("size-1.5 shrink-0 rounded-full", DOT_CLASS[dot])} /> : null}
        {hasCount ? (
          <span className="shrink-0 text-xs tabular-nums text-sidebar-muted-foreground">
            {props.threads.length}
          </span>
        ) : null}
        <ChevronDownIcon
          aria-hidden
          className={cn(
            "size-3 shrink-0 text-sidebar-muted-foreground transition-transform",
            row.collapsed && "-rotate-90",
          )}
        />
      </div>
    </li>
  );
});
