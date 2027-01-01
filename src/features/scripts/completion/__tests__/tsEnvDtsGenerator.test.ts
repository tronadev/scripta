import { describe, expect, it } from "vitest";
import { ES2022_SHIM_DTS, generateScriptaEnvDts } from "../tsEnvDtsGenerator";
import { STDLIB_ENTRIES } from "../../stdlib/metadata";

describe("tsEnvDtsGenerator", () => {
  it("generates declarations for all 40 stdlib helpers and typed script inputs", () => {
    const dts = generateScriptaEnvDts([
      { name: "count", label: "Count", type: "int" },
      { name: "uppercase", label: "Uppercase", type: "boolean" },
      {
        name: "mode",
        label: "Mode",
        type: "dropdown",
        options: ["Encode", "Decode"],
      },
      { name: "bad name", label: "Ignored", type: "string" },
    ]);

    for (const entry of STDLIB_ENTRIES) {
      expect(dts).toContain(`${entry.name}(`);
    }

    expect(dts).toContain("count: number;");
    expect(dts).toContain("uppercase: boolean;");
    expect(dts).toContain('mode: "Encode" | "Decode";');
    expect(dts).not.toContain("bad name");
    expect(dts).toContain("declare const context: ScriptContext;");
    expect(dts).toContain("declare const inputs: ScriptInputs;");
  });

  it("includes ES2022 and Web Crypto randomUUID shim declarations", () => {
    expect(ES2022_SHIM_DTS).toContain("randomUUID(): string;");
    expect(ES2022_SHIM_DTS).toContain("interface Promise<T>");
    expect(ES2022_SHIM_DTS).toContain("replaceAll(");
    expect(ES2022_SHIM_DTS).toContain("includes(");
  });
});
