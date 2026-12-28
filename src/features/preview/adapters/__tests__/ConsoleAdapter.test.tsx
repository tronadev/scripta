import React, { useState } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConsoleAdapter } from "../ConsoleAdapter";
import { consoleRuntimeRegistry } from "../../console";
import type { FileTab } from "../../../../core/types/file.types";
import type { ConsoleHostPort } from "../../../../core/sandbox";

const jsTab: FileTab = {
  id: "tab-js-1",
  name: "test.js",
  content: 'console.log("hello");',
  savedContent: 'console.log("hello");',
  language: "javascript",
  previewType: "console",
  isModified: false,
  encoding: "UTF-8",
  lineEnding: "LF",
  cursorPos: { line: 1, col: 1, selectedChars: 0 },
};

const TestHarness: React.FC = () => {
  const [headerActions, setHeaderActions] = useState<React.ReactNode>(null);
  return (
    <div>
      <div data-testid="header">{headerActions}</div>
      <ConsoleAdapter tab={jsTab} setHeaderActions={setHeaderActions} />
    </div>
  );
};

describe("ConsoleAdapter", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders Run button, streams entries by level, and supports Clear", async () => {
    const user = userEvent.setup();

    const spy = vi
      .spyOn(consoleRuntimeRegistry, "getForLanguage")
      .mockReturnValue({
        id: "mock-js",
        languages: ["javascript"],
        execute: (_code, _lang, host: ConsoleHostPort) => {
          host.emit("log", "Hello world");
          host.emit("warn", "Minor warning");
          host.emit("error", "Boom");
          return {
            promise: Promise.resolve({
              success: true,
              output: "Hello world",
              error: null,
              transport: "async-rpc",
              durationMs: 1,
            }),
            abort: () => {},
          };
        },
      });

    render(<TestHarness />);

    expect(
      screen.getByText(/Code Runner Console initialized for test\.js/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /run/i }));

    await waitFor(() => {
      expect(screen.getByText("Hello world")).toBeInTheDocument();
      expect(screen.getByText("Minor warning")).toBeInTheDocument();
      expect(screen.getByText("Boom")).toBeInTheDocument();
    });

    expect(spy).toHaveBeenCalledWith("javascript");

    await user.click(screen.getByTitle("Clear console"));
    expect(screen.getByText("Console cleared")).toBeInTheDocument();
  });
});
