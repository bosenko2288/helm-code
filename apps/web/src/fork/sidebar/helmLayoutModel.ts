// fork: Helm Code sidebar layout. Free folders that hold projects, in any order and depth.
// Pure logic, no React. A project keeps its own name; only the layout says where it sits.

export interface HelmLayoutFolder {
  readonly type: "folder";
  readonly id: string;
  readonly name: string;
  readonly collapsed: boolean;
  readonly children: readonly HelmLayoutNode[];
}

export interface HelmLayoutProject {
  readonly type: "project";
  readonly key: string;
  /** Present only when something sits under the project (projects and folders alike). */
  readonly children?: readonly HelmLayoutNode[];
}

export type HelmLayoutNode = HelmLayoutFolder | HelmLayoutProject;

/** Own colour (`#rrggbb`) and emoji of a folder (by id) or a project (by key). */
export interface HelmNodeStyle {
  readonly color?: string;
  readonly emoji?: string;
  /** A small picture from a file, as a `data:image/` URL. Wins over the emoji. */
  readonly icon?: string;
}

export interface HelmLayout {
  readonly nodes: readonly HelmLayoutNode[];
  readonly styles?: Readonly<Record<string, HelmNodeStyle>>;
  /** When the layout was last edited (ms); the newer copy wins when two computers sync. */
  readonly updatedAt?: number;
}

export type HelmNodeRef =
  | { readonly type: "folder"; readonly id: string }
  | { readonly type: "project"; readonly key: string };

export type HelmDropZone = "before" | "after" | "inside";

const EMPTY_HELM_LAYOUT: HelmLayout = { nodes: [] };

const MAX_DEPTH = 12;

const childrenOf = (node: HelmLayoutNode): readonly HelmLayoutNode[] => node.children ?? [];

function withChildren(node: HelmLayoutNode, children: readonly HelmLayoutNode[]): HelmLayoutNode {
  if (node.type === "folder") return { ...node, children };
  return children.length > 0
    ? { type: "project", key: node.key, children }
    : { type: "project", key: node.key };
}

const isRef = (node: HelmLayoutNode, ref: HelmNodeRef): boolean =>
  node.type === ref.type &&
  (node.type === "folder"
    ? node.id === (ref as { id: string }).id
    : node.key === (ref as { key: string }).key);

const COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
const MAX_EMOJI_LENGTH = 16;
const MAX_ICON_LENGTH = 40_000;
const ICON_PREFIX = "data:image/";
const ICON_FILE_PATTERN = /^icons\/[a-z0-9]{8,64}\.(png|webp)$/;

/** A picture is a small `data:image/` URL, or the name of a file in the Helm sync folder. */
function isHelmIcon(value: string): boolean {
  return (
    ICON_FILE_PATTERN.test(value) ||
    (value.startsWith(ICON_PREFIX) && value.length <= MAX_ICON_LENGTH)
  );
}

function readStyles(value: unknown): Record<string, HelmNodeStyle> {
  const out: Record<string, HelmNodeStyle> = {};
  if (typeof value !== "object" || value === null) return out;
  for (const [id, raw] of Object.entries(value)) {
    if (typeof raw !== "object" || raw === null) continue;
    const entry = raw as Record<string, unknown>;
    const color =
      typeof entry.color === "string" && COLOR_PATTERN.test(entry.color) ? entry.color : null;
    const emoji =
      typeof entry.emoji === "string" && entry.emoji.length > 0
        ? entry.emoji.slice(0, MAX_EMOJI_LENGTH)
        : null;
    const icon = typeof entry.icon === "string" && isHelmIcon(entry.icon) ? entry.icon : null;
    if (color === null && emoji === null && icon === null) continue;
    out[id] = {
      ...(color ? { color } : {}),
      ...(emoji ? { emoji } : {}),
      ...(icon ? { icon } : {}),
    };
  }
  return out;
}

