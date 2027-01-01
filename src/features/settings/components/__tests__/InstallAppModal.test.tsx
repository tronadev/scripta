import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { InstallAppModal } from "../InstallAppModal";

const mockService = vi.hoisted(() => ({
  isRunningStandalone: vi.fn(() => false),
  getPlatformInfo: vi.fn(() => ({
    isIOS: false,
    isMac: false,
    isAndroid: false,
    isWindows: false,
    isMobile: false,
    browser: "chromium" as "safari" | "firefox" | "chromium" | "other",
  })),
  canTriggerNativePrompt: vi.fn(() => true),
  triggerNativeInstallPrompt: vi.fn(async () => ({
    success: false,
    outcome: "dismissed" as "accepted" | "dismissed" | "unavailable",
  })),
  subscribeInstallPrompt: vi.fn((listener: (can: boolean) => void) => {
    listener(mockService.canTriggerNativePrompt());
    return () => {};
  }),
}));

vi.mock("../../services/pwaInstallService", () => mockService);

describe("InstallAppModal", () => {
  beforeEach(() => {
    mockService.isRunningStandalone.mockReturnValue(false);
    mockService.getPlatformInfo.mockReturnValue({
      isIOS: false,
      isMac: false,
      isAndroid: false,
      isWindows: false,
      isMobile: false,
      browser: "chromium",
    });
    mockService.canTriggerNativePrompt.mockReturnValue(true);
    mockService.triggerNativeInstallPrompt.mockResolvedValue({
      success: false,
      outcome: "dismissed",
    });
    mockService.subscribeInstallPrompt.mockImplementation((listener) => {
      listener(mockService.canTriggerNativePrompt());
      return () => {};
    });
  });

  it("auto-sizes modal height, uses semantic button contrast, and renders refined copy", () => {
    render(<InstallAppModal isOpen onClose={vi.fn()} />);

    const dialog = screen.getByRole("dialog");
    const panel = dialog.querySelector(".relative.z-10");
    expect(panel?.className).toContain("h-auto");
    expect(panel?.className).toContain("max-h-[85vh]");
    expect(panel?.className).not.toContain("h-[70vh]");

    const installBtn = screen.getByRole("button", { name: /Install Now/i });
    expect(installBtn.className).toContain("text-[var(--text-on-accent)]");
    expect(installBtn.className).not.toContain("text-white");

    expect(screen.getByText(/Run Scripta as an App/i)).toBeTruthy();
    expect(
      screen.getByText(/Dedicated window with offline support\./i),
    ).toBeTruthy();
    expect(screen.getByText(/Why Install/i)).toBeTruthy();
    expect(screen.getByText(/switch windows easily/i)).toBeTruthy();
    expect(screen.queryByText(/Alt\+Tab/i)).toBeNull();
    expect(
      screen.getByText(/Your existing tabs and workspaces stay intact/i),
    ).toBeTruthy();
    expect(screen.queryByText(/Desktop App/i)).toBeNull();
    expect(screen.queryByText(/browser chrome/i)).toBeNull();
    expect(screen.queryByText(/Service Worker/i)).toBeNull();
    expect(screen.queryByText(/100% Offline/i)).toBeNull();
    expect(screen.queryByText(/Manual browser installation/i)).toBeNull();
  });

  it("shows manual desktop steps directly above Why Install when native prompt is unavailable", () => {
    mockService.canTriggerNativePrompt.mockReturnValue(false);

    render(<InstallAppModal isOpen onClose={vi.fn()} />);

    expect(screen.queryByRole("button", { name: /Install Now/i })).toBeNull();
    expect(screen.getByText("Manual Install")).toBeTruthy();
    const guideTitle = screen.getByText("Manual browser installation");
    const whyInstall = screen.getByText(/Why Install/i);
    expect(
      guideTitle.compareDocumentPosition(whyInstall) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      screen.getByText(
        /One-click install isn't available in this browser or environment right now/i,
      ),
    ).toBeTruthy();
    expect(screen.getByText(/Install Scripta\.\.\./i)).toBeTruthy();
  });

  it("shows macOS Safari Add to Dock steps when browser is desktop Safari", () => {
    mockService.canTriggerNativePrompt.mockReturnValue(false);
    mockService.getPlatformInfo.mockReturnValue({
      isIOS: false,
      isMac: true,
      isAndroid: false,
      isWindows: false,
      isMobile: false,
      browser: "safari",
    });

    render(<InstallAppModal isOpen onClose={vi.fn()} />);

    expect(screen.getByText("Manual Install")).toBeTruthy();
    expect(screen.getByText("How to install on Safari")).toBeTruthy();
    expect(screen.getByText(/Add to Dock\.\.\./i)).toBeTruthy();
  });

  it("shows unsupported notice for Firefox desktop", () => {
    mockService.canTriggerNativePrompt.mockReturnValue(false);
    mockService.getPlatformInfo.mockReturnValue({
      isIOS: false,
      isMac: false,
      isAndroid: false,
      isWindows: true,
      isMobile: false,
      browser: "firefox",
    });

    render(<InstallAppModal isOpen onClose={vi.fn()} />);

    expect(screen.getByText("Not Available")).toBeTruthy();
    expect(screen.getByText("Firefox desktop isn't supported")).toBeTruthy();
    expect(screen.getByText(/Chrome, Edge, or Safari/i)).toBeTruthy();
  });

  it("shows iOS Safari instructions when native prompt is unavailable on iOS", () => {
    mockService.canTriggerNativePrompt.mockReturnValue(false);
    mockService.getPlatformInfo.mockReturnValue({
      isIOS: true,
      isMac: false,
      isAndroid: false,
      isWindows: false,
      isMobile: true,
      browser: "safari",
    });

    render(<InstallAppModal isOpen onClose={vi.fn()} />);

    expect(screen.queryByRole("button", { name: /Install Now/i })).toBeNull();
    expect(screen.getByText("Manual Install")).toBeTruthy();
    expect(screen.getByText("How to install on iOS Safari")).toBeTruthy();
    expect(
      screen.getByText(/One-click install isn't supported on iOS Safari/i),
    ).toBeTruthy();
    expect(screen.getByText(/Add to Home Screen/i)).toBeTruthy();
  });

  it("falls back to manual guide if clicking Install Now reports unavailable", async () => {
    mockService.triggerNativeInstallPrompt.mockResolvedValue({
      success: false,
      outcome: "unavailable",
    });

    render(<InstallAppModal isOpen onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /Install Now/i }));

    await waitFor(() => {
      expect(screen.getByText("Manual browser installation")).toBeTruthy();
    });
  });

  it("shows installed status when running in standalone mode", () => {
    mockService.isRunningStandalone.mockReturnValue(true);

    render(<InstallAppModal isOpen onClose={vi.fn()} />);

    expect(
      screen.getByText(/already installed on this device/i),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Install Now/i })).toBeNull();
    expect(
      screen.queryByText(/Your existing tabs and workspaces stay intact/i),
    ).toBeNull();
  });
});
