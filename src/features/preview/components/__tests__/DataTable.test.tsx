import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DataTable } from "../DataTable";
import { usePreviewSessionStore } from "../../store/previewSessionStore";

const columns = ["name", "score"];
const rows = [
  { name: "Charlie", score: 20 },
  { name: "Alice", score: 95 },
  { name: "Bob", score: 50 },
];

describe("DataTable", () => {
  beforeEach(() => {
    usePreviewSessionStore.setState({ sessions: {} });
  });

  it("renders rows, filters by searchQuery with highlight, and sorts on column header click", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <DataTable tabId="dt-1" columns={columns} rows={rows} />,
    );

    expect(screen.getByText("Charlie")).toBeInTheDocument();
    expect(screen.getByText("Alice")).toBeInTheDocument();
    expect(screen.getByText("Bob")).toBeInTheDocument();

    // Sort ascending by name
    await user.click(screen.getByTitle("Sort by name"));
    const bodyRows = screen.getAllByRole("row").slice(1);
    expect(bodyRows[0]).toHaveTextContent("Alice");
    expect(bodyRows[1]).toHaveTextContent("Bob");
    expect(bodyRows[2]).toHaveTextContent("Charlie");

    // Filter with searchQuery and verify <mark> highlight
    rerender(
      <DataTable
        tabId="dt-1"
        columns={columns}
        rows={rows}
        searchQuery="bob"
      />,
    );
    const match = screen.getByText("Bob");
    expect(match.tagName).toBe("MARK");
    expect(screen.queryByText("Alice")).toBeNull();
    expect(screen.getByText(/Showing/i)).toHaveTextContent(
      "Showing 1 of 3 rows • 2 columns",
    );
    expect(screen.getByText("score").closest("th")).toHaveClass("text-right");
  });

  it("supports inline cell editing when not read-only", async () => {
    const user = userEvent.setup();
    const onUpdateCell = vi.fn();

    render(
      <DataTable
        tabId="dt-edit"
        columns={columns}
        rows={rows}
        onUpdateCell={onUpdateCell}
      />,
    );

    await user.dblClick(screen.getByText("Alice"));
    const input = screen.getByDisplayValue("Alice");
    await user.clear(input);
    await user.type(input, "Alicia{Enter}");

    expect(onUpdateCell).toHaveBeenCalledWith(1, "name", "Alicia");
  });

  it("disables inline editing when isReadOnly is true", async () => {
    const user = userEvent.setup();
    const onUpdateCell = vi.fn();

    render(
      <DataTable
        tabId="dt-ro"
        columns={columns}
        rows={rows}
        onUpdateCell={onUpdateCell}
        isReadOnly
      />,
    );

    await user.dblClick(screen.getByText("Alice"));
    expect(screen.queryByDisplayValue("Alice")).toBeNull();
    expect(onUpdateCell).not.toHaveBeenCalled();
  });

  it("applies semantic highlighting for string values when inferCellTypes is enabled", () => {
    render(
      <DataTable
        tabId="dt-infer"
        columns={["id", "score", "active", "note"]}
        rows={[{ id: "007", score: "91.0", active: "true", note: "N/A" }]}
        inferCellTypes
      />,
    );

    expect(screen.getByText("91.0")).toHaveClass("tabular-nums");
    expect(screen.getByText("true")).toHaveClass("font-semibold");
    expect(screen.getByText("N/A")).toHaveClass("italic");
    expect(screen.getByText("007")).not.toHaveClass("tabular-nums");
  });

  it("preserves stored currentPage across unmount/remount when searchQuery is unchanged", () => {
    const manyRows = Array.from({ length: 60 }, (_, idx) => ({
      name: `Row ${idx + 1}`,
      score: idx,
    }));

    usePreviewSessionStore.getState().updateSession("dt-page", {
      filterQuery: "Row",
      currentPage: 2,
      pageSize: 25,
    });

    const { unmount } = render(
      <DataTable
        tabId="dt-page"
        columns={columns}
        rows={manyRows}
        searchQuery="Row"
      />,
    );

    expect(screen.getByText("Page 2 of 3")).toBeInTheDocument();
    unmount();

    render(
      <DataTable
        tabId="dt-page"
        columns={columns}
        rows={manyRows}
        searchQuery="Row"
      />,
    );
    expect(screen.getByText("Page 2 of 3")).toBeInTheDocument();
  });

  it("toggles the row number (#) column from the footer and persists per tab", async () => {
    const user = userEvent.setup();
    render(<DataTable tabId="dt-nums" columns={columns} rows={rows} />);

    expect(screen.getByRole("columnheader", { name: "#" })).toBeInTheDocument();
    const toggleBtn = screen.getByRole("button", { name: /Row #/i });
    expect(toggleBtn).toHaveAttribute("aria-pressed", "true");

    await user.click(toggleBtn);
    expect(screen.queryByRole("columnheader", { name: "#" })).toBeNull();
    expect(toggleBtn).toHaveAttribute("aria-pressed", "false");
    expect(
      usePreviewSessionStore.getState().sessions["dt-nums"]?.showRowNumbers,
    ).toBe(false);

    await user.click(toggleBtn);
    expect(screen.getByRole("columnheader", { name: "#" })).toBeInTheDocument();
  });

  it("inherits defaultShowRowNumbers and defaultPageSize until overridden per tab", async () => {
    const user = userEvent.setup();
    const manyRows = Array.from({ length: 60 }, (_, idx) => ({
      name: `Row ${idx + 1}`,
      score: idx,
    }));

    const { rerender } = render(
      <DataTable
        tabId="dt-defaults"
        columns={columns}
        rows={manyRows}
        defaultShowRowNumbers={false}
        defaultPageSize={25}
      />,
    );

    expect(screen.queryByRole("columnheader", { name: "#" })).toBeNull();
    expect(screen.getByText("Page 1 of 3")).toBeInTheDocument();

    // Changing global defaults adapts immediately while no per-tab override exists
    rerender(
      <DataTable
        tabId="dt-defaults"
        columns={columns}
        rows={manyRows}
        defaultShowRowNumbers={true}
        defaultPageSize={50}
      />,
    );

    expect(screen.getByRole("columnheader", { name: "#" })).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();

    // Manual footer override persists even when global defaults change again
    await user.click(screen.getByRole("button", { name: /Row #/i }));
    rerender(
      <DataTable
        tabId="dt-defaults"
        columns={columns}
        rows={manyRows}
        defaultShowRowNumbers={true}
        defaultPageSize={25}
      />,
    );

    expect(screen.queryByRole("columnheader", { name: "#" })).toBeNull();
    expect(screen.getByText("Page 1 of 3")).toBeInTheDocument();
  });

  it("toggles hybrid boolean checkboxes while preserving original casing", async () => {
    const user = userEvent.setup();
    const onUpdateCell = vi.fn();

    render(
      <DataTable
        tabId="dt-bool"
        columns={["flag_lower", "flag_upper", "flag_title"]}
        rows={[
          { flag_lower: "true", flag_upper: "TRUE", flag_title: "False" },
        ]}
        inferCellTypes
        onUpdateCell={onUpdateCell}
      />,
    );

    const checkboxes = screen.getAllByRole("checkbox");
    expect(checkboxes).toHaveLength(3);
    expect(checkboxes[0]).toHaveAttribute("aria-checked", "true");
    expect(checkboxes[1]).toHaveAttribute("aria-checked", "true");
    expect(checkboxes[2]).toHaveAttribute("aria-checked", "false");

    await user.click(checkboxes[0]);
    await user.click(checkboxes[1]);
    await user.click(checkboxes[2]);

    expect(onUpdateCell).toHaveBeenNthCalledWith(1, 0, "flag_lower", "false");
    expect(onUpdateCell).toHaveBeenNthCalledWith(2, 0, "flag_upper", "FALSE");
    expect(onUpdateCell).toHaveBeenNthCalledWith(3, 0, "flag_title", "True");
  });

  it("renders read-only hybrid boolean badges without checkbox interactivity", () => {
    render(
      <DataTable
        tabId="dt-bool-ro"
        columns={["active"]}
        rows={[{ active: "true" }]}
        inferCellTypes
        isReadOnly
        onUpdateCell={vi.fn()}
      />,
    );

    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.getByText("true")).toBeInTheDocument();
  });
});
