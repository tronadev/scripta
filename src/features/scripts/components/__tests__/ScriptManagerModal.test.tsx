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

    // Switch to Templates tab and verify split button dropdown options
    await user.click(screen.getByRole("radio", { name: "Templates" }));
    expect(screen.getByText("Text Formatter")).toBeInTheDocument();

    // Open Sample Test popover for Text Formatter template
    await user.click(
      screen.getByRole("button", {
        name: "View sample test for Text Formatter",
      }),
    );
    expect(
      screen.getByRole("dialog", { name: "Sample test for Text Formatter" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/^apple\s+banana\s+cherry$/)).toBeInTheDocument();
    await user.keyboard("{Escape}");

    await user.click(
      screen.getByRole("button", { name: "Add options for Text Formatter" }),
    );
    expect(
      screen.getByRole("menuitem", { name: 'Add to "Text Processing"' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: "Add as Standalone" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: "New Custom Folder..." }),
    ).toBeInTheDocument();

    // Close dropdown menu and switch to Stdlib API tab
    await user.keyboard("{Escape}");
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
      screen.getByRole("tab", { name: /Config/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("tab", { name: /Inputs/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("tab", { name: /Test Run/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /JSON/i })).toBeInTheDocument();

    // Switch to Test Run tab and verify mock test input switcher & empty-tab warning
    await user.click(screen.getByRole("tab", { name: /Test Run/i }));
    expect(screen.getByText("Test Input")).toBeInTheDocument();
    expect(
      screen.getByText(/Switch to Custom Text to test with sample input/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: "Custom Text" }));
    expect(
      screen.getByRole("textbox", { name: "Custom test input text" }),
    ).toBeInTheDocument();
  });

  it("ignores Escape keydown events already handled (defaultPrevented) by popups or autocomplete", () => {
    const onClose = vi.fn();

    render(
      <EditorViewProvider>
        <ScriptManagerModal
          isOpen={true}
          onClose={onClose}
          onRunScript={vi.fn()}
        />
      </EditorViewProvider>,
    );

    const preventedEsc = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    });
    preventedEsc.preventDefault();
    window.dispatchEvent(preventedEsc);
    expect(onClose).not.toHaveBeenCalled();

    const normalEsc = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(normalEsc);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
