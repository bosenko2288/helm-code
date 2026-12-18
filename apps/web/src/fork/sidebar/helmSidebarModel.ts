// fork: Helm Code sidebar model. Pure logic, no React: thread order and state, colours, counts.
import {
  hasUnseenCompletion,
  resolveThreadListRowStatus,
  type ThreadListRowStatusInput,
} from "@t3tools/client-runtime/state/thread-status";
import {
  resolveThreadActivityTimestamp,
  toSortableTimestamp,
} from "@t3tools/client-runtime/state/thread-sort";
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

/** Orders each folder's own threads by state; folders and everything else stay as given. */
export function orderHelmFolderThreads<
  T extends HelmThreadInput,
  F extends { readonly threads: readonly T[] },
>(
  folders: readonly F[],
  visitedAt?: (thread: T) => string | null | undefined,
): Array<Omit<F, "threads"> & { readonly threads: T[] }> {
  return folders.map((entry) => ({
    ...entry,
    threads: orderThreadsForHelm(entry.threads, visitedAt),
  }));
}

/** A stable colour per project, so a folder and its chats share one line colour. */
/** The colour a node was given, or an automatic one from its id. */
export function helmNodeColor(
  styles: Readonly<Record<string, { readonly color?: string }>> | undefined,
  id: string,
): string {
  return styles?.[id]?.color ?? helmFolderColor(id);
}

function helmFolderColor(projectKey: string): string {
  let hash = 0;
  for (const char of projectKey) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return `hsl(${(hash * 137) % 360} 62% 58%)`;
}

function bandOf<T extends HelmThreadInput>(
  thread: T,
  visitedAt?: (thread: T) => string | null | undefined,
): HelmThreadBand {
  return resolveHelmThreadBand(
    visitedAt ? { ...thread, lastVisitedAt: visitedAt(thread) } : thread,
  );
}

/** How many of these threads are waiting for the user. */
export function countHelmNeedsAction<T extends HelmThreadInput>(
  threads: readonly T[],
  visitedAt?: (thread: T) => string | null | undefined,
): number {
  return threads.filter((thread) => bandOf(thread, visitedAt) === "needs-action").length;
}

/** How many of these threads have an agent running. */
export function countHelmWorking<T extends HelmThreadInput>(
  threads: readonly T[],
  visitedAt?: (thread: T) => string | null | undefined,
): number {
  return threads.filter((thread) => bandOf(thread, visitedAt) === "working").length;
}

/** What the focus filter keeps: chats that wait for the user or have an agent running. */
export function filterHelmFocusThreads<T extends HelmThreadInput>(
  threads: readonly T[],
  visitedAt?: (thread: T) => string | null | undefined,
): T[] {
  return threads.filter((thread) => bandOf(thread, visitedAt) !== "idle");
}
