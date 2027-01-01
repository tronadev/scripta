import { describe, it, expect, beforeEach } from "vitest";
import { ConsoleRuntimeRegistry } from "../consoleRuntimeRegistry";
import { createDialogConsoleHost } from "../hosts/dialogConsoleHost";
import { useDialogStore } from "../../../../shared/dialog/dialogStore";
import type { IConsoleRuntime } from "../types";

describe("ConsoleRuntimeRegistry", () => {
  it("registers and resolves runtimes by language without coupling", () => {
    const registry = new ConsoleRuntimeRegistry();
    const dummyRuntime: IConsoleRuntime = {
      id: "lua-wasm",
      languages: ["other"],
      execute: () => ({
        promise: Promise.resolve({
          success: true,
          output: "ok",
          error: null,
          transport: "async-rpc",
          durationMs: 1,
        }),
        abort: () => {},
      }),
    };

    registry.register(dummyRuntime);
    expect(registry.hasLanguage("other")).toBe(true);
    expect(registry.getForLanguage("other")).toBe(dummyRuntime);
    expect(registry.list()).toEqual([dummyRuntime]);
  });
});

describe("createDialogConsoleHost", () => {
  beforeEach(() => {
    useDialogStore.getState().closeDialog();
  });

  it("serializes concurrent prompt/alert calls via FIFO queue and logs I/O", async () => {
    const logs: string[] = [];
    const host = createDialogConsoleHost(
      {
        emit: (level, message) => logs.push(`${level}:${message}`),
        clear: () => {},
      },
      "Test Console",
    );

    const p1 = host.prompt!("First?");
    const p2 = host.alert!("Second!");

    await Promise.resolve();
    const first = useDialogStore.getState().currentDialog;
    expect(first?.type).toBe("prompt");
    expect(first?.options.message).toBe("First?");

    // Resolve first dialog
    if (first?.type === "prompt") {
      first.resolve("Alice");
    }
    expect(await p1).toBe("Alice");

    // Second dialog opens only after first resolves
    await Promise.resolve();
    await Promise.resolve();
    const second = useDialogStore.getState().currentDialog;
    expect(second?.type).toBe("alert");
    expect(second?.options.message).toBe("Second!");
    expect(second?.id).not.toBe(first?.id);

    if (second?.type === "alert") {
      second.resolve(false);
    }
    await p2;

    expect(logs).toEqual([
      'dialog:[prompt] First? → "Alice"',
      "dialog:[alert] Second!",
    ]);
  });

  it("closes only its own active dialog when disposed", async () => {
    const host = createDialogConsoleHost(
      {
        emit: () => {},
        clear: () => {},
      },
      "Test Console",
    );

    const p = host.prompt!("Enter age:");
    await Promise.resolve();
    expect(useDialogStore.getState().currentDialog?.type).toBe("prompt");

    host.dispose();
    expect(useDialogStore.getState().currentDialog).toBeNull();
    expect(await p).toBeNull();
  });
});
