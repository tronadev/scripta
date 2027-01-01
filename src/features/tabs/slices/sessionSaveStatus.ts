import { useSyncExternalStore } from "react";

export interface LocalSaveSnapshot {
  phase: "idle" | "saving" | "saved";
  lastSavedAt: number | null;
}

type Listener = () => void;

let snapshot: LocalSaveSnapshot = {
  phase: "idle",
  lastSavedAt: null,
};
const listeners = new Set<Listener>();

function emit(next: LocalSaveSnapshot): void {
  snapshot = next;
  for (const listener of listeners) {
    listener();
  }
}

export function markLocalSavePending(): void {
  if (snapshot.phase === "saving") return;
  emit({ ...snapshot, phase: "saving" });
}

export function markLocalSaveCompleted(timestamp: number = Date.now()): void {
  emit({ phase: "saved", lastSavedAt: timestamp });
}

export function markLocalSaveIdle(): void {
  if (snapshot.phase === "idle") return;
  emit({ ...snapshot, phase: "idle" });
}

export function subscribeLocalSaveStatus(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getLocalSaveSnapshot(): LocalSaveSnapshot {
  return snapshot;
}

export function useLocalSaveStatus(): LocalSaveSnapshot {
  return useSyncExternalStore(
    subscribeLocalSaveStatus,
    getLocalSaveSnapshot,
    getLocalSaveSnapshot,
  );
}
