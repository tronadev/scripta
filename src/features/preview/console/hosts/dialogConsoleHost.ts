import type {
  ConsoleHostPort,
  ConsoleLogLevel,
  ConsoleOutputPort,
} from "../../../../core/sandbox";
import { dialog, useDialogStore } from "../../../../shared/dialog/dialogStore";

export interface DisposableConsoleHost extends ConsoleHostPort {
  dispose(): void;
}

/**
 * Adapts Scripta's GlobalDialogHost into a ConsoleHostPort.
 * - Serializes concurrent dialog requests via a strict FIFO queue so modals never collide.
 * - Logs each interaction into the console output stream for traceability.
 * - Safely closes only its own active dialog if aborted or disposed (e.g. Stop / tab switch).
 */
export function createDialogConsoleHost(
  output: ConsoleOutputPort,
  title = "Console",
): DisposableConsoleHost {
  let disposed = false;
  let queue: Promise<void> = Promise.resolve();
  let activeDialogId: number | null = null;
  let cancelActive: (() => void) | null = null;

  const enqueue = <T>(
    task: () => Promise<T>,
    cancelledValue: T,
  ): Promise<T> => {
    if (disposed) return Promise.resolve(cancelledValue);

    return new Promise<T>((resolve) => {
      queue = queue.then(async () => {
        if (disposed) {
          resolve(cancelledValue);
          return;
        }

        let settled = false;
        const finish = (val: T) => {
          if (settled) return;
          settled = true;
          cancelActive = null;
          activeDialogId = null;
          resolve(val);
        };

        cancelActive = () => {
          finish(cancelledValue);
        };

        try {
          const result = await task();
          finish(result);
        } catch {
          finish(cancelledValue);
        }
      });
    });
  };

  return {
    emit(level: ConsoleLogLevel, message: string) {
      output.emit(level, message);
    },

    clear() {
      output.clear();
    },

    prompt(message: string, defaultValue?: string): Promise<string | null> {
      return enqueue(async () => {
        const dialogPromise = dialog.prompt({
          title,
          message: message || "Enter a value:",
          defaultValue: defaultValue ?? "",
          confirmText: "OK",
          cancelText: "Cancel",
        });
        activeDialogId = useDialogStore.getState().currentDialog?.id ?? null;
        const value = await dialogPromise;
        if (!disposed) {
          output.emit(
            "dialog",
            `[prompt] ${message || ""} → ${value === null ? "null" : JSON.stringify(value)}`,
          );
        }
        return value;
      }, null);
    },

    confirm(message: string): Promise<boolean> {
      return enqueue(async () => {
        const dialogPromise = dialog.confirm({
          title,
          message: message || "Confirm action?",
          confirmText: "OK",
          cancelText: "Cancel",
        });
        activeDialogId = useDialogStore.getState().currentDialog?.id ?? null;
        const confirmed = Boolean(await dialogPromise);
        if (!disposed) {
          output.emit(
            "dialog",
            `[confirm] ${message || ""} → ${confirmed ? "true" : "false"}`,
          );
        }
        return confirmed;
      }, false);
    },

    alert(message: string): Promise<void> {
      return enqueue(async () => {
        const dialogPromise = dialog.alert({
          title,
          message,
          confirmText: "OK",
        });
        activeDialogId = useDialogStore.getState().currentDialog?.id ?? null;
        await dialogPromise;
        if (!disposed) {
          output.emit("dialog", `[alert] ${message}`);
        }
      }, undefined);
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      if (activeDialogId !== null) {
        useDialogStore.getState().closeDialog(activeDialogId);
      }
      cancelActive?.();
    },
  };
}
