import { describe, expect, it } from "vite-plus/test";

import {
  addHelmFolder,
  flattenHelmLayout,
  hasOpenHelmFolder,
  moveHelmNode,
  moveHelmNodeToRoot,
  fromPortableProjectKey,
  parseHelmLayout,
  removeHelmFolder,
  renameHelmFolder,
  renameHelmProjectKeys,
  serializeHelmLayout,
  toPortableProjectKey,
  setAllHelmFoldersCollapsed,
  setHelmNodeStyle,
  setHelmFolderCollapsed,
  withAllProjects,
  type HelmLayout,
} from "./helmLayoutModel";

const project = (key: string) => ({ type: "project" as const, key });
const folder = (id: string, children: HelmLayout["nodes"] = [], collapsed = false, name = id) => ({
  type: "folder" as const,
  id,
  name,
  collapsed,
  children,
});

const shape = (layout: HelmLayout): unknown =>
  layout.nodes.map(function walk(node): unknown {
    return node.type === "project" ? node.key : { [node.id]: node.children.map(walk) };
  });

describe("parseHelmLayout / serializeHelmLayout", () => {
  it("round-trips a layout", () => {
    const layout: HelmLayout = {
      nodes: [folder("a", [project("p1"), folder("b", [project("p2")])])],
    };
    expect(parseHelmLayout(serializeHelmLayout(layout))).toEqual(layout);
  });

  it("returns an empty layout for missing or broken input", () => {
    expect(parseHelmLayout("").nodes).toEqual([]);
    expect(parseHelmLayout(null).nodes).toEqual([]);
    expect(parseHelmLayout("{not json").nodes).toEqual([]);
    expect(parseHelmLayout('{"nodes":"x"}').nodes).toEqual([]);
  });

  it("drops duplicate projects and folders, keeping the first", () => {
    const raw = JSON.stringify({
      nodes: [
        { type: "project", key: "p" },
        { type: "folder", id: "f", name: "F", children: [{ type: "project", key: "p" }] },
        { type: "folder", id: "f", name: "again", children: [] },
        { type: "weird" },
        7,
      ],
    });
    expect(shape(parseHelmLayout(raw))).toEqual(["p", { f: [] }]);
  });
});

describe("folder edits", () => {
  it("adds a folder first at the top or inside a parent", () => {
    const base: HelmLayout = { nodes: [folder("a", [project("p")])] };
    expect(shape(addHelmFolder(base, { id: "n", name: "N" }))).toEqual([{ n: [] }, { a: ["p"] }]);
    expect(shape(addHelmFolder(base, { id: "n", name: "N", parentId: "a" }))).toEqual([
      { a: [{ n: [] }, "p"] },
    ]);
  });

  it("renames, ignoring an empty name", () => {
    const base: HelmLayout = { nodes: [folder("a")] };
    expect((renameHelmFolder(base, "a", "  Work ").nodes[0] as { name: string }).name).toBe("Work");
    expect(renameHelmFolder(base, "a", "   ")).toBe(base);
  });

  it("removes a folder and moves its content up in place", () => {
    const base: HelmLayout = {
      nodes: [project("x"), folder("a", [project("p"), folder("b", [project("q")])]), project("y")],
    };
    expect(shape(removeHelmFolder(base, "a"))).toEqual(["x", "p", { b: ["q"] }, "y"]);
  });

  it("opens and closes a folder", () => {
    const base: HelmLayout = { nodes: [folder("a", [folder("b")])] };
    const closed = setHelmFolderCollapsed(base, "b", true);
    expect(
      flattenHelmLayout(closed, []).find((row) => row.kind === "folder" && row.id === "b"),
    ).toMatchObject({
      collapsed: true,
    });
  });
});

