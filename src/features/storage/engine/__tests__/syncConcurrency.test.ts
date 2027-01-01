import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  SingleFlightCoordinator,
  withWorkspaceSyncLock,
} from "../syncConcurrency";

describe("syncConcurrency", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it("coalesces concurrent single-flight runs and flags needsFollowUp", async () => {
    const coord = new SingleFlightCoordinator();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });

    const firstPromise = coord.run("ws-1", async () => {
      await gate;
      return "done";
    });

    expect(coord.isRunning("ws-1")).toBe(true);
    const second = await coord.run("ws-1", async () => "skipped");
    expect(second.ran).toBe(false);
    expect(second.needsFollowUp).toBe(true);

    release();
    const first = await firstPromise;
    expect(first.ran).toBe(true);
    expect(first.result).toBe("done");
    expect(first.needsFollowUp).toBe(true);
    expect(coord.isRunning("ws-1")).toBe(false);
  });

  it("skips execution when another tab holds the localStorage fallback lease", async () => {
    // Ensure fallback path runs even if navigator.locks exists in test env
    const originalLocks = (navigator as unknown as { locks?: unknown }).locks;
    Object.defineProperty(navigator, "locks", {
      value: undefined,
      configurable: true,
    });

    try {
      localStorage.setItem(
        "scripta-sync-lease:ws-locked",
        JSON.stringify({ token: "other-tab", expiresAt: Date.now() + 60_000 }),
      );

      const skipped = await withWorkspaceSyncLock("ws-locked", async () => "x");
      expect(skipped.executed).toBe(false);

      const acquired = await withWorkspaceSyncLock("ws-free", async () => 42);
      expect(acquired.executed).toBe(true);
      expect(acquired.result).toBe(42);
      expect(localStorage.getItem("scripta-sync-lease:ws-free")).toBeNull();
    } finally {
      Object.defineProperty(navigator, "locks", {
        value: originalLocks,
        configurable: true,
      });
    }
  });
});
