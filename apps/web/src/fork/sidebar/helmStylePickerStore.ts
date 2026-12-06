// fork: which folder or project the colour and emoji picker is open for, and where.
import { useSyncExternalStore } from "react";

export interface HelmStylePickerTarget {
  /** Folder id, or project key. */
  readonly id: string;
  readonly position: { readonly x: number; readonly y: number };
}

let target: HelmStylePickerTarget | null = null;
const listeners = new Set<() => void>();

function set(next: HelmStylePickerTarget | null): void {
  target = next;
  for (const listener of listeners) listener();
}

export const helmStylePicker = {
  open: (id: string, position: { x: number; y: number }) => set({ id, position }),
  close: () => set(null),
};

export function useHelmStylePickerTarget(): HelmStylePickerTarget | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => target,
    () => null,
  );
}
