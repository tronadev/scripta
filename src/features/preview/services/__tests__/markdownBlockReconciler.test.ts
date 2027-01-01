import { describe, it, expect } from "vitest";
import {
  createBlockIdGenerator,
  reconcileBlockKeys,
  type ReconcilableBlock,
} from "../markdownBlockReconciler";

function blk(kind: string, fingerprint: string, id = ""): ReconcilableBlock {
  return { kind, fingerprint, id };
}

describe("markdownBlockReconciler", () => {
  it("preserves exact block IDs when new blocks are inserted or removed above", () => {
    const nextId = createBlockIdGenerator("b");
    const initial = reconcileBlockKeys(
      [],
      [blk("html", "intro"), blk("mermaid", "graph"), blk("file-tree", "src")],
      nextId,
    );
    expect(initial.map((b) => b.id)).toEqual(["b-1", "b-2", "b-3"]);

    // Insert a new paragraph at the top -> existing Mermaid & File Tree keep their IDs
    const afterInsert = reconcileBlockKeys(
      initial,
      [
        blk("html", "banner"),
        blk("html", "intro"),
        blk("mermaid", "graph"),
        blk("file-tree", "src"),
      ],
      nextId,
    );
    expect(afterInsert.map((b) => b.id)).toEqual(["b-4", "b-1", "b-2", "b-3"]);

    // Delete "intro" -> Mermaid & File Tree still keep their IDs
    const afterDelete = reconcileBlockKeys(
      afterInsert,
      [blk("html", "banner"), blk("mermaid", "graph"), blk("file-tree", "src")],
      nextId,
    );
    expect(afterDelete.map((b) => b.id)).toEqual(["b-4", "b-2", "b-3"]);
  });

  it("reuses the previous ID for same-index, same-kind in-place edits", () => {
    const nextId = createBlockIdGenerator("b");
    const initial = reconcileBlockKeys(
      [],
      [blk("html", "title"), blk("file-tree", "v1"), blk("html", "footer")],
      nextId,
    );

    const edited = reconcileBlockKeys(
      initial,
      [blk("html", "title"), blk("file-tree", "v2"), blk("html", "footer")],
      nextId,
    );

    // Middle File Tree keeps `b-2` while being edited in place!
    expect(edited.map((b) => b.id)).toEqual(["b-1", "b-2", "b-3"]);
  });

  it("handles duplicate fingerprints deterministically with distinct IDs", () => {
    const nextId = createBlockIdGenerator("b");
    const initial = reconcileBlockKeys(
      [],
      [blk("code", "dup"), blk("code", "dup")],
      nextId,
    );
    expect(initial.map((b) => b.id)).toEqual(["b-1", "b-2"]);

    const next = reconcileBlockKeys(
      initial,
      [blk("code", "dup"), blk("code", "dup"), blk("code", "dup")],
      nextId,
    );
    expect(next.map((b) => b.id)).toEqual(["b-1", "b-2", "b-3"]);
  });
});
