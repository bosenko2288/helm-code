// fork: second header row button that starts a new thread. It shares the click, the disabled state
// and the tooltip text with the icon button of the original header.
import { useGT } from "gt-react";
import { SquarePenIcon } from "lucide-react";
import type { MouseEvent as ReactMouseEvent, ReactNode } from "react";

import { Button } from "../../components/ui/button";
import { SharedTooltipTrigger } from "../../components/ui/shared-tooltip";

export function HelmNewThreadButton(props: {
  readonly tooltip: ReactNode;
  readonly disabled: boolean;
  readonly onClick: (event: ReactMouseEvent) => void;
}) {
  const gt = useGT();
  return (
    <SharedTooltipTrigger
      render={
        <Button
          type="button"
          size="xs"
          variant="outline"
          className="min-w-0 flex-1"
          disabled={props.disabled}
          onClick={props.onClick}
        />
      }
      label={props.tooltip}
    >
      <SquarePenIcon />
      <span className="min-w-0 truncate">{gt`New thread`}</span>
    </SharedTooltipTrigger>
  );
}
