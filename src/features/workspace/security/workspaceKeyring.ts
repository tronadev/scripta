/**
 * In-memory (RAM-only) keyring for unlocked Encrypted Workspaces.
 *
 * Security invariants:
 * - Only stores non-extractable Web Crypto `CryptoKey` instances in RAM.
 * - Never writes keys to localStorage, sessionStorage, or IndexedDB.
 * - Broadcasts LOCK events across same-origin tabs via BroadcastChannel.
 * - Supports automatic idle locking after `idleTimeoutMinutes` of inactivity.
 */

type KeyringListener = () => void;

const VAULT_CHANNEL_NAME = "scripta-vault";
const ACTIVITY_THROTTLE_MS = 5_000;

interface VaultBroadcastMessage {
  type: "LOCK" | "LOCK_ALL";
  workspaceId?: string;
}

export class WorkspaceKeyring {
  private readonly keys = new Map<string, CryptoKey>();
  private readonly listeners = new Set<KeyringListener>();
  private version = 0;

  private channel: BroadcastChannel | null = null;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private idleTimeoutMinutes = 15;
  private lastActivityAt = 0;
  private activityCleanup: (() => void) | null = null;
  private onAutoLockCallback: ((lockedWorkspaceIds: string[]) => void) | null =
    null;

  private ensureChannel(): BroadcastChannel | null {
    if (
      !this.channel &&
      typeof BroadcastChannel !== "undefined"
    ) {
      try {
        this.channel = new BroadcastChannel(VAULT_CHANNEL_NAME);
        this.channel.onmessage = (event: MessageEvent<VaultBroadcastMessage>) => {
          const msg = event.data;
          if (!msg) return;
          if (msg.type === "LOCK" && msg.workspaceId) {
            if (this.keys.delete(msg.workspaceId)) {
              this.notify();
              this.onAutoLockCallback?.([msg.workspaceId]);
            }
          } else if (msg.type === "LOCK_ALL" && this.keys.size > 0) {
            const ids = Array.from(this.keys.keys());
            this.keys.clear();
            this.notify();
            this.onAutoLockCallback?.(ids);
          }
        };
      } catch {
        this.channel = null;
      }
    }
    return this.channel;
  }

  private notify(): void {
    this.version += 1;
    for (const listener of this.listeners) {
      listener();
    }
  }

  subscribe = (listener: KeyringListener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getVersion = (): number => this.version;

  setKey(workspaceId: string, dek: CryptoKey): void {
    this.ensureChannel();
    this.keys.set(workspaceId, dek);
    this.touchActivity(true);
    this.notify();
  }

  getKey(workspaceId: string): CryptoKey | undefined {
    return this.keys.get(workspaceId);
  }

  hasKey(workspaceId: string): boolean {
    return this.keys.has(workspaceId);
  }

  getUnlockedIds(): string[] {
    return Array.from(this.keys.keys());
  }

  lock(workspaceId: string, broadcast = true): boolean {
    const removed = this.keys.delete(workspaceId);
    if (removed) {
      this.notify();
      if (this.keys.size === 0) {
        this.clearIdleTimer();
      }
      if (broadcast) {
        this.ensureChannel()?.postMessage({
          type: "LOCK",
          workspaceId,
        } satisfies VaultBroadcastMessage);
      }
    }
    return removed;
  }

  lockAll(broadcast = true): string[] {
    const lockedIds = Array.from(this.keys.keys());
    if (lockedIds.length === 0) return [];
    this.keys.clear();
    this.clearIdleTimer();
    this.notify();
    if (broadcast) {
      this.ensureChannel()?.postMessage({
        type: "LOCK_ALL",
      } satisfies VaultBroadcastMessage);
    }
    return lockedIds;
  }

  configureIdleAutoLock(
    minutes: number,
    onAutoLock: (lockedWorkspaceIds: string[]) => void,
  ): void {
    this.idleTimeoutMinutes = Math.max(0, minutes);
    this.onAutoLockCallback = onAutoLock;
    this.attachActivityListeners();
    this.resetIdleTimer();
  }

  setIdleTimeoutMinutes(minutes: number): void {
    this.idleTimeoutMinutes = Math.max(0, minutes);
    this.resetIdleTimer();
  }

  private clearIdleTimer(): void {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
  }

  private resetIdleTimer(): void {
    this.clearIdleTimer();
    if (this.idleTimeoutMinutes <= 0 || this.keys.size === 0) {
      return;
    }
    const ms = this.idleTimeoutMinutes * 60_000;
    this.idleTimer = setTimeout(() => {
      const locked = this.lockAll(true);
      if (locked.length > 0) {
        this.onAutoLockCallback?.(locked);
      }
    }, ms);
  }

  touchActivity(force = false): void {
    const now = Date.now();
    if (!force && now - this.lastActivityAt < ACTIVITY_THROTTLE_MS) {
      return;
    }
    this.lastActivityAt = now;
    this.resetIdleTimer();
  }

  private attachActivityListeners(): void {
    if (this.activityCleanup || typeof window === "undefined") return;
    const handler = () => this.touchActivity(false);
    const events: Array<keyof WindowEventMap> = [
      "pointerdown",
      "keydown",
      "wheel",
      "focus",
    ];
    for (const ev of events) {
      window.addEventListener(ev, handler, { passive: true });
    }
    this.activityCleanup = () => {
      for (const ev of events) {
        window.removeEventListener(ev, handler);
      }
      this.activityCleanup = null;
    };
  }

  dispose(): void {
    this.clearIdleTimer();
    this.activityCleanup?.();
    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }
  }
}

export const workspaceKeyring = new WorkspaceKeyring();
