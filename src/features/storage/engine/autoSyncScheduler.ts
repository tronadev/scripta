import { useSettingsStore } from "../../settings/store/settingsStore";
import { useWorkspaceStore } from "../../workspace/store/workspaceStore";
import { workspaceKeyring } from "../../workspace/security/workspaceKeyring";
import { workspaceCoordinator } from "../../../app/coordinators/workspaceCoordinator";
import { cloudProviderRegistry } from "../registry/cloudProviderRegistry";
import { isCloudStorageError } from "../types/storage.types";
import { useCloudStorageStore } from "../store/cloudStorageStore";
import { useSyncRuntimeStore } from "../store/syncRuntimeStore";
import {
  SingleFlightCoordinator,
  SyncBroadcastBus,
  withWorkspaceSyncLock,
} from "./syncConcurrency";
import { workspaceSyncEngine } from "./workspaceSyncEngine";

const DEFAULT_INTERVAL_SEC = 60;
const VISIBILITY_DEBOUNCE_MS = 3_000;
const MAX_BACKOFF_MULTIPLIER = 8; // caps 60s -> 480s (8 min)

/**
 * Adaptive periodic Auto-Sync scheduler (default 60s when workspace has dirty edits).
 *
 * Concurrency & safety guarantees:
 * - Reschedulable `setTimeout` (never `setInterval`) so slow networks never pile up requests
 * - In-tab `SingleFlightCoordinator` coalescing
 * - Cross-tab `navigator.locks` via `withWorkspaceSyncLock`
 * - Pauses automatically when offline, hidden, locked, conflicted, or auth expired
 * - Exponential backoff on `RATE_LIMIT` / `NETWORK` errors
 */
export class AutoSyncScheduler {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private isStarted = false;
  private backoffAttempts = 0;
  private readonly singleFlight = new SingleFlightCoordinator();
  private readonly bus = new SyncBroadcastBus();
  private readonly unsubs: Array<() => void> = [];

  start(): void {
    if (this.isStarted) return;
    this.isStarted = true;

    const handleOnline = () => {
      this.backoffAttempts = 0;
      this.scheduleNext(VISIBILITY_DEBOUNCE_MS);
    };

    const handleOffline = () => {
      this.clearTimer();
      const wsId = useWorkspaceStore.getState().activeWorkspaceId;
      if (wsId) {
        useSyncRuntimeStore.getState().setStatus(wsId, { phase: "offline" });
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        this.clearTimer();
      } else {
        this.scheduleNext(VISIBILITY_DEBOUNCE_MS);
      }
    };

    if (typeof window !== "undefined") {
      window.addEventListener("online", handleOnline);
      window.addEventListener("offline", handleOffline);
      this.unsubs.push(() => {
        window.removeEventListener("online", handleOnline);
        window.removeEventListener("offline", handleOffline);
      });
    }

    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", handleVisibility);
      this.unsubs.push(() => {
        document.removeEventListener("visibilitychange", handleVisibility);
      });
    }

    // Re-evaluate when workspace revision, settings, provider connection, or vault lock changes
    this.unsubs.push(
      useWorkspaceStore.subscribe((state, prev) => {
        if (state.activeWorkspaceId !== prev.activeWorkspaceId) {
          this.scheduleNext();
          return;
        }
        const curr = state.workspaces.find(
          (w) => w.id === state.activeWorkspaceId,
        );
        const old = prev.workspaces.find(
          (w) => w.id === prev.activeWorkspaceId,
        );
        if (
          curr &&
          (curr.localRevision ?? 0) !== (old?.localRevision ?? 0)
        ) {
          const providerId =
            useSettingsStore.getState().settings.cloudAutoSyncProviderId;
          if (providerId) {
            const meta = curr.syncMetaByProvider?.[providerId];
            if (
              meta?.status !== "conflict" &&
              (curr.localRevision ?? 0) > (meta?.lastSyncedRevision ?? -1)
            ) {
              useSyncRuntimeStore.getState().setStatus(curr.id, {
                phase: "dirty",
                providerId,
              });
            }
          }
          this.scheduleNext();
        }
      }),
    );

