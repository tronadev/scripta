import { describe, it, expect } from "vitest";
import {
  deleteCsvColumn,
  deleteCsvRow,
  getDelimiterLabel,
  moveCsvColumn,
  renameCsvColumn,
  updateCsvCell,
} from "../csvTableOps";

describe("csvTableOps", () => {
  it("maps delimiters to display labels", () => {
    expect(getDelimiterLabel(",")).toBe("CSV");
    expect(getDelimiterLabel("\t")).toBe("TSV");
    expect(getDelimiterLabel(";")).toBe("SSV");
    expect(getDelimiterLabel("|")).toBe("DSV");
  });

  it("updates a cell immutably", () => {
    const rows = [
      { id: "1", name: "Alice" },
      { id: "2", name: "Bob" },
    ];
    const next = updateCsvCell(rows, 1, "name", "Bao");
    expect(next[1].name).toBe("Bao");
    expect(rows[1].name).toBe("Bob");
  });

  it("renames a column and guards against blank/unchanged/duplicate names", () => {
    const columns = ["id", "name"];
    const rows = [{ id: "1", name: "Alice" }];

    expect(renameCsvColumn(columns, rows, "name", "  ").columns).toBe(columns);
    expect(renameCsvColumn(columns, rows, "name", "name").columns).toBe(
      columns,
    );
    expect(renameCsvColumn(columns, rows, "name", "id").columns).toBe(columns);

    const renamed = renameCsvColumn(columns, rows, "name", " full_name ");
    expect(renamed.columns).toEqual(["id", "full_name"]);
    expect(renamed.rows).toEqual([{ id: "1", full_name: "Alice" }]);
  });

  it("deletes rows and columns immutably", () => {
    const columns = ["id", "name", "role"];
    const rows = [
      { id: "1", name: "Alice", role: "Eng" },
      { id: "2", name: "Bob", role: "PM" },
    ];

    expect(deleteCsvRow(rows, 0)).toEqual([
      { id: "2", name: "Bob", role: "PM" },
    ]);

    const afterCol = deleteCsvColumn(columns, rows, "role");
    expect(afterCol.columns).toEqual(["id", "name"]);
    expect(afterCol.rows).toEqual([
      { id: "1", name: "Alice" },
      { id: "2", name: "Bob" },
    ]);
  });

  it("moves columns left and right within bounds", () => {
    const columns = ["a", "b", "c"];
    expect(moveCsvColumn(columns, "a", "left")).toBe(columns);
    expect(moveCsvColumn(columns, "c", "right")).toBe(columns);
    expect(moveCsvColumn(columns, "missing", "left")).toBe(columns);
    expect(moveCsvColumn(columns, "b", "left")).toEqual(["b", "a", "c"]);
    expect(moveCsvColumn(columns, "b", "right")).toEqual(["a", "c", "b"]);
  });
});
