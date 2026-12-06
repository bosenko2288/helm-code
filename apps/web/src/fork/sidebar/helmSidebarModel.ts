// fork: Helm Code sidebar model. Pure logic, no React: folder tree by path, thread order by state.
import {
  hasUnseenCompletion,
  resolveThreadListRowStatus,
  type ThreadListRowStatusInput,
} from "@t3tools/client-runtime/state/thread-status";
import {
  resolveThreadActivityTimestamp,
  toSortableTimestamp,
} from "@t3tools/client-runtime/state/thread-sort";
import {
  normalizeProjectPathForComparison,
  normalizeProjectPathForDispatch,
} from "@t3tools/shared/path";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { isLatestRunSettled } from "../../session-logic";

export type HelmThreadBand = "needs-action" | "idle" | "working";

export type HelmThreadInput = ThreadListRowStatusInput &
  Pick<
    EnvironmentThreadShell,
    "interactionMode" | "hasActionableProposedPlan" | "latestUserMessageAt" | "updatedAt"
  >;

const BAND_RANK: Record<HelmThreadBand, number> = { "needs-action": 0, idle: 1, working: 2 };

/**
 * Needs action: approval, question, guest request, unseen failure or limit, plan ready, unseen completion.
 * Working: the agent is running or preparing. Everything else is idle.
 */
export function resolveHelmThreadBand(thread: HelmThreadInput): HelmThreadBand {
  switch (resolveThreadListRowStatus(thread)) {
    case "approval":
    case "input":
    case "request":
    case "failed":
    case "limited":
      return "needs-action";
    case "working":
    case "preparing":
      return "working";
    default:
      break;
  }
  const planReady =
    !thread.hasPendingUserInput &&
    thread.interactionMode === "plan" &&
    thread.hasActionableProposedPlan &&
    isLatestRunSettled(thread.latestRun, thread.runtime);
  if (planReady || hasUnseenCompletion(thread)) return "needs-action";
  return "idle";
}

/** Needs action first, then the rest by last activity, working last. Newest first inside a band. */
export function orderThreadsForHelm<T extends HelmThreadInput>(
  threads: readonly T[],
  /** The row reads the newer of the server and local visit time; pass the same to agree with it. */
  visitedAt?: (thread: T) => string | null | undefined,
): T[] {
  const keyed = threads.map((thread, index) => ({
    thread,
    index,
    rank: BAND_RANK[
      resolveHelmThreadBand(visitedAt ? { ...thread, lastVisitedAt: visitedAt(thread) } : thread)
    ],
    at: toSortableTimestamp(resolveThreadActivityTimestamp(thread) ?? undefined) ?? 0,
  }));
  keyed.sort((a, b) => a.rank - b.rank || b.at - a.at || a.index - b.index);
  return keyed.map((entry) => entry.thread);
}

export interface HelmTreeFolder {
  readonly projectKey: string;
  readonly workspaceRoot: string;
}

export interface HelmFolderNode<F extends HelmTreeFolder> {
  readonly folder: F;
  readonly depth: number;
  readonly parentKey: string | null;
  /** The path below the parent folder, e.g. `Odoo` for Zarina\Odoo; the full title is the caller's. */
  readonly relativeName: string | null;
}

function pathSeparatorAfter(parent: string, child: string): string | null {
  const next = child.charAt(parent.length);
  return next === "/" || next === "\\" ? next : null;
}

function isProperAncestor(parent: string, child: string): boolean {
  if (parent.length === 0 || child.length <= parent.length) return false;
  if (!child.startsWith(parent)) return false;
  const last = parent.charAt(parent.length - 1);
  // A root such as C:\ or / already ends with its separator.
  return last === "/" || last === "\\" || pathSeparatorAfter(parent, child) !== null;
}

/**
 * Nests folders by workspace path: the parent is the registered folder with the longest path
 * that contains this one. Folders keep input order, children follow their parent depth-first.
 */
