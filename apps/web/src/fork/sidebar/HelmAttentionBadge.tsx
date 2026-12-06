// fork: a small "N chats need you" counter in the sidebar header.
import { useGT } from "gt-react";

import { SharedTooltipTrigger } from "../../components/ui/shared-tooltip";
import { useHelmAttentionCount } from "./helmAttention";

export function HelmAttentionBadge() {
  const gt = useGT();
  const count = useHelmAttentionCount();
  if (count === 0) return null;
  return (
    <SharedTooltipTrigger
      render={
        <span className="mr-1 flex shrink-0 items-center gap-1 text-2xs tabular-nums text-sidebar-muted-foreground" />
      }
      label={gt`${{ count }} chats need you`}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-warning" />
      {count}
    </SharedTooltipTrigger>
  );
}
