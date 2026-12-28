import { describe, it, expect } from "vitest";
import { migrateLegacyScriptsToV2 } from "../scriptMigration";
import type {
  LegacyScriptFunction,
  LegacyScriptMetadata,
} from "../../types/legacy.types";

describe("migrateLegacyScriptsToV2", () => {
  it("normalizes legacy groups into folders, assigns order, and defaults network off", () => {
    const legacyScripts: LegacyScriptMetadata[] = [
      {
        id: "s1",
        name: "Formatter",
        description: "Formats text",
        group: "Text Tools",
        target: "tab",
        inputs: [],
        usedFunctionIds: ["fn_trim_lines"],
        code: "async function run(inputs, context) { return context.functions.trimLines(' hi '); }",
        createdAt: 100,
        updatedAt: 200,
      },
      {
        id: "s2",
        name: "Case Switch",
        description: "Changes case",
        group: "text tools",
        target: "selection",
        inputs: [],
        code: "async function run() {}",
        createdAt: 100,
        updatedAt: 200,
      },
      {
        id: "s3",
        name: "Standalone",
        description: "No group",
        inputs: [],
        code: "async function run() {}",
        createdAt: 100,
        updatedAt: 200,
      },
    ];

    const res = migrateLegacyScriptsToV2(legacyScripts, [], [], 999);

    expect(res.didMigrate).toBe(true);
    expect(res.migratedScriptCount).toBe(3);
    expect(res.createdFolderCount).toBe(1);
    expect(res.folders).toHaveLength(1);
    expect(res.folders[0].name).toBe("Text Tools");

    expect(res.scripts[0].order).toBe(0);
    expect(res.scripts[0].folderId).toBe(res.folders[0].id);
    expect(res.scripts[0].permissions).toEqual({ network: false });
    // Built-in functions should NOT be inlined because context.functions aliases context.utils
    expect(res.scripts[0].code).not.toContain("Migrated Legacy Helper Functions");

    expect(res.scripts[1].order).toBe(1);
    expect(res.scripts[1].folderId).toBe(res.folders[0].id);
    expect(res.scripts[1].target).toBe("selection");

    expect(res.scripts[2].order).toBe(2);
    expect(res.scripts[2].folderId).toBeNull();
  });

  it("inlines custom functions from standalone store and embedded functions", () => {
    const legacyFns: LegacyScriptFunction[] = [
      {
        id: "fn_custom_shout",
        name: "shout",
        description: "Adds bangs",
        params: ["str"],
        code: "return str.toUpperCase() + '!!!';",
        isBuiltin: false,
        createdAt: 1,
        updatedAt: 1,
      },
    ];

    const legacyScript: LegacyScriptMetadata = {
      id: "s_custom",
      name: "Shout Script",
      description: "",
      inputs: [],
      usedFunctionIds: ["fn_custom_shout"],
      functions: [
        {
          id: "fn_embedded_wrap",
          name: "wrap",
          params: ["s"],
          code: "return '[' + s + ']';",
          source: "custom",
        },
      ],
      code: "async function run(inputs, context) { return await context.functions.wrap(await context.functions.shout('hi')); }",
      createdAt: 10,
      updatedAt: 10,
    };

    const res = migrateLegacyScriptsToV2([legacyScript], legacyFns, [], 100);
    const code = res.scripts[0].code;

    expect(code).toContain("// --- Migrated Legacy Helper Functions ---");
    expect(code).toContain("async function wrap(s)");
    expect(code).toContain("async function shout(str)");
    expect(code).toContain('context.functions["wrap"] = wrap;');
    expect(code).toContain('context.functions["shout"] = shout;');

    // Re-running migration on already migrated v2 scripts is idempotent
    const secondRun = migrateLegacyScriptsToV2(res.scripts, legacyFns, res.folders, 200);
    expect(secondRun.didMigrate).toBe(false);
    expect(secondRun.scripts[0].code).toBe(code);
  });
});
