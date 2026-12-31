import { describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import { json } from "@codemirror/lang-json";
import {
  findLineForJsonPath,
  formatJsonPath,
  getJsonPathAtPosition,
  parseJsonPath,
} from "../jsonPathUtils";

const SAMPLE_JSON = `{
  "name": "scripta",
  "languages": [
    {
      "id": "markdown",
      "meta": {
        "engine": "marked"
      }
    },
    {
      "id": "python",
      "meta": {
        "engine": "pyodide"
      }
    }
  ],
  "special-key": true
}`;

describe("jsonPathUtils", () => {
  it("formats and parses JSONPath expressions including special keys", () => {
    const path = formatJsonPath(["languages", 1, "meta", "engine"]);
    expect(path).toBe("$.languages[1].meta.engine");
    expect(parseJsonPath(path)).toEqual(["languages", 1, "meta", "engine"]);

    const special = formatJsonPath(["special-key", 0, "a.b"]);
    expect(special).toBe('$["special-key"][0]["a.b"]');
    expect(parseJsonPath(special)).toEqual(["special-key", 0, "a.b"]);
  });

  it("computes active JSONPath at caret position inside nested objects and arrays", () => {
    const state = EditorState.create({
      doc: SAMPLE_JSON,
      extensions: [json()],
    });

    const pyodidePos = SAMPLE_JSON.indexOf("pyodide");
    expect(getJsonPathAtPosition(state, pyodidePos)).toBe(
      "$.languages[1].meta.engine",
    );

    const specialPos = SAMPLE_JSON.indexOf("true");
    expect(getJsonPathAtPosition(state, specialPos)).toBe('$["special-key"]');
  });

  it("finds 1-based line numbers for JSONPath jump navigation", () => {
    expect(findLineForJsonPath(SAMPLE_JSON, "$.name")).toBe(2);
    expect(findLineForJsonPath(SAMPLE_JSON, "$.languages[0].id")).toBe(5);
    expect(findLineForJsonPath(SAMPLE_JSON, "$.languages[1].meta.engine")).toBe(
      13,
    );
    expect(findLineForJsonPath(SAMPLE_JSON, '$["special-key"]')).toBe(17);
    expect(findLineForJsonPath(SAMPLE_JSON, "$.missing")).toBeNull();
  });
});