/** Reads the stored layout. Anything unreadable is dropped; duplicates keep their first place. */
export function parseHelmLayout(raw: string | null | undefined): HelmLayout {
  if (!raw) return EMPTY_HELM_LAYOUT;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return EMPTY_HELM_LAYOUT;
  }
  const folders = new Set<string>();
  const projects = new Set<string>();
  const read = (value: unknown, depth: number): HelmLayoutNode[] => {
    if (!Array.isArray(value) || depth > MAX_DEPTH) return [];
    const out: HelmLayoutNode[] = [];
    for (const item of value) {
      if (typeof item !== "object" || item === null) continue;
      const entry = item as Record<string, unknown>;
      if (entry.type === "project" && typeof entry.key === "string" && !projects.has(entry.key)) {
        projects.add(entry.key);
        const children = read(entry.children, depth + 1);
        out.push(
          children.length > 0
            ? { type: "project", key: entry.key, children }
            : { type: "project", key: entry.key },
        );
      } else if (
        entry.type === "folder" &&
        typeof entry.id === "string" &&
        !folders.has(entry.id)
      ) {
        folders.add(entry.id);
        out.push({
          type: "folder",
          id: entry.id,
          name: typeof entry.name === "string" && entry.name.length > 0 ? entry.name : "Folder",
          collapsed: entry.collapsed === true,
          children: read(entry.children, depth + 1),
        });
      }
    }
    return out;
  };
  const root =
    typeof data === "object" && data !== null ? (data as { nodes?: unknown }).nodes : undefined;
  const styleRoot =
    typeof data === "object" && data !== null ? (data as { styles?: unknown }).styles : undefined;
  const styles = readStyles(styleRoot);
  const stamp = (data as { updatedAt?: unknown } | null)?.updatedAt;
  return {
    nodes: read(root, 0),
    ...(Object.keys(styles).length > 0 ? { styles } : {}),
    ...(typeof stamp === "number" && Number.isFinite(stamp) ? { updatedAt: stamp } : {}),
  };
}

export function serializeHelmLayout(layout: HelmLayout): string {
  const hasStyles = layout.styles !== undefined && Object.keys(layout.styles).length > 0;
  return JSON.stringify({
    v: 1,
    nodes: layout.nodes,
    ...(hasStyles ? { styles: layout.styles } : {}),
    ...(layout.updatedAt === undefined ? {} : { updatedAt: layout.updatedAt }),
  });
}

/** Rewrites every project key, in the tree and in the styles. Folder ids are left as they are. */
export function renameHelmProjectKeys(
  layout: HelmLayout,
  rename: (key: string) => string,
): HelmLayout {
  const renameNodes = (nodes: readonly HelmLayoutNode[]): HelmLayoutNode[] =>
    nodes.map((node) => {
      const children = renameNodes(childrenOf(node));
      if (node.type === "folder") return { ...node, children };
      const key = rename(node.key);
      return children.length > 0 ? { type: "project", key, children } : { type: "project", key };
    });
  return {
    ...layout,
    nodes: renameNodes(layout.nodes),
    ...(layout.styles === undefined
      ? {}
      : {
          styles: Object.fromEntries(
            Object.entries(layout.styles).map(([id, style]) => [rename(id), style]),
          ),
        }),
  };
}

const PORTABLE_ENVIRONMENT = "local:";

/**
 * A project of this computer is keyed by this computer's environment id, which differs on every
 * computer. The exchange file says `local:` instead, so the layout fits on both.
 */
export function toPortableProjectKey(key: string, environmentId: string): string {
  const prefix = `${environmentId}:`;
  return key.startsWith(prefix) ? `${PORTABLE_ENVIRONMENT}${key.slice(prefix.length)}` : key;
}

export function fromPortableProjectKey(key: string, environmentId: string): string {
  return key.startsWith(PORTABLE_ENVIRONMENT)
    ? `${environmentId}:${key.slice(PORTABLE_ENVIRONMENT.length)}`
    : key;
}

