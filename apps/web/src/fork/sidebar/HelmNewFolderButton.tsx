// fork: second header row button that adds a Helm folder at the top level.
import { useGT } from "gt-react";
import { FolderPlusIcon } from "lucide-react";

import { Button } from "../../components/ui/button";
import { helmLayoutActions } from "./helmLayoutActions";
import { useHelmSidebar } from "./useHelmSidebar";

export function HelmNewFolderButton() {
  const gt = useGT();
  const helm = useHelmSidebar();
  if (!helm.enabled || helm.allChats) return null;
  return (
    <Button
      type="button"
      size="xs"
      variant="outline"
      className="min-w-0 flex-1"
      onClick={() => helmLayoutActions.createFolder(null, gt`New folder`)}
    >
      <FolderPlusIcon />
      <span className="min-w-0 truncate">{gt`New folder`}</span>
    </Button>
  );
}
