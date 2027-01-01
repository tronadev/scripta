import { describe, it, expect } from "vitest";
import { SCRIPT_STDLIB, STDLIB_ENTRIES } from "../index";

describe("SCRIPT_STDLIB", () => {
  it("keeps metadata catalog in sync with exported functions", () => {
    const exportedNames = Object.keys(SCRIPT_STDLIB).sort();
    const metadataNames = STDLIB_ENTRIES.map((e) => e.name).sort();
    expect(metadataNames).toEqual(exportedNames);
    expect(exportedNames).toHaveLength(40);
    for (const entry of STDLIB_ENTRIES) {
      expect(entry.sampleTest).toBeDefined();
      expect(typeof entry.sampleTest.input).toBe("string");
      expect(typeof entry.sampleTest.output).toBe("string");
    }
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

  it("handles new text, data, and encoding helpers", () => {
    expect(SCRIPT_STDLIB.countWords("Hello world\nLine two")).toEqual({
      words: 4,
      chars: 20,
      charsNoSpaces: 17,
      lines: 2,
      paragraphs: 1,
    });
    expect(SCRIPT_STDLIB.stripEmptyLines("a\n\n   \nb")).toBe("a\nb");
    expect(SCRIPT_STDLIB.numberLines("a\n\nb", 1, ". ")).toBe("1. a\n\n2. b");
    expect(
      SCRIPT_STDLIB.extractMatches("a@x.com b@y.vn a@x.com", "[\\w.+-]+@[\\w.-]+\\.[a-z]{2,}"),
    ).toEqual(["a@x.com", "b@y.vn"]);

    expect(SCRIPT_STDLIB.csvToMarkdownTable("name,role\nAda,Dev")).toBe(
      "| name | role |\n| --- | --- |\n| Ada | Dev |",
    );
    expect(SCRIPT_STDLIB.jsonSortKeys('{"z":1,"a":{"d":4,"b":2}}', 2)).toBe(
      '{\n  "a": {\n    "b": 2,\n    "d": 4\n  },\n  "z": 1\n}',
    );
    const flat = SCRIPT_STDLIB.jsonFlatten('{"user":{"name":"Ada"}}');
    expect(flat).toBe('{\n  "user.name": "Ada"\n}');
    expect(SCRIPT_STDLIB.jsonUnflatten(flat)).toBe(
      '{\n  "user": {\n    "name": "Ada"\n  }\n}',
    );
    const qs = SCRIPT_STDLIB.toQueryString('{"page":2,"tag":["js","ts"]}');
    expect(qs).toBe("page=2&tag=js&tag=ts");
    expect(SCRIPT_STDLIB.parseQueryString("?page=2&tag=js&tag=ts")).toBe(
      '{\n  "page": "2",\n  "tag": [\n    "js",\n    "ts"\n  ]\n}',
    );

    const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyXzEiLCJuYW1lIjoiQWRhIn0.sig";
    expect(JSON.parse(SCRIPT_STDLIB.decodeJwt(jwt))).toEqual({
      header: { alg: "HS256" },
      payload: { sub: "user_1", name: "Ada" },
    });
    expect(SCRIPT_STDLIB.toHex("Hi", false)).toBe("48 69");
    expect(SCRIPT_STDLIB.toHex("48 69", true)).toBe("Hi");
  });

  it("handles math, unit, date, text cleanup, and async hashing helpers", async () => {
    expect(SCRIPT_STDLIB.removeAccents("Đường phố Hà Nội")).toBe(
      "Duong pho Ha Noi",
    );
    expect(SCRIPT_STDLIB.stripHtml("<p>Hi <b>Scripta</b> &amp; all</p>")).toBe(
      "Hi Scripta & all",
    );

    expect(SCRIPT_STDLIB.parseTimestamp(1700000000).iso).toBe(
      "2023-11-14T22:13:20.000Z",
    );

    expect(SCRIPT_STDLIB.convertBase("255", 10, 16)).toBe("FF");
    expect(SCRIPT_STDLIB.convertBase("FF", 16, 2)).toBe("11111111");
    expect(SCRIPT_STDLIB.convertBase("0b1010", 2, 10)).toBe("10");

    expect(SCRIPT_STDLIB.numberStats("10\n20\n30\n40")).toEqual({
      count: 4,
      sum: 100,
      avg: 25,
      min: 10,
      max: 40,
      median: 25,
    });
    expect(SCRIPT_STDLIB.formatNumber(1234567.891, 2, "en-US")).toBe(
      "1,234,567.89",
    );
    expect(SCRIPT_STDLIB.formatBytes(1536, 2)).toBe("1.5 KB");
    expect(SCRIPT_STDLIB.convertUnit(100, "c", "f")).toBe(212);
    expect(SCRIPT_STDLIB.convertUnit(1, "km", "m")).toBe(1000);
    expect(SCRIPT_STDLIB.convertUnit(1, "kg", "g")).toBe(1000);
    expect(SCRIPT_STDLIB.romanConvert(2026)).toBe("MMXXVI");
    expect(SCRIPT_STDLIB.romanConvert("MMXXVI")).toBe(2026);

    const hash = await SCRIPT_STDLIB.hashString("hello", "SHA-256");
    expect(hash).toBe(
      "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824",
    );
  });
});
