import { describe, expect, it } from "vite-plus/test";

import {
  buildHelmFolderTree,
  collapseHelmFolders,
  countHelmNeedsAction,
  helmFolderColor,
  helmFolderRails,
  orderThreadsForHelm,
  resolveHelmThreadBand,
  rollupFolderCounts,
  shapeHelmFolders,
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

describe("buildHelmFolderTree", () => {
  const zarina = { projectKey: "zarina", workspaceRoot: "D:\\Helm\\Me\\Projects\\Zarina" };
  const odoo = { projectKey: "odoo", workspaceRoot: "D:\\Helm\\Me\\Projects\\Zarina\\Odoo" };
  const plast = { projectKey: "plast", workspaceRoot: "D:\\Helm\\Me\\Projects\\Plast" };

  it("nests a folder under the registered folder that contains it", () => {
    const tree = buildHelmFolderTree([odoo, zarina, plast]);
    expect(tree.map((node) => [node.folder.projectKey, node.depth, node.parentKey])).toEqual([
      ["zarina", 0, null],
      ["odoo", 1, "zarina"],
      ["plast", 0, null],
    ]);
    expect(tree[1]!.relativeName).toBe("Odoo");
  });

  it("matches Windows paths without caring for case, slashes or a trailing separator", () => {
    const tree = buildHelmFolderTree([
      { projectKey: "p", workspaceRoot: "d:/helm/me/projects/zarina/" },
      { projectKey: "c", workspaceRoot: "D:\\Helm\\Me\\Projects\\Zarina\\Odoo\\" },
    ]);
    expect(tree.map((node) => [node.folder.projectKey, node.depth])).toEqual([
      ["p", 0],
      ["c", 1],
    ]);
  });

  it("does not treat a name prefix as a parent", () => {
    const tree = buildHelmFolderTree([
      { projectKey: "z", workspaceRoot: "D:\\Projects\\Zarina" },
      { projectKey: "z2", workspaceRoot: "D:\\Projects\\Zarina-Old" },
    ]);
    expect(tree.map((node) => node.depth)).toEqual([0, 0]);
  });

  it("picks the nearest registered ancestor and skips unregistered levels", () => {
    const tree = buildHelmFolderTree([
      { projectKey: "root", workspaceRoot: "/work/a" },
      { projectKey: "mid", workspaceRoot: "/work/a/b" },
      { projectKey: "leaf", workspaceRoot: "/work/a/b/c/d" },
      { projectKey: "skip", workspaceRoot: "/work/a/x/y" },
    ]);
    const parents = Object.fromEntries(
      tree.map((node) => [node.folder.projectKey, node.parentKey]),
    );
    expect(parents).toEqual({ root: null, mid: "root", leaf: "mid", skip: "root" });
    expect(tree.find((node) => node.folder.projectKey === "leaf")!.relativeName).toBe("c/d");
  });

  it("keeps POSIX paths case sensitive", () => {
    const tree = buildHelmFolderTree([
      { projectKey: "lower", workspaceRoot: "/srv/app" },
      { projectKey: "upper", workspaceRoot: "/srv/App/sub" },
    ]);
    expect(tree.map((node) => node.depth)).toEqual([0, 0]);
  });

  it("handles a drive root as a parent", () => {
    const tree = buildHelmFolderTree([
      { projectKey: "drive", workspaceRoot: "D:\\" },
      { projectKey: "child", workspaceRoot: "D:\\Helm" },
    ]);
    expect(tree.map((node) => [node.folder.projectKey, node.depth])).toEqual([
      ["drive", 0],
      ["child", 1],
    ]);
  });
});

describe("rollupFolderCounts", () => {
  it("adds nested folders to every ancestor", () => {
    const nodes = buildHelmFolderTree([
      { projectKey: "z", workspaceRoot: "/p/z" },
      { projectKey: "o", workspaceRoot: "/p/z/o" },
      { projectKey: "o2", workspaceRoot: "/p/z/o/deep" },
    ]);
    const totals = rollupFolderCounts(
      nodes,
      new Map([
        ["z", 2],
        ["o", 3],
        ["o2", 1],
      ]),
    );
    expect(Object.fromEntries(totals)).toEqual({ z: 6, o: 4, o2: 1 });
  });
});

describe("shapeHelmFolders", () => {
  it("orders folders as a tree, orders each folder's threads and counts nested chats", () => {
    const folders = [
      {
        group: { projectKey: "odoo", workspaceRoot: "/p/zarina/odoo" },
        threads: [
          thread("odoo-working", { runtime: running }),
          thread("odoo-approval", { hasPendingApprovals: true }),
        ],
      },
      {
        group: { projectKey: "zarina", workspaceRoot: "/p/zarina" },
        threads: [thread("z-idle")],
      },
    ];
    const shaped = shapeHelmFolders<TestThread, (typeof folders)[number]>(folders);
    expect(
      shaped.map((entry) => [entry.group.projectKey, entry.depth, entry.totalThreadCount]),
    ).toEqual([
      ["zarina", 0, 3],
      ["odoo", 1, 2],
    ]);
    expect(shaped[1]!.threads.map((entry) => entry.id)).toEqual(["odoo-approval", "odoo-working"]);
    expect(shaped[1]!.relativeName).toBe("odoo");
  });
});

describe("collapseHelmFolders", () => {
  const entry = (
    key: string,
    parentKey: string | null,
    collapsed: boolean,
    threads: string[],
    hiddenThreads: string[] = [],
  ) => ({ group: { projectKey: key }, parentKey, collapsed, threads, hiddenThreads });

  it("hides folders under a closed one and counts their chats as hidden on it", () => {
    const result = collapseHelmFolders([
      entry("z", null, true, [], ["z1"]),
      entry("o", "z", false, ["o1", "o2"]),
      entry("p", null, false, ["p1"]),
    ]);
    expect(result.map((folder) => folder.group.projectKey)).toEqual(["z", "p"]);
    expect(result[0]!.hiddenThreads).toEqual(["z1", "o1", "o2"]);
  });

  it("keeps a nested folder drawn when it holds the open thread", () => {
    const result = collapseHelmFolders(
      [entry("z", null, true, []), entry("o", "z", false, ["open", "o2"])],
      (thread) => thread === "open",
    );
    expect(result.map((folder) => folder.group.projectKey)).toEqual(["z", "o"]);
  });

  it("leaves open folders untouched", () => {
    const folders = [entry("z", null, false, ["z1"]), entry("o", "z", false, ["o1"])];
    expect(collapseHelmFolders(folders)).toEqual(folders);
  });

  it("reaches grandchildren through a closed top folder", () => {
    const result = collapseHelmFolders([
      entry("a", null, true, []),
      entry("b", "a", false, ["b1"]),
      entry("c", "b", false, ["c1"]),
    ]);
    expect(result.map((folder) => folder.group.projectKey)).toEqual(["a"]);
    expect(result[0]!.hiddenThreads).toEqual(["b1", "c1"]);
  });
});

describe("helmFolderRails", () => {
  it("gives a nested folder its ancestors' colours first, then its own", () => {
    const rails = helmFolderRails([
      { group: { projectKey: "z" }, parentKey: null },
      { group: { projectKey: "o" }, parentKey: "z" },
    ]);
    expect(rails.get("z")).toEqual([helmFolderColor("z")]);
    expect(rails.get("o")).toEqual([helmFolderColor("z"), helmFolderColor("o")]);
  });

  it("keeps a folder's colour the same between calls", () => {
    expect(helmFolderColor("env:project-1")).toBe(helmFolderColor("env:project-1"));
    expect(helmFolderColor("env:project-1")).toMatch(/^hsl\(\d+ 62% 58%\)$/);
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