describe("moveHelmNode", () => {
  const keys = ["p1", "p2", "p3"];
  const base: HelmLayout = { nodes: [folder("a", [project("p1")]), project("p2"), project("p3")] };

  it("moves a project into a folder", () => {
    const moved = moveHelmNode(
      base,
      { type: "project", key: "p2" },
      { type: "folder", id: "a" },
      "inside",
      keys,
    );
    expect(shape(moved)).toEqual([{ a: ["p1", "p2"] }, "p3"]);
  });

  it("moves a project before and after another", () => {
    const before = moveHelmNode(
      base,
      { type: "project", key: "p3" },
      { type: "project", key: "p1" },
      "before",
      keys,
    );
    expect(shape(before)).toEqual([{ a: ["p3", "p1"] }, "p2"]);
    const after = moveHelmNode(
      base,
      { type: "project", key: "p1" },
      { type: "project", key: "p2" },
      "after",
      keys,
    );
    expect(shape(after)).toEqual([{ a: [] }, "p2", "p1", "p3"]);
  });

  it("places a project the layout has not seen yet", () => {
    const moved = moveHelmNode(
      { nodes: [folder("a")] },
      { type: "project", key: "new" },
      { type: "folder", id: "a" },
      "inside",
      ["new"],
    );
    expect(shape(moved)).toEqual([{ a: ["new"] }]);
  });

  it("moves a folder with its content and refuses to move it into itself", () => {
    const nested: HelmLayout = { nodes: [folder("a", [folder("b", [project("p")])]), folder("c")] };
    const moved = moveHelmNode(
      nested,
      { type: "folder", id: "a" },
      { type: "folder", id: "c" },
      "inside",
      ["p"],
    );
    expect(shape(moved)).toEqual([{ c: [{ a: [{ b: ["p"] }] }] }]);
    const refused = moveHelmNode(
      nested,
      { type: "folder", id: "a" },
      { type: "folder", id: "b" },
      "inside",
      ["p"],
    );
    expect(refused).toBe(nested);
    const same = moveHelmNode(
      nested,
      { type: "folder", id: "a" },
      { type: "folder", id: "a" },
      "before",
      ["p"],
    );
    expect(same).toBe(nested);
  });
  it("moves a node to the end of the top level", () => {
    const moved = moveHelmNodeToRoot(base, { type: "project", key: "p1" }, keys);
    expect(shape(moved)).toEqual([{ a: [] }, "p2", "p3", "p1"]);
  });
});

describe("withAllProjects", () => {
  it("appends projects that have no place yet", () => {
    const layout: HelmLayout = { nodes: [folder("a", [project("p1")])] };
    expect(shape(withAllProjects(layout, ["p1", "p2", "p3"]))).toEqual([{ a: ["p1"] }, "p2", "p3"]);
    expect(withAllProjects(layout, ["p1"])).toBe(layout);
  });
});

describe("flattenHelmLayout", () => {
  const layout: HelmLayout = {
    nodes: [
      folder("a", [project("p1"), folder("b", [project("p2")])], false, "Zarina"),
      project("p3"),
    ],
  };

  it("lists rows in drawing order with depth and ancestors", () => {
    const rows = flattenHelmLayout(layout, ["p1", "p2", "p3", "p4"]);
    expect(
      rows.map((row) => [
        row.kind,
        row.kind === "folder" ? row.id : row.key,
        row.depth,
        row.ancestors.join(">"),
        row.hidden,
      ]),
    ).toEqual([
      ["folder", "a", 0, "", false],
      ["project", "p1", 1, "a", false],
      ["folder", "b", 1, "a", false],
      ["project", "p2", 2, "a>b", false],
      ["project", "p3", 0, "", false],
      ["project", "p4", 0, "", false],
    ]);
  });

  it("skips projects the app no longer has", () => {
    const rows = flattenHelmLayout(layout, ["p3"]);
    expect(rows.map((row) => (row.kind === "folder" ? row.id : row.key))).toEqual(["a", "b", "p3"]);
  });

  it("hides what sits under a closed folder and tells the folder what it holds", () => {
    const closed = setHelmFolderCollapsed(layout, "a", true);
    const rows = flattenHelmLayout(closed, ["p1", "p2", "p3"]);
    expect(
      rows.filter((row) => !row.hidden).map((row) => (row.kind === "folder" ? row.id : row.key)),
    ).toEqual(["a", "p3"]);
    expect(rows[0]).toMatchObject({ kind: "folder", collapsed: true, projectKeys: ["p1", "p2"] });
  });

  it("keeps the folders of a project that must stay in view open", () => {
    const closed = setHelmFolderCollapsed(setHelmFolderCollapsed(layout, "a", true), "b", true);
    const rows = flattenHelmLayout(closed, ["p1", "p2", "p3"], new Set(["p2"]));
    expect(
      rows.filter((row) => !row.hidden).map((row) => (row.kind === "folder" ? row.id : row.key)),
    ).toEqual(["a", "p1", "b", "p2", "p3"]);
  });

  it("marks a folder with nothing in it", () => {
    const rows = flattenHelmLayout({ nodes: [folder("empty")] }, []);
    expect(rows[0]).toMatchObject({ kind: "folder", hasChildren: false, projectKeys: [] });
  });
});

