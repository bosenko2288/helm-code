// fork: sidebar header button that adds a Helm folder at the top level.
import { useGT } from "gt-react";
import { FolderPlusIcon } from "lucide-react";

import { SidebarHeaderIconButton } from "../../components/sidebar/SidebarThreadHeader";
import { helmLayoutActions } from "./helmLayoutActions";
import { useHelmSidebar } from "./useHelmSidebar";

export function HelmNewFolderButton() {
  const gt = useGT();
  const helm = useHelmSidebar();
  if (!helm.enabled || helm.allChats) return null;
  return (
    <SidebarHeaderIconButton
      label={gt`New folder`}
      onClick={() => helmLayoutActions.createFolder(null, gt`New folder`)}
    >
      <FolderPlusIcon />
    </SidebarHeaderIconButton>
  );
}
