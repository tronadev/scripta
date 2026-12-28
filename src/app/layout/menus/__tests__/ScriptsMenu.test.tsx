import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ScriptsMenu } from "../ScriptsMenu";
import { useScriptStore } from "../../../../features/scripts/store/scriptStore";
import { useUiStore } from "../../../store/uiStore";
import { EditorViewProvider } from "../../../../features/editor/context/EditorViewContext";
import type { UserScript } from "../../../../features/scripts/types/script.types";

const mockRunScript = vi.fn();

vi.mock("../../../../features/scripts/hooks/useScriptRunner", () => ({
  useScriptRunner: () => ({
    runScript: mockRunScript,
    abortRun: vi.fn(),
    clearResult: vi.fn(),
    isRunning: false,
    lastResult: null,
  }),
}));

const zeroInputScript: UserScript = {
  schemaVersion: 2,
  id: "sc-quick",
  name: "Quick Trim",
  description: "Trims lines in 1 click",
  folderId: null,
  order: 0,
  target: "tab",
  pinned: true,
  inputs: [],
  code: "async function run() {}",
  createdAt: 1,
  updatedAt: 1,
};

describe("ScriptsMenu", () => {
  beforeEach(() => {
    mockRunScript.mockReset();
    useUiStore.setState({
      runningScript: null,
      scriptRunInitialResult: null,
      scriptNotification: null,
    });
    useScriptStore.setState({
      scripts: [zeroInputScript],
      folders: [],
      isLoaded: true,
      collapsedFolderIds: {},
    });
  });

  it("shows pinned scripts and executes 0-input scripts in 1 click with notification", async () => {
    mockRunScript.mockResolvedValue({
      success: true,
      logs: [],
      mutationMode: "replace-selection",
      durationMs: 7,
    });

    const user = userEvent.setup();
    render(
      <EditorViewProvider>
        <ScriptsMenu triggerClass="px-2 py-1" />
      </EditorViewProvider>,
    );

    await user.click(screen.getByText("Scripts"));
    expect(screen.getByText("Pinned")).toBeInTheDocument();

    const items = screen.getAllByRole("menuitem", { name: "Quick Trim" });
    await user.click(items[0]);

    expect(mockRunScript).toHaveBeenCalledWith(zeroInputScript, {});
    expect(useUiStore.getState().runningScript).toBeNull();
    expect(useUiStore.getState().scriptNotification?.message).toContain(
      'Ran "Quick Trim" (7ms)',
    );
  });
});
