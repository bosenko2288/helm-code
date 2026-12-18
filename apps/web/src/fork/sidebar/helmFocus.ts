// fork: the "attention" filter of the Helm sidebar. When on, only chats that wait for the user or
// have an agent running are listed. It is a view switch, so it is not saved between launches.
import { useSyncExternalStore } from "react";

let focused = false;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setHelmFocus(next: boolean): void {
  if (next === focused) return;
  focused = next;
  for (const listener of listeners) listener();
}

export function useHelmFocus(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => focused,
    () => false,
  );
}
