import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Plus } from "lucide-react";
import { SplitButton } from "../SplitButton";
import { DropdownMenu } from "../DropdownMenu";

describe("SplitButton", () => {
  it("triggers primary click and opens dropdown menu independently", async () => {
    const user = userEvent.setup();
    const onPrimary = vi.fn();
    const onOption = vi.fn();

    render(
      <SplitButton
        label="Add"
        icon={<Plus className="w-3 h-3" />}
        onClick={onPrimary}
        menuAriaLabel="Add options"
      >
        <DropdownMenu.Item label="Add as Standalone" onSelect={onOption} />
      </SplitButton>,
    );

    await user.click(screen.getByRole("button", { name: "Add" }));
    expect(onPrimary).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menuitem")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Add options" }));
    await user.click(
      screen.getByRole("menuitem", { name: "Add as Standalone" }),
    );
    expect(onOption).toHaveBeenCalledTimes(1);
    expect(onPrimary).toHaveBeenCalledTimes(1);
  });

  it("disables both halves when disabled is true", async () => {
    const user = userEvent.setup();
    const onPrimary = vi.fn();

    render(
      <SplitButton label="Add" onClick={onPrimary} disabled>
        <DropdownMenu.Item label="Option" onSelect={vi.fn()} />
      </SplitButton>,
    );

    const btn = screen.getByRole("button", { name: "Add" });
    expect(btn).toBeDisabled();
    await user.click(btn);
    expect(onPrimary).not.toHaveBeenCalled();
    expect(screen.queryByRole("menuitem")).toBeNull();
  });
});
