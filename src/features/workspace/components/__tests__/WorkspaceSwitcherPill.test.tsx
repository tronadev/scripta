import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../../../../core/utils/idbStorage", () => ({
  saveSessionTabs: vi.fn().mockResolvedValue(undefined),
  loadSessionTabs: vi.fn().mockResolvedValue(null),
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
}));

vi.mock("../../../../app/coordinators/workspaceCoordinator", () => ({
  workspaceCoordinator: {
    lockWorkspace: vi.fn().mockResolvedValue(undefined),
    switchWorkspace: vi.fn().mockResolvedValue(undefined),
    createWorkspace: vi.fn().mockResolvedValue(undefined),
  },
}));

import { WorkspaceSwitcherPill } from "../WorkspaceSwitcherPill";
import { useWorkspaceStore } from "../../store/workspaceStore";
import { useSyncRuntimeStore } from "../../../storage/store/syncRuntimeStore";
import { workspaceKeyring } from "../../security/workspaceKeyring";
import type { WorkspaceSession } from "../../../../core/types/workspace.types";

const baseWorkspace: WorkspaceSession = {
  id: "ws-1",
  name: "Notes",
  tabs: [],
  activeTabId: null,
  tabGroups: [],
  createdAt: 1,
  updatedAt: 1,
};

describe("WorkspaceSwitcherPill", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    workspaceKeyring.lockAll();
    useWorkspaceStore.setState({
      workspaces: [baseWorkspace],
      activeWorkspaceId: "ws-1",
    });
    useSyncRuntimeStore.setState({
      byWorkspace: {},
    });
  });

  it("renders workspace name in compact and block variants and opens popup on click", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<WorkspaceSwitcherPill variant="compact" />);

    expect(
      screen.getByRole("button", { name: "Workspace: Notes" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Folder & Cloud Sync" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Lock Encrypted Workspace" }),
    ).toBeNull();

    rerender(<WorkspaceSwitcherPill variant="block" align="left" />);
    await user.click(screen.getByRole("button", { name: "Workspace: Notes" }));
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });

  it("shows linked folder title and cloud sync status tooltip", () => {
    useWorkspaceStore.setState({
      workspaces: [
        {
          ...baseWorkspace,
          folderName: "local-notes",
          folderLinkedAt: Date.now(),
          lastSyncedAt: Date.now(),
        },
      ],
      activeWorkspaceId: "ws-1",
    });
    useSyncRuntimeStore.setState({
      byWorkspace: {
        "ws-1": { phase: "dirty" },
      },
    });

    render(<WorkspaceSwitcherPill variant="compact" />);
    expect(
      screen.getByRole("button", { name: "Workspace: Notes" }),
    ).toHaveAttribute(
      "title",
      expect.stringContaining('Linked to "local-notes"'),
    );
    expect(
      screen.getByRole("button", { name: "Folder & Cloud Sync" }),
    ).toHaveAttribute("title", "Folder & Cloud Sync (dirty)");
  });

  it("shows conflict badge and error tooltip from persisted syncMetaByProvider even when runtime store is empty", () => {
    useWorkspaceStore.setState({
      workspaces: [
        {
          ...baseWorkspace,
          lastSyncedAt: Date.now(),
          syncMetaByProvider: {
            dropbox: {
              providerId: "dropbox",
              remotePath: "/ws-1.json",
              baseRemoteRev: "rev-1",
              lastSyncedAt: Date.now(),
              lastSyncedRevision: 1,
              status: "conflict",
              lastError: "Remote file was modified by another device.",
            },
          },
        },
      ],
      activeWorkspaceId: "ws-1",
    });
    useSyncRuntimeStore.setState({ byWorkspace: {} });

    render(<WorkspaceSwitcherPill variant="compact" />);
    expect(
      screen.getByRole("button", { name: "Folder & Cloud Sync" }),
    ).toHaveAttribute(
      "title",
      "Folder & Cloud Sync — Remote file was modified by another device.",
    );
  });
});
