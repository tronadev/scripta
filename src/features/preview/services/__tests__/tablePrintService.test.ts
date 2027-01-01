import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { filterAndSortTableRows } from "../tableDataOps";
import {
  JSON_PRINT_CONFIRM_BYTES_THRESHOLD,
  TABLE_PRINT_CONFIRM_ROW_THRESHOLD,
  printJsonDocument,
  printTabularData,
} from "../tablePrintService";
import { dialog } from "../../../../shared/dialog/dialogStore";

describe("filterAndSortTableRows", () => {
  const rows = [
    { id: 10, name: "Charlie", score: 80 },
    { id: 2, name: "Alice", score: null },
    { id: 1, name: "Bob", score: 95 },
  ];
  const columns = ["id", "name", "score"];

  it("filters case-insensitively and preserves originalIndex", () => {
    const result = filterAndSortTableRows(rows, columns, "bob", {
      column: null,
      direction: null,
    });
    expect(result).toHaveLength(1);
    expect(result[0].originalIndex).toBe(2);
  });

  it("sorts numbers numerically and places empty values last", () => {
    const asc = filterAndSortTableRows(rows, columns, "", {
      column: "score",
      direction: "asc",
    });
    expect(asc.map((r) => r.row.name)).toEqual(["Charlie", "Bob", "Alice"]);

    const desc = filterAndSortTableRows(rows, columns, "", {
      column: "id",
      direction: "desc",
    });
    expect(desc.map((r) => r.row.id)).toEqual([10, 2, 1]);
  });
});

describe("tablePrintService", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    document.head
      .querySelectorAll('style[data-scripta-print-style="true"]')
      .forEach((el) => el.remove());
  });

  afterEach(() => {
    window.dispatchEvent(new Event("afterprint"));
    vi.restoreAllMocks();
  });

  it("prints all rows beyond pagination limits and escapes HTML safely", async () => {
    vi.spyOn(window, "print").mockImplementation(() => {});
    const rows = Array.from({ length: 120 }, (_, i) => ({
      id: i + 1,
      name: i === 0 ? '<img src=x onerror="alert(1)">' : `Item ${i + 1}`,
      active: i % 2 === 0,
    }));

    const printed = await printTabularData({
      title: "users.csv",
      subtitle: "CSV",
      columns: ["id", "name", "active"],
      rows,
      showRowNumbers: true,
      inferCellTypes: true,
    });

    expect(printed).toBe(true);
    const sandbox = document.body.querySelector(
      '[data-scripta-print-root="true"]',
    );
    expect(sandbox).not.toBeNull();
    expect(sandbox?.querySelectorAll("tbody tr")).toHaveLength(120);
    expect(sandbox?.querySelector("thead")).not.toBeNull();
    expect(sandbox?.querySelector("img")).toBeNull();
    expect(sandbox?.textContent).toContain('<img src=x onerror="alert(1)">');
    expect(document.title).toBe("users.csv");
  });

  it("prompts for confirmation when printing tables above row threshold and cancels when declined", async () => {
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});
    const confirmSpy = vi.spyOn(dialog, "confirm").mockResolvedValue(false as never);

    const rows = Array.from(
      { length: TABLE_PRINT_CONFIRM_ROW_THRESHOLD + 5 },
      (_, i) => ({ id: i }),
    );

    const printed = await printTabularData({
      title: "huge.csv",
      columns: ["id"],
      rows,
    });

    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(printSpy).not.toHaveBeenCalled();
    expect(printed).toBe(false);
  });

  it("prints full formatted JSON with light-mode syntax colors safely", async () => {
    vi.spyOn(window, "print").mockImplementation(() => {});

    const printed = await printJsonDocument({
      title: "config.json",
      data: {
        name: "Scripta",
        enabled: true,
        count: 42,
        empty: null,
        xss: "<script>alert(1)</script>",
      },
      indent: 2,
      jsonTheme: "onedark",
      sortKeysView: true,
    });

    expect(printed).toBe(true);
    const sandbox = document.body.querySelector(
      '[data-scripta-print-root="true"]',
    );
    expect(sandbox).not.toBeNull();
    expect(sandbox?.querySelector("script")).toBeNull();
    expect(sandbox?.textContent).toContain("<script>alert(1)</script>");
    expect(sandbox?.textContent).toContain("Keys sorted A–Z");

    const pre = sandbox?.querySelector("pre.scripta-print-json-pre");
    expect(pre).not.toBeNull();
    // One Dark light key color (#c23b45) used instead of dark mode color (#e06c75)
    expect(pre?.innerHTML).toContain("rgb(194, 59, 69)");
    expect(pre?.innerHTML).not.toContain("rgb(224, 108, 117)");
  });

  it("prompts for confirmation when formatted JSON exceeds byte threshold", async () => {
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});
    const confirmSpy = vi.spyOn(dialog, "confirm").mockResolvedValue(false as never);

    const bigPayload = { text: "a".repeat(JSON_PRINT_CONFIRM_BYTES_THRESHOLD + 100) };

    const printed = await printJsonDocument({
      title: "big.json",
      data: bigPayload,
      indent: 2,
      jsonTheme: "default",
    });

    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(printSpy).not.toHaveBeenCalled();
    expect(printed).toBe(false);
  });
});
