// fork: sets the picture of a folder or project from an image file, shrinking and saving it.
import { useGT } from "gt-react";

import { toastManager } from "../../components/ui/toast";
import { helmIconFromFile } from "./helmIconFile";
import { helmLayoutActions } from "./helmLayoutActions";
import { saveHelmIconFile } from "./helmSyncFiles";

export function useHelmPictureFromFile() {
  const gt = useGT();
  return async (id: string, file: File): Promise<void> => {
    try {
      const picture = await helmIconFromFile(file);
      const icon = (await saveHelmIconFile(picture)) ?? picture;
      helmLayoutActions.setStyle(id, { icon, emoji: null });
    } catch {
      toastManager.add({
        type: "error",
        title: gt`Could not use that picture`,
        description: gt`Pick an image file (PNG, JPG, SVG, WebP).`,
      });
    }
  };
}

export function useHelmDropLabels() {
  const gt = useGT();
  return (name: string) => ({
    before: gt`Before ${{ name }}`,
    inside: gt`Into ${{ name }}`,
    after: gt`After ${{ name }}`,
    picture: gt`Use as the picture of ${{ name }}`,
  });
}
