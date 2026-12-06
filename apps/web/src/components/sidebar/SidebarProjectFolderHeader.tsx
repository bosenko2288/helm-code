import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import { groupIconFallbacks } from "@t3tools/client-runtime/state/project-grouping";
import type { ContextMenuSource } from "@t3tools/contracts";
import { ChevronDownIcon, PlusIcon } from "lucide-react";
import { msg, T, useGT, useMessages, Var } from "gt-react";
import { memo, type HTMLAttributes } from "react";

import { cn } from "~/lib/utils";
import { HELM_DROP_CLASS } from "../../fork/sidebar/helmDnd"; // fork
import { HelmRails } from "../../fork/sidebar/HelmRails"; // fork
import { HelmNodeGlyph, hasHelmGlyph } from "../../fork/sidebar/HelmNodeGlyph"; // fork
import type { HelmNodeStyle } from "../../fork/sidebar/helmLayoutModel"; // fork
import { contextMenuSourceOf } from "../../contextMenuSource";
import type { SidebarProjectSnapshot } from "../../sidebarProjectGrouping";
import { useUiStateStore } from "../../uiStateStore";
import { resolveSidebarFolderDot, resolveThreadLastVisitedAt } from "../Sidebar.logic";
import { ProjectFavicon } from "../ProjectFavicon";
import { Button } from "../ui/button";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";

const FOLDER_DOT_CLASS_NAME = {
  attention: "bg-warning",
  failed: "bg-error",
  unread: "bg-success",
  working: "bg-info",
} as const;

const FOLDER_DOT_LABEL = {
  attention: msg({ context: "project folder status, read after its name" })`, needs you`,
  failed: msg({ context: "project folder status, read after its name" })`, failed`,
  unread: msg({ context: "project folder status, read after its name" })`, done`,
  working: msg({ context: "project folder status, read after its name" })`, working`,
} as const;

/** The folder's sidebar tree row; its thread rows name it as their parent. */
export function sidebarFolderRowId(projectKey: string) {
  return `folder:${projectKey}`;
}

/**
 * A project folder in the boring sidebar. It reads like a shelf header: a trailing
 * count and chevron, with the count only while closed and a status dot whenever hidden
 * threads need you.
 */