export function buildHelmFolderTree<F extends HelmTreeFolder>(
  folders: readonly F[],
): HelmFolderNode<F>[] {
  const normalized = folders.map((folder) =>
    normalizeProjectPathForComparison(folder.workspaceRoot),
  );
  const dispatch = folders.map((folder) => normalizeProjectPathForDispatch(folder.workspaceRoot));
  const parentIndex: number[] = folders.map((_, childIndex) => {
    let best = -1;
    for (let candidate = 0; candidate < folders.length; candidate += 1) {
      if (candidate === childIndex) continue;
      if (!isProperAncestor(normalized[candidate]!, normalized[childIndex]!)) continue;
      if (best === -1 || normalized[candidate]!.length > normalized[best]!.length) best = candidate;
    }
    return best;
  });
  const children = new Map<number, number[]>();
  parentIndex.forEach((parent, child) => {
    const list = children.get(parent) ?? [];
    list.push(child);
    children.set(parent, list);
  });
  const out: HelmFolderNode<F>[] = [];
  const visit = (index: number, depth: number) => {
    const parent = parentIndex[index]!;
    const relative =
      parent === -1
        ? null
        : dispatch[index]!.slice(dispatch[parent]!.length).replace(/^[\\/]+/, "") || null;
    out.push({
      folder: folders[index]!,
      depth,
      parentKey: parent === -1 ? null : folders[parent]!.projectKey,
      relativeName: relative,
    });
    for (const child of children.get(index) ?? []) visit(child, depth + 1);
  };
  for (const root of children.get(-1) ?? []) visit(root, 0);
  return out;
}

/** Thread counts per folder including every folder nested below it. */
export function rollupFolderCounts<F extends HelmTreeFolder>(
  nodes: readonly HelmFolderNode<F>[],
  ownCountByKey: ReadonlyMap<string, number>,
): Map<string, number> {
  const totals = new Map<string, number>();
  const parentOf = new Map(nodes.map((node) => [node.folder.projectKey, node.parentKey] as const));
  for (const node of nodes) {
    const own = ownCountByKey.get(node.folder.projectKey) ?? 0;
    let key: string | null = node.folder.projectKey;
    while (key !== null) {
      totals.set(key, (totals.get(key) ?? 0) + own);
      key = parentOf.get(key) ?? null;
    }
  }
  return totals;
}

export type HelmShapedFolderOf<
  T,
  F extends { readonly group: HelmTreeFolder; readonly threads: readonly T[] },
> = Omit<F, "threads"> & {
  readonly threads: T[];
  readonly depth: number;
  readonly parentKey: string | null;
  readonly relativeName: string | null;
  readonly totalThreadCount: number;
};

/** The stock layout: folders as given, one level deep, threads untouched. */
export function plainHelmFolders<
  T,
  F extends { readonly group: HelmTreeFolder; readonly threads: readonly T[] },
>(folders: readonly F[]): Array<HelmShapedFolderOf<T, F>> {
  return folders.map((entry) => ({
    ...entry,
    threads: [...entry.threads],
    depth: 0,
    parentKey: null,
    relativeName: null,
    totalThreadCount: entry.threads.length,
  }));
}

export interface HelmShapedFolder<F extends { readonly group: HelmTreeFolder }> {
  readonly folder: F;
  readonly depth: number;
  readonly parentKey: string | null;
  readonly relativeName: string | null;
  /** Own threads plus those of every nested folder, for the header count. */
  readonly totalThreadCount: number;
}

/**
 * Orders folders as a tree and each folder's own threads by state.
 * Child threads stay in the child folder; the parent only counts them.
 */
export function shapeHelmFolders<
  T extends HelmThreadInput,
  F extends { readonly group: HelmTreeFolder; readonly threads: readonly T[] },
