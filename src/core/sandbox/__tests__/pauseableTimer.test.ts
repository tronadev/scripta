import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { PauseableTimer } from "../pauseableTimer";

describe("PauseableTimer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("fires timeout after elapsed duration", async () => {
    const onTimeout = vi.fn();
    const timer = new PauseableTimer(5_000, onTimeout);
    timer.start();

    await vi.advanceTimersByTimeAsync(4_999);
    expect(onTimeout).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(onTimeout).toHaveBeenCalledTimes(1);
  });

  it("freezes countdown while paused and resumes remaining budget", async () => {
    const onTimeout = vi.fn();
    const timer = new PauseableTimer(5_000, onTimeout);
    timer.start();

    await vi.advanceTimersByTimeAsync(2_000);
    timer.pause();
    expect(timer.isPaused()).toBe(true);

    // Wait well past the original timeout while paused
    await vi.advanceTimersByTimeAsync(20_000);
    expect(onTimeout).not.toHaveBeenCalled();

    timer.resume();
    expect(timer.isPaused()).toBe(false);

    await vi.advanceTimersByTimeAsync(2_999);
    expect(onTimeout).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(onTimeout).toHaveBeenCalledTimes(1);
  });

  it("supports nested pause/resume calls and clear()", async () => {
    const onTimeout = vi.fn();
    const timer = new PauseableTimer(3_000, onTimeout);
    timer.start();

    timer.pause();
    timer.pause();
    timer.resume();
    expect(timer.isPaused()).toBe(true);

    await vi.advanceTimersByTimeAsync(10_000);
    expect(onTimeout).not.toHaveBeenCalled();

    timer.resume();
    expect(timer.isPaused()).toBe(false);
    timer.clear();

    await vi.advanceTimersByTimeAsync(10_000);
    expect(onTimeout).not.toHaveBeenCalled();
  });
});
