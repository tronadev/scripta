import type { SupportedLanguage } from "../../../core/types/file.types";
import type { IConsoleRuntime } from "./types";

/**
 * Registry mapping supported languages to pluggable console runtimes (OCP).
 * New languages can be registered without modifying ConsoleAdapter.tsx.
 */
export class ConsoleRuntimeRegistry {
  private readonly runtimesById = new Map<string, IConsoleRuntime>();
  private readonly runtimesByLanguage = new Map<
    SupportedLanguage,
    IConsoleRuntime
  >();

  register(runtime: IConsoleRuntime): void {
    this.runtimesById.set(runtime.id, runtime);
    for (const lang of runtime.languages) {
      this.runtimesByLanguage.set(lang, runtime);
    }
  }

  getForLanguage(language: SupportedLanguage): IConsoleRuntime | undefined {
    return this.runtimesByLanguage.get(language);
  }

  hasLanguage(language: SupportedLanguage): boolean {
    return this.runtimesByLanguage.has(language);
  }

  list(): readonly IConsoleRuntime[] {
    return Array.from(this.runtimesById.values());
  }
}

export const consoleRuntimeRegistry = new ConsoleRuntimeRegistry();
