import { describe, it, expect } from "vitest";
import { BUILTIN_TEMPLATES_V2 } from "../builtinTemplatesV2";
import { validateUserScript } from "../../services/scriptSchema";

describe("BUILTIN_TEMPLATES_V2", () => {
  it("contains 36 valid templates with unique IDs, sampleTest, and parseable JS code", () => {
    expect(BUILTIN_TEMPLATES_V2).toHaveLength(36);
    const ids = new Set<string>();
    const AsyncFunction = Object.getPrototypeOf(async function () {})
      .constructor as new (...args: string[]) => unknown;

    for (const { template, category } of BUILTIN_TEMPLATES_V2) {
      expect(category.trim().length).toBeGreaterThan(0);
      expect(ids.has(template.id)).toBe(false);
      ids.add(template.id);
      expect(template.sampleTest).toBeDefined();

      const validation = validateUserScript(template);
      expect(
        validation.valid,
        `Template "${template.name}" failed validation: ${validation.errors.join(", ")}`,
      ).toBe(true);

      // Ensure template source parses cleanly inside AsyncFunction wrapper
      expect(() => {
        // eslint-disable-next-line no-new
        new AsyncFunction("inputs", "context", `"use strict";\n${template.code}`);
      }).not.toThrow();
    }
  });
});