function collectProjects(nodes: readonly HelmLayoutNode[], into: Set<string>): void {
  for (const node of nodes) {
    if (node.type === "project") into.add(node.key);
    collectProjects(childrenOf(node), into);
  }
}

/** Puts projects the layout has not placed yet at the end of the top level, in the given order. */
export function withAllProjects(layout: HelmLayout, projectKeys: readonly string[]): HelmLayout {
  const placed = new Set<string>();
  collectProjects(layout.nodes, placed);
  const missing = projectKeys.filter((key) => !placed.has(key));
  if (missing.length === 0) return layout;
  return {
    ...layout,
    nodes: [...layout.nodes, ...missing.map((key) => ({ type: "project" as const, key }))],
  };
}

function mapFolder(
  nodes: readonly HelmLayoutNode[],
  id: string,
  update: (folder: HelmLayoutFolder) => HelmLayoutFolder,
): HelmLayoutNode[] {
  return nodes.map((node) => {
    if (node.type === "folder" && node.id === id) return update(node);
    const children = childrenOf(node);
    return children.length === 0 ? node : withChildren(node, mapFolder(children, id, update));
  });
}

/** A new empty folder at the start of `parentId`, or of the top level. */
export function addHelmFolder(
  layout: HelmLayout,
  folder: { readonly id: string; readonly name: string; readonly parentId?: string | null },
): HelmLayout {
  const created: HelmLayoutFolder = {
    type: "folder",
    id: folder.id,
    name: folder.name,
    collapsed: false,
    children: [],
  };
  if (!folder.parentId) return { ...layout, nodes: [created, ...layout.nodes] };
  return {
    ...layout,
    nodes: mapFolder(layout.nodes, folder.parentId, (parent) => ({
      ...parent,
      collapsed: false,
      children: [created, ...parent.children],
    })),
  };
}

export function renameHelmFolder(layout: HelmLayout, id: string, name: string): HelmLayout {
  const trimmed = name.trim();
  if (trimmed.length === 0) return layout;
  return {
    ...layout,
    nodes: mapFolder(layout.nodes, id, (folder) => ({ ...folder, name: trimmed })),
  };
}

export function setHelmFolderCollapsed(
  layout: HelmLayout,
  id: string,
  collapsed: boolean,
): HelmLayout {
  return {
    ...layout,
    nodes: mapFolder(layout.nodes, id, (folder) => ({ ...folder, collapsed })),
  };
}

function mapAllFolders(
  nodes: readonly HelmLayoutNode[],
  update: (folder: HelmLayoutFolder) => HelmLayoutFolder,
): HelmLayoutNode[] {
  return nodes.map((node) => {
    const children = childrenOf(node);
    const inner = children.length === 0 ? children : mapAllFolders(children, update);
    const next = withChildren(node, inner);
    return next.type === "folder" ? update(next) : next;
  });
}

/** Opens or closes every folder at once. */
export function setAllHelmFoldersCollapsed(layout: HelmLayout, collapsed: boolean): HelmLayout {
  return {
    ...layout,
    nodes: mapAllFolders(layout.nodes, (folder) => ({ ...folder, collapsed })),
  };
}

/** True while at least one folder is open. */
export function hasOpenHelmFolder(layout: HelmLayout): boolean {
  const walk = (nodes: readonly HelmLayoutNode[]): boolean =>
    nodes.some((node) => (node.type === "folder" && !node.collapsed) || walk(childrenOf(node)));
  return walk(layout.nodes);
}

/** Removes a folder; what it held moves up to where the folder was. */
export function removeHelmFolder(layout: HelmLayout, id: string): HelmLayout {
  const remove = (nodes: readonly HelmLayoutNode[]): HelmLayoutNode[] =>
    nodes.flatMap((node) => {
      if (node.type === "folder" && node.id === id) return [...node.children];
      const children = childrenOf(node);
      return [children.length === 0 ? node : withChildren(node, remove(children))];
    });
  const { [id]: _removed, ...styles } = layout.styles ?? {};
  const kept = Object.keys(styles).length > 0 ? { styles } : {};
  return { nodes: remove(layout.nodes), ...kept };
}

