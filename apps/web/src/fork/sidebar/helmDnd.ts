// fork: native drag and drop for moving projects and folders in the Helm sidebar.
import type { DragEvent } from "react";

import { helmLayoutActions } from "./helmLayoutActions";
import type { HelmDropZone, HelmNodeRef } from "./helmLayoutModel";

const MIME = "application/x-helm-sidebar-node";

/** Classes a row takes so the drop target shows where the node will land. */
export const HELM_DROP_CLASS =
  "data-[helm-drop=before]:shadow-[inset_0_2px_0_0_#4f8cff] data-[helm-drop=after]:shadow-[inset_0_-2px_0_0_#4f8cff] data-[helm-drop=inside]:bg-sidebar-row-hover data-[helm-drop=inside]:shadow-[inset_0_0_0_1px_#4f8cff]";

let dragging: HelmNodeRef | null = null;

function clearIndicators(): void {
  for (const element of document.querySelectorAll("[data-helm-drop]")) {
    element.removeAttribute("data-helm-drop");
  }
}

export function helmDragProps(ref: HelmNodeRef, enabled = true) {
  return {
    draggable: enabled,
    onDragStart: (event: DragEvent<HTMLElement>) => {
      if (!enabled) return;
      dragging = ref;
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData(MIME, JSON.stringify(ref));
    },
    onDragEnd: () => {
      dragging = null;
      clearIndicators();
    },
  };
}

type DropTarget =
  | { readonly kind: "root" }
  | { readonly kind: "project"; readonly ref: HelmNodeRef }
  | { readonly kind: "folder"; readonly ref: HelmNodeRef; readonly collapsed: boolean };

function zoneFor(target: DropTarget, event: DragEvent<HTMLElement>): HelmDropZone {
  if (target.kind === "root") return "inside";
  const rect = event.currentTarget.getBoundingClientRect();
  const fraction = rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0.5;
  if (target.kind === "project") return fraction < 0.5 ? "before" : "after";
  if (fraction < 0.3) return "before";
  if (target.collapsed && fraction > 0.7) return "after";
  return "inside";
}

export function helmDropProps(target: DropTarget, projectKeys: readonly string[]) {
  return {
    onDragOver: (event: DragEvent<HTMLElement>) => {
      if (dragging === null) return;
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = "move";
      const zone = zoneFor(target, event);
      if (event.currentTarget.dataset.helmDrop !== zone) {
        clearIndicators();
        event.currentTarget.dataset.helmDrop = zone;
      }
    },
    onDragLeave: (event: DragEvent<HTMLElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
        event.currentTarget.removeAttribute("data-helm-drop");
      }
    },
    onDrop: (event: DragEvent<HTMLElement>) => {
      const dragged = dragging;
      if (dragged === null) return;
      event.preventDefault();
      event.stopPropagation();
      const zone = zoneFor(target, event);
      dragging = null;
      clearIndicators();
      if (target.kind === "root") helmLayoutActions.dropOnRoot(dragged, projectKeys);
      else helmLayoutActions.drop(dragged, target.ref, zone, projectKeys);
    },
  };
}
