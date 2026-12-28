import type {
  Completion,
  CompletionContext,
  CompletionResult,
  CompletionSource,
} from "@codemirror/autocomplete";
import type { ScriptCompletionEnv, ScriptCompletionProvider } from "./types";

const DEFAULT_PROVIDER_TIMEOUT_MS = 250;

const SCRIPTA_RUNTIME_MEMBER_REGEX =
  /\b(?:context(?:\.(?:utils|functions|currentTab\??))?|inputs)\.[A-Za-z0-9_$]*$/;

function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
): Promise<T | null> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, timeoutMs);

    promise
      .then((value) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(value);
        }
      })
      .catch(() => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(null);
        }
      });
  });
}

function mergeResults(
  primary: CompletionResult | null,
  secondary: CompletionResult | null,
): CompletionResult | null {
  if (!primary) return secondary;
  if (!secondary) return primary;

  const seen = new Set<string>();
  const options: Completion[] = [];
  for (const opt of primary.options) {
    if (!seen.has(opt.label)) {
      seen.add(opt.label);
      options.push(opt);
    }
  }
  for (const opt of secondary.options) {
    if (!seen.has(opt.label)) {
      seen.add(opt.label);
      options.push(opt);
    }
  }

  return {
    from: Math.min(primary.from, secondary.from),
    options,
    validFor: primary.validFor ?? secondary.validFor,
  };
}

export interface CompletionOrchestratorOptions {
  providers: readonly ScriptCompletionProvider[];
  env: ScriptCompletionEnv;
  providerTimeoutMs?: number;
}

/**
 * Adaptive completion router (Strategy + Chain of Responsibility):
 * - Always prioritizes Scripta runtime APIs (`context.*`, `inputs.*`) synchronously.
 * - Uses higher-priority async providers (e.g. Tier 2 TS Worker) when available,
 *   with automatic timeout & graceful fallback to Tier 1 Lightweight Inference.
 */
export class ScriptCompletionOrchestrator {
  private readonly providers: ScriptCompletionProvider[];
  private readonly env: ScriptCompletionEnv;
  private readonly providerTimeoutMs: number;

  constructor(options: CompletionOrchestratorOptions) {
    this.providers = [...options.providers].sort(
      (a, b) => b.priority - a.priority,
    );
    this.env = options.env;
    this.providerTimeoutMs =
      options.providerTimeoutMs ?? DEFAULT_PROVIDER_TIMEOUT_MS;
  }

  readonly source: CompletionSource = async (
    context: CompletionContext,
  ): Promise<CompletionResult | null> => {
    const isRuntimeMember = Boolean(
      context.matchBefore(SCRIPTA_RUNTIME_MEMBER_REGEX),
    );
    const activeProviders = this.providers.filter((p) => p.isAvailable());

    // Fast path: Scripta runtime member access (`context.*`, `inputs.*`)
    if (isRuntimeMember) {
      const runtimeProvider = activeProviders.find(
        (p) => p.id === "runtime-context",
      );
      if (runtimeProvider) {
        return await runtimeProvider.complete(context, this.env);
      }
    }

    let runtimeResult: CompletionResult | null = null;
    let codeResult: CompletionResult | null = null;

    for (const provider of activeProviders) {
      if (provider.id === "runtime-context") {
        const res = await provider.complete(context, this.env);
        if (res) runtimeResult = res;
        continue;
      }

      if (codeResult) continue;

      const raw = provider.complete(context, this.env);
      const res =
        raw instanceof Promise
          ? await withTimeout(raw, this.providerTimeoutMs)
          : raw;

      if (res && res.options.length > 0) {
        codeResult = res;
      }
    }

    return mergeResults(runtimeResult, codeResult);
  };

  dispose(): void {
    for (const provider of this.providers) {
      provider.dispose?.();
    }
  }
}