    this.unsubs.push(
      useSettingsStore.subscribe((state, prev) => {
        if (
          state.settings.cloudAutoSyncEnabled !==
            prev.settings.cloudAutoSyncEnabled ||
          state.settings.cloudAutoSyncIntervalSec !==
            prev.settings.cloudAutoSyncIntervalSec ||
          state.settings.cloudAutoSyncProviderId !==
            prev.settings.cloudAutoSyncProviderId
        ) {
          this.backoffAttempts = 0;
          this.scheduleNext();
        }
      }),
    );

    this.unsubs.push(
      workspaceKeyring.subscribe(() => {
        // Unlocking an encrypted workspace resumes auto-sync if edits are pending
        this.scheduleNext(VISIBILITY_DEBOUNCE_MS);
      }),
    );

    this.unsubs.push(
      this.bus.subscribe((event) => {
        if (event.type === "SYNC_COMPLETED") {
          useSyncRuntimeStore.getState().setStatus(event.workspaceId, {
            phase: "synced",
            providerId: event.providerId,
            lastSyncedAt: event.syncedAt,
          });
        } else if (event.type === "SYNC_CONFLICT") {
          useSyncRuntimeStore.getState().setStatus(event.workspaceId, {
            phase: "conflict",
            providerId: event.providerId,
            lastError: event.message,
          });
        }
      }),
    );

