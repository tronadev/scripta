import { describe, expect, it } from "vitest";
import {
  findCssColorsInLine,
  formatColorFromHex,
  formatHsvaColor,
  hex6ToHsva,
  hsvaToHex6,
  parseColorTextToHsva,
} from "../cssColorParser";

describe("cssColorParser", () => {
  it("parses 3, 4, 6, and 8 digit hex colors while rejecting selectors and invalid lengths", () => {
    const line =
      "#header-main { color: #f0a; background: #1e293b; border-color: #10b98180; outline: #12345; fill: #0f08; }";
    const colors = findCssColorsInLine(line);

    expect(colors.map((c) => c.raw)).toEqual([
      "#f0a",
      "#1e293b",
      "#10b98180",
      "#0f08",
    ]);
    expect(colors[0].hex6).toBe("#ff00aa");
    expect(colors[2].hex6).toBe("#10b981");
    expect(colors[2].meta?.rawAlpha).toBe("80");
    expect(colors[3].hex6).toBe("#00ff00");
    expect(colors[3].meta?.rawAlpha).toBe("88");
  });

  it("parses comma and space/slash rgb/rgba/hsl/hsla notations", () => {
    const line =
      "color: rgba(16, 185, 129, 0.5); background: rgb(255 0 0 / 25%); border: hsla(160, 84%, 39%, 0.16);";
    const colors = findCssColorsInLine(line);

    expect(colors).toHaveLength(3);
    expect(colors[0].hex6).toBe("#10b981");
    expect(colors[1].hex6).toBe("#ff0000");
    expect(colors[1].meta?.spaceSeparated).toBe(true);
    expect(colors[2].format).toBe("hsl");
    expect(colors[2].meta?.rawAlpha).toBe("0.16");
  });

  it("preserves original format and alpha when formatting back from hex picker", () => {
    const [hexAlpha] = findCssColorsInLine("#10b98180");
    expect(formatColorFromHex("#ff00aa", hexAlpha)).toBe("#ff00aa80");

    const [rgba] = findCssColorsInLine("rgba(16, 185, 129, 0.25)");
    expect(formatColorFromHex("#00ff00", rgba)).toBe("rgba(0, 255, 0, 0.25)");

    const [rgbSpace] = findCssColorsInLine("rgb(16 185 129 / 50%)");
    expect(formatColorFromHex("#0000ff", rgbSpace)).toBe("rgb(0 0 255 / 50%)");

    const [hsla] = findCssColorsInLine("hsla(160, 84%, 39%, 0.16)");
    expect(formatColorFromHex("#ff0000", hsla)).toBe("hsla(0, 100%, 50%, 0.16)");
  });

  it("round-trips HSVA conversion and formats hex/rgb/hsl with alpha", () => {
    const hsva = hex6ToHsva("#10b981", 0.5);
    expect(hsvaToHex6(hsva)).toBe("#10b981");
    expect(formatHsvaColor(hsva, "hex")).toBe("#10b98180");
    expect(formatHsvaColor(hsva, "rgb")).toBe("rgba(16, 185, 129, 0.5)");
    expect(formatHsvaColor(hsva, "rgb", true)).toBe("rgb(16 185 129 / 0.5)");
    expect(formatHsvaColor({ ...hsva, a: 1 }, "hex")).toBe("#10b981");
    expect(formatHsvaColor({ ...hsva, a: 1 }, "rgb")).toBe("rgb(16, 185, 129)");
    expect(parseColorTextToHsva("rgba(16, 185, 129, 0.5)")?.a).toBe(0.5);
    expect(parseColorTextToHsva("not-a-color")).toBeNull();
  });
});
