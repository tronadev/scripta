import { describe, it, expect } from "vitest";
import { rewritePythonInputCalls } from "../runtimes/pythonInputRewriter";

describe("rewritePythonInputCalls", () => {
  it("rewrites top-level input() calls including nested expressions", () => {
    const input = `age = int(input("Enter your age: "))\nprint(f"Next year: {age + 1}")`;
    const res = rewritePythonInputCalls(input);
    expect(res.hasSyncDefInputCall).toBe(false);
    expect(res.rewrittenCount).toBe(1);
    expect(res.code).toBe(
      `age = int(await __scripta_input__("Enter your age: "))\nprint(f"Next year: {age + 1}")`,
    );
  });

  it("rewrites input() inside async def and restores top-level scope after dedent", () => {
    const input = `
async def ask():
    name = input("Name: ")
    return name

city = input("City: ")
`;
    const res = rewritePythonInputCalls(input);
    expect(res.hasSyncDefInputCall).toBe(false);
    expect(res.rewrittenCount).toBe(2);
    expect(res.code).toContain('await __scripta_input__("Name: ")');
    expect(res.code).toContain('await __scripta_input__("City: ")');
  });

  it("leaves input() inside sync def untouched and sets hasSyncDefInputCall", () => {
    const input = `
def ask_sync():
    return input("Sync? ")

top = input("Top? ")
`;
    const res = rewritePythonInputCalls(input);
    expect(res.hasSyncDefInputCall).toBe(true);
    expect(res.rewrittenCount).toBe(1);
    expect(res.code).toContain('return input("Sync? ")');
    expect(res.code).toContain('await __scripta_input__("Top? ")');
  });

  it("skips comments, strings, triple-quoted strings, member access, and shadowed input", () => {
    const input = `
# input("comment")
s1 = "input('double')"
s2 = 'input("single")'
doc = """input("triple")"""
obj.input("method")
already = await input("done")
`;
    const res = rewritePythonInputCalls(input);
    expect(res.rewrittenCount).toBe(0);
    expect(res.hasSyncDefInputCall).toBe(false);
    expect(res.code).toBe(input);

    const shadowed = `def input(msg):\n    return msg\nx = input("hi")`;
    expect(rewritePythonInputCalls(shadowed).rewrittenCount).toBe(0);
  });
});
