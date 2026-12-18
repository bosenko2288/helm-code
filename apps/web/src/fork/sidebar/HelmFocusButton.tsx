// fork: sidebar header button that narrows the list to chats that wait for the user or have an
// agent running, and shows how many of each there are. Pressing it again brings every chat back.
import { useGT } from "gt-react";
import { ActivityIcon, BellIcon } from "lucide-react";

import { Button } from "../../components/ui/button";
import { SharedTooltipTrigger } from "../../components/ui/shared-tooltip";
import { useHelmAttentionCount, useHelmWorkingCount } from "./helmAttention";
import { setHelmFocus, useHelmFocus } from "./helmFocus";
import { useHelmSidebar } from "./useHelmSidebar";

export function HelmFocusButton() {
  const gt = useGT();
  const helm = useHelmSidebar();
  const focused = useHelmFocus();
  const waiting = useHelmAttentionCount();
  const working = useHelmWorkingCount();
  if (!helm.enabled) return null;
  const nothing = waiting + working === 0;
  return (
    <SharedTooltipTrigger
      render={
        <Button
          type="button"
          size="xs"
          variant={focused ? "warning-outline" : "outline"}
          aria-pressed={focused}
          className="min-w-0 flex-1 justify-start"
          onClick={() => setHelmFocus(!focused)}
        />
      }
      label={
        focused ? gt`Show all chats` : gt`Show only chats that need you or have an agent working`
      }
    >
      <BellIcon />
      <span className="min-w-0 flex-1 truncate text-left">
        {focused && nothing ? gt`Nothing needs you` : gt`Attention`}
      </span>
      <span className="flex shrink-0 items-center gap-2 text-2xs tabular-nums">
        <span className="flex items-center gap-1">
          <span aria-hidden className="size-1.5 rounded-full bg-warning" />
          {waiting}
        </span>
        <span className="flex items-center gap-1">
          <ActivityIcon className="size-3" />
          {working}
        </span>
      </span>
    </SharedTooltipTrigger>
  );
}
