import { STDLIB_ENTRIES } from "../stdlib/metadata";
import type { ScriptInputDef, ScriptInputType } from "../types/script.types";

const IDENTIFIER_REGEX = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

/**
 * Compact ES2015-ES2022 + modern Web Crypto shim layered on top of
 * lib.es5.d.ts + lib.webworker.d.ts so we only cache 3 CDN files (~9.8 MB)
 * instead of 40+ fragmented lib.es20*.d.ts files.
 */
export const ES2022_SHIM_DTS = `
interface Promise<T> {
  then<TResult1 = T, TResult2 = never>(
    onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2>;
  catch<TResult = never>(
    onrejected?: ((reason: unknown) => TResult | PromiseLike<TResult>) | null,
  ): Promise<T | TResult>;
  finally(onfinally?: (() => void) | null): Promise<T>;
}

interface PromiseConstructor {
  new <T>(executor: (resolve: (value: T | PromiseLike<T>) => void, reject: (reason?: unknown) => void) => void): Promise<T>;
  resolve<T>(value: T | PromiseLike<T>): Promise<T>;
  resolve(): Promise<void>;
  reject<T = never>(reason?: unknown): Promise<T>;
  all<T>(values: readonly (T | PromiseLike<T>)[]): Promise<T[]>;
  race<T>(values: readonly (T | PromiseLike<T>)[]): Promise<T>;
}
declare var Promise: PromiseConstructor;

interface Map<K, V> {
  readonly size: number;
  get(key: K): V | undefined;
  set(key: K, value: V): this;
  has(key: K): boolean;
  delete(key: K): boolean;
  clear(): void;
  forEach(callbackfn: (value: V, key: K, map: Map<K, V>) => void): void;
  keys(): K[];
  values(): V[];
  entries(): [K, V][];
}
interface MapConstructor {
  new <K = unknown, V = unknown>(entries?: readonly (readonly [K, V])[] | null): Map<K, V>;
}
declare var Map: MapConstructor;

interface Set<T> {
  readonly size: number;
  add(value: T): this;
  has(value: T): boolean;
  delete(value: T): boolean;
  clear(): void;
  forEach(callbackfn: (value: T, value2: T, set: Set<T>) => void): void;
  values(): T[];
}
interface SetConstructor {
  new <T = unknown>(values?: readonly T[] | null): Set<T>;
}
declare var Set: SetConstructor;

interface Array<T> {
  includes(searchElement: T, fromIndex?: number): boolean;
  find<S extends T>(predicate: (value: T, index: number, obj: T[]) => value is S): S | undefined;
  find(predicate: (value: T, index: number, obj: T[]) => unknown): T | undefined;
  findIndex(predicate: (value: T, index: number, obj: T[]) => unknown): number;
  flat<D extends number = 1>(depth?: D): unknown[];
  flatMap<U>(callback: (value: T, index: number, array: T[]) => U | readonly U[]): U[];
  at(index: number): T | undefined;
}

interface ArrayConstructor {
  from<T>(arrayLike: ArrayLike<T> | Set<T> | Map<unknown, unknown>): T[];
  from<T, U>(arrayLike: ArrayLike<T> | Set<T>, mapfn: (v: T, k: number) => U): U[];
}

interface String {
  includes(searchString: string, position?: number): boolean;
  startsWith(searchString: string, position?: number): boolean;
  endsWith(searchString: string, endPosition?: number): boolean;
  replaceAll(searchValue: string | RegExp, replaceValue: string): string;
  trimStart(): string;
  trimEnd(): string;
  padStart(maxLength: number, fillString?: string): string;
  padEnd(maxLength: number, fillString?: string): string;
  repeat(count: number): string;
  normalize(form?: "NFC" | "NFD" | "NFKC" | "NFKD"): string;
  at(index: number): string | undefined;
}

interface ObjectConstructor {
  entries<T>(o: { [s: string]: T } | ArrayLike<T>): [string, T][];
  values<T>(o: { [s: string]: T } | ArrayLike<T>): T[];
  fromEntries<T = unknown>(entries: readonly (readonly [PropertyKey, T])[]): { [k: string]: T };
  assign<T extends object, U>(target: T, source: U): T & U;
  hasOwn(o: object, v: PropertyKey): boolean;
}

interface Crypto {
  randomUUID(): string;
}

declare function structuredClone<T>(value: T): T;
`;

function mapInputTypeToTs(type: ScriptInputType, options?: string[]): string {
  switch (type) {
    case "int":
      return "number";
    case "boolean":
      return "boolean";
    case "tab":
      return "ScriptTab | null";
    case "dropdown":
      if (options && options.length > 0) {
        return options.map((opt) => JSON.stringify(opt)).join(" | ");
      }
      return "string";
    case "string":
    case "text":
    case "datetime":
    default:
      return "string";
  }
}

function escapeJsDoc(text: string): string {
  return text.replace(/\*\//g, "* /");
}

function formatStdlibSignature(sig: string): string {
  // Turn `(str: string) => string` into `(str: string): string` for TS interface methods
  const arrowIdx = sig.lastIndexOf("=>");
  if (arrowIdx === -1) return "(...args: unknown[]): unknown";
  const params = sig.slice(0, arrowIdx).trim();
  const returnType = sig.slice(arrowIdx + 2).trim();
  return `${params}: ${returnType}`;
}

/**
 * Generates a live `scripta-env.d.ts` declaration file from `STDLIB_ENTRIES`
 * (40 helpers) and the user's current `ScriptInputDef[]` definitions.
 */
export function generateScriptaEnvDts(
  inputs: readonly ScriptInputDef[] = [],
): string {
  const stdlibLines = STDLIB_ENTRIES.map((entry) => {
    const doc = `  /** ${escapeJsDoc(entry.description)} */`;
    const member = `  ${entry.name}${formatStdlibSignature(entry.signature)};`;
    return `${doc}\n${member}`;
  });

  const inputLines = inputs
    .filter((inp) => IDENTIFIER_REGEX.test(inp.name?.trim() ?? ""))
    .map((inp) => {
      const name = inp.name.trim();
      const tsType = mapInputTypeToTs(inp.type, inp.options);
      const docText = inp.description?.trim() || inp.label?.trim() || name;
      return `  /** ${escapeJsDoc(docText)} */\n  ${name}: ${tsType};`;
    });

  return `
interface ScriptTab {
  id: string;
  name: string;
  content?: string;
  language: string;
  selectedText?: string;
}

interface ScriptStdlib {
${stdlibLines.join("\n")}
}

interface ScriptContext {
  target: "tab" | "selection" | "none";
  targetText: string;
  selectedText: string;
  currentTab: ScriptTab | null;
  getTab(nameOrId: string): ScriptTab | null;
  getAllTabs(): ScriptTab[];
  createTab(name: string, content: string, options?: { language?: string }): void;
  replaceCurrentTab(content?: string): void;
  replaceSelection(content: string): void;
  appendToCurrentTab(content: string): void;
  log(...args: unknown[]): void;
  utils: ScriptStdlib;
  /** Backward-compatibility alias for context.utils */
  functions: ScriptStdlib;
  fetch: typeof fetch;
}

interface ScriptInputs {
${inputLines.join("\n")}
}

declare const inputs: ScriptInputs;
declare const context: ScriptContext;
`;
}
