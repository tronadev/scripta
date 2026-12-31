import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { JsonPreviewActions } from "../JsonPreviewActions";

function createProps(
  overrides: Partial<React.ComponentProps<typeof JsonPreviewActions>> = {},
): React.ComponentProps<typeof JsonPreviewActions> {
  return {
    viewMode: "tree",
    isTableCompatible: true,
    candidates: [
      {
        id: "languages",
        title: "languages",
        columns: ["id"],
        rows: [{ id: "md" }, { id: "ts" }],
        totalRows: 2,
      },
      {
        id: "shortcuts",
        title: "shortcuts",
        columns: ["key"],
        rows: [{ key: "Ctrl+S" }],
        totalRows: 1,
      },
    ],
    activeCandidateIndex: 0,
    searchQuery: "",
    fileBaseName: "sample",
    isReadOnly: false,
    jsonTheme: "default",
    showArrayIndices: true,
    showItemCounts: true,
    sortKeysView: false,
    onChangeViewMode: vi.fn(),
    onSelectCandidate: vi.fn(),
    onSearchQueryChange: vi.fn(),
    onExpandAll: vi.fn(),
    onCollapseAll: vi.fn(),
    onCopyPrettyJson: vi.fn().mockResolvedValue(true),
    onCopyMinifiedJson: vi.fn().mockResolvedValue(true),
    onChangeTheme: vi.fn(),
    onToggleArrayIndices: vi.fn(),
    onToggleItemCounts: vi.fn(),
    onToggleSortKeysView: vi.fn(),
    onFormatJson: vi.fn(),
    onMinifyJson: vi.fn(),
    onSortJsonKeys: vi.fn(),
    ...overrides,
  };
}

describe("JsonPreviewActions", () => {
  it("renders compact icon-only tree header controls and opens unified Options menu", async () => {
    const user = userEvent.setup();
    const props = createProps();
    render(<JsonPreviewActions {...props} />);

    // No verbose text labels on header
    expect(screen.queryByText("Expand All")).toBeNull();
    expect(screen.queryByText("Collapse All")).toBeNull();
    expect(screen.queryByText("Copy JSON")).toBeNull();
    expect(screen.getByRole("button", { name: "Expand All" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Collapse All" })).toBeInTheDocument();

    // Open Options dropdown
    await user.click(screen.getByRole("button", { name: "JSON Options" }));
    expect(screen.getByText("Copy & Export")).toBeInTheDocument();
    expect(screen.getByText("Syntax Theme")).toBeInTheDocument();
    expect(screen.getByText("Tree Display")).toBeInTheDocument();
    expect(screen.getByText("Format JSON")).toBeInTheDocument();

    await user.click(screen.getByText("Format JSON"));
    expect(props.onFormatJson).toHaveBeenCalledTimes(1);
  });

  it("shows Dataset submenu inside Options in table mode without native select", async () => {
    const user = userEvent.setup();
    const props = createProps({ viewMode: "table" });
    render(<JsonPreviewActions {...props} />);

    // No native <select> cluttering the header
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.getByLabelText("Filter table rows")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "JSON Options" }));
    await user.hover(screen.getByText(/Dataset/i));
    await user.click(screen.getByText("shortcuts (1)"));
    expect(props.onSelectCandidate).toHaveBeenCalledWith(1);
  });

  it("disables transform actions when tab is read-only", async () => {
    const user = userEvent.setup();
    render(<JsonPreviewActions {...createProps({ isReadOnly: true })} />);

    await user.click(screen.getByRole("button", { name: "JSON Options" }));
    expect(screen.getByRole("menuitem", { name: /Format JSON/i })).toBeDisabled();
    expect(screen.getByRole("menuitem", { name: /Minify JSON/i })).toBeDisabled();
    expect(screen.getByRole("menuitem", { name: /Sort Keys/i })).toBeDisabled();
  });
});
