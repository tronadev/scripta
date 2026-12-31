import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";

const mockPromptRenameTab = vi.fn();
vi.mock("../../../features/tabs/services/promptRenameTab", () => ({
  promptRenameTab: (tab: unknown) => mockPromptRenameTab(tab),
}));

vi.mock("../../../core/utils/idbStorage", () => ({
  saveSessionTabs: vi.fn().mockResolvedValue(undefined),
  loadSessionTabs: vi.fn().mockResolvedValue(null),
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
}));

import { MobileAppBar } from "../MobileAppBar";
import { useEditorStore } from "../../../features/tabs/store";
import { useWorkspaceStore } from "../../../features/workspace/store/workspaceStore";
import { useUiStore } from "../../store/uiStore";
import { workspaceKeyring } from "../../../features/workspace/security/workspaceKeyring";

describe("MobileAppBar", () => {
  beforeEach(() => {
    mockPromptRenameTab.mockReset();
    workspaceKeyring.lockAll();
    useUiStore.setState({ openModals: {} });
    useWorkspaceStore.setState({
      workspaces: [
        {
          id: "ws-1",
          name: "Personal Notes",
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
          name: "config.json",
          content: "{}",
          savedContent: "{}",
          language: "json",
          isModified: true,
          encoding: "UTF-8",
          lineEnding: "LF",
        },
      ],
      activeTabId: "t1",
    });
  });

  it("opens left navigation drawer, tab info modal, and right tabs drawer from respective controls", () => {
    render(<MobileAppBar />);

    expect(screen.getByText("config.json")).toBeInTheDocument();
    expect(screen.getByText("*")).toBeInTheDocument();
    expect(screen.getByText("Personal Notes")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    expect(useUiStore.getState().openModals.mobileNavDrawer).toBe(true);
    expect(useUiStore.getState().openModals.mobileTabDrawer).not.toBe(true);

    // Opening right tab drawer automatically closes left nav drawer
    fireEvent.click(screen.getByRole("button", { name: /Open tabs drawer/i }));
    expect(useUiStore.getState().openModals.mobileTabDrawer).toBe(true);
    expect(useUiStore.getState().openModals.mobileNavDrawer).toBe(false);

    fireEvent.click(
      screen.getByRole("button", { name: /Tab information: config.json/i }),
    );
    expect(useUiStore.getState().openModals.tabInfo).toBe(true);
  });

  it("opens workspaceInfo when there is no active tab", () => {
    useEditorStore.setState({ tabs: [], activeTabId: null });
    render(<MobileAppBar />);

    fireEvent.click(screen.getByRole("button", { name: "Workspace information" }));
    expect(useUiStore.getState().openModals.workspaceInfo).toBe(true);
  });

  it("keeps right tab drawer button visible (locked) and opens workspaceInfo when workspace is vault-locked", () => {
    useWorkspaceStore.setState({
      workspaces: [
        {
          id: "ws-vault",
          name: "Secret Vault",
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

    render(<MobileAppBar />);

    expect(screen.getByText("Secret Vault")).toBeInTheDocument();
    expect(screen.getByText("Locked Workspace")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Open tabs drawer (locked)" }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /Workspace information: Secret Vault/i }),
    );
    expect(useUiStore.getState().openModals.workspaceInfo).toBe(true);
  });

  it("triggers rename prompt on long-press without opening tabInfo", () => {
    vi.useFakeTimers();
    try {
      render(<MobileAppBar />);
      const centerBtn = screen.getByRole("button", {
        name: /Tab information: config.json/i,
      });

      fireEvent.pointerDown(centerBtn, { button: 0, clientX: 100, clientY: 20 });
      act(() => {
        vi.advanceTimersByTime(460);
      });
      fireEvent.pointerUp(centerBtn);
      fireEvent.click(centerBtn);

      expect(mockPromptRenameTab).toHaveBeenCalledTimes(1);
      expect(mockPromptRenameTab).toHaveBeenCalledWith(
        expect.objectContaining({ id: "t1", name: "config.json" }),
      );
      expect(useUiStore.getState().openModals.tabInfo).not.toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});
