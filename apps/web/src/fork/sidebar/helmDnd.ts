// fork: native drag and drop for moving projects and folders in the Helm sidebar, and for
// dropping a picture file on a row to make it the icon.
import type { DragEvent } from "react";

import { helmLayoutActions } from "./helmLayoutActions";
import type { HelmDropZone, HelmNodeRef } from "./helmLayoutModel";

const MIME = "application/x-helm-sidebar-node";
const HOVER_OPEN_MS = 700;

/** Classes a row takes so the drop target shows where the node will land. */
export const HELM_DROP_CLASS =
  "data-[helm-drop=before]:shadow-[inset_0_2px_0_0_#4f8cff] data-[helm-drop=after]:shadow-[inset_0_-2px_0_0_#4f8cff] data-[helm-drop=inside]:bg-sidebar-row-hover data-[helm-drop=inside]:shadow-[inset_0_0_0_1px_#4f8cff]";

let dragging: HelmNodeRef | null = null;
let labelElement: HTMLElement | null = null;
let hoverTimer: ReturnType<typeof setTimeout> | null = null;
let hoverId: string | null = null;

function clearIndicators(): void {
  for (const element of document.querySelectorAll("[data-helm-drop]")) {
    element.removeAttribute("data-helm-drop");
  }
}

function showLabel(text: string, event: DragEvent): void {
  if (labelElement === null) {
    labelElement = document.createElement("div");
    labelElement.className =
      "pointer-events-none fixed z-[60] max-w-64 truncate rounded-md border border-border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md";
    document.body.appendChild(labelElement);
  }
  labelElement.textContent = text;
  labelElement.style.left = `${event.clientX + 14}px`;
  labelElement.style.top = `${event.clientY + 18}px`;
}

function hideLabel(): void {
  labelElement?.remove();
  labelElement = null;
}

function cancelHoverOpen(): void {
  if (hoverTimer !== null) clearTimeout(hoverTimer);
  hoverTimer = null;
  hoverId = null;
}

/** Opens a closed row once the pointer has rested on its middle for a moment. */
function scheduleHoverOpen(id: string, open: (() => void) | undefined): void {
  if (!open) {
    cancelHoverOpen();
    return;
  }
  if (hoverId === id) return;
  cancelHoverOpen();
  hoverId = id;
  hoverTimer = setTimeout(() => {
    hoverTimer = null;
    open();
  }, HOVER_OPEN_MS);
}

function finish(): void {
  clearIndicators();
  hideLabel();
  cancelHoverOpen();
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
      finish();
    },
  };
}

/** Words shown by the pointer for each landing place; the caller translates them. */
export interface HelmDropLabels {
  readonly before: string;
  readonly inside: string;
  readonly after: string;
  readonly picture: string;
}

type RowTarget = {
  readonly ref: HelmNodeRef;
  readonly labels: HelmDropLabels;
  /** Opens the row when something rests on it; only for closed rows. */
  readonly onHoverOpen?: (() => void) | undefined;
  /** A picture file dropped on the row. */
  readonly onPicture: (file: File) => void;
};

type DropTarget =
  | { readonly kind: "root" }
  | ({ readonly kind: "project" } & RowTarget)
  | ({ readonly kind: "folder"; readonly collapsed: boolean } & RowTarget);

function zoneFor(target: DropTarget, event: DragEvent<HTMLElement>): HelmDropZone {
  if (target.kind === "root") return "inside";
  const rect = event.currentTarget.getBoundingClientRect();
  const fraction = rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0.5;
  if (fraction < 0.3) return "before";
  if ((target.kind === "project" || target.collapsed) && fraction > 0.7) return "after";
  return "inside";
}

function rowId(ref: HelmNodeRef): string {
  return ref.type === "folder" ? `folder:${ref.id}` : `project:${ref.key}`;
}

/** The picture files of a drag from the file manager, or null when it is anything else. */
function draggedPicture(event: DragEvent): boolean {
  const items = Array.from(event.dataTransfer.items);
  return items.length === 1 && items[0]!.kind === "file" && items[0]!.type.startsWith("image/");
}

export function helmDropProps(target: DropTarget, projectKeys: readonly string[]) {
  return {
    onDragOver: (event: DragEvent<HTMLElement>) => {
      if (dragging === null) {
        if (target.kind === "root" || !draggedPicture(event)) return;
        // Claim the drag before the sidebar's folder drop zone does.
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        if (event.currentTarget.dataset.helmDrop !== "inside") {
          clearIndicators();
          event.currentTarget.dataset.helmDrop = "inside";
        }
        showLabel(target.labels.picture, event);
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = "move";
      const zone = zoneFor(target, event);
      if (event.currentTarget.dataset.helmDrop !== zone) {
        clearIndicators();
        event.currentTarget.dataset.helmDrop = zone;
      }
      if (target.kind === "root") return;
      showLabel(target.labels[zone], event);
      if (zone === "inside") scheduleHoverOpen(rowId(target.ref), target.onHoverOpen);
      else cancelHoverOpen();
    },
    onDragLeave: (event: DragEvent<HTMLElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
        event.currentTarget.removeAttribute("data-helm-drop");
        hideLabel();
        cancelHoverOpen();
      }
    },
    onDrop: (event: DragEvent<HTMLElement>) => {
      const dragged = dragging;
      if (dragged === null) {
        if (target.kind === "root" || !draggedPicture(event)) return;
        event.preventDefault();
        const file = event.dataTransfer.files[0];
        finish();
        if (file) target.onPicture(file);
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      const zone = zoneFor(target, event);
      dragging = null;
      finish();
      if (target.kind === "root") helmLayoutActions.dropOnRoot(dragged, projectKeys);
      else helmLayoutActions.drop(dragged, target.ref, zone, projectKeys);
    },
  };
}
