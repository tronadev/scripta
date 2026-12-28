import {
  snippetCompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete";
import { inferScriptSymbols } from "./typeInference";
import { buildInfoElement } from "./runtimeContextProvider";
import type {
  ApiMemberSpec,
  ScriptCompletionEnv,
  ScriptCompletionProvider,
} from "./types";

const IDENTIFIER_VALID_FOR = /^[A-Za-z0-9_$]*$/;

type CatalogModule = typeof import("./data/jsWebApiCatalog");

let catalogPromise: Promise<CatalogModule> | null = null;
let cachedCatalog: CatalogModule | null = null;

function loadCatalog(): Promise<CatalogModule> {
  if (cachedCatalog) return Promise.resolve(cachedCatalog);
  if (!catalogPromise) {
    catalogPromise = import("./data/jsWebApiCatalog").then((mod) => {
      cachedCatalog = mod;
      return mod;
    });
  }
  return catalogPromise;
}

function toCompletion(spec: ApiMemberSpec, boost = 0): Completion {
  const info = spec.info ? () => buildInfoElement(spec.info!) : undefined;
  const base: Completion = {
    label: spec.label,
    type: spec.type,
    detail: spec.detail,
    info,
    boost,
  };
  return spec.snippet ? snippetCompletion(spec.snippet, base) : base;
}

/**
 * Tier 1 offline-first completion provider:
 * - Lazy-loaded Worker-safe JS & Web API catalog (`crypto`, `Math`, `JSON`, etc.)
 * - Lightweight variable type inference + JSDoc `@type` support
 * - Object literal key completion
 */
export function createLightweightInferenceProvider(): ScriptCompletionProvider {
  return {
    id: "lightweight-inference",
    priority: 50,
    isAvailable: () => true,
    async complete(
      context: CompletionContext,
      env: ScriptCompletionEnv,
    ): Promise<CompletionResult | null> {
      const catalog = await loadCatalog();

      // 1. Nested global namespace (e.g. crypto.subtle.*)
      const nestedMatch = context.matchBefore(/\bcrypto\.subtle\.[A-Za-z0-9_$]*$/);
      if (nestedMatch) {
        const from =
          nestedMatch.to - (nestedMatch.text.split(".").pop()?.length ?? 0);
        const specs = catalog.GLOBAL_NAMESPACES["crypto.subtle"] ?? [];
        return {
          from,
          options: specs.map((s) => toCompletion(s, 3)),
          validFor: IDENTIFIER_VALID_FOR,
        };
      }

      // 2. Single-level member access (`<ident>.<prefix>`)
      const memberMatch = context.matchBefore(
        /\b([A-Za-z_$][A-Za-z0-9_$]*)\.([A-Za-z0-9_$]*)$/,
      );
      if (memberMatch) {
        const dotIdx = memberMatch.text.lastIndexOf(".");
        const receiver = memberMatch.text.slice(0, dotIdx);
        const prefixLen = memberMatch.text.length - dotIdx - 1;
        const from = memberMatch.to - prefixLen;

        // Skip Scripta runtime objects handled by RuntimeContextProvider
        if (receiver === "context" || receiver === "inputs") {
          return null;
        }

        // 2a. Known Worker-safe global namespaces (crypto, Math, JSON, Object, Array, ...)
        const globalMembers = catalog.GLOBAL_NAMESPACES[receiver];
        if (globalMembers) {
          return {
            from,
            options: globalMembers.map((s) => toCompletion(s, 3)),
            validFor: IDENTIFIER_VALID_FOR,
          };
        }

        // 2b. Inferred local variable / JSDoc @type / object literal keys
        const docText = context.state.doc.toString();
        const symbols = inferScriptSymbols(docText, env.getInputs());
        const inferred = symbols.get(receiver);
        if (inferred) {
          const options: Completion[] = [];
          if (inferred.objectKeys && inferred.objectKeys.length > 0) {
            for (const key of inferred.objectKeys) {
              options.push({
                label: key,
                type: "property",
                detail: "object key",
                boost: 5,
              });
            }
          }
          const protoMembers = catalog.PROTOTYPE_MEMBERS[inferred.kind] ?? [];
          for (const spec of protoMembers) {
            options.push(toCompletion(spec, 2));
          }
          if (options.length > 0) {
            return {
              from,
              options,
              validFor: IDENTIFIER_VALID_FOR,
            };
          }
        }

        return null;
      }

      // 3. Top-level Worker-safe globals (only when not after a dot)
      const word = context.matchBefore(/[A-Za-z_$][A-Za-z0-9_$]*$/);
      if (!word) {
        if (!context.explicit) return null;
        return {
          from: context.pos,
          options: catalog.WORKER_TOP_LEVEL_GLOBALS.map((s) =>
            toCompletion(s, 0),
          ),
          validFor: IDENTIFIER_VALID_FOR,
        };
      }

      const prevChar =
        word.from > 0 ? context.state.sliceDoc(word.from - 1, word.from) : "";
      if (prevChar === ".") return null;

      return {
        from: word.from,
        options: catalog.WORKER_TOP_LEVEL_GLOBALS.map((s) =>
          toCompletion(s, 0),
        ),
        validFor: IDENTIFIER_VALID_FOR,
      };
    },
  };
}
