import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SyncUploadPanel } from "../SyncUploadPanel";
import type { CloudProviderDescriptor } from "../../../types/storage.types";
import type { WorkspaceSession } from "../../../../../core/types/workspace.types";
import type { ComputedSyncStatus } from "../../../engine/workspaceSyncEngine";

const mockProvider: CloudProviderDescriptor = {
  id: "dropbox",
  name: "Dropbox",
  shortDescription: "Sync with Dropbox",
  aboutDetails: "Details",
  capabilities: {
    supportsOAuthCallback: true,
    supportsCasWrite: true,
    supportsVersionHistory: true,
  },
  adapter: {
    providerId: "dropbox",
    name: "Dropbox",
    isAuthenticated: async () => true,
    disconnect: async () => {},
    readFile: async () => "",
    readFileWithMeta: async () => ({ content: "" }),
    writeFile: async () => ({ rev: "r1", updatedAt: Date.now() }),
    deleteFile: async () => {},
    listFiles: async () => [],
  },
  getConnectionSummary: async () => ({ connected: true }),
};

const mockWorkspace: WorkspaceSession = {
  id: "ws-1",
  name: "ScriptaDev",
  createdAt: 1000,
  updatedAt: 2000,
  activeTabId: null,
  tabs: [],
};

function renderPanel(
  workspaceSyncState: ComputedSyncStatus,
  overrides: Partial<React.ComponentProps<typeof SyncUploadPanel>> = {},
) {
  const props: React.ComponentProps<typeof SyncUploadPanel> = {
    provider: mockProvider,
    isCurrentProviderConnected: true,
    activeWorkspace: mockWorkspace,
    isWorkspaceLocked: false,
    workspaceSyncState,
    isUploading: false,
    autoSyncEnabled: false,
    autoSyncIntervalSec: 60,
    autoSyncProviderId: null,
    localSnapshots: [],
    onToggleAutoSync: vi.fn(),
    onChangeAutoSyncInterval: vi.fn(),
    onUpload: vi.fn(),
    onUnlockWorkspace: vi.fn(),
    onPullRemote: vi.fn(),
    onOpenConflictResolver: vi.fn(),
    onRestoreSnapshot: vi.fn(),
    onOpenSettings: vi.fn(),
    onOpenWorkspaceInfo: vi.fn(),
    ...overrides,
  };
  return { ...render(<SyncUploadPanel {...props} />), props };
}

describe("SyncUploadPanel", () => {
  it("hides top Push button in conflict state and wires Pull Cloud Version / Force Push Local", () => {
    const { props } = renderPanel({
      state: "conflict",
      label: "Conflict",
      description:
        "Both local and cloud changed. Auto-sync is paused until you resolve this conflict.",
    });

    expect(
      screen.queryByRole("button", { name: /Push to Dropbox/i }),
    ).not.toBeInTheDocument();

    const resolveBtn = screen.getByRole("button", {
      name: /Resolve Conflicts/i,
    });
    const pullBtn = screen.getByRole("button", { name: /Pull Cloud Version/i });
    const forcePushBtn = screen.getByRole("button", {
      name: /Force Push Local/i,
    });

    fireEvent.click(resolveBtn);
    expect(props.onOpenConflictResolver).toHaveBeenCalledTimes(1);

    fireEvent.click(pullBtn);
    expect(props.onPullRemote).toHaveBeenCalledTimes(1);

    fireEvent.click(forcePushBtn);
    expect(props.onUpload).toHaveBeenCalledWith(true);
  });

  it("shows Push button when workspace is modified and unlocked", () => {
    const { props } = renderPanel({
      state: "modified",
      label: "Modified",
      description: "Workspace has local edits since the last cloud sync.",
    });

    const pushBtn = screen.getByRole("button", { name: /Push to Dropbox/i });
    fireEvent.click(pushBtn);
    expect(props.onUpload).toHaveBeenCalledWith(false);
  });

  it("shows Unlock Workspace and disables Force Push Local when conflicted and locked", () => {
    renderPanel(
      {
        state: "conflict",
        label: "Conflict",
        description:
          "Both local and cloud changed. Auto-sync is paused until you resolve this conflict.",
      },
      { isWorkspaceLocked: true },
    );

    expect(
      screen.getByRole("button", { name: /Unlock Workspace/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Resolve Conflicts/i }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: /Force Push Local/i }),
    ).toBeDisabled();
  });
});
