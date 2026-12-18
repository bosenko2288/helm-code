// fork: keeps the sidebar layout and its pictures in the Helm sync folder (through the desktop
// app), so Syncthing carries them to the other computer. The layout setting stays the live copy;
// the file is the exchange copy, and the newer `updatedAt` wins.
import { getClientSettings, updateClientSettings } from "../../hooks/useSettings";
import {
  fromPortableProjectKey,
  parseHelmLayout,
  renameHelmProjectKeys,
  serializeHelmLayout,
  toPortableProjectKey,
  type HelmLayout,
} from "./helmLayoutModel";

const LAYOUT_FILE = "layout.json";
const WRITE_DELAY_MS = 600;

function bridge() {
  return typeof window === "undefined" ? undefined : window.desktopBridge?.helmSync;
}

let writeTimer: ReturnType<typeof setTimeout> | null = null;
let localEnvironmentId: string | null = null;

/** The id this computer's projects are keyed by; sync waits until it is known. */
export function setHelmLocalEnvironmentId(environmentId: string | null): void {
  localEnvironmentId = environmentId;
}

async function writeLayoutNow(): Promise<void> {
  const sync = bridge();
  const environmentId = localEnvironmentId;
  if (!sync || environmentId === null) return;
  const current = getClientSettings().helmSidebarLayout;
  if (!current) return;
  const portable = renameHelmProjectKeys(parseHelmLayout(current), (key) =>
    toPortableProjectKey(key, environmentId),
  );
  await sync({
    op: "write",
    name: LAYOUT_FILE,
    encoding: "utf8",
    content: serializeHelmLayout(portable),
  });
}

/** Writes the current layout to the sync folder shortly after the last edit. */
export function scheduleHelmLayoutWrite(): void {
  if (!bridge()) return;
  if (writeTimer !== null) clearTimeout(writeTimer);
  writeTimer = setTimeout(() => {
    writeTimer = null;
    void writeLayoutNow();
  }, WRITE_DELAY_MS);
}

/** Takes the file's layout when it is newer, or writes ours when it is newer or missing. */
export async function syncHelmLayout(): Promise<void> {
  const sync = bridge();
  const environmentId = localEnvironmentId;
  if (!sync || environmentId === null) return;
  const text = await sync({ op: "read", name: LAYOUT_FILE, encoding: "utf8" });
  const local = parseHelmLayout(getClientSettings().helmSidebarLayout);
  if (text === null) {
    if (local.nodes.length > 0 || local.styles !== undefined) await writeLayoutNow();
    return;
  }
  const remote = renameHelmProjectKeys(parseHelmLayout(text), (key) =>
    fromPortableProjectKey(key, environmentId),
  );
  const remoteStamp = remote.updatedAt ?? 0;
  const localStamp = local.updatedAt ?? 0;
  if (remoteStamp > localStamp) {
    await updateClientSettings({ helmSidebarLayout: serializeHelmLayout(remote) });
  } else if (localStamp > remoteStamp || text.includes(`"${environmentId}:`)) {
    // The second case rewrites a file that still holds this computer's own id in its keys.
    await writeLayoutNow();
  }
}

const iconUrls = new Map<string, string>();
const listeners = new Set<() => void>();
const pending = new Set<string>();

function notify(): void {
  for (const listener of listeners) listener();
}

export function subscribeHelmIcons(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getHelmIconUrl(icon: string): string | null {
  if (icon.startsWith("data:")) return icon;
  return iconUrls.get(icon) ?? null;
}

/** Reads a picture file once; later calls reuse it. A missing file is retried on the next sync. */
export function requestHelmIcon(icon: string): void {
  const sync = bridge();
  if (!sync || icon.startsWith("data:") || iconUrls.has(icon) || pending.has(icon)) return;
  pending.add(icon);
  void sync({ op: "read", name: icon, encoding: "base64" })
    .then((data) => {
      if (data === null || data.length === 0) return;
      iconUrls.set(icon, `data:image/${icon.endsWith(".webp") ? "webp" : "png"};base64,${data}`);
      notify();
    })
    .finally(() => {
      pending.delete(icon);
    });
}

async function hashName(dataUrl: string): Promise<string> {
  const bytes = new TextEncoder().encode(dataUrl);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest).slice(0, 8), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

/** Saves a `data:image/` picture as a file in the sync folder; the file name, or null when it cannot. */
export async function saveHelmIconFile(dataUrl: string): Promise<string | null> {
  const sync = bridge();
  const match = /^data:image\/(png|webp);base64,(.+)$/.exec(dataUrl);
  if (!sync || !match) return null;
  const name = `icons/${await hashName(dataUrl)}.${match[1]}`;
  const saved = await sync({ op: "write", name, encoding: "base64", content: match[2]! });
  if (saved === null) return null;
  iconUrls.set(name, dataUrl);
  notify();
  return name;
}

/** Pictures kept inside the layout (older edits) move to files, so the setting stays small. */
export async function moveHelmIconsToFiles(
  layout: HelmLayout,
  replace: (id: string, icon: string) => void,
): Promise<void> {
  for (const [id, style] of Object.entries(layout.styles ?? {})) {
    if (!style.icon?.startsWith("data:")) continue;
    const name = await saveHelmIconFile(style.icon);
    if (name !== null) replace(id, name);
  }
}
