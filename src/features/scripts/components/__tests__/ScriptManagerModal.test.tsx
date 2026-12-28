import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ScriptManagerModal } from "../ScriptManagerModal";
import { useScriptStore } from "../../store/scriptStore";
import { EditorViewProvider } from "../../../editor/context/EditorViewContext";
import type { UserScript } from "../../types/script.types";

const sampleScript: UserScript = {
  schemaVersion: 2,
  id: "sc-alpha",
  name: "Alpha Tool",
  description: "Alpha description",
  folderId: null,
  order: 0,
  target: "tab",
  permissions: { network: true },
  inputs: [
    { name: "mode", label: "Mode", type: "dropdown", options: ["A", "B"] },
  ],
  code: "async function run() { return 'ok'; }",
  createdAt: 1,
  updatedAt: 1,
};

describe("ScriptManagerModal", () => {
  beforeEach(() => {
    useScriptStore.setState({
      scripts: [sampleScript],
      folders: [],
      isLoaded: true,
      collapsedFolderIds: {},
    });
  });

  it("renders v2 tabs, badges, and switches to Templates and Stdlib API", async () => {
    const user = userEvent.setup();
    const onRunScript = vi.fn();
    const onClose = vi.fn();

    render(
      <EditorViewProvider>
        <ScriptManagerModal
          isOpen={true}
          onClose={onClose}
          onRunScript={onRunScript}
        />
      </EditorViewProvider>,
    );

    expect(screen.getByText("Alpha Tool")).toBeInTheDocument();
    expect(screen.getByText("Network")).toBeInTheDocument();
    expect(screen.getByText("1 input")).toBeInTheDocument();

    // Script with inputs delegates Run click to ScriptRunModal
    await user.click(screen.getByRole("button", { name: /^Run$/i }));
    expect(onRunScript).toHaveBeenCalledWith(sampleScript);

    // Switch to Templates tab
    await user.click(screen.getByRole("radio", { name: "Templates" }));
    expect(screen.getByText("Text Formatter")).toBeInTheDocument();

    // Switch to Stdlib API tab
    await user.click(screen.getByRole("radio", { name: "Stdlib API" }));
    expect(screen.getByText("slugify")).toBeInTheDocument();
    expect(screen.getByText("xorCipher")).toBeInTheDocument();
  });

  it("opens 2-column ScriptEditorView when clicking New Script", async () => {
    const user = userEvent.setup();

    render(
      <EditorViewProvider>
        <ScriptManagerModal
          isOpen={true}
          onClose={vi.fn()}
          onRunScript={vi.fn()}
        />
      </EditorViewProvider>,
    );

    await user.click(screen.getByRole("button", { name: /New Script/i }));
    expect(screen.getByText("New Script")).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: "Config" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: "Test Run" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "JSON" })).toBeInTheDocument();
  });
});
