# Helm Code: patches over upstream

Helm Code is an unofficial personal fork of [pingdotgg/t3code](https://github.com/pingdotgg/t3code). It is not affiliated with, endorsed by, or maintained by T3 Tools, Inc. Branch `main` mirrors upstream; `helm` carries our changes on top of the latest stable tag. Every edit in an upstream file carries a `fork:` marker.

## Identity (so it runs next to the official T3 Code)

| What                                   | File                                                                                                     | Change                                                          |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Home directory                         | `apps/desktop/src/app/DesktopStatePaths.ts`                                                              | `~/.t3` -> `~/.helm-code`                                       |
| Display name                           | `apps/desktop/src/app/DesktopEnvironment.ts`                                                             | `T3 Code` -> `Helm Code`                                        |
| App user model id                      | `apps/desktop/src/app/DesktopEnvironment.ts`                                                             | `com.t3tools.t3code` -> `com.bosenko.helmcode`                  |
| Electron profile                       | `apps/desktop/src/app/DesktopUserData.ts`                                                                | `t3code-v2` -> `helmcode-v2`; no import of the official profile |
| URL scheme                             | `apps/desktop/src/electron/ElectronProtocol.ts`                                                          | `t3code` -> `helmcode`                                          |
| Renderer origin (CORS)                 | `apps/server/src/httpCors.ts`                                                                            | `helmcode://app` added                                          |
| Provider auth return / Codex handoff   | `packages/shared/src/providerAuthReturnUrl.ts`, `codexAuthHandoff.ts`                                    | own scheme                                                      |
| Pairing link parse                     | `packages/shared/src/remote.ts`                                                                          | accepts `helmcode` too                                          |
| Installer id / artifact / product name | `scripts/build-desktop-artifact.ts`, `apps/desktop/package.json`, `apps/desktop/resources/installer.nsh` | `com.bosenko.helmcode`, `Helm-Code-*`, `Helm Code`              |

## Sidebar (Helm sidebar)

New code lives in `apps/web/src/fork/` (`sidebar/` and `brand/`): the pure models with tests (`helmSidebarModel.ts` for state, order, colours and counts; `helmLayoutModel.ts` for free folders), the layout actions and drag and drop (`helmLayoutActions.ts`, `helmDnd.ts`), and the UI pieces (`HelmFolderHeader`, `HelmRails`, `HelmRootDropZone`, `HelmNewFolderButton`, `HelmAllChatsButton`, `HelmAttentionBadge`, `HelmCloseSessionButton`, `HelmWordmark`). Hooks in upstream files, all marked `fork`:

| File                                                                                                                                 | Hook                                                                                                                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/contracts/src/settings.ts`                                                                                                 | client settings `helmSidebarEnabled` (default on), `helmSidebarAllChats`, `helmSidebarLayout` (JSON string)                                                                                                                                                       |
| `apps/web/src/components/Sidebar.tsx`                                                                                                | folder mode follows Helm; no Settled (`NO_SETTLEMENT_ENVIRONMENTS`, section markers skipped); chats ordered by state; the layout decides the order and nesting of projects; empty projects shown; Settle hidden in rows and the context menu; waiting-chats count |
| `apps/web/src/components/sidebar/SidebarProjectFolderHeader.tsx`                                                                     | `depth`, `rails`, `ownRail`, `liProps` (drag and drop)                                                                                                                                                                                                            |
| `apps/web/src/components/sidebar/SidebarThreadRow.tsx`                                                                               | `folderDepth`, `folderRails`: indent and coloured lines                                                                                                                                                                                                           |
| `apps/web/src/components/sidebar/SidebarThreadHeader.tsx`                                                                            | `helmToggle` slot (counter, new folder, all chats)                                                                                                                                                                                                                |
| `apps/web/src/components/sidebar/SidebarChrome.tsx`                                                                                  | Helm wordmark and label                                                                                                                                                                                                                                           |
| `apps/web/src/components/chat/ChatHeader.tsx`                                                                                        | Close session button                                                                                                                                                                                                                                              |
| `apps/web/src/appInit.tsx`                                                                                                           | window title shows "(N)" while chats wait                                                                                                                                                                                                                         |
| `apps/desktop/src/ipc/methods/helmSync.ts` (+ `channels.ts`, `DesktopIpcHandlers.ts`, `preload.ts`, `packages/contracts/src/ipc.ts`) | `helmSync` IPC: reads and writes only `layout.json` and `icons/*` in the Helm sync folder (default `D:\Helm\System\Tools\helm-code`, override `HELM_CODE_SYNC_DIR`)                                                                                               |
| `apps/web/src/themePalette.ts`, `components/settings/ThemeSettings.tsx`, `components/CommandPaletteThemeItems.tsx`                   | the Helm theme (`fork/brand/helmTheme.ts`) is listed first among the built-in themes and its id is reserved                                                                                                                                                       |
| `apps/web/src/components/settings/LabsSettingsPanel.tsx`, `settingsSearch.ts`                                                        | Labs rows                                                                                                                                                                                                                                                         |
| `apps/desktop/src/settings/DesktopClientSettings.test.ts`                                                                            | fixture lists the new keys                                                                                                                                                                                                                                        |

Behavior: needs-you chats first, then by last activity, working last. Folders are free groups of projects, and a project can hold projects too (any depth, drag and drop: top third before, middle inside, bottom third after; rename by double click, context menu); a project keeps its own name. Unplaced projects follow at the top level. A closed folder shows the count and status dot of everything below it; a closed project hides the projects nested in it. A header button closes or opens everything. Coloured lines run from a folder through its chats. Each folder and project can have its own colour, emoji or small picture from a file (context menu, "Colour and icon"; the picture is shrunk to a `data:image/` URL by `helmIconFile.ts`); they live in the layout (`styles`, by folder id or project key). A closed project counts and shows the status dot of the projects nested in it. The layout is mirrored to `layout.json` in the Helm sync folder (newest `updatedAt` wins, checked at start, on focus and every 30 s) and pictures are saved as `icons/<hash>.png`, so Syncthing carries them to the other computer. Dropping a picture file on a row, or "Take the project's favicon" in the picker, sets its picture; a label by the pointer names the landing place and a closed row opens after 700 ms. "All chats" drops the folders. Nothing lands in Settled; the server's auto-settle rules are not shown.

## Close session

The header button only puts a short request in the composer. The steps are in Helm (`System/Agents/close-session.md`), so they can change without code changes.

## Branding and telemetry

Visible strings (window title, welcome page, boot error, sidebar mark) say Helm Code. Icons are generated by `scripts/helm-make-icons.ps1` over the original file names (`assets/prod`, `assets/dev`, `apps/web/public`). Product analytics (`AnalyticsService.ts`) and relay traces (`otelEnvironment.ts`) are opt-in: off unless `T3CODE_TELEMETRY_ENABLED=true`. Many deep settings strings still say T3 Code.

## Known test drift

Identity tests that hard-code official names fail on purpose (DesktopEnvironment, DesktopUserData, DesktopClerk, ElectronProtocol, remote). Update the expectations when touching them; do not revert the identity.

## Still official (to change before any public distribution)

Artwork in `apps/desktop/resources/dmg` and the marketing and mobile apps, deep settings strings, update feed (disabled: no `app-update.yml` is produced and `T3CODE_DISABLE_AUTO_UPDATE=1` is set at run time).

## Sync rule

Merge, never auto-merge: move to the newest stable tag in a branch, resolve conflicts, run `vp run check:changed`, back up `~/.helm-code` before the first run on a new tag.
