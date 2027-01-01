/**
 * Concurrency primitives for race-free periodic Auto-Sync across
 * single-tab bursts and multiple open browser tabs.
 */

const SYNC_CHANNEL_NAME = "scripta-sync-events";
const FALLBACK_LEASE_PREFIX = "scripta-sync-lease:";
const FALLBACK_LEASE_TTL_MS = 30_000;

export type SyncBroadcastEvent =
  | { type: "SYNC_STARTED"; workspaceId: string; providerId: string }
  | {
      type: "SYNC_COMPLETED";
      workspaceId: string;
      providerId: string;
      remoteRev: string;
      syncedAt: number;
      revision: number;
    }
  | {
      type: "SYNC_CONFLICT";
      workspaceId: string;
      providerId: string;
      message: string;
    }
  | { type: "WORKSPACE_RESTORED"; workspaceId: string; providerId: string };

/**
 * Acquires an exclusive per-workspace lock across open browser tabs.
 * Uses the native Web Locks API (`navigator.locks`) when available so locks
 * automatically release if a tab crashes or closes, with a localStorage lease fallback.
 */
export async function withWorkspaceSyncLock<T>(
  workspaceId: string,
  fn: () => Promise<T>,
): Promise<{ executed: boolean; result?: T }> {
  const lockName = `scripta-cloud-sync:${workspaceId}`;

  if (
    typeof navigator !== "undefined" &&
    "locks" in navigator &&
    typeof navigator.locks?.request === "function"
  ) {
    return navigator.locks.request(
      lockName,
      { ifAvailable: true },
      async (lock) => {
        if (!lock) {
          return { executed: false };
        }
        const result = await fn();
        return { executed: true, result };
      },
    );
  }

  // Fallback lease via localStorage (best-effort for older environments)
  if (typeof localStorage === "undefined") {
    return { executed: true, result: await fn() };
  }

  const leaseKey = `${FALLBACK_LEASE_PREFIX}${workspaceId}`;
  const now = Date.now();
  const token = `${now}-${Math.random().toString(36).slice(2)}`;

  try {
    const raw = localStorage.getItem(leaseKey);
    if (raw) {
      const parsed = JSON.parse(raw) as { expiresAt: number };
      if (parsed.expiresAt > now) {
        return { executed: false };
      }
    }
    localStorage.setItem(
      leaseKey,
      JSON.stringify({ token, expiresAt: now + FALLBACK_LEASE_TTL_MS }),
    );
  } catch {
    // Proceed without lease if storage is blocked
  }

  try {
    const result = await fn();
    return { executed: true, result };
  } finally {
    try {
      const raw = localStorage.getItem(leaseKey);
      if (raw && raw.includes(token)) {
        localStorage.removeItem(leaseKey);
      }
    } catch {
      // Ignore cleanup errors
    }
  }
}

/**
 * Typed BroadcastChannel wrapper for synchronizing cloud sync status across tabs.
 */
export class SyncBroadcastBus {
  private channel: BroadcastChannel | null = null;
  private readonly listeners = new Set<(event: SyncBroadcastEvent) => void>();

  private ensureChannel(): BroadcastChannel | null {
    if (!this.channel && typeof BroadcastChannel !== "undefined") {
      try {
        this.channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
        this.channel.onmessage = (e: MessageEvent<SyncBroadcastEvent>) => {
          if (!e.data) return;
          for (const listener of this.listeners) {
            listener(e.data);
          }
        };
      } catch {
        this.channel = null;
      }
    }
    return this.channel;
  }

  post(event: SyncBroadcastEvent): void {
    this.ensureChannel()?.postMessage(event);
  }

  subscribe(listener: (event: SyncBroadcastEvent) => void): () => void {
    this.ensureChannel();
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  dispose(): void {
    this.listeners.clear();
    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }
  }
}

interface FlightEntry {
  inFlight: boolean;
  pendingDirty: boolean;
  abortController: AbortController | null;
}

/**
 * In-tab single-flight coordinator: guarantees at most one concurrent sync per workspace
 * and coalesces multiple triggers received while a sync is in progress.
 */
export class SingleFlightCoordinator {
  private readonly flights = new Map<string, FlightEntry>();

  private getEntry(key: string): FlightEntry {
    let entry = this.flights.get(key);
    if (!entry) {
      entry = { inFlight: false, pendingDirty: false, abortController: null };
      this.flights.set(key, entry);
    }
    return entry;
  }

  isRunning(key: string): boolean {
    return this.flights.get(key)?.inFlight ?? false;
  }

  async run<T>(
    key: string,
    task: (signal: AbortSignal) => Promise<T>,
  ): Promise<{ ran: boolean; result?: T; needsFollowUp: boolean }> {
    const entry = this.getEntry(key);
    if (entry.inFlight) {
      entry.pendingDirty = true;
      return { ran: false, needsFollowUp: true };
    }

    entry.inFlight = true;
    entry.pendingDirty = false;
    const controller = new AbortController();
    entry.abortController = controller;

    try {
      const result = await task(controller.signal);
      return { ran: true, result, needsFollowUp: entry.pendingDirty };
    } finally {
      entry.inFlight = false;
      entry.abortController = null;
    }
  }

  abort(key: string): void {
    this.flights.get(key)?.abortController?.abort();
  }

  abortAll(): void {
    for (const entry of this.flights.values()) {
      entry.abortController?.abort();
      entry.pendingDirty = false;
    }
  }
}
