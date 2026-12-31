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

  it("drills down for primary sections, keeps inline accordion for short sections, and closes drawer on action", () => {
    const onClose = vi.fn();
    render(
      <EditorViewProvider>
        <MobileNavigationDrawer isOpen={true} onClose={onClose} />
      </EditorViewProvider>,
    );

    // Workspace, Folder & Cloud Sync, and Appearance are moved back inside File / View (matching desktop)
    expect(screen.queryByRole("menuitem", { name: "Workspace" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: "Folder & Cloud Sync" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Appearance" })).not.toBeInTheDocument();

    // Drill-down into File shows Workspace & Folder & Cloud Sync inside File
    fireEvent.click(screen.getByRole("menuitem", { name: "File" }));
    expect(screen.getByRole("button", { name: "Back to menu" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "New" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Workspace" })).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: "Folder & Cloud Sync" }),
    ).toBeInTheDocument();

    // Return to root menu
    fireEvent.click(screen.getByRole("button", { name: "Back to menu" }));
    expect(screen.queryByRole("button", { name: "Back to menu" })).not.toBeInTheDocument();

    // Drill-down into Scripts
    fireEvent.click(screen.getByRole("menuitem", { name: "Scripts" }));
    expect(screen.getByRole("button", { name: "Back to menu" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back to menu" }));

    // Inline exclusive accordion still works for short utility groups (About, Donate, Help)
    expect(
      screen.getByRole("menuitem", { name: "About Scripta..." }),
    ).toBeInTheDocument();
    const donateBtn = screen.getByRole("menuitem", { name: "Donate" });
    const helpBtn = screen.getByRole("menuitem", { name: "Help" });
    fireEvent.click(donateBtn);
    expect(donateBtn).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(helpBtn);
    expect(helpBtn).toHaveAttribute("aria-expanded", "true");
    expect(donateBtn).toHaveAttribute("aria-expanded", "false");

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
    expect(screen.getByRole("menuitem", { name: "File" })).not.toBeDisabled();
  });
});
