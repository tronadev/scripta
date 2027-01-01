/**
 * Countdown timer that can be paused while waiting for user interaction
 * (e.g. prompt / confirm / alert dialogs) and resumed with the remaining budget.
 */
export class PauseableTimer {
  private remainingMs: number;
  private startedAt: number | null = null;
  private timerId: ReturnType<typeof setTimeout> | null = null;
  private readonly onTimeout: () => void;
  private finished = false;
  private pauseDepth = 0;

  constructor(timeoutMs: number, onTimeout: () => void) {
    this.remainingMs = Math.max(0, timeoutMs);
    this.onTimeout = onTimeout;
  }

  start(): void {
    if (this.finished || this.timerId !== null || this.pauseDepth > 0) return;
    this.startedAt = Date.now();
    this.timerId = setTimeout(() => {
      this.timerId = null;
      this.startedAt = null;
      this.remainingMs = 0;
      this.finished = true;
      this.onTimeout();
    }, this.remainingMs);
  }

  pause(): void {
    if (this.finished) return;
    this.pauseDepth += 1;
    if (this.pauseDepth > 1) return;

    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    if (this.startedAt !== null) {
      const elapsed = Date.now() - this.startedAt;
      this.remainingMs = Math.max(0, this.remainingMs - elapsed);
      this.startedAt = null;
    }
  }

  resume(): void {
    if (this.finished || this.pauseDepth === 0) return;
    this.pauseDepth -= 1;
    if (this.pauseDepth === 0) {
      this.start();
    }
  }

  clear(): void {
    this.finished = true;
    this.pauseDepth = 0;
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.startedAt = null;
  }

  getRemainingMs(): number {
    if (this.startedAt !== null) {
      return Math.max(0, this.remainingMs - (Date.now() - this.startedAt));
    }
    return this.remainingMs;
  }

  isPaused(): boolean {
    return this.pauseDepth > 0 && !this.finished;
  }
}