>(
  folders: readonly F[],
  visitedAt?: (thread: T) => string | null | undefined,
): Array<Omit<F, "threads"> & { readonly threads: T[] } & Omit<HelmShapedFolder<F>, "folder">> {
  const byKey = new Map(folders.map((entry) => [entry.group.projectKey, entry] as const));
  const nodes = buildHelmFolderTree(
    folders.map((entry) => ({
      projectKey: entry.group.projectKey,
      workspaceRoot: entry.group.workspaceRoot,
    })),
  );
  const totals = rollupFolderCounts(
    nodes,
    new Map(folders.map((entry) => [entry.group.projectKey, entry.threads.length] as const)),
  );
  return nodes.map((node) => {
    const entry = byKey.get(node.folder.projectKey)!;
    return {
      ...entry,
      threads: orderThreadsForHelm(entry.threads, visitedAt),
      depth: node.depth,
      parentKey: node.parentKey,
      relativeName: node.relativeName,
      totalThreadCount: totals.get(node.folder.projectKey) ?? entry.threads.length,
    };
  });
}

export interface HelmCollapsibleFolder<T> {
  readonly group: { readonly projectKey: string };
  readonly parentKey: string | null;
  readonly collapsed: boolean;
  readonly threads: readonly T[];
  readonly hiddenThreads: readonly T[];
}

/**
 * Folders under a closed folder are not drawn; the closed one counts their chats as hidden,
 * so its dot and count still show that something below needs you. `keepVisible` keeps a
 * nested folder drawn when it holds the open thread. Input must list parents before children.
 */
export function collapseHelmFolders<T, F extends HelmCollapsibleFolder<T>>(
  folders: readonly F[],
  keepVisible?: (thread: T) => boolean,
): F[] {
  const byKey = new Map(folders.map((folder) => [folder.group.projectKey, folder] as const));
  const extraHidden = new Map<string, T[]>();
  const hasClosedAncestor = (folder: F): boolean => {
    for (let key = folder.parentKey; key !== null;) {
      const parent = byKey.get(key);
      if (parent === undefined) return false;
      if (parent.collapsed) return true;
      key = parent.parentKey;
    }
    return false;
  };
  for (const folder of folders) {
    for (let key = folder.parentKey; key !== null;) {
      const parent = byKey.get(key);
      if (parent === undefined) break;
      if (parent.collapsed) {
        const list = extraHidden.get(key) ?? [];
        list.push(...folder.threads, ...folder.hiddenThreads);
        extraHidden.set(key, list);
      }
      key = parent.parentKey;
    }
  }
  return folders
    .filter(
      (folder) =>
        !hasClosedAncestor(folder) ||
        (keepVisible !== undefined && folder.threads.some(keepVisible)),
    )
    .map((folder) => {
      const extra = extraHidden.get(folder.group.projectKey);
      return extra === undefined
        ? folder
        : { ...folder, hiddenThreads: [...folder.hiddenThreads, ...extra] };
    });
}

/** A stable colour per project, so a folder and its chats share one line colour. */
export function helmFolderColor(projectKey: string): string {
  let hash = 0;
  for (const char of projectKey) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return `hsl(${(hash * 137) % 360} 62% 58%)`;
}

/** Per folder: the colours of its ancestors from the top, then its own. Parents come first in `folders`. */
export function helmFolderRails(
  folders: ReadonlyArray<{
    readonly group: { readonly projectKey: string };
    readonly parentKey: string | null;
  }>,
): Map<string, readonly string[]> {
  const rails = new Map<string, readonly string[]>();
  for (const folder of folders) {
    const inherited = folder.parentKey === null ? undefined : rails.get(folder.parentKey);
    rails.set(folder.group.projectKey, [
      ...(inherited ?? []),
      helmFolderColor(folder.group.projectKey),
    ]);
  }
  return rails;
}

/** How many of these threads are waiting for the user. */
export function countHelmNeedsAction<T extends HelmThreadInput>(
  threads: readonly T[],
  visitedAt?: (thread: T) => string | null | undefined,
): number {
  let count = 0;
  for (const thread of threads) {
    const input = visitedAt ? { ...thread, lastVisitedAt: visitedAt(thread) } : thread;
    if (resolveHelmThreadBand(input) === "needs-action") count += 1;
  }
  return count;
}