describe("projects inside projects", () => {
  const keys = ["a", "b", "c"];
  const base: HelmLayout = { nodes: [project("a"), project("b"), project("c")] };

  it("moves a project inside another project and flattens it one level deeper", () => {
    const moved = moveHelmNode(
      base,
      { type: "project", key: "b" },
      { type: "project", key: "a" },
      "inside",
      keys,
    );
    expect(moved.nodes[0]).toEqual({ type: "project", key: "a", children: [project("b")] });
    const rows = flattenHelmLayout(moved, keys);
    expect(rows.map((row) => [row.kind, row.kind === "project" ? row.key : "", row.depth])).toEqual(
      [
        ["project", "a", 0],
        ["project", "b", 1],
        ["project", "c", 0],
      ],
    );
    expect(rows[1]!.ancestors).toEqual(["a"]);
  });

  it("carries nested projects along and refuses to move a project into its own child", () => {
    const nested = moveHelmNode(
      base,
      { type: "project", key: "b" },
      { type: "project", key: "a" },
      "inside",
      keys,
    );
    const refused = moveHelmNode(
      nested,
      { type: "project", key: "a" },
      { type: "project", key: "b" },
      "inside",
      keys,
    );
    expect(refused).toBe(nested);
    const intoFolder = moveHelmNode(
      { nodes: [...nested.nodes, folder("f")] },
      { type: "project", key: "a" },
      { type: "folder", id: "f" },
      "inside",
      keys,
    );
    const flat = flattenHelmLayout(intoFolder, keys).map((row) =>
      row.kind === "project" ? row.key : row.id,
    );
    expect(flat).toEqual(["c", "f", "a", "b"]);
  });

  it("round-trips nested projects and keeps them when a folder is deleted", () => {
    const layout: HelmLayout = {
      nodes: [folder("f", [{ type: "project", key: "a", children: [project("b")] }])],
    };
    expect(parseHelmLayout(serializeHelmLayout(layout))).toEqual(layout);
    expect(removeHelmFolder(layout, "f").nodes).toEqual([
      { type: "project", key: "a", children: [project("b")] },
    ]);
  });

  it("does not lose a nested project when its parent is no longer known", () => {
    const layout: HelmLayout = {
      nodes: [{ type: "project", key: "gone", children: [project("b")] }],
    };
    expect(
      flattenHelmLayout(layout, ["b"]).map((row) => (row.kind === "project" ? row.key : "")),
    ).toEqual(["b"]);
  });
});

describe("closing and opening everything", () => {
  const keys = ["a", "b", "c"];

  it("hides projects nested under a closed project, unless the open chat is among them", () => {
    const layout: HelmLayout = {
      nodes: [{ type: "project", key: "a", children: [project("b")] }, project("c")],
    };
    const hiddenOf = (rows: ReturnType<typeof flattenHelmLayout>) =>
      rows.map((row) => (row.kind === "project" ? `${row.key}:${row.hidden}` : ""));
    expect(hiddenOf(flattenHelmLayout(layout, keys, undefined, new Set(["a"])))).toEqual([
      "a:false",
      "b:true",
      "c:false",
    ]);
    expect(hiddenOf(flattenHelmLayout(layout, keys, new Set(["b"]), new Set(["a"])))).toEqual([
      "a:false",
      "b:false",
      "c:false",
    ]);
  });

  it("closes every folder, nested ones too, and reports whether any is open", () => {
    const layout: HelmLayout = {
      nodes: [folder("f", [{ type: "project", key: "a", children: [folder("g")] }])],
    };
    expect(hasOpenHelmFolder(layout)).toBe(true);
    const closed = setAllHelmFoldersCollapsed(layout, true);
    expect(hasOpenHelmFolder(closed)).toBe(false);
    expect(hasOpenHelmFolder(setAllHelmFoldersCollapsed(closed, false))).toBe(true);
  });
});

