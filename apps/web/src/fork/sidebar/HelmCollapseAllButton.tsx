// fork: sidebar header button that closes or opens every folder and project at once.
import { useGT } from "gt-react";
import { ChevronsDownUpIcon, ChevronsUpDownIcon } from "lucide-react";

import { SidebarHeaderIconButton } from "../../components/sidebar/SidebarThreadHeader";
import { useHelmSidebar } from "./useHelmSidebar";

export function HelmCollapseAllButton(props: {
  readonly anyOpen: boolean;
  readonly onSetAll: (collapsed: boolean) => void;
}) {
  const gt = useGT();
  const helm = useHelmSidebar();
  if (!helm.enabled || helm.allChats) return null;
  return (
    <SidebarHeaderIconButton
      label={props.anyOpen ? gt`Collapse all` : gt`Expand all`}
      onClick={() => props.onSetAll(props.anyOpen)}
    >
      {props.anyOpen ? <ChevronsDownUpIcon /> : <ChevronsUpDownIcon />}
    </SidebarHeaderIconButton>
  );
}
