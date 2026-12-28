import { describe, expect, it } from "vitest";
import { inferScriptSymbols } from "../typeInference";
import type { ScriptInputDef } from "../../types/script.types";

describe("typeInference", () => {
  it("infers types for UUID generator script variables (crypto, Math, Array, String)", () => {
    const inputs: ScriptInputDef[] = [
      { name: "count", label: "Count", type: "int", defaultValue: 10 },
      { name: "uppercase", label: "Uppercase", type: "boolean", defaultValue: false },
    ];
    const code = `
async function run(inputs, context) {
  const count = Math.max(1, Math.min(500, Number(inputs.count) || 10));
  const items = [];
  for (let i = 0; i < count; i++) {
    const id = crypto.randomUUID();
    items.push(inputs.uppercase ? id.toUpperCase() : id);
  }
  const joined = items.join("\\n");
  const raw = context.targetText;
  const lines = raw.split("\\n");
  const flag = inputs.uppercase;
  const meta = { title: "UUIDs", total: count };
}
`;
    const symbols = inferScriptSymbols(code, inputs);
    expect(symbols.get("count")?.kind).toBe("number");
    expect(symbols.get("items")?.kind).toBe("array");
    expect(symbols.get("id")?.kind).toBe("string");
    expect(symbols.get("joined")?.kind).toBe("string");
    expect(symbols.get("raw")?.kind).toBe("string");
    expect(symbols.get("lines")?.kind).toBe("array");
    expect(symbols.get("flag")?.kind).toBe("boolean");
    expect(symbols.get("meta")?.kind).toBe("object");
    expect(symbols.get("meta")?.objectKeys).toEqual(["title", "total"]);
  });

  it("supports JSDoc @type annotations (multiline and inline)", () => {
    const code = `
/** @type {Date} */
const createdAt = parseSomething();
/** @type {string[]} */ const tags = getTags();
/** @type {Map<string, number>} */
const lookup = buildMap();
`;
    const symbols = inferScriptSymbols(code, []);
    expect(symbols.get("createdAt")?.kind).toBe("date");
    expect(symbols.get("tags")?.kind).toBe("array");
    expect(symbols.get("lookup")?.kind).toBe("map");
  });
});
