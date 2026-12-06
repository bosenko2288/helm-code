// fork: finds the favicon Helm Code already shows for a project (or, failing that, for the projects
// grouped under it), waiting briefly for an icon that is still loading.
import { isProjectFaviconFallbackUrl } from "@t3tools/shared/projectFavicon";

import { appAtomRegistry } from "../../rpc/atomRegistry";
import { projectFaviconUrlAtom } from "../../state/assets";
import type { HelmStylePickerProject } from "./helmStylePickerStore";

const WAIT_MS = 2500;

const usable = (url: string | null): url is string =>
  url !== null && url.length > 0 && !isProjectFaviconFallbackUrl(url);

/** What the last look at each project saw, to say why nothing was found. */
export const helmFaviconReport: string[] = [];

function faviconOf(project: HelmStylePickerProject): Promise<string | null> {
  const atom = projectFaviconUrlAtom({
    environmentId: project.environmentId,
    cwd: project.workspaceRoot,
    faviconPath: project.faviconPath,
  });
  return new Promise((resolve) => {
    let finished = false;
    let unsubscribe: (() => void) | null = null;
    const finish = (url: string | null) => {
      if (finished) return;
      finished = true;
      helmFaviconReport.push(
        `${project.workspaceRoot}: ${url === null ? "nothing" : url.slice(0, 30)}`,
      );
      clearTimeout(timer);
      unsubscribe?.();
      resolve(usable(url) ? url : null);
    };
    const timer = setTimeout(() => finish(null), WAIT_MS);
    unsubscribe = appAtomRegistry.subscribe(
      atom,
      (value) => {
        if (usable(value)) finish(value);
      },
      { immediate: true },
    );
    // `immediate` may have found the icon before `unsubscribe` was assigned.
    if (finished) unsubscribe();
  });
}

export async function findHelmProjectFavicon(
  projects: readonly HelmStylePickerProject[],
): Promise<string | null> {
  helmFaviconReport.length = 0;
  for (const project of projects) {
    const url = await faviconOf(project);
    if (url !== null) return url;
  }
  return null;
}
