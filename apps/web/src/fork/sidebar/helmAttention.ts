// fork: how many chats wait for the user, shared between the sidebar badge and the window title.
import { useSyncExternalStore } from "react";

let count = 0;
const listeners = new Set<() => void>();

export function setHelmAttentionCount(next: number): void {
  if (next === count) return;
  count = next;
  for (const listener of listeners) listener();
}

export function getHelmAttentionCount(): number {
  return count;
}

export function subscribeHelmAttention(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useHelmAttentionCount(): number {
  return useSyncExternalStore(subscribeHelmAttention, getHelmAttentionCount, () => 0);
}