export const SidebarProjectFolderHeader = memo(function SidebarProjectFolderHeader(props: {
  group: SidebarProjectSnapshot;
  collapsed: boolean;
  hiddenThreads: readonly EnvironmentThreadShell[];
  /** fork: nesting level in the Helm tree; 0 is a top-level folder. */
  depth?: number;
  /** fork: line colours from the top folder down to this one. */
  rails?: readonly string[];
  /** fork: own picture or emoji, shown instead of the project icon. */
  nodeStyle?: HelmNodeStyle | undefined;
  /** fork: chats of projects nested below, counted while this project is closed. */
  nestedThreads?: readonly EnvironmentThreadShell[] | undefined;
  /** fork: draw this folder's own line (it is open and has chats or nested folders). */
  ownRail?: boolean;
  /** fork: drag-and-drop handlers for moving the project between Helm folders. */
  liProps?: HTMLAttributes<HTMLLIElement> | undefined;
  onToggle: (group: SidebarProjectSnapshot) => void;
  onNewThread: (group: SidebarProjectSnapshot) => void;
  onContextMenu: (
    group: SidebarProjectSnapshot,
    position: { x: number; y: number },
    source: ContextMenuSource,
  ) => void;
}) {
  const gt = useGT();
  const m = useMessages();
  const { group, collapsed, hiddenThreads } = props;
  const rowId = sidebarFolderRowId(group.projectKey);
  const localLastVisitedAtById = useUiStateStore((state) => state.threadLastVisitedAtById);
  const summaryThreads = props.nestedThreads?.length // fork
    ? [...hiddenThreads, ...props.nestedThreads]
    : hiddenThreads;
  const hasHiddenThreads = summaryThreads.length > 0;
  const dot = hasHiddenThreads
    ? resolveSidebarFolderDot(
        summaryThreads.map((thread) => ({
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
  const hasCount = collapsed && summaryThreads.length > 0;
  return (
    <li
      data-testid="sidebar-project-folder"
      // fork: a nested folder pads instead of margining, so its ancestors' lines run unbroken.
      className={cn(
        "group/project-folder relative list-none first:mt-0",
        (props.depth ?? 0) > 0 ? "pt-2" : "mt-2",
        props.liProps && HELM_DROP_CLASS,
      )}
      {...props.liProps}
    >
      <HelmRails
        colors={
          props.rails ? (props.ownRail ? props.rails : props.rails.slice(0, props.depth ?? 0)) : []
        }
        ownTop={props.ownRail ? ((props.depth ?? 0) > 0 ? "2rem" : "1.5rem") : undefined}
      />
      <button
        type="button"
        data-sidebar-row={rowId}
        aria-expanded={!collapsed}
        onClick={() => props.onToggle(group)}
        onContextMenu={(event) => {
          event.preventDefault();
          props.onContextMenu(
            group,
            { x: event.clientX, y: event.clientY },
            contextMenuSourceOf(event),
          );
        }}
        style={
          props.depth
            ? { paddingLeft: `calc(var(--sidebar-row-content-inset) + ${props.depth}rem)` }
            : undefined
        }
        className="flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-(--control-radius) px-(--sidebar-row-content-inset) text-left outline-none hover:bg-sidebar-row-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        {hasHelmGlyph(props.nodeStyle) ? (
          <HelmNodeGlyph style={props.nodeStyle} />
        ) : (
          <ProjectFavicon
            project={group}
            fallbackProjects={groupIconFallbacks(group.memberProjects, group)}
            className="size-4 shrink-0"
          />
        )}
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-sidebar-foreground/90">
          {group.displayName}
        </span>
        {dot ? (
          <span className={cn("size-1.5 shrink-0 rounded-full", FOLDER_DOT_CLASS_NAME[dot])}>
            <span className="sr-only">{m(FOLDER_DOT_LABEL[dot])}</span>
          </span>
        ) : null}
        {/* Widens to the new-thread button while it shows; empty, it also gives back its flex gap. */}
        <span
          className={cn(
            "flex min-w-0 shrink-0 justify-end group-hover/project-folder:min-w-4 group-has-[[data-sidebar-action-for]:focus]/project-folder:min-w-4 pointer-coarse:min-w-4",
            !hasCount &&
              "-ml-2.5 group-hover/project-folder:ml-0 group-has-[[data-sidebar-action-for]:focus]/project-folder:ml-0 pointer-coarse:ml-0",
          )}
        >
          {hasCount ? (
            <span className="text-xs tabular-nums text-sidebar-muted-foreground group-hover/project-folder:invisible group-has-[[data-sidebar-action-for]:focus]/project-folder:invisible pointer-coarse:invisible">
              {summaryThreads.length}
            </span>
          ) : null}
        </span>
        <ChevronDownIcon
          aria-hidden
          className={cn(
            "size-3 shrink-0 text-sidebar-muted-foreground transition-transform",
            collapsed && "-rotate-90",
          )}
        />
      </button>
      {/* Sits over the count, which hides on hover or focus, and left of the chevron. */}
      <span
        style={(props.depth ?? 0) > 0 ? { top: "0.5rem" } : undefined}
        className="absolute inset-y-0 right-6 flex items-center opacity-0 focus-within:opacity-100 group-hover/project-folder:opacity-100 pointer-coarse:opacity-100"
      >
        <SharedTooltipTrigger
          render={
            <Button
              data-sidebar-action-for={rowId}
              size="icon-xs"
              variant="ghost-muted"
              aria-label={gt`New thread in ${{ project: group.displayName }}`}
              onClick={() => props.onNewThread(group)}
            />
          }
          label={
            <>
              <T>
                New thread in <Var>{group.displayName}</Var>
              </T>
            </>
          }
        >
          <PlusIcon aria-hidden />
        </SharedTooltipTrigger>
      </span>
    </li>
  );
});
