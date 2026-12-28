/// <reference lib="webworker" />

/*
 * Self-contained classic Web Worker wrapping TypeScript Language Service.
 * Loads cached `typescript.js` via Blob URL + `importScripts` (zero `eval`/`new Function`).
 * Intentionally has zero ES imports so Vite can emit it as a classic worker.
 */

interface TsCompletionEntry {
  name: string;
  kind: string;
  sortText?: string;
}

interface TsCompletionInfo {
  entries: TsCompletionEntry[];
}

interface TsDisplayPart {
  text: string;
}

interface TsCompletionDetails {
  displayParts?: TsDisplayPart[];
  documentation?: TsDisplayPart[];
}

interface TsSnapshot {
  getText(start: number, end: number): string;
  getLength(): number;
  getChangeRange(): undefined;
}

interface TsLanguageService {
  getCompletionsAtPosition(
    fileName: string,
    position: number,
    options?: Record<string, unknown>,
  ): TsCompletionInfo | undefined;
  getCompletionEntryDetails(
    fileName: string,
    position: number,
    entryName: string,
  ): TsCompletionDetails | undefined;
}

interface TsModule {
  ScriptTarget: { ES2022: number };
  ModuleKind: { ESNext: number };
  ScriptSnapshot: {
    fromString(text: string): TsSnapshot;
  };
  createLanguageService(host: Record<string, unknown>): TsLanguageService;
}

interface InitMessage {
  type: "init";
  typescriptJs: string;
  libEs5Dts: string;
  libWebworkerDts: string;
  es2022ShimDts: string;
  scriptaEnvDts: string;
}

interface UpdateEnvMessage {
  type: "update-env";
  scriptaEnvDts: string;
}

interface CompleteMessage {
  type: "complete";
  requestId: number;
  code: string;
  position: number;
}

type WorkerInboundMessage = InitMessage | UpdateEnvMessage | CompleteMessage;

const VIRTUAL_USER_FILE = "user-script.js";
const VIRTUAL_ENV_FILE = "scripta-env.d.ts";
const VIRTUAL_ES5_FILE = "lib.es5.d.ts";
const VIRTUAL_WEBWORKER_FILE = "lib.webworker.d.ts";
const VIRTUAL_SHIM_FILE = "lib.es2022-shim.d.ts";

let tsApi: TsModule | null = null;
let languageService: TsLanguageService | null = null;
const files = new Map<string, string>();
const versions = new Map<string, number>();

function setVirtualFile(name: string, content: string): void {
  if (files.get(name) === content) return;
  files.set(name, content);
  versions.set(name, (versions.get(name) ?? 0) + 1);
}

function initLanguageService(msg: InitMessage): void {
  if (!tsApi) {
    const blob = new Blob([msg.typescriptJs], {
      type: "application/javascript",
    });
    const blobUrl = URL.createObjectURL(blob);
    try {
      importScripts(blobUrl);
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
    tsApi = (self as unknown as { ts?: TsModule }).ts ?? null;
  }

  if (!tsApi) {
    throw new Error("TypeScript compiler failed to expose global `ts`.");
  }

  const ts = tsApi;
  setVirtualFile(VIRTUAL_ES5_FILE, msg.libEs5Dts);
  setVirtualFile(VIRTUAL_WEBWORKER_FILE, msg.libWebworkerDts);
  setVirtualFile(VIRTUAL_SHIM_FILE, msg.es2022ShimDts);
  setVirtualFile(VIRTUAL_ENV_FILE, msg.scriptaEnvDts);
  setVirtualFile(VIRTUAL_USER_FILE, "");

  const host: Record<string, unknown> = {
    getScriptFileNames: () => Array.from(files.keys()),
    getScriptVersion: (fileName: string) =>
      String(versions.get(fileName) ?? 0),
    getScriptSnapshot: (fileName: string) => {
      const content = files.get(fileName);
      return content === undefined
        ? undefined
        : ts.ScriptSnapshot.fromString(content);
    },
    getCurrentDirectory: () => "/",
    getCompilationSettings: () => ({
      allowJs: true,
      checkJs: true,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      noEmit: true,
      skipLibCheck: true,
    }),
    getDefaultLibFileName: () => VIRTUAL_ES5_FILE,
    fileExists: (fileName: string) => files.has(fileName),
    readFile: (fileName: string) => files.get(fileName),
  };

  languageService = ts.createLanguageService(host);
}

function mapTsKind(kind: string): string {
  switch (kind) {
    case "method":
    case "member":
      return "method";
    case "function":
      return "function";
    case "property":
    case "getter":
    case "setter":
      return "property";
    case "keyword":
      return "keyword";
    case "class":
      return "class";
    case "interface":
    case "type":
      return "type";
    case "const":
    case "let":
    case "var":
    case "parameter":
      return "variable";
    default:
      return "text";
  }
}

self.onmessage = (event: MessageEvent<WorkerInboundMessage>) => {
  const msg = event.data;

  try {
    if (msg.type === "init") {
      initLanguageService(msg);
      self.postMessage({ type: "ready" });
      return;
    }

    if (msg.type === "update-env") {
      setVirtualFile(VIRTUAL_ENV_FILE, msg.scriptaEnvDts);
      return;
    }

    if (msg.type === "complete") {
      if (!languageService) {
        self.postMessage({
          type: "complete-result",
          requestId: msg.requestId,
          items: [],
        });
        return;
      }

      setVirtualFile(VIRTUAL_USER_FILE, msg.code);
      const info = languageService.getCompletionsAtPosition(
        VIRTUAL_USER_FILE,
        msg.position,
        {
          includeCompletionsWithInsertText: false,
          includeAutomaticOptionalChainCompletions: true,
        },
      );

      const entries = (info?.entries ?? []).slice(0, 60);
      const items = entries.map((entry) => {
        const details = languageService?.getCompletionEntryDetails(
          VIRTUAL_USER_FILE,
          msg.position,
          entry.name,
        );
        const detail = details?.displayParts
          ?.map((p) => p.text)
          .join("")
          .trim()
          .slice(0, 120);
        const doc = details?.documentation
          ?.map((p) => p.text)
          .join("")
          .trim();

        return {
          label: entry.name,
          type: mapTsKind(entry.kind),
          detail: detail || undefined,
          info: doc || undefined,
        };
      });

      self.postMessage({
        type: "complete-result",
        requestId: msg.requestId,
        items,
      });
    }
  } catch (err) {
    self.postMessage({
      type: "error",
      requestId: msg.type === "complete" ? msg.requestId : undefined,
      message: err instanceof Error ? err.message : String(err),
    });
  }
};
