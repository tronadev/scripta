import { describe, it, expect, beforeEach, vi } from "vitest";
import { commandBus } from "../commandBus";

describe("commandBus", () => {
  beforeEach(() => {
    commandBus.clear();
  });

  it("registers, executes, and unregisters a command handler", async () => {
    const handler = vi.fn();
    const unregister = commandBus.register("file.new", handler);

    expect(commandBus.has("file.new")).toBe(true);
    await commandBus.execute("file.new", { name: "note.md" });
    expect(handler).toHaveBeenCalledWith({ name: "note.md" });

    unregister();
    expect(commandBus.has("file.new")).toBe(false);
    await commandBus.execute("file.new");
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("does not remove a newer handler when a stale unregister runs", () => {
    const first = vi.fn();
    const second = vi.fn();
    const unregFirst = commandBus.register("file.save", first);
    commandBus.register("file.save", second);

    unregFirst();
    expect(commandBus.has("file.save")).toBe(true);
    void commandBus.execute("file.save");
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("registers and cleans up multiple commands with registerMany", () => {
    const save = vi.fn();
    const open = vi.fn();
    const cleanup = commandBus.registerMany({
      "file.save": save,
      "file.open": open,
    });

    expect(commandBus.getRegisteredIds().sort()).toEqual([
      "file.open",
      "file.save",
    ]);

    cleanup();
    expect(commandBus.getRegisteredIds()).toEqual([]);
  });
});
