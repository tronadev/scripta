import { describe, it, expect, vi } from "vitest";
import { stripTypeScriptAnnotations } from "../stripTypeScript";
import { SAMPLE_DOCUMENTS } from "../../data/sampleDocuments";

describe("stripTypeScriptAnnotations", () => {
  it("strips interfaces, type aliases, parameter/return types, and assertions", () => {
    const ts = `
export interface User {
  id: string;
  name: string;
}
type Id = string;
function greet(name: string): string {
  return name as string;
}
`;
    const js = stripTypeScriptAnnotations(ts);
    expect(js).not.toContain("interface User");
    expect(js).not.toContain("type Id");
    expect(js).not.toContain(": string");
    expect(js).not.toContain("as string");
    expect(js).toContain("function greet(name)");
  });

  it("strips export, nested call generics, and preserves object literals so sample.ts executes cleanly", () => {
    const js = stripTypeScriptAnnotations(SAMPLE_DOCUMENTS.typescript.content);
    expect(js).not.toMatch(/^\s*export\s+/m);
    expect(js).not.toContain("interface TaskItem");
    expect(js).not.toContain("type Priority");
    expect(js).not.toContain("type TaskSummary");
    expect(js).toContain('priority: "high"');

    const log = vi.fn();
    const table = vi.fn();
    const info = vi.fn();
    const assert = vi.fn();
    const runner = new Function("console", js);
    runner({ log, table, info, assert });

    expect(table).toHaveBeenCalledWith([
      { id: "1", title: "Review PR #42", priority: "high" },
      { id: "2", title: "Update docs", priority: "low" },
      { id: "3", title: "Refactor parser", priority: "medium" },
      { id: "4", title: "Add regression tests", priority: "high" },
    ]);
    expect(log).toHaveBeenCalledWith("Titles:", [
      "Review PR #42",
      "Update docs",
      "Refactor parser",
      "Add regression tests",
    ]);
    expect(info).toHaveBeenCalledWith("Completed count:", 1);
    expect(assert).toHaveBeenCalledWith(true, "Expected at least one task");
  });
});
