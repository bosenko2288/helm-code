// fork: sidebar header button that flips between the project tree and one flat list of chats.
import { useGT } from "gt-react";
import { FolderTreeIcon, ListIcon } from "lucide-react";

import { SidebarHeaderIconButton } from "../../components/sidebar/SidebarThreadHeader";
import { updateClientSettings } from "../../hooks/useSettings";
import { useHelmSidebar } from "./useHelmSidebar";

export function HelmAllChatsButton() {
  const gt = useGT();
  const helm = useHelmSidebar();
  if (!helm.enabled) return null;
  return (
    <SidebarHeaderIconButton
      label={helm.allChats ? gt`Group chats by project` : gt`All chats in one list`}
      aria-pressed={helm.allChats}
      onClick={() => void updateClientSettings({ helmSidebarAllChats: !helm.allChats })}
    >
      {helm.allChats ? <FolderTreeIcon /> : <ListIcon />}
    </SidebarHeaderIconButton>
  );
}
