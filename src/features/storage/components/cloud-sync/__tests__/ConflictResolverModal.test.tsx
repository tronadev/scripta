import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import type { CloudProviderDescriptor } from "../../../types/storage.types";
import { CloudStorageError } from "../../../types/storage.types";
import type { WorkspaceSession } from "../../../../../core/types/workspace.types";
import {
  workspaceSyncService,
  type ConflictComparisonSnapshot,
} from "../../../services/workspaceSyncService";
import { computeTabSyncHashes } from "../../../engine/tabConflictAnalyzer";
import { ConflictResolverModal } from "../ConflictResolverModal";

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
    writeFile: async () => ({ rev: "r2", updatedAt: Date.now() }),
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
  activeTabId: "t1",
  tabs: [],
};

async function createSnapshot(): Promise<ConflictComparisonSnapshot> {
  const baseHashes = await computeTabSyncHashes([
    {
      id: "t-same",
      name: "same.md",
      content: "identical",
      savedContent: "identical",
      language: "markdown",
      isModified: false,
      encoding: "UTF-8",
      lineEnding: "LF",
    },
    {
      id: "t-conflict",
      name: "shared.md",
      content: "base line",
      savedContent: "base line",
      language: "markdown",
      isModified: false,
      encoding: "UTF-8",
      lineEnding: "LF",
    },
  ]);

  return {
    remotePath: "workspaces/ws-1.scripta.json",
    fetchedRemoteRev: "rev-remote-1",
    remoteName: "ScriptaDev",
    baseTabHashes: baseHashes,
    localContent: {
      activeTabId: "t-conflict",
      tabs: [
        {
          id: "t-same",
          name: "same.md",
          content: "identical",
          savedContent: "identical",
          language: "markdown",
          isModified: false,
          encoding: "UTF-8",
          lineEnding: "LF",
        },
        {
          id: "t-conflict",
          name: "shared.md",
          content: "local edit",
          savedContent: "local edit",
          language: "markdown",
          isModified: false,
          encoding: "UTF-8",
          lineEnding: "LF",
        },
      ],
      tabGroups: [],
    },
    remoteContent: {
      activeTabId: "t-remote-add",
      tabs: [
        {
          id: "t-same",
          name: "same.md",
          content: "identical",
          savedContent: "identical",
          language: "markdown",
          isModified: false,
          encoding: "UTF-8",
          lineEnding: "LF",
        },
        {
          id: "t-conflict",
          name: "shared.md",
          content: "remote edit",
          savedContent: "remote edit",
          language: "markdown",
          isModified: false,
          encoding: "UTF-8",
          lineEnding: "LF",
        },
        {
          id: "t-remote-add",
          name: "new-cloud.md",
          content: "cloud content",
          savedContent: "cloud content",
          language: "markdown",
          isModified: false,
          encoding: "UTF-8",
          lineEnding: "LF",
        },
      ],
      tabGroups: [],
    },
  };
}

describe("ConflictResolverModal", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("shows 3-way merge groups, toggles unchanged, switches diff views, and applies merged result", async () => {
    const snap = await createSnapshot();
    vi.spyOn(
      workspaceSyncService,
      "fetchRemoteWorkspaceForConflict",
    ).mockResolvedValue(snap);
    const resolveSpy = vi
      .spyOn(workspaceSyncService, "resolveWorkspaceConflict")
      .mockResolvedValue({
        skippedNoChange: false,
        remotePath: snap.remotePath,
        remoteRev: "rev-remote-2",
        contentHash: "h",
        tabHashes: {},
        syncedAt: Date.now(),
        revisionAtStart: 1,
      });
    const onResolved = vi.fn();

    render(
      <ConflictResolverModal
        isOpen={true}
        onClose={vi.fn()}
        provider={mockProvider}
        workspace={mockWorkspace}
        onResolved={onResolved}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("3-Way Merge")).toBeInTheDocument();
    });

    // Unchanged hidden by default
    expect(screen.queryByText("same.md")).not.toBeInTheDocument();
    expect(screen.getByText("new-cloud.md")).toBeInTheDocument();

    // Switch Diff -> Local -> Remote
    fireEvent.click(screen.getByRole("radio", { name: "Local" }));
    expect(screen.getByText("local edit")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "Remote" }));
    expect(screen.getByText("remote edit")).toBeInTheDocument();

    // Select Clone on shared.md (unchanged same.md is currently hidden so only shared.md has Clone)
    fireEvent.click(screen.getByRole("button", { name: "Clone" }));

    // Toggle unchanged visibility
    fireEvent.click(screen.getByLabelText(/Show unchanged/i));
    expect(screen.getByText("same.md")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /Apply & Push to Dropbox/i }),
    );

    await waitFor(() => {
      expect(resolveSpy).toHaveBeenCalledTimes(1);
    });
    const callParams = resolveSpy.mock.calls[0][2];
    expect(callParams.fetchedRemoteRev).toBe("rev-remote-1");
    expect(callParams.mergedContent.tabs.map((t) => t.name)).toEqual([
      "same.md",
      "shared.md",
      "shared (cloud).md",
      "new-cloud.md",
    ]);
    expect(onResolved).toHaveBeenCalledWith(expect.anything(), 4);
  });

  it("shows stale conflict warning and Reload Remote button when push hits 409", async () => {
    const snap = await createSnapshot();
    const fetchSpy = vi
      .spyOn(workspaceSyncService, "fetchRemoteWorkspaceForConflict")
      .mockResolvedValue(snap);
    vi.spyOn(
      workspaceSyncService,
      "resolveWorkspaceConflict",
    ).mockRejectedValueOnce(new CloudStorageError("CONFLICT", "rev mismatch"));

    render(
      <ConflictResolverModal
        isOpen={true}
        onClose={vi.fn()}
        provider={mockProvider}
        workspace={mockWorkspace}
        onResolved={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Apply & Push to Dropbox/i }),
      ).toBeEnabled();
    });

    fireEvent.click(
      screen.getByRole("button", { name: /Apply & Push to Dropbox/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Reload Remote/i }),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Reload Remote/i }));
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(2);
    });
  });

  it("does not re-fetch remote when parent passes a new workspace object with the same id", async () => {
    const snap = await createSnapshot();
    const fetchSpy = vi
      .spyOn(workspaceSyncService, "fetchRemoteWorkspaceForConflict")
      .mockResolvedValue(snap);

    const { rerender } = render(
      <ConflictResolverModal
        isOpen={true}
        onClose={vi.fn()}
        provider={mockProvider}
        workspace={mockWorkspace}
        onResolved={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("3-Way Merge")).toBeInTheDocument();
    });

    // Simulate store update creating a new workspace reference (e.g. from saveCurrentWorkspaceState)
    rerender(
      <ConflictResolverModal
        isOpen={true}
        onClose={vi.fn()}
        provider={mockProvider}
        workspace={{ ...mockWorkspace, localRevision: 99, updatedAt: 9999 }}
        onResolved={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });
  });
});
