import { describe, it, expect } from "vitest";
import { SCRIPT_STDLIB, STDLIB_ENTRIES } from "../index";

describe("SCRIPT_STDLIB", () => {
  it("keeps metadata catalog in sync with exported functions", () => {
    const exportedNames = Object.keys(SCRIPT_STDLIB).sort();
    const metadataNames = STDLIB_ENTRIES.map((e) => e.name).sort();
    expect(metadataNames).toEqual(exportedNames);
    expect(exportedNames).toHaveLength(18);
  });

  it("handles text utilities accurately", () => {
    expect(SCRIPT_STDLIB.capitalize("hello world")).toBe("Hello World");
    expect(SCRIPT_STDLIB.slugify("Xin chào Scripta!")).toBe("xin-chao-scripta");
    expect(SCRIPT_STDLIB.slugify("Hướng dẫn dùng Scripta")).toBe(
      "huong-dan-dung-scripta",
    );
    expect(SCRIPT_STDLIB.sortLines("c\na\nb", false, true)).toBe("a\nb\nc");
    expect(SCRIPT_STDLIB.sortLines("c\na\nb", true, true)).toBe("c\nb\na");
    expect(SCRIPT_STDLIB.removeDuplicateLines("a\nb\na\nc")).toBe("a\nb\nc");
    expect(SCRIPT_STDLIB.trimLines("  hi  \n yo ")).toBe("hi\nyo");
    expect(SCRIPT_STDLIB.filterLines("info a\nerr b\ninfo c", "^err")).toBe(
      "err b",
    );
    expect(
      SCRIPT_STDLIB.filterLines("info a\nerr b\ninfo c", "^err", true),
    ).toBe("info a\ninfo c");
    expect(SCRIPT_STDLIB.insertSeparator("abc", "-", "Every Character")).toBe(
      "a-b-c",
    );
    expect(SCRIPT_STDLIB.convertCase("hello_world", "camelCase")).toBe(
      "helloWorld",
    );
    expect(SCRIPT_STDLIB.convertCase("helloWorld", "kebab-case")).toBe(
      "hello-world",
    );
  });

  it("handles data and color conversion utilities", () => {
    expect(SCRIPT_STDLIB.jsonPrettify('{"a":1}', 2)).toBe('{\n  "a": 1\n}');
    expect(SCRIPT_STDLIB.jsonMinify('{\n  "a": 1\n}')).toBe('{"a":1}');
    expect(SCRIPT_STDLIB.csvToJson("name,age\nAda,36")).toBe(
      '[\n  {\n    "name": "Ada",\n    "age": "36"\n  }\n]',
    );
    expect(SCRIPT_STDLIB.jsonToCsv('[{"name":"Ada","age":36}]')).toBe(
      "name,age\nAda,36",
    );
    expect(SCRIPT_STDLIB.colorConvert("#10b981", "RGB")).toBe(
      "rgb(16, 185, 129)",
    );
    expect(() => SCRIPT_STDLIB.colorConvert("not-a-color", "RGB")).toThrow(
      /Invalid HEX color/,
    );
  });

  it("handles encoding, HTML entities, and XOR round-trips", () => {
    const encoded = SCRIPT_STDLIB.base64Encode("Xin chào");
    expect(SCRIPT_STDLIB.base64Decode(encoded)).toBe("Xin chào");

    const urlEnc = SCRIPT_STDLIB.urlEncodeDecode("a b&c=1", false);
    expect(SCRIPT_STDLIB.urlEncodeDecode(urlEnc, true)).toBe("a b&c=1");

    const escaped = SCRIPT_STDLIB.htmlEntities(`<a href="x">'&</a>`, false);
    expect(SCRIPT_STDLIB.htmlEntities(escaped, true)).toBe(`<a href="x">'&</a>`);

    const cipher = SCRIPT_STDLIB.xorCipher("hello scripta", "key123", false);
    expect(SCRIPT_STDLIB.xorCipher(cipher, "key123", true)).toBe(
      "hello scripta",
    );
  });
});
