import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DropdownMenu } from "../DropdownMenu";

const originalMatchMedia = window.matchMedia;

function mockViewport({
  mobile = false,
  touch = false,
}: {
  mobile?: boolean;
  touch?: boolean;
}) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => {
      const matches =
        query === "(max-width: 767px)"
          ? mobile
          : query === "(hover: none) and (pointer: coarse)"
            ? touch
            : false;
      return {
        matches,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      };
    }),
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

describe("DropdownMenuItem closeOnSelect semantics", () => {
  it("keeps the menu tree open by default for checked option items", async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();

    render(
      <DropdownMenu trigger={<span>Options</span>}>
        <DropdownMenu.Sub label="Scale">
          <DropdownMenu.Item label="2x" checked={false} onSelect={onToggle} />
        </DropdownMenu.Sub>
      </DropdownMenu>,
    );

    await user.click(screen.getByText("Options"));
    fireEvent.mouseEnter(screen.getByText("Scale").closest(".group\\/sub")!);
    await user.click(screen.getByRole("menuitem", { name: "2x" }));

    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("menuitem", { name: "2x" })).toBeInTheDocument();
  });

  it("closes the menu by default for action items without checked", async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();

    render(
      <DropdownMenu trigger={<span>Actions</span>}>
        <DropdownMenu.Item label="Export PNG" onSelect={onAction} />
      </DropdownMenu>,
    );

    await user.click(screen.getByText("Actions"));
    await user.click(screen.getByRole("menuitem", { name: "Export PNG" }));

    expect(onAction).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByRole("menuitem", { name: "Export PNG" }),
    ).not.toBeInTheDocument();
  });

  it("respects explicit closeOnSelect overrides in both directions", async () => {
    const user = userEvent.setup();
    const onCloseChecked = vi.fn();
    const onStayAction = vi.fn();

    render(
      <DropdownMenu trigger={<span>Mixed</span>}>
        <DropdownMenu.Item
          label="Full Screen"
          checked={false}
          closeOnSelect={true}
          onSelect={onCloseChecked}
        />
        <DropdownMenu.Item
          label="Stay Action"
          closeOnSelect={false}
          onSelect={onStayAction}
        />
      </DropdownMenu>,
    );

    await user.click(screen.getByText("Mixed"));
    await user.click(screen.getByRole("menuitem", { name: "Stay Action" }));
    expect(onStayAction).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole("menuitem", { name: "Stay Action" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("menuitem", { name: "Full Screen" }));
    expect(onCloseChecked).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByRole("menuitem", { name: "Full Screen" }),
    ).not.toBeInTheDocument();
  });
});

describe("DropdownMenu mobile presentation & touch UX", () => {
  it("renders a bottom sheet with title and closes via close button or backdrop", async () => {
    mockViewport({ mobile: true, touch: true });
    const user = userEvent.setup();

    render(
      <DropdownMenu
        mobilePresentation="sheet"
        mobileTitle="JSON Options"
        mobileBackdrop="light"
        trigger={<span>Open</span>}
      >
        <DropdownMenu.Item label="Format JSON" onSelect={vi.fn()} />
      </DropdownMenu>,
    );

    await user.click(screen.getByText("Open"));
    const menu = screen.getByRole("menu");
    expect(menu).toHaveAttribute("data-mobile-popup-variant", "sheet");
    expect(screen.getByText("JSON Options")).toBeInTheDocument();
    expect(document.body.style.overflow).toBe("hidden");

    await user.click(screen.getByRole("button", { name: "Close menu" }));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");

    await user.click(screen.getByText("Open"));
    fireEvent.click(
      document.querySelector('[data-mobile-popup-backdrop="true"]')!,
    );
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("enforces exclusive accordion for sibling submenus and isolates nested scopes", async () => {
    mockViewport({ mobile: true, touch: true });
    const user = userEvent.setup();

    render(
      <DropdownMenu
        mobilePresentation="sheet"
        mobileTitle="Menu"
        trigger={<span>Open</span>}
      >
        <DropdownMenu.Sub label="Group A">
          <DropdownMenu.Item label="A1" onSelect={vi.fn()} />
          <DropdownMenu.Sub label="Nested A">
            <DropdownMenu.Item label="Nested A1" onSelect={vi.fn()} />
          </DropdownMenu.Sub>
        </DropdownMenu.Sub>
        <DropdownMenu.Sub label="Group B">
          <DropdownMenu.Item label="B1" onSelect={vi.fn()} />
        </DropdownMenu.Sub>
      </DropdownMenu>,
    );

    await user.click(screen.getByText("Open"));
    await user.click(screen.getByRole("menuitem", { name: "Group A" }));
    expect(screen.getByRole("menuitem", { name: "A1" })).toBeInTheDocument();

    // Expanding nested submenu must keep parent Group A open
    await user.click(screen.getByRole("menuitem", { name: "Nested A" }));
    expect(
      screen.getByRole("menuitem", { name: "Nested A1" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "A1" })).toBeInTheDocument();

    // Expanding sibling Group B must collapse Group A
    await user.click(screen.getByRole("menuitem", { name: "Group B" }));
    expect(screen.getByRole("menuitem", { name: "B1" })).toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: "A1" }),
    ).not.toBeInTheDocument();
  });

  it("hides commandId keybinding hints on mobile while keeping shortcut metadata", async () => {
    mockViewport({ mobile: true, touch: true });
    const user = userEvent.setup();

    render(
      <DropdownMenu
        mobilePresentation="sheet"
        trigger={<span>Open</span>}
      >
        <DropdownMenu.Item
          label="Preferences"
          commandId="settings.preferences"
          onSelect={vi.fn()}
        />
        <DropdownMenu.Item
          label="PNG Image"
          shortcut=".png"
          onSelect={vi.fn()}
        />
      </DropdownMenu>,
    );

    await user.click(screen.getByText("Open"));
    expect(screen.queryByText(/Alt\+P/i)).not.toBeInTheDocument();
    expect(screen.getByText(".png")).toBeInTheDocument();
  });

  it("constrains height and enables scroll for mobile anchored menus even when scrollable is false", async () => {
    mockViewport({ mobile: true, touch: true });
    const user = userEvent.setup();

    render(
      <DropdownMenu trigger={<span>Picker</span>}>
        <DropdownMenu.Item label="Item 1" onSelect={vi.fn()} />
      </DropdownMenu>,
    );

    await user.click(screen.getByText("Picker"));
    const menu = screen.getByRole("menu");
    expect(menu.className).toContain("overflow-y-auto");
    expect(menu.style.maxHeight).not.toBe("");
  });

  it("maps deprecated topDialogOnMobile to dialog variant for backward compatibility", async () => {
    mockViewport({ mobile: true, touch: true });
    const user = userEvent.setup();

    render(
      <DropdownMenu topDialogOnMobile trigger={<span>Legacy</span>}>
        <DropdownMenu.Item label="Item 1" onSelect={vi.fn()} />
      </DropdownMenu>,
    );

    await user.click(screen.getByText("Legacy"));
    expect(screen.getByRole("menu")).toHaveAttribute(
      "data-mobile-popup-variant",
      "dialog",
    );
  });
});
