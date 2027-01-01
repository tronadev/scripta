import { describe, it, expect } from "vitest";
import { rewriteInteractiveCalls } from "../interactiveCallRewriter";

describe("rewriteInteractiveCalls", () => {
  it("rewrites top-level prompt, confirm, and alert calls (exact user snippet)", () => {
    const input = `// Input: opens a browser dialog box (always returns a string)
const ageInput = prompt("Enter your age:");
const age = Number(ageInput); // Convert string to number

// Output: browser alert box or developer console (F12)
alert(\`Next year you will be \${age + 1}.\`);
console.log("User entered:", age);`;

    const res = rewriteInteractiveCalls(input);
    expect(res.hasNonAsyncDialogCall).toBe(false);
    expect(res.rewrittenCount).toBe(2);
    expect(res.code).toContain('const ageInput = await prompt("Enter your age:");');
    expect(res.code).toContain('await alert(`Next year you will be ${age + 1}.`);');
  });

  it("wraps chained member access or optional chaining with parens", () => {
    const res = rewriteInteractiveCalls(
      'const name = prompt("Name:").trim();\nconst upper = prompt("City")?.toUpperCase();',
    );
    expect(res.code).toBe(
      'const name = (await prompt("Name:")).trim();\nconst upper = (await prompt("City"))?.toUpperCase();',
    );
    expect(res.rewrittenCount).toBe(2);
  });

  it("guards against ASI traps when wrapping chained calls after newline without semicolon", () => {
    const res = rewriteInteractiveCalls('const x = 1\nprompt("Name:").trim()');
    expect(res.code).toBe('const x = 1\n;(await prompt("Name:")).trim()');
  });

  it("rewrites calls inside template literal interpolations", () => {
    const res = rewriteInteractiveCalls('console.log(`Hello, ${prompt("Name")}!`);');
    expect(res.code).toBe('console.log(`Hello, ${await prompt("Name")}!`);');
    expect(res.rewrittenCount).toBe(1);
  });

  it("rewrites nested dialog calls inside arguments", () => {
    const res = rewriteInteractiveCalls('alert(prompt("Say something:"));');
    expect(res.code).toBe('await alert(await prompt("Say something:"));');
    expect(res.rewrittenCount).toBe(2);
  });

  it("skips comments, strings, regexes, property accesses, and already-awaited calls", () => {
    const input = `
// prompt("in comment")
/* alert("in block comment") */
const s1 = "confirm('in double')";
const s2 = 'prompt("in single")';
const r = /prompt\\("in regex"\\)/g;
const o = obj.prompt("method");
const opt = obj?.confirm("optional");
const already = await prompt("already");
`;
    const res = rewriteInteractiveCalls(input);
    expect(res.rewrittenCount).toBe(0);
    expect(res.hasNonAsyncDialogCall).toBe(false);
    expect(res.code).toBe(input);
  });

  it("skips shadowed user declarations", () => {
    const input = `const prompt = (msg) => msg;\nconst x = prompt("hi");`;
    const res = rewriteInteractiveCalls(input);
    expect(res.rewrittenCount).toBe(0);
    expect(res.code).toBe(input);
  });

  it("rewrites inside async functions and async arrows (block & concise & single-param)", () => {
    const input = `
async function ask() { return prompt("a"); }
const ask2 = async (q) => confirm(q);
const ask3 = async q => prompt(q);
const ask4 = async () => { alert("done"); };
`;
    const res = rewriteInteractiveCalls(input);
    expect(res.hasNonAsyncDialogCall).toBe(false);
    expect(res.rewrittenCount).toBe(4);
    expect(res.code).toContain('return await prompt("a");');
    expect(res.code).toContain("async (q) => await confirm(q);");
    expect(res.code).toContain("async q => await prompt(q);");
    expect(res.code).toContain('await alert("done");');
  });

  it("does NOT rewrite inside synchronous functions and flags non-async prompt/confirm", () => {
    const input = `
function askSync() {
  return prompt("sync?");
}
const arr = [1, 2].map(x => alert(x));
`;
    const res = rewriteInteractiveCalls(input);
    expect(res.rewrittenCount).toBe(0);
    expect(res.hasNonAsyncDialogCall).toBe(true);
    expect(res.code).toBe(input);
  });
});