/** Sets or clears the own colour, emoji and icon of a folder (id) or project (key). `null` clears. */
export function setHelmNodeStyle(
  layout: HelmLayout,
  id: string,
  change: {
    readonly color?: string | null;
    readonly emoji?: string | null;
    readonly icon?: string | null;
  },
): HelmLayout {
  const current = layout.styles?.[id];
  const color = change.color === undefined ? current?.color : (change.color ?? undefined);
  const emoji =
    change.emoji === undefined
      ? current?.emoji
      : change.emoji?.trim().slice(0, MAX_EMOJI_LENGTH) || undefined;
  const icon =
    change.icon === undefined
      ? current?.icon
      : change.icon && isHelmIcon(change.icon)
        ? change.icon
        : undefined;
  const { [id]: _old, ...others } = layout.styles ?? {};
  const styles =
    color || emoji || icon
      ? {
          ...others,
          [id]: {
            ...(color ? { color } : {}),
            ...(emoji ? { emoji } : {}),
            ...(icon ? { icon } : {}),
          },
        }
      : others;
  return Object.keys(styles).length > 0 ? { nodes: layout.nodes, styles } : { nodes: layout.nodes };
}

function findNode(nodes: readonly HelmLayoutNode[], ref: HelmNodeRef): HelmLayoutNode | null {
  for (const node of nodes) {
    if (isRef(node, ref)) return node;
    const found = findNode(childrenOf(node), ref);
    if (found) return found;
  }
  return null;
}

function removeNode(nodes: readonly HelmLayoutNode[], ref: HelmNodeRef): HelmLayoutNode[] {
  return nodes
    .filter((node) => !isRef(node, ref))
    .map((node) => {
      const children = childrenOf(node);
      return children.length === 0 ? node : withChildren(node, removeNode(children, ref));
    });
}

function insertNode(
  nodes: readonly HelmLayoutNode[],
  target: HelmNodeRef,
  zone: HelmDropZone,
  node: HelmLayoutNode,
): HelmLayoutNode[] | null {
  const index = nodes.findIndex((candidate) => isRef(candidate, target));
  if (index >= 0) {
    const next = [...nodes];
    const hit = nodes[index]!;
    if (zone === "inside") {
      const joined = [...childrenOf(hit), node];
      next[index] =
        hit.type === "folder"
          ? { ...hit, collapsed: false, children: joined }
          : withChildren(hit, joined);
      return next;
    }
    next.splice(zone === "before" ? index : index + 1, 0, node);
    return next;
  }
  for (let i = 0; i < nodes.length; i += 1) {
    const candidate = nodes[i]!;
    const children = childrenOf(candidate);
    if (children.length === 0) continue;
    const inner = insertNode(children, target, zone, node);
    if (inner) {
      const next = [...nodes];
      next[i] = withChildren(candidate, inner);
      return next;
    }
  }
  return null;
}

/**
 * Moves a folder or project next to, or into, another node (a project can hold projects too).
 * A node cannot go inside itself.
 * `projectKeys` lets a project the layout has not placed yet be moved too.
 */
export function moveHelmNode(
  layout: HelmLayout,
  dragged: HelmNodeRef,
  target: HelmNodeRef,
  zone: HelmDropZone,
  projectKeys: readonly string[],
): HelmLayout {
  if (isRefEqual(dragged, target)) return layout;
  const complete = withAllProjects(layout, projectKeys);
  const node = findNode(complete.nodes, dragged);
  if (!node) return layout;
  if (findNode(childrenOf(node), target)) return layout;
  const without = removeNode(complete.nodes, dragged);
  const inserted = insertNode(without, target, zone, node);
  return inserted ? { ...complete, nodes: inserted } : layout;
}

