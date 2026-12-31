import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DropdownMenu } from "../DropdownMenu";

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
