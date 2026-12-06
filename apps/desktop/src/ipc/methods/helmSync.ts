// fork: lets the renderer read and write the Helm sync folder (layout.json and icons/*), so the
// sidebar layout can travel between computers through Syncthing. Nothing outside that folder.
import { HelmSyncRequestSchema } from "@t3tools/contracts";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import * as ElectronWindow from "../../electron/ElectronWindow.ts";
import * as IpcChannels from "../channels.ts";
import { makeIpcMethod } from "../DesktopIpc.ts";

const DEFAULT_SYNC_DIR = String.raw`D:\Helm\System\Tools\helm-code`;
const NAME_PATTERN = /^(layout\.json|icons\/[a-z0-9]{8,64}\.(png|webp))$/;
const MAX_WRITE_CHARS = 256 * 1024;

/** The path segments below the sync folder, or null for any name that is not allowed. */
export function helmSyncSegments(name: string): string[] | null {
  return NAME_PATTERN.test(name) ? name.split("/") : null;
}

export const helmSync = makeIpcMethod({
  channel: IpcChannels.HELM_SYNC_CHANNEL,
  payload: HelmSyncRequestSchema,
  result: Schema.NullOr(Schema.String),
  handler: Effect.fn("desktop.ipc.helmSync")(function* (request, event) {
    const window = yield* (yield* ElectronWindow.ElectronWindow).main;
    if (Option.isNone(window) || event?.sender.id !== window.value.webContents.id) return null;
    const segments = helmSyncSegments(request.name);
    if (segments === null) return null;
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const dir = yield* Config.String("HELM_CODE_SYNC_DIR").pipe(
      Config.withDefault(DEFAULT_SYNC_DIR),
    );
    const file = path.join(dir, ...segments);
    if (request.op === "read") {
      const bytes = yield* fs.readFile(file).pipe(Effect.option);
      if (Option.isNone(bytes)) return null;
      return Buffer.from(bytes.value).toString(request.encoding);
    }
    const content = request.content ?? "";
    if (content.length > MAX_WRITE_CHARS) return null;
    // Create the folder only where Helm itself exists, so a missing drive stays a no-op.
    const helmExists = yield* fs
      .exists(path.dirname(path.dirname(dir)))
      .pipe(Effect.orElseSucceed(() => false));
    if (!helmExists) return null;
    return yield* fs.makeDirectory(path.dirname(file), { recursive: true }).pipe(
      Effect.andThen(fs.writeFile(file, Buffer.from(content, request.encoding))),
      Effect.as(""),
      Effect.orElseSucceed(() => null),
    );
  }),
});
