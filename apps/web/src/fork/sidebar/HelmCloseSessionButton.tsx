// fork: chat header button that asks the agent to close the session by the Helm script.
import type { ScopedThreadRef } from "@t3tools/contracts";
import { useGT } from "gt-react";
import { ClipboardCheckIcon } from "lucide-react";

import { Button } from "../../components/ui/button";
import { SharedTooltipTrigger } from "../../components/ui/shared-tooltip";
import { toastManager } from "../../components/ui/toast";
import { useComposerDraftStore } from "../../composerDraftStore";
import { buildHelmCloseSessionPrompt, HELM_CLOSE_SESSION_SCRIPT } from "./helmCloseSession";
import { useHelmSidebar } from "./useHelmSidebar";

export function HelmCloseSessionButton(props: {
  threadRef: ScopedThreadRef;
  title: string;
  projectCwd: string | null;
}) {
  const gt = useGT();
  const helm = useHelmSidebar();
  if (!helm.enabled) return null;
  const run = () => {
    const store = useComposerDraftStore.getState();
    const existing = store.getComposerDraft(props.threadRef)?.prompt ?? "";
    const prompt = buildHelmCloseSessionPrompt({
      node: props.projectCwd,
      title: props.title,
      now: new Date(),
    });
    store.setPrompt(
      props.threadRef,
      existing.trim().length > 0 ? `${existing}\n\n${prompt}` : prompt,
    );
    requestAnimationFrame(() => {
      const root = document.querySelector<HTMLElement>('[data-testid="composer-editor"]');
      (root?.querySelector<HTMLElement>('[contenteditable="true"]') ?? root)?.focus();
    });
    toastManager.add({
      type: "info",
      title: gt`Close-session request is in the composer`,
      description: gt`Press Enter to send it. The steps live in ${{ script: HELM_CLOSE_SESSION_SCRIPT }}.`,
    });
  };
  return (
    <SharedTooltipTrigger
      render={
        <Button
          type="button"
          size="icon-xs"
          variant="ghost-muted"
          aria-label={gt`Close session`}
          onClick={run}
        />
      }
      label={gt`Close session: save the chat, update the Helm docs, get ready to archive`}
    >
      <ClipboardCheckIcon aria-hidden />
    </SharedTooltipTrigger>
  );
}