    this.scheduleNext();
  }

  dispose(): void {
    this.isStarted = false;
    this.clearTimer();
    this.singleFlight.abortAll();
    this.bus.dispose();
    while (this.unsubs.length > 0) {
      this.unsubs.pop()?.();
    }
  }

  private clearTimer(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private getIntervalMs(): number {
    const raw =
      useSettingsStore.getState().settings.cloudAutoSyncIntervalSec ??
      DEFAULT_INTERVAL_SEC;
    const baseMs = Math.max(15, raw) * 1000;
    const factor = Math.min(2 ** this.backoffAttempts, MAX_BACKOFF_MULTIPLIER);
    return baseMs * factor;
  }

  scheduleNext(overrideDelayMs?: number): void {
    this.clearTimer();
    if (!this.isStarted) return;

    const { cloudAutoSyncEnabled, cloudAutoSyncProviderId } =
      useSettingsStore.getState().settings;
    if (!cloudAutoSyncEnabled || !cloudAutoSyncProviderId) return;

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return;
    }
    if (
      typeof document !== "undefined" &&
      document.visibilityState === "hidden"
    ) {
      return;
    }

    const delay = overrideDelayMs ?? this.getIntervalMs();
    this.timer = setTimeout(() => {
      void this.runCycle();
    }, delay);
  }

  async runCycle(): Promise<void> {
    if (!this.isStarted) return;
    const { cloudAutoSyncEnabled, cloudAutoSyncProviderId } =
      useSettingsStore.getState().settings;
    if (!cloudAutoSyncEnabled || !cloudAutoSyncProviderId) return;

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return;
    }

    const providerStatus =
      useCloudStorageStore.getState().providers[cloudAutoSyncProviderId];
    if (!providerStatus?.connected) return;

    const descriptor = cloudProviderRegistry.get(cloudAutoSyncProviderId);
    if (!descriptor) return;

    const { activeWorkspaceId, workspaces } = useWorkspaceStore.getState();
    const ws = workspaces.find((w) => w.id === activeWorkspaceId);
    if (!ws) return;

    // Pause if workspace is in conflict
    const meta = ws.syncMetaByProvider?.[cloudAutoSyncProviderId];
    if (meta?.status === "conflict") {
      useSyncRuntimeStore.getState().setStatus(ws.id, {
        phase: "conflict",
        providerId: cloudAutoSyncProviderId,
        lastError: meta.lastError,
      });
      return;
    }

    // Pause if Encrypted Workspace is locked
    const dek = ws.vault ? workspaceKeyring.getKey(ws.id) : undefined;
    if (ws.vault && !dek) {
      useSyncRuntimeStore.getState().setStatus(ws.id, {
        phase: "paused-locked",
        providerId: cloudAutoSyncProviderId,
      });
      return;
    }

    // Skip if already synced at current localRevision
    if (
      meta?.baseRemoteRev &&
      (ws.localRevision ?? 0) <= meta.lastSyncedRevision
    ) {
      return;
    }

    const { ran, needsFollowUp } = await this.singleFlight.run(
      ws.id,
      async (signal) => {
        await withWorkspaceSyncLock(ws.id, async () => {
          // Flush latest editor edits before capturing snapshot
          await workspaceCoordinator.saveCurrentWorkspaceState();
          const freshWs = useWorkspaceStore
            .getState()
            .workspaces.find((w) => w.id === ws.id);
          if (!freshWs) return;

          const freshDek = freshWs.vault
            ? workspaceKeyring.getKey(freshWs.id)
            : undefined;
          if (freshWs.vault && !freshDek) {
            useSyncRuntimeStore.getState().setStatus(freshWs.id, {
              phase: "paused-locked",
              providerId: cloudAutoSyncProviderId,
            });
            return;
          }

          const content = freshWs.vault
            ? await workspaceCoordinator.getDecryptedContent(freshWs.id)
            : undefined;

          useSyncRuntimeStore.getState().setStatus(freshWs.id, {
            phase: "syncing",
            providerId: cloudAutoSyncProviderId,
          });
          this.bus.post({
            type: "SYNC_STARTED",
            workspaceId: freshWs.id,
            providerId: cloudAutoSyncProviderId,
          });

          try {
            const result = await workspaceSyncEngine.uploadWorkspace(
              descriptor.adapter,
              freshWs,
              { content, dek: freshDek, signal },
            );

            this.backoffAttempts = 0;

            await useWorkspaceStore
              .getState()
              .updateWorkspaceSyncMeta(freshWs.id, cloudAutoSyncProviderId, {
                remotePath: result.remotePath,
                baseRemoteRev: result.remoteRev,
                lastSyncedAt: result.syncedAt,
                lastSyncedRevision: result.revisionAtStart,
                lastSyncedHash: result.contentHash,
                lastSyncedTabHashes: result.tabHashes,
                status: "synced",
              });

            const afterWs = useWorkspaceStore
              .getState()
              .workspaces.find((w) => w.id === freshWs.id);
            const stillDirty =
              (afterWs?.localRevision ?? 0) > result.revisionAtStart;

            useSyncRuntimeStore.getState().setStatus(freshWs.id, {
              phase: stillDirty ? "dirty" : "synced",
              providerId: cloudAutoSyncProviderId,
              lastSyncedAt: result.syncedAt,
            });

            this.bus.post({
              type: "SYNC_COMPLETED",
              workspaceId: freshWs.id,
              providerId: cloudAutoSyncProviderId,
              remoteRev: result.remoteRev,
              syncedAt: result.syncedAt,
              revision: result.revisionAtStart,
            });
          } catch (err) {
            if (isCloudStorageError(err)) {
              if (err.code === "CONFLICT") {
                await useWorkspaceStore
                  .getState()
                  .updateWorkspaceSyncMeta(
                    freshWs.id,
                    cloudAutoSyncProviderId,
                    { status: "conflict", lastError: err.message },
                  );
                useSyncRuntimeStore.getState().setStatus(freshWs.id, {
                  phase: "conflict",
                  providerId: cloudAutoSyncProviderId,
                  lastError: err.message,
                });
                this.bus.post({
                  type: "SYNC_CONFLICT",
                  workspaceId: freshWs.id,
                  providerId: cloudAutoSyncProviderId,
                  message: err.message,
                });
                return;
              }
              if (err.code === "AUTH_EXPIRED") {
                useSyncRuntimeStore.getState().setStatus(freshWs.id, {
                  phase: "auth-expired",
                  providerId: cloudAutoSyncProviderId,
                  lastError: err.message,
                });
                return;
              }
              if (err.code === "RATE_LIMIT" || err.code === "NETWORK") {
                this.backoffAttempts += 1;
                const retryMs = err.retryAfterSec
                  ? err.retryAfterSec * 1000
                  : this.getIntervalMs();
                useSyncRuntimeStore.getState().setStatus(freshWs.id, {
                  phase: "error",
                  providerId: cloudAutoSyncProviderId,
                  lastError: err.message,
                  nextRetryAt: Date.now() + retryMs,
                });
                this.scheduleNext(retryMs);
                return;
              }
            }

            const message = err instanceof Error ? err.message : String(err);
            useSyncRuntimeStore.getState().setStatus(freshWs.id, {
              phase: "error",
              providerId: cloudAutoSyncProviderId,
              lastError: message,
            });
          }
        });
      },
    );

    if (ran && needsFollowUp) {
      this.scheduleNext(VISIBILITY_DEBOUNCE_MS);
    } else if (!this.timer) {
      this.scheduleNext();
    }
  }
}

export const autoSyncScheduler = new AutoSyncScheduler();
