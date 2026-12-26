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

  it("renders rows, filters by searchQuery, and sorts on column header click", async () => {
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

    // Filter with searchQuery
    rerender(
      <DataTable
        tabId="dt-1"
        columns={columns}
        rows={rows}
        searchQuery="bob"
      />,
    );
    expect(screen.getByText("Bob")).toBeInTheDocument();
    expect(screen.queryByText("Alice")).toBeNull();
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
});
