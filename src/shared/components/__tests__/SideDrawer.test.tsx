import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SideDrawer } from "../SideDrawer";

const originalMatchMedia = window.matchMedia;

function mockMobileViewport(isMobile: boolean) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === "(max-width: 767px)" ? isMobile : false,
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

describe("SideDrawer", () => {
  it("renders left drawer dialog, locks document scroll, and unlocks on unmount", () => {
    mockMobileViewport(true);
    const onClose = vi.fn();

    const { unmount } = render(
      <SideDrawer
        isOpen={true}
        onClose={onClose}
        side="left"
        ariaLabel="Navigation menu"
        header={<span>Header</span>}
      >
        <span>Drawer body</span>
      </SideDrawer>,
    );

    const dialog = screen.getByRole("dialog", { name: "Navigation menu" });
    expect(dialog).toHaveAttribute("data-side-drawer", "left");
    expect(document.body.style.overflow).toBe("hidden");

    unmount();
    expect(document.body.style.overflow).toBe("");
  });

  it("closes on Escape and backdrop click", () => {
    mockMobileViewport(true);
    const onClose = vi.fn();

    render(
      <SideDrawer
        isOpen={true}
        onClose={onClose}
        side="right"
        ariaLabel="Open tabs"
      >
        <span>Tabs</span>
      </SideDrawer>,
    );

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);

    const backdrop = document.querySelector(
      '[data-side-drawer-backdrop="true"]',
    )!;
    fireEvent.click(backdrop);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("auto-closes mobileOnly drawer when viewport is desktop width", () => {
    mockMobileViewport(false);
    const onClose = vi.fn();

    render(
      <SideDrawer
        isOpen={true}
        onClose={onClose}
        side="left"
        ariaLabel="Navigation menu"
      >
        <span>Nav</span>
      </SideDrawer>,
    );

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("does not swipe-dismiss from content when swipeContent is false", () => {
    mockMobileViewport(true);
    const onClose = vi.fn();

    render(
      <SideDrawer
        isOpen={true}
        onClose={onClose}
        side="right"
        ariaLabel="Open tabs"
        swipeContent={false}
        header={<div data-testid="drawer-header">Header</div>}
      >
        <div data-testid="drawer-body">Draggable tab body</div>
      </SideDrawer>,
    );

    const body = screen.getByTestId("drawer-body");
    fireEvent.touchStart(body, { touches: [{ clientX: 50, clientY: 100 }] });
    fireEvent.touchMove(body, { touches: [{ clientX: 250, clientY: 100 }] });
    fireEvent.touchEnd(body);
    expect(onClose).not.toHaveBeenCalled();

    const header = screen.getByTestId("drawer-header");
    fireEvent.touchStart(header, { touches: [{ clientX: 50, clientY: 20 }] });
    fireEvent.touchMove(header, { touches: [{ clientX: 250, clientY: 20 }] });
    fireEvent.touchEnd(header);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
