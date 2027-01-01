import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DomainMigrationModal } from "../DomainMigrationModal";
import { getDomainMigrationDismissedAt } from "../../domainMigrationService";
import type { WorkspaceSession } from "../../../../core/types/workspace.types";

const mockWorkspace: WorkspaceSession = {
  id: "ws-1",
  name: "Personal Notes",
  createdAt: 1,
  updatedAt: 1,
  activeTabId: null,
  tabs: [],
};

const mocks = vi.hoisted(() => ({
  workspaces: [] as WorkspaceSession[],
  activeWorkspaceId: "ws-1" as string | null,
  isLocked: false,
  isStandalone: false,
  targetConfigured: true,
  saveCurrentWorkspaceState: vi.fn(async () => {}),
  downloadWorkspaceAsZip: vi.fn(async () => ({
    exportedCount: 1,
    skippedImageCount: 0,
  })),
}));

vi.mock("../../../workspace/store/workspaceStore", () => ({
  useWorkspaceStore: Object.assign(
    (
      selector: (s: {
        workspaces: WorkspaceSession[];
        activeWorkspaceId: string | null;
      }) => unknown,
    ) =>
      selector({
        workspaces: mocks.workspaces,
        activeWorkspaceId: mocks.activeWorkspaceId,
      }),
    {
      getState: () => ({
        workspaces: mocks.workspaces,
        activeWorkspaceId: mocks.activeWorkspaceId,
      }),
    },
  ),
}));

vi.mock("../../../workspace/hooks/useWorkspaceVault", () => ({
  useIsWorkspaceLocked: () => mocks.isLocked,
}));

vi.mock("../../../../app/coordinators/workspaceCoordinator", () => ({
  workspaceCoordinator: {
    saveCurrentWorkspaceState: mocks.saveCurrentWorkspaceState,
  },
}));

vi.mock("../../../workspace/utils/folderSyncSupport", () => ({
  loadWorkspaceFolderService: vi.fn(async () => ({
    workspaceFolderService: {
      downloadWorkspaceAsZip: mocks.downloadWorkspaceAsZip,
    },
  })),
}));

vi.mock("../../../settings/services/pwaInstallService", () => ({
  isRunningStandalone: () => mocks.isStandalone,
}));

vi.mock("../../domainMigrationService", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../domainMigrationService")>();
  return {
    ...actual,
    isDomainMigrationTargetConfigured: () => mocks.targetConfigured,
  };
});

describe("DomainMigrationModal", () => {
  beforeEach(() => {
    window.localStorage.clear();
    mocks.workspaces = [mockWorkspace];
    mocks.activeWorkspaceId = "ws-1";
    mocks.isLocked = false;
    mocks.isStandalone = false;
    mocks.targetConfigured = true;
    mocks.saveCurrentWorkspaceState.mockClear();
    mocks.downloadWorkspaceAsZip.mockClear();
  });

  it("renders migration notice, backup options, and 3-day reminder copy", () => {
    render(
      <DomainMigrationModal
        isOpen
        onClose={vi.fn()}
        onOpenCloudSync={vi.fn()}
      />,
    );

    expect(screen.getByText("Scripta Has Moved")).toBeTruthy();
    expect(screen.getByText(/has moved from/i)).toBeTruthy();
    expect(screen.queryByText(/Reminds again in 3 days/i)).toBeNull();
    expect(
      screen.getByRole("button", { name: /Remind Me in 3 Days/i }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: /Download as ZIP/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Cloud Sync/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Open New Domain/i })).toBeTruthy();
    expect(screen.queryByText(/running the installed app/i)).toBeNull();
  });

  it("flushes active edits and downloads active workspace as ZIP", async () => {
    render(
      <DomainMigrationModal
        isOpen
        onClose={vi.fn()}
        onOpenCloudSync={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Download as ZIP/i }));

    await waitFor(() => {
      expect(mocks.saveCurrentWorkspaceState).toHaveBeenCalledTimes(1);
      expect(mocks.downloadWorkspaceAsZip).toHaveBeenCalledWith(mockWorkspace);
      expect(screen.getByText(/Exported "Personal Notes"/i)).toBeTruthy();
    });
  });

  it("disables ZIP export when active workspace is locked", () => {
    mocks.isLocked = true;
    render(
      <DomainMigrationModal
        isOpen
        onClose={vi.fn()}
        onOpenCloudSync={vi.fn()}
      />,
    );

    const zipBtn = screen.getByRole("button", {
      name: /Download as ZIP/i,
    }) as HTMLButtonElement;
    expect(zipBtn.disabled).toBe(true);
    expect(screen.getByText(/Unlock active workspace to export/i)).toBeTruthy();
  });

  it("opens Cloud Sync without persisting 3-day dismissal", () => {
    const onClose = vi.fn();
    const onOpenCloudSync = vi.fn();
    render(
      <DomainMigrationModal
        isOpen
        onClose={onClose}
        onOpenCloudSync={onOpenCloudSync}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Cloud Sync/i }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onOpenCloudSync).toHaveBeenCalledTimes(1);
    expect(getDomainMigrationDismissedAt()).toBeNull();
  });

  it("persists 3-day dismissal on Remind Me in 3 Days", () => {
    const onClose = vi.fn();
    render(
      <DomainMigrationModal
        isOpen
        onClose={onClose}
        onOpenCloudSync={vi.fn()}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Remind Me in 3 Days/i }),
    );

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(getDomainMigrationDismissedAt()).not.toBeNull();
  });

  it("closes without persisting 3-day dismissal when pressing Escape", () => {
    const onClose = vi.fn();
    render(
      <DomainMigrationModal
        isOpen
        onClose={onClose}
        onOpenCloudSync={vi.fn()}
      />,
    );

    fireEvent.keyDown(window, { key: "Escape" });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(getDomainMigrationDismissedAt()).toBeNull();
  });

  it("shows multi-workspace ZIP note and PWA standalone tip when applicable", () => {
    mocks.workspaces = [
      mockWorkspace,
      { ...mockWorkspace, id: "ws-2", name: "Work" },
    ];
    mocks.isStandalone = true;

    render(
      <DomainMigrationModal
        isOpen
        onClose={vi.fn()}
        onOpenCloudSync={vi.fn()}
      />,
    );

    expect(screen.getByText(/2 workspaces locally/i)).toBeTruthy();
    expect(
      screen.getByText(/Both backup options apply to the active workspace only/i),
    ).toBeTruthy();
    expect(screen.getByText(/running the installed app/i)).toBeTruthy();
  });

  it("disables external navigation and shows placeholder hint when target is unconfigured", () => {
    mocks.targetConfigured = false;
    render(
      <DomainMigrationModal
        isOpen
        onClose={vi.fn()}
        onOpenCloudSync={vi.fn()}
      />,
    );

    const openBtn = screen.getByRole("button", {
      name: /Open New Domain/i,
    }) as HTMLButtonElement;
    const copyBtn = screen.getByRole("button", {
      name: /Copy URL/i,
    }) as HTMLButtonElement;
    expect(openBtn.disabled).toBe(true);
    expect(copyBtn.disabled).toBe(true);
    expect(screen.getByText(/Placeholder config detected/i)).toBeTruthy();
  });
});
