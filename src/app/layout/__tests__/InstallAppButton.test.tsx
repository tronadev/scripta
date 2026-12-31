import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { InstallAppButton } from "../InstallAppButton";

let promptListener: ((can: boolean) => void) | null = null;

const mockPwaService = vi.hoisted(() => ({
  canTriggerNativePrompt: vi.fn(() => false),
  isRunningStandalone: vi.fn(() => false),
  subscribeInstallPrompt: vi.fn((listener: (can: boolean) => void) => {
    promptListener = listener;
    listener(mockPwaService.canTriggerNativePrompt());
    return () => {
      if (promptListener === listener) {
        promptListener = null;
      }
    };
  }),
}));

const mockOpenModal = vi.hoisted(() => vi.fn());

vi.mock("../../../features/settings/services/pwaInstallService", () => mockPwaService);
vi.mock("../../store/uiStore", () => ({
  useUiStore: (selector: (s: { openModal: typeof mockOpenModal }) => unknown) =>
    selector({ openModal: mockOpenModal }),
}));

describe("InstallAppButton", () => {
  beforeEach(() => {
    promptListener = null;
    mockOpenModal.mockReset();
    mockPwaService.canTriggerNativePrompt.mockReturnValue(false);
    mockPwaService.isRunningStandalone.mockReturnValue(false);
    mockPwaService.subscribeInstallPrompt.mockImplementation((listener) => {
      promptListener = listener;
      listener(mockPwaService.canTriggerNativePrompt());
      return () => {
        if (promptListener === listener) {
          promptListener = null;
        }
      };
    });
  });

  it("stays hidden when install prompt is unavailable", () => {
    render(<InstallAppButton />);
    expect(screen.queryByRole("button", { name: /Install/i })).toBeNull();
  });

  it("appears when prompt becomes available and opens installApp modal on click", () => {
    render(<InstallAppButton />);
    expect(screen.queryByRole("button", { name: /Install/i })).toBeNull();

    act(() => {
      promptListener?.(true);
    });

    const btn = screen.getByRole("button", { name: /Install/i });
    fireEvent.click(btn);
    expect(mockOpenModal).toHaveBeenCalledWith("installApp");

    act(() => {
      promptListener?.(false);
    });
    expect(screen.queryByRole("button", { name: /Install/i })).toBeNull();
  });

  it("stays hidden in standalone mode even if prompt is available", () => {
    mockPwaService.isRunningStandalone.mockReturnValue(true);
    mockPwaService.canTriggerNativePrompt.mockReturnValue(true);

    render(<InstallAppButton />);
    expect(screen.queryByRole("button", { name: /Install/i })).toBeNull();
  });

  it("renders full-width drawer variant and calls onAfterClick before opening modal", () => {
    mockPwaService.canTriggerNativePrompt.mockReturnValue(true);
    const onAfterClick = vi.fn();

    render(<InstallAppButton variant="drawer" onAfterClick={onAfterClick} />);
    const btn = screen.getByRole("button", { name: /Install Scripta App/i });
    fireEvent.click(btn);

    expect(onAfterClick).toHaveBeenCalledTimes(1);
    expect(mockOpenModal).toHaveBeenCalledWith("installApp");
  });
});
