import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

vi.mock("../../../core/utils/idbStorage", () => ({
  saveSessionTabs: vi.fn().mockResolvedValue(undefined),
  loadSessionTabs: vi.fn().mockResolvedValue(null),
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
}));

import { MobileNavigationDrawer } from "../MobileNavigationDrawer";
import { EditorViewProvider } from "../../../features/editor/context/EditorViewContext";
import { useEditorStore } from "../../../features/tabs/store";
import { useWorkspaceStore } from "../../../features/workspace/store/workspaceStore";
import { useUiStore } from "../../store/uiStore";
import { workspaceKeyring } from "../../../features/workspace/security/workspaceKeyring";

const originalMatchMedia = window.matchMedia;

function mockMobileViewport() {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === "(max-width: 767px)" || query === "(hover: none) and (pointer: coarse)",
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
}

afterEach(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: originalMatchMedia,
  });
  document.body.style.overflow = "";
  document.documentElement.style.overflow = "";
});

describe("MobileNavigationDrawer", () => {
  beforeEach(() => {
    mockMobileViewport();
    workspaceKeyring.lockAll();
    useUiStore.setState({ openModals: {} });
    useWorkspaceStore.setState({
      workspaces: [
        {
          id: "ws-1",
          name: "Main Workspace",
          tabs: [],
          activeTabId: null,
          tabGroups: [],
          createdAt: 1,
          updatedAt: 1,
        },
      ],
      activeWorkspaceId: "ws-1",
    });
    useEditorStore.setState({
      tabs: [
        {
          id: "t1",
          name: "notes.md",
          content: "# Hello",
          savedContent: "# Hello",
          language: "markdown",
          isModified: false,
          encoding: "UTF-8",
          lineEnding: "LF",
        },
      ],
      activeTabId: "t1",
    });
  });

  it("renders exclusive accordion sections and closes drawer when selecting an action item", () => {
    const onClose = vi.fn();
    render(
      <EditorViewProvider>
        <MobileNavigationDrawer isOpen={true} onClose={onClose} />
      </EditorViewProvider>,
    );

    const fileBtn = screen.getByRole("menuitem", { name: "File" });
    const viewBtn = screen.getByRole("menuitem", { name: "View" });

    fireEvent.click(fileBtn);
    expect(fileBtn).toHaveAttribute("aria-expanded", "true");
    // Top-level Workspace submenu is not duplicated inside File accordion
    expect(screen.getAllByRole("menuitem", { name: "Workspace" })).toHaveLength(1);
    expect(
      screen.getAllByRole("menuitem", { name: "Folder & Cloud Sync" }),
    ).toHaveLength(1);

    fireEvent.click(viewBtn);
    expect(viewBtn).toHaveAttribute("aria-expanded", "true");
    expect(fileBtn).toHaveAttribute("aria-expanded", "false");

    // Selecting Preferences closes the drawer and opens Preferences modal
    fireEvent.click(screen.getByRole("menuitem", { name: "Preferences..." }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(useUiStore.getState().openModals.preferences).toBe(true);
  });

  it("disables editor-scoped sections while workspace is vault-locked", () => {
    useWorkspaceStore.setState({
      workspaces: [
        {
          id: "ws-vault",
          name: "Vault",
          tabs: [],
          activeTabId: null,
          tabGroups: [],
          createdAt: 1,
          updatedAt: 1,
          vault: {
            version: 2,
            kdf: "PBKDF2-SHA256",
            iterations: 100000,
            salt: "abc",
            wrappedDek: "def",
            wrappedDekIv: "ghi",
          },
        },
      ],
      activeWorkspaceId: "ws-vault",
    });

    render(
      <EditorViewProvider>
        <MobileNavigationDrawer isOpen={true} onClose={vi.fn()} />
      </EditorViewProvider>,
    );

    expect(screen.getByRole("menuitem", { name: "Edit" })).toBeDisabled();
    expect(screen.getByRole("menuitem", { name: "View" })).toBeDisabled();
    expect(screen.getByRole("menuitem", { name: "Scripts" })).toBeDisabled();
    expect(screen.getByRole("menuitem", { name: "Encoding" })).toBeDisabled();
    expect(screen.getByRole("menuitem", { name: "Syntax" })).toBeDisabled();
    expect(screen.getByRole("menuitem", { name: "Workspace" })).not.toBeDisabled();
  });
});