describe("own colour and emoji", () => {
  const base: HelmLayout = { nodes: [project("p"), folder("f")] };

  it("sets, merges and clears a style, and keeps it across moves and a round trip", () => {
    const coloured = setHelmNodeStyle(base, "p", { color: "#22c55e" });
    const both = setHelmNodeStyle(coloured, "p", { emoji: "💼" });
    expect(both.styles).toEqual({ p: { color: "#22c55e", emoji: "💼" } });
    expect(parseHelmLayout(serializeHelmLayout(both)).styles).toEqual(both.styles);
    const moved = moveHelmNode(
      both,
      { type: "project", key: "p" },
      { type: "folder", id: "f" },
      "inside",
      ["p"],
    );
    expect(moved.styles).toEqual(both.styles);
    const cleared = setHelmNodeStyle(setHelmNodeStyle(both, "p", { color: null }), "p", {
      emoji: null,
    });
    expect(cleared.styles).toBeUndefined();
  });

  it("ignores bad colours when reading and drops a folder's style with the folder", () => {
    const raw = JSON.stringify({
      nodes: [],
      styles: { a: { color: "red" }, b: { color: "#112233", emoji: "x" }, c: 5 },
    });
    expect(parseHelmLayout(raw).styles).toEqual({ b: { color: "#112233", emoji: "x" } });
    const styled = setHelmNodeStyle({ nodes: [folder("f")] }, "f", { emoji: "📁" });
    expect(removeHelmFolder(styled, "f").styles).toBeUndefined();
  });

  it("lists the projects nested under a project", () => {
    const layout: HelmLayout = {
      nodes: [{ type: "project", key: "a", children: [project("b"), project("zz")] }],
    };
    const row = flattenHelmLayout(layout, ["a", "b"])[0]!;
    expect(row.kind === "project" ? row.below : null).toEqual(["b"]);
  });
});

describe("own picture", () => {
  const icon = "data:image/png;base64,AAAA";

  it("keeps a picture, refuses anything that is not an image or is too big", () => {
    const set = setHelmNodeStyle({ nodes: [project("p")] }, "p", { icon });
    expect(set.styles).toEqual({ p: { icon } });
    expect(parseHelmLayout(serializeHelmLayout(set)).styles).toEqual({ p: { icon } });
    expect(
      setHelmNodeStyle(set, "p", { icon: "https://example.com/a.png" }).styles,
    ).toBeUndefined();
    expect(
      setHelmNodeStyle(set, "p", { icon: `data:image/png;base64,${"A".repeat(40_000)}` }).styles,
    ).toBeUndefined();
    const raw = JSON.stringify({ nodes: [], styles: { a: { icon: "javascript:alert(1)" } } });
    expect(parseHelmLayout(raw).styles).toBeUndefined();
  });

  it("lets the picture and the emoji be swapped for each other", () => {
    const withIcon = setHelmNodeStyle({ nodes: [] }, "p", { icon });
    const emojiOnly = setHelmNodeStyle(withIcon, "p", { emoji: "💼", icon: null });
    expect(emojiOnly.styles).toEqual({ p: { emoji: "💼" } });
  });
});

describe("sync stamp and picture files", () => {
  it("keeps updatedAt through a round trip and accepts only well-formed picture names", () => {
    const layout: HelmLayout = { nodes: [project("p")], updatedAt: 1234 };
    expect(parseHelmLayout(serializeHelmLayout(layout)).updatedAt).toBe(1234);
    const named = setHelmNodeStyle(layout, "p", { icon: "icons/0123456789abcdef.png" });
    expect(named.styles).toEqual({ p: { icon: "icons/0123456789abcdef.png" } });
    expect(setHelmNodeStyle(layout, "p", { icon: "icons/../../x.png" }).styles).toBeUndefined();
    expect(setHelmNodeStyle(layout, "p", { icon: "icons/short.png" }).styles).toBeUndefined();
  });
});

describe("keys that fit on every computer", () => {
  const env = "20fd4750-b8a5-429b-a109-220d978d5972";
  const layout: HelmLayout = {
    nodes: [
      {
        type: "project",
        key: `${env}:d:/helm/zarina`,
        children: [project("github.com/o/repo"), folder("f", [project(`${env}:d:/x`)])],
      },
    ],
    styles: { [`${env}:d:/helm/zarina`]: { emoji: "💼" }, f: { color: "#112233" } },
    updatedAt: 5,
  };

  it("swaps this computer's id for `local:` and back", () => {
    const portable = renameHelmProjectKeys(layout, (key) => toPortableProjectKey(key, env));
    expect(JSON.stringify(portable)).not.toContain(env);
    expect(portable.styles).toEqual({
      "local:d:/helm/zarina": { emoji: "💼" },
      f: { color: "#112233" },
    });
    expect(portable.updatedAt).toBe(5);
    const back = renameHelmProjectKeys(portable, (key) => fromPortableProjectKey(key, env));
    expect(back).toEqual(layout);
  });

  it("leaves repository keys, folder ids and other computers' ids alone", () => {
    expect(toPortableProjectKey("github.com/o/repo", env)).toBe("github.com/o/repo");
    expect(toPortableProjectKey("other-id:d:/x", env)).toBe("other-id:d:/x");
    expect(fromPortableProjectKey("github.com/o/repo", env)).toBe("github.com/o/repo");
  });
});
