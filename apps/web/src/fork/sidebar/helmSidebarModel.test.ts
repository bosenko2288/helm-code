import { describe, expect, it } from "vite-plus/test";

import {
  countHelmNeedsAction,
  countHelmWorking,
  filterHelmFocusThreads,
  helmNodeColor,
  orderHelmFolderThreads,
  orderThreadsForHelm,
  resolveHelmThreadBand,
  type HelmThreadInput,
} from "./helmSidebarModel";

type TestThread = HelmThreadInput & { readonly id: string };

function thread(id: string, overrides: Partial<TestThread> = {}): TestThread {
  return {
    id,
    hasPendingApprovals: false,
    hasPendingUserInput: false,
    pendingSubagentRequest: null,
    pendingGuestMessageCount: 0,
    runtime: null,
    blockedOnThreadWait: false,
    connectionPhase: undefined,
    remoteWorking: false,
    pendingBackgroundTasks: [],
    latestRun: null,
    lastVisitedAt: "2026-03-09T12:00:00.000Z",
    interactionMode: "default",
    hasActionableProposedPlan: false,
    latestUserMessageAt: "2026-03-09T10:00:00.000Z",
    updatedAt: "2026-03-09T10:00:00.000Z",
    ...overrides,
  } as unknown as TestThread;
}

const running = { status: "running", activeRunId: "run-1" } as never;
const idle = { status: "idle", activeRunId: null } as never;

function completedRun(completedAt: string) {
  return {
    runId: "run-1",
    status: "completed",
    assistantMessageId: null,
    requestedAt: "2026-03-09T09:00:00.000Z",
    startedAt: "2026-03-09T09:00:00.000Z",
    completedAt,
  } as never;
}

describe("resolveHelmThreadBand", () => {
  it("puts approvals and questions in needs-action", () => {
    expect(resolveHelmThreadBand(thread("a", { hasPendingApprovals: true }))).toBe("needs-action");
    expect(resolveHelmThreadBand(thread("b", { hasPendingUserInput: true }))).toBe("needs-action");
    expect(resolveHelmThreadBand(thread("c", { pendingGuestMessageCount: 2 }))).toBe(
      "needs-action",
    );
  });

  it("treats a running agent as working", () => {
    expect(resolveHelmThreadBand(thread("a", { runtime: running }))).toBe("working");
  });

  it("lets an approval beat the running state", () => {
    expect(
      resolveHelmThreadBand(thread("a", { runtime: running, hasPendingApprovals: true })),
    ).toBe("needs-action");
  });

  it("marks a completion the user has not opened as needs-action, then idle once seen", () => {
    const unseen = thread("a", {
      runtime: idle,
      latestRun: completedRun("2026-03-09T11:00:00.000Z"),
      lastVisitedAt: "2026-03-09T10:00:00.000Z",
    });
    const seen = thread("b", {
      runtime: idle,
      latestRun: completedRun("2026-03-09T11:00:00.000Z"),
      lastVisitedAt: "2026-03-09T11:30:00.000Z",
    });
    expect(resolveHelmThreadBand(unseen)).toBe("needs-action");
    expect(resolveHelmThreadBand(seen)).toBe("idle");
  });

  it("calls a quiet thread idle", () => {
    expect(resolveHelmThreadBand(thread("a"))).toBe("idle");
  });
});

describe("orderThreadsForHelm", () => {
  it("orders needs-action, then idle by newest activity, then working", () => {
    const ordered = orderThreadsForHelm([
      thread("working", { runtime: running, latestUserMessageAt: "2026-03-09T15:00:00.000Z" }),
      thread("idle-old", { latestUserMessageAt: "2026-03-09T08:00:00.000Z" }),
      thread("idle-new", { latestUserMessageAt: "2026-03-09T14:00:00.000Z" }),
      thread("approval", {
        hasPendingApprovals: true,
        latestUserMessageAt: "2026-03-09T07:00:00.000Z",
      }),
    ]);
    expect(ordered.map((entry) => entry.id)).toEqual([
      "approval",
      "idle-new",
      "idle-old",
      "working",
    ]);
  });

  it("keeps input order for equal activity and does not mutate the input", () => {
    const input = [thread("a"), thread("b"), thread("c")];
    const copy = [...input];
    expect(orderThreadsForHelm(input).map((entry) => entry.id)).toEqual(["a", "b", "c"]);
    expect(input).toEqual(copy);
  });
});

describe("orderHelmFolderThreads", () => {
  it("orders each folder's threads and leaves the rest alone", () => {
    const folders = [
      { name: "z", threads: [thread("idle"), thread("ask", { hasPendingApprovals: true })] },
      { name: "o", threads: [thread("work", { runtime: running }), thread("quiet")] },
    ];
    const ordered = orderHelmFolderThreads<TestThread, (typeof folders)[number]>(folders);
    expect(ordered.map((entry) => entry.name)).toEqual(["z", "o"]);
    expect(ordered[0]!.threads.map((entry) => entry.id)).toEqual(["ask", "idle"]);
    expect(ordered[1]!.threads.map((entry) => entry.id)).toEqual(["quiet", "work"]);
  });
});

describe("helmNodeColor", () => {
  it("keeps a colour the same between calls", () => {
    expect(helmNodeColor(undefined, "env:project-1")).toBe(
      helmNodeColor(undefined, "env:project-1"),
    );
    expect(helmNodeColor(undefined, "env:project-1")).toMatch(/^hsl\(\d+ 62% 58%\)$/);
  });
});

describe("countHelmNeedsAction", () => {
  it("counts only the chats that wait for the user", () => {
    const threads = [
      thread("a", { hasPendingApprovals: true }),
      thread("b", { runtime: running }),
      thread("c"),
      thread("d", { hasPendingUserInput: true }),
    ];
    expect(countHelmNeedsAction(threads)).toBe(2);
  });
});

describe("focus filter", () => {
  const threads = [
    thread("a", { hasPendingApprovals: true }),
    thread("b", { runtime: running }),
    thread("c"),
    thread("d", { hasPendingUserInput: true }),
    thread("e", { runtime: idle }),
  ];

  it("keeps the chats that wait for the user or work, in their order", () => {
    expect(filterHelmFocusThreads(threads).map((entry) => entry.id)).toEqual(["a", "b", "d"]);
  });

  it("counts the working chats apart from the waiting ones", () => {
    expect(countHelmWorking(threads)).toBe(1);
    expect(countHelmNeedsAction(threads)).toBe(2);
  });

  it("uses the visit time the caller gives, as the rows do", () => {
    const finished = thread("f", {
      latestRun: completedRun("2026-03-09T11:00:00.000Z"),
      lastVisitedAt: "2026-03-09T10:00:00.000Z",
    });
    expect(filterHelmFocusThreads([finished]).length).toBe(1);
    expect(filterHelmFocusThreads([finished], () => "2026-03-09T12:00:00.000Z").length).toBe(0);
  });
});

describe("helmNodeColor with a chosen colour", () => {
  it("prefers the colour set for the node", () => {
    expect(helmNodeColor({ a: { color: "#ff0000" } }, "a")).toBe("#ff0000");
    expect(helmNodeColor({ a: {} }, "a")).toMatch(/^hsl\(/);
  });
});
