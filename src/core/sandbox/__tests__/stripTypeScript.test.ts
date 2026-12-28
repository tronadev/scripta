import { describe, it, expect } from "vitest";
import { stripTypeScriptAnnotations } from "../stripTypeScript";

describe("stripTypeScriptAnnotations", () => {
  it("strips interfaces, type aliases, parameter/return types, and assertions", () => {
    const ts = `
export interface User {
  id: string;
  name: string;
}
type Id = string;
function greet(name: string): string {
  return name as string;
}
`;
    const js = stripTypeScriptAnnotations(ts);
    expect(js).not.toContain("interface User");
    expect(js).not.toContain("type Id");
    expect(js).not.toContain(": string");
    expect(js).not.toContain("as string");
    expect(js).toContain("function greet(name)");
  });
});
