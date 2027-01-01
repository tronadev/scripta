import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { WorkspaceKeyring } from "../workspaceKeyring";

async function createDummyKey(): Promise<CryptoKey> {
  return window.crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

describe("WorkspaceKeyring", () => {
  let keyring: WorkspaceKeyring;

  beforeEach(() => {
    vi.useFakeTimers();
    keyring = new WorkspaceKeyring();
  });

  afterEach(() => {
    keyring.dispose();
    vi.useRealTimers();
  });

  it("stores, retrieves, locks, and notifies subscribers without persisting to web storage", async () => {
    const listener = vi.fn();
    const unsub = keyring.subscribe(listener);

    const key = await createDummyKey();
    keyring.setKey("ws-1", key);

    expect(keyring.hasKey("ws-1")).toBe(true);
    expect(keyring.getKey("ws-1")).toBe(key);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);

    keyring.lock("ws-1", false);
    expect(keyring.hasKey("ws-1")).toBe(false);
    expect(listener).toHaveBeenCalledTimes(2);

    unsub();
  });

  it("auto-locks unlocked workspaces after configured idle timeout", async () => {
    const onAutoLock = vi.fn();
    keyring.configureIdleAutoLock(5, onAutoLock);

    const key = await createDummyKey();
    keyring.setKey("ws-secret", key);

    vi.advanceTimersByTime(4 * 60_000);
    expect(keyring.hasKey("ws-secret")).toBe(true);

    // Activity resets timer
    keyring.touchActivity(true);
    vi.advanceTimersByTime(4 * 60_000);
    expect(keyring.hasKey("ws-secret")).toBe(true);

    // Full 5 min without activity triggers auto-lock
    vi.advanceTimersByTime(60_000 + 10);
    expect(keyring.hasKey("ws-secret")).toBe(false);
    expect(onAutoLock).toHaveBeenCalledWith(["ws-secret"]);
  });

  it("does not auto-lock when idleTimeoutMinutes is 0", async () => {
    const onAutoLock = vi.fn();
    keyring.configureIdleAutoLock(0, onAutoLock);

    keyring.setKey("ws-never", await createDummyKey());
    vi.advanceTimersByTime(120 * 60_000);
    expect(keyring.hasKey("ws-never")).toBe(true);
    expect(onAutoLock).not.toHaveBeenCalled();
  });
});
