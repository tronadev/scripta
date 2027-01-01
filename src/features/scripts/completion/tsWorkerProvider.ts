import type {
  Completion,
  CompletionContext,
  CompletionResult,
} from "@codemirror/autocomplete";
import {
  ensureBuiltinResourcesRegistered,
  type ResourceProgress,
} from "../../../core/resources";
import type { ScriptInputDef } from "../types/script.types";
import { ES2022_SHIM_DTS, generateScriptaEnvDts } from "./tsEnvDtsGenerator";
import {
  areTsIntelliSenseAssetsCached,
  loadCachedTsIntelliSenseAssets,
} from "./tsIntelliSenseAssets";
import { buildInfoElement } from "./runtimeContextProvider";
import type {
  ScriptCompletionEnv,
  ScriptCompletionProvider,
  ScriptEngineTier,
} from "./types";

interface WorkerCompletionItem {
  label: string;
  type: string;
  detail?: string;
  info?: string;
}

type WorkerOutboundMessage =
  | { type: "ready" }
  | {
      type: "complete-result";
      requestId: number;
      items: WorkerCompletionItem[];
    }
  | { type: "error"; requestId?: number; message: string };

const IDENTIFIER_VALID_FOR = /^[A-Za-z0-9_$]*$/;

export interface TsWorkerIntelligenceProvider
  extends ScriptCompletionProvider {
  getTier(): ScriptEngineTier;
  subscribeTier(listener: (tier: ScriptEngineTier) => void): () => void;
  updateInputs(inputs: readonly ScriptInputDef[]): void;
  preload(onProgress?: (progress: ResourceProgress) => void): Promise<void>;
  refreshAvailability(): Promise<void>;
}

/**
 * Tier 2 optional TypeScript Language Service completion provider backed by
 * CacheStorage (`ts-intellisense-cache`). Automatically activates when the user
 * preloads the engine and terminates/falls back cleanly when cleared.
 */
