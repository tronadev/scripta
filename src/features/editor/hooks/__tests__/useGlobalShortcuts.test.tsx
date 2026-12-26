import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, fireEvent, screen } from "@testing-library/react";
import { useGlobalShortcuts } from "../useGlobalShortcuts";
import { commandBus } from "../../../../core/commands/commandBus";

const ShortcutHost: React.FC = () => {
  useGlobalShortcuts();
  return (
    <div>
      <div data-testid="editor-area">Editor</div>
      <input data-testid="text-input" type="text" />
      <textarea data-testid="text-area" />
    </div>
  );
};

describe("useGlobalShortcuts", () => {
  beforeEach(() => {
    commandBus.clear();
  });

  it("dispatches registered command and prevents default on matching shortcut", () => {
    const saveHandler = vi.fn();
    commandBus.register("file.save", saveHandler);

    render(<ShortcutHost />);

    const event = new KeyboardEvent("keydown", {
      code: "KeyS",
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    const dispatched = window.dispatchEvent(event);

    expect(saveHandler).toHaveBeenCalledTimes(1);
    expect(dispatched).toBe(false); // preventDefault called
  });

  it("ignores non-Alt shortcuts while typing in INPUT or TEXTAREA", () => {
    const saveHandler = vi.fn();
    commandBus.register("file.save", saveHandler);

    render(<ShortcutHost />);
    const input = screen.getByTestId("text-input");
    const textarea = screen.getByTestId("text-area");

    fireEvent.keyDown(input, { code: "KeyS", ctrlKey: true });
    fireEvent.keyDown(textarea, { code: "KeyS", ctrlKey: true });

    expect(saveHandler).not.toHaveBeenCalled();
  });

  it("allows Alt shortcuts even when focus is inside an INPUT", () => {
    const newHandler = vi.fn();
    commandBus.register("file.new", newHandler);

    render(<ShortcutHost />);
    const input = screen.getByTestId("text-input");

    fireEvent.keyDown(input, { code: "KeyN", altKey: true });
    expect(newHandler).toHaveBeenCalledTimes(1);
  });

  it("does not prevent default or throw when command has no registered handler", () => {
    render(<ShortcutHost />);

    const event = new KeyboardEvent("keydown", {
      code: "KeyS",
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    const dispatched = window.dispatchEvent(event);

    expect(dispatched).toBe(true);
  });
});