/** Moves a node to the end of the top level. */
export function moveHelmNodeToRoot(
  layout: HelmLayout,
  dragged: HelmNodeRef,
  projectKeys: readonly string[],
): HelmLayout {
  const complete = withAllProjects(layout, projectKeys);
  const node = findNode(complete.nodes, dragged);
  if (!node) return layout;
  return { ...complete, nodes: [...removeNode(complete.nodes, dragged), node] };
}

function isRefEqual(a: HelmNodeRef, b: HelmNodeRef): boolean {
  return a.type === "folder" && b.type === "folder"
    ? a.id === b.id
    : a.type === "project" && b.type === "project" && a.key === b.key;
}

export interface HelmFolderRow {
  readonly kind: "folder";
  readonly id: string;
  readonly name: string;
  readonly depth: number;
  /** Folder ids from the top level down to this row's parent. */
  readonly ancestors: readonly string[];
  /** A closed ancestor hides this row. */
  readonly hidden: boolean;
  /** Closed, unless it holds a project that must stay in view. */
  readonly collapsed: boolean;
  /** Every project below it, nested folders included. */
  readonly projectKeys: readonly string[];
  /** Holds at least one folder or known project. */
  readonly hasChildren: boolean;
}

export interface HelmProjectRow {
  readonly kind: "project";
  readonly key: string;
  readonly depth: number;
  readonly ancestors: readonly string[];
  readonly hidden: boolean;
  /** Keys of the projects nested under this one, at any depth. */
  readonly below: readonly string[];
}

export type HelmRow = HelmFolderRow | HelmProjectRow;

function subtreeProjects(nodes: readonly HelmLayoutNode[], known: ReadonlySet<string>): string[] {
  return nodes.flatMap((node) => [
    ...(node.type === "project" && known.has(node.key) ? [node.key] : []),
    ...subtreeProjects(childrenOf(node), known),
  ]);
}

/**
 * The layout as one list of rows in drawing order. Unplaced projects follow at the top level;
 * projects the layout names but the app no longer has are skipped. `keepOpen` names projects
 * (the one holding the open chat) whose folders must show even when closed; `closedProjects`
 * names projects whose nested projects are hidden.
 */
export function flattenHelmLayout(
  layout: HelmLayout,
  projectKeys: readonly string[],
  keepOpen?: ReadonlySet<string>,
  closedProjects?: ReadonlySet<string>,
): HelmRow[] {
  const known = new Set(projectKeys);
  const nodes = withAllProjects(layout, projectKeys).nodes;
  const rows: HelmRow[] = [];
  const walk = (
    list: readonly HelmLayoutNode[],
    depth: number,
    ancestors: readonly string[],
    hidden: boolean,
  ): void => {
    for (const node of list) {
      if (node.type === "project") {
        if (!known.has(node.key)) {
          walk(childrenOf(node), depth, ancestors, hidden);
          continue;
        }
        const below = childrenOf(node);
        rows.push({
          kind: "project",
          key: node.key,
          depth,
          ancestors,
          hidden,
          below: subtreeProjects(below, known),
        });
        const closed =
          closedProjects?.has(node.key) === true &&
          !(keepOpen && subtreeProjects(below, known).some((key) => keepOpen.has(key)));
        walk(below, depth + 1, [...ancestors, node.key], hidden || closed);
        continue;
      }
      const keys = subtreeProjects(node.children, known);
      const collapsed = node.collapsed && !(keepOpen && keys.some((key) => keepOpen.has(key)));
      rows.push({
        kind: "folder",
        id: node.id,
        name: node.name,
        depth,
        ancestors,
        hidden,
        collapsed,
        projectKeys: keys,
        hasChildren: node.children.some((child) => child.type === "folder" || known.has(child.key)),
      });
      walk(node.children, depth + 1, [...ancestors, node.id], hidden || collapsed);
    }
  };
  walk(nodes, 0, [], false);
  return rows;
}
