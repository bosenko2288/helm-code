# Helm Code: patches over upstream

Helm Code is an unofficial personal fork of [pingdotgg/t3code](https://github.com/pingdotgg/t3code). It is not affiliated with, endorsed by, or maintained by T3 Tools, Inc. Branch `main` mirrors upstream; `helm` carries our changes on top of the latest stable tag. Every edit in an upstream file carries a `fork:` marker.

## Identity (so it runs next to the official T3 Code)

| What | File | Change |
|---|---|---|
| Home directory | `apps/desktop/src/app/DesktopStatePaths.ts` | `~/.t3` -> `~/.helm-code` |
| Display name | `apps/desktop/src/app/DesktopEnvironment.ts` | `T3 Code` -> `Helm Code` |
| App user model id | `apps/desktop/src/app/DesktopEnvironment.ts` | `com.t3tools.t3code` -> `com.bosenko.helmcode` |
| Electron profile | `apps/desktop/src/app/DesktopUserData.ts` | `t3code-v2` -> `helmcode-v2`; no import of the official profile |
| URL scheme | `apps/desktop/src/electron/ElectronProtocol.ts` | `t3code` -> `helmcode` |
| Renderer origin (CORS) | `apps/server/src/httpCors.ts` | `helmcode://app` added |
| Provider auth return / Codex handoff | `packages/shared/src/providerAuthReturnUrl.ts`, `codexAuthHandoff.ts` | own scheme |
| Pairing link parse | `packages/shared/src/remote.ts` | accepts `helmcode` too |
| Installer id / artifact / product name | `scripts/build-desktop-artifact.ts`, `apps/desktop/package.json`, `apps/desktop/resources/installer.nsh` | `com.bosenko.helmcode`, `Helm-Code-*`, `Helm Code` |

## Sidebar (Helm sidebar)

New code lives in `apps/web/src/fork/sidebar/` (`helmSidebarModel.ts` + tests, `useHelmSidebar.ts`, `HelmSidebarSettingsRows.tsx`). Hooks in upstream files, all marked `fork`:

| File | Hook |
|---|---|
| `packages/contracts/src/settings.ts` | `helmSidebarEnabled` (default on), `helmSidebarAllChats` |
| `apps/web/src/components/Sidebar.tsx` | folder mode follows Helm; no Settled (`NO_SETTLEMENT_ENVIRONMENTS`); active threads ordered by state; folders nested by path and collapsed with their children |
| `apps/web/src/components/sidebar/SidebarProjectFolderHeader.tsx` | `depth` prop indents nested folders |
| `apps/web/src/components/settings/LabsSettingsPanel.tsx`, `settingsSearch.ts` | Labs rows |
| `apps/desktop/src/settings/DesktopClientSettings.test.ts` | fixture lists the two new keys |

Behavior: needs-you chats first, then by last activity, working last. `Zarina\Odoo` nests under `Zarina` when both are projects. A closed folder counts its nested chats. "All chats" drops the folders. Settling does nothing visible (no thread lands in Settled); the server's auto-settle rules should still be switched off in Settings -> Threads.

## Known test drift
Identity tests that hard-code official names fail on purpose (DesktopEnvironment, DesktopUserData, DesktopClerk, ElectronProtocol, remote). Update the expectations when touching them; do not revert the identity.

## Still official (to change before any public distribution)
Icons and artwork in `apps/desktop/resources/`, update feed (disabled: no `app-update.yml` is produced and `T3CODE_DISABLE_AUTO_UPDATE=1` is set at run time), telemetry endpoints (to audit and zero).

## Sync rule
Merge, never auto-merge: move to the newest stable tag in a branch, resolve conflicts, run `vp run check:changed`, back up `~/.helm-code` before the first run on a new tag.
