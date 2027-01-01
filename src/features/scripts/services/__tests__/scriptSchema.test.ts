import { describe, it, expect } from "vitest";
import {
  applyImportStrategy,
  buildDefaultInputValues,
  formatExportFilename,
  parseImportBundle,
  parseRawScriptJson,
  serializeExportBundle,
  toRawScriptJson,
  validateUserScript,
} from "../scriptSchema";
import type { ScriptFolder, UserScript } from "../../types/script.types";

const sampleFolder: ScriptFolder = {
  id: "fld_1",
  name: "Formatting",
  order: 0,
  createdAt: 100,
  updatedAt: 100,
};

const sampleScript: UserScript = {
  schemaVersion: 2,
  id: "sc_1",
  name: "Trim Lines",
  description: "Trims whitespace",
  folderId: "fld_1",
  order: 0,
  target: "tab",
  permissions: { network: false },
  inputs: [
    { name: "prefix", label: "Prefix", type: "string", defaultValue: "> " },
  ],
  code: "async function run(inputs, context) { return context.utils.trimLines(context.targetText); }",
  createdAt: 100,
  updatedAt: 100,
};

describe("scriptSchema", () => {
  it("validates script fields, input identifiers, and dropdown options", () => {
    expect(validateUserScript(sampleScript)).toEqual({
      valid: true,
      errors: [],
    });

    const invalid = validateUserScript({
      name: "",
      code: "",
      inputs: [
        { name: "123bad", label: "Bad", type: "string" },
        { name: "mode", label: "Mode", type: "dropdown", options: [] },
        { name: "mode", label: "Dup", type: "string" },
      ],
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThanOrEqual(4);
  });

  it("serializes and parses v2 bundles including network permission detection", () => {
    const netScript: UserScript = {
      ...sampleScript,
      id: "sc_net",
      name: "API Fetch",
      folderId: null,
      order: 1,
      permissions: { network: true },
    };
    const json = serializeExportBundle([sampleScript, netScript], [sampleFolder]);
    const parsed = parseImportBundle(json);

    expect(parsed.isLegacy).toBe(false);
    expect(parsed.folders).toHaveLength(1);
    expect(parsed.scripts).toHaveLength(2);
    expect(parsed.networkScripts.map((s) => s.id)).toEqual(["sc_net"]);
    expect(formatExportFilename()).toMatch(/^scripta_scripts_\d{4}-\d{2}-\d{2}\.json$/);
  });

  it("parses legacy v1 bundles and single scripts cleanly", () => {
    const legacyBundle = JSON.stringify({
      version: "1.0.0",
      exportedAt: 100,
      functions: [],
      scripts: [
        {
          id: "old_1",
          name: "Old Script",
          description: "From v1",
          group: "Legacy Group",
          inputs: [],
          code: "async function run() { return 'ok'; }",
          createdAt: 1,
          updatedAt: 1,
        },
      ],
    });

    const parsed = parseImportBundle(legacyBundle);
    expect(parsed.isLegacy).toBe(true);
    expect(parsed.folders[0].name).toBe("Legacy Group");
    expect(parsed.scripts[0].schemaVersion).toBe(2);
    expect(parsed.scripts[0].folderId).toBe(parsed.folders[0].id);
  });

  it("applies skip, duplicate, and overwrite import conflict strategies", () => {
    const incoming: UserScript[] = [
      { ...sampleScript, name: "Updated Trim" },
      { ...sampleScript, id: "sc_new", name: "Brand New" },
    ];

    const skipped = applyImportStrategy(incoming, [sampleScript], "skip");
    expect(skipped.skippedCount).toBe(1);
    expect(skipped.toSave.map((s) => s.id)).toEqual(["sc_new"]);

    const duped = applyImportStrategy(
      incoming,
      [sampleScript],
      "duplicate",
      () => "sc_copy",
    );
    expect(duped.toSave.map((s) => s.id)).toEqual(["sc_copy", "sc_new"]);
    expect(duped.toSave[0].name).toBe("Updated Trim (Copy)");

    const overwritten = applyImportStrategy(incoming, [sampleScript], "overwrite");
    expect(overwritten.replacedCount).toBe(1);
    expect(overwritten.toSave[0].name).toBe("Updated Trim");
  });

  it("round-trips raw script JSON for editor inspector and builds default inputs", () => {
    const raw = toRawScriptJson({
      name: "Demo",
      description: "Test",
      target: "selection",
      permissions: { network: true },
      inputs: sampleScript.inputs,
      code: sampleScript.code,
    });
    const parsed = parseRawScriptJson(raw);
    expect(parsed.name).toBe("Demo");
    expect(parsed.target).toBe("selection");
    expect(parsed.permissions?.network).toBe(true);

    expect(
      buildDefaultInputValues(
        [
          { name: "t", label: "Tab", type: "tab" },
          { name: "n", label: "Num", type: "int", defaultValue: 5 },
          { name: "b", label: "Bool", type: "boolean", defaultValue: true },
          { name: "d", label: "Drop", type: "dropdown", options: ["A", "B"] },
        ],
        "tab-active",
      ),
    ).toEqual({ t: "tab-active", n: 5, b: true, d: "A" });
  });
});
