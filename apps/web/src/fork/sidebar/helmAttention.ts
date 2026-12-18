// fork: how many chats wait for the user and how many have an agent running, shared between the
// sidebar header, the focus filter and the window title.
import { useSyncExternalStore } from "react";

let count = 0;
let working = 0;
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

export function setHelmAttentionCount(next: number): void {
  if (next === count) return;
  count = next;
  notify();
}

export function setHelmWorkingCount(next: number): void {
  if (next === working) return;
  working = next;
  notify();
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

export function useHelmWorkingCount(): number {
  return useSyncExternalStore(
    subscribeHelmAttention,
    () => working,
    () => 0,
  );
}
