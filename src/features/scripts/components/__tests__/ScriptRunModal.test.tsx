import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ScriptRunModal } from "../ScriptRunModal";
import { EditorViewProvider } from "../../../editor/context/EditorViewContext";
import type { UserScript } from "../../types/script.types";

const mockRunScript = vi.fn();
const mockAbortRun = vi.fn();

vi.mock("../../hooks/useScriptRunner", () => ({
  getRememberedScriptInputs: () => undefined,
  useScriptRunner: () => ({
    runScript: mockRunScript,
    abortRun: mockAbortRun,
    clearResult: vi.fn(),
    isRunning: false,
    lastResult: null,
  }),
}));

const scriptWithInputs: UserScript = {
  schemaVersion: 2,
  id: "sc-run-1",
  name: "Prefix Lines",
  description: "Adds a prefix to each line",
  folderId: null,
  order: 0,
  target: "tab",
  inputs: [
    {
      name: "prefix",
      label: "Line Prefix",
      type: "string",
      defaultValue: "> ",
      required: true,
    },
  ],
  code: "async function run(inputs, context) { return inputs.prefix; }",
  createdAt: 1,
  updatedAt: 1,
};

describe("ScriptRunModal", () => {
  beforeEach(() => {
    mockRunScript.mockReset();
    mockAbortRun.mockReset();
  });

  it("renders dynamic input form and executes script with values", async () => {
    const user = userEvent.setup();

    render(
      <EditorViewProvider>
        <ScriptRunModal
          script={scriptWithInputs}
          isOpen={true}
          onClose={vi.fn()}
        />
      </EditorViewProvider>,
    );

    const input = screen.getByLabelText(/Line Prefix/i);
    expect(input).toHaveValue("> ");
    await user.clear(input);
    await user.type(input, "- ");
    await user.click(screen.getByRole("button", { name: /Execute Script/i }));

    expect(mockRunScript).toHaveBeenCalledWith(scriptWithInputs, {
      prefix: "- ",
    });
  });

  it("displays initialResult error banner and logs passed from 1-click failure", () => {
    render(
      <EditorViewProvider>
        <ScriptRunModal
          script={scriptWithInputs}
          isOpen={true}
          initialResult={{
            success: false,
            error: "Network permission is disabled",
            logs: ["[Error] blocked fetch"],
            durationMs: 4,
          }}
          onClose={vi.fn()}
        />
      </EditorViewProvider>,
    );

    expect(
      screen.getByText(/Network permission is disabled/i),
    ).toBeInTheDocument();
    expect(screen.getByText("[Error] blocked fetch")).toBeInTheDocument();
  });
});