export function createTsWorkerIntelligenceProvider(
  initialInputs: readonly ScriptInputDef[] = [],
): TsWorkerIntelligenceProvider {
  const registry = ensureBuiltinResourcesRegistered();
  let cachedAvailable = false;
  let tier: ScriptEngineTier = "lite";
  let worker: Worker | null = null;
  let workerReady = false;
  let initPromise: Promise<boolean> | null = null;
  let lastInputsSignature = JSON.stringify(initialInputs);
  let latestInputs: readonly ScriptInputDef[] = initialInputs;
  let requestCounter = 0;

  const pending = new Map<
    number,
    (items: WorkerCompletionItem[] | null) => void
  >();
  const tierListeners = new Set<(next: ScriptEngineTier) => void>();

  const setTier = (next: ScriptEngineTier) => {
    if (tier === next) return;
    tier = next;
    for (const listener of tierListeners) {
      listener(tier);
    }
  };

  const terminateWorker = () => {
    if (worker) {
      worker.terminate();
      worker = null;
    }
    workerReady = false;
    initPromise = null;
    for (const resolve of pending.values()) {
      resolve(null);
    }
    pending.clear();
  };

  const ensureWorkerReady = async (): Promise<boolean> => {
    if (workerReady && worker) return true;
    if (initPromise) return initPromise;

    initPromise = (async () => {
      const assets = await loadCachedTsIntelliSenseAssets();
      if (!assets) {
        cachedAvailable = false;
        setTier("lite");
        return false;
      }

      setTier("ts-loading");
      return new Promise<boolean>((resolve) => {
        try {
          const instance = new Worker(
            new URL("./tsIntelliSenseWorker.ts", import.meta.url),
            { type: "classic" },
          );
          worker = instance;

          instance.onmessage = (event: MessageEvent<WorkerOutboundMessage>) => {
            const msg = event.data;
            if (msg.type === "ready") {
              workerReady = true;
              setTier("ts-ready");
              resolve(true);
              return;
            }
            if (msg.type === "complete-result") {
              const resolver = pending.get(msg.requestId);
              if (resolver) {
                pending.delete(msg.requestId);
                resolver(msg.items);
              }
              return;
            }
            if (msg.type === "error") {
              if (msg.requestId !== undefined) {
                const resolver = pending.get(msg.requestId);
                if (resolver) {
                  pending.delete(msg.requestId);
                  resolver(null);
                }
              } else {
                terminateWorker();
                setTier("lite");
                resolve(false);
              }
            }
          };

          instance.onerror = () => {
            terminateWorker();
            setTier("lite");
            resolve(false);
          };

          instance.postMessage({
            type: "init",
            typescriptJs: assets.typescriptJs,
            libEs5Dts: assets.libEs5Dts,
            libWebworkerDts: assets.libWebworkerDts,
            es2022ShimDts: ES2022_SHIM_DTS,
            scriptaEnvDts: generateScriptaEnvDts(latestInputs),
          });
        } catch {
          terminateWorker();
          setTier("lite");
          resolve(false);
        }
      });
    })();

    const ok = await initPromise;
    if (!ok) initPromise = null;
    return ok;
  };

  const refreshAvailability = async () => {
    cachedAvailable = await areTsIntelliSenseAssetsCached();
    if (cachedAvailable) {
      void ensureWorkerReady();
    } else {
      terminateWorker();
      setTier("lite");
    }
  };

  const unsubscribeRegistry = registry.subscribe((evt) => {
    if (evt.type === "cleared-all" || (evt.type === "cleared" && evt.id === "ts-intellisense")) {
      cachedAvailable = false;
      terminateWorker();
      setTier("lite");
    } else if (evt.type === "preloaded" && evt.id === "ts-intellisense") {
      cachedAvailable = true;
      void ensureWorkerReady();
    }
  });

  // Initial non-blocking cache check (never hits network)
  void refreshAvailability();

  return {
    id: "ts-worker",
    priority: 80,
    isAvailable: () => cachedAvailable && workerReady && worker !== null,
    getTier: () => tier,
    subscribeTier: (listener) => {
      tierListeners.add(listener);
      listener(tier);
      return () => {
        tierListeners.delete(listener);
      };
    },
    updateInputs: (inputs) => {
      latestInputs = inputs;
      const sig = JSON.stringify(inputs);
      if (sig === lastInputsSignature) return;
      lastInputsSignature = sig;
      if (worker && workerReady) {
        worker.postMessage({
          type: "update-env",
          scriptaEnvDts: generateScriptaEnvDts(inputs),
        });
      }
    },
    preload: async (onProgress) => {
      setTier("ts-loading");
      try {
        await registry.preload("ts-intellisense", onProgress);
        cachedAvailable = true;
        await ensureWorkerReady();
      } catch (err) {
        setTier("lite");
        throw err;
      }
    },
    refreshAvailability,
    async complete(
      context: CompletionContext,
      _env: ScriptCompletionEnv,
    ): Promise<CompletionResult | null> {
      if (!worker || !workerReady) return null;

      const word = context.matchBefore(/[A-Za-z0-9_$]*$/);
      const from = word ? word.from : context.pos;
      const requestId = ++requestCounter;

      const items = await new Promise<WorkerCompletionItem[] | null>(
        (resolve) => {
          pending.set(requestId, resolve);
          worker?.postMessage({
            type: "complete",
            requestId,
            code: context.state.doc.toString(),
            position: context.pos,
          });
        },
      );

      if (!items || items.length === 0) return null;

      const options: Completion[] = items.map((item) => ({
        label: item.label,
        type: item.type,
        detail: item.detail,
        info: item.info ? () => buildInfoElement(item.info!) : undefined,
        boost: 2,
      }));

      return {
        from,
        options,
        validFor: IDENTIFIER_VALID_FOR,
      };
    },
    dispose: () => {
      unsubscribeRegistry();
      terminateWorker();
      tierListeners.clear();
    },
  };
}
