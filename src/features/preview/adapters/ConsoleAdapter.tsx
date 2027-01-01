import React, { useState, useEffect, useCallback, useRef } from "react";
import type { PreviewAdapterProps } from "./types";
import { Play, Square, Trash2 } from "lucide-react";
import type {
  ConsoleEntry,
  ConsoleExecutionHandle,
  ConsoleLogLevel,
} from "../../../core/sandbox";
import {
  consoleRuntimeRegistry,
  createDialogConsoleHost,
  registerBuiltinConsoleRuntimes,
  type DisposableConsoleHost,
} from "../console";

registerBuiltinConsoleRuntimes();

let nextEntryId = 1;

function createEntry(level: ConsoleLogLevel, message: string): ConsoleEntry {
  return {
    id: `ce-${nextEntryId++}`,
    level,
    message,
    timestamp: new Date().toLocaleTimeString(),
  };
}

function getEntryStyle(level: ConsoleLogLevel): React.CSSProperties {
  switch (level) {
    case "error":
      return { color: "var(--status-danger-text)" };
    case "warn":
      return { color: "var(--status-warning-text)" };
    case "info":
      return { color: "var(--status-info-text)" };
    case "result":
      return { color: "var(--status-success-text)" };
    case "dialog":
      return { color: "var(--accent)" };
    case "debug":
    case "system":
      return { color: "var(--text-muted)" };
    case "table":
    case "log":
    default:
      return { color: "var(--text-main)" };
  }
}

function getLevelPrefix(level: ConsoleLogLevel): string {
  switch (level) {
    case "error":
      return "ERROR";
    case "warn":
      return "WARN";
    case "info":
      return "INFO";
    case "debug":
      return "DEBUG";
    case "result":
      return "OUT";
    case "dialog":
      return "I/O";
    case "table":
      return "TABLE";
    case "system":
      return "SYS";
    case "log":
    default:
      return "LOG";
  }
}

export const ConsoleAdapter: React.FC<PreviewAdapterProps> = ({
  tab,
  setHeaderActions,
}) => {
  const [entries, setEntries] = useState<ConsoleEntry[]>(() => [
    createEntry(
      "system",
      `Code Runner Console initialized for ${tab.name} (${tab.language.toUpperCase()})`,
    ),
  ]);
  const [isRunning, setIsRunning] = useState(false);

  const activeHandleRef = useRef<ConsoleExecutionHandle | null>(null);
  const activeHostRef = useRef<DisposableConsoleHost | null>(null);
  const outputContainerRef = useRef<HTMLDivElement | null>(null);
  const runIdRef = useRef(0);

  const { content, language, name } = tab;

  const stopActiveRun = useCallback(() => {
    runIdRef.current += 1;
    activeHostRef.current?.dispose();
    activeHostRef.current = null;
    activeHandleRef.current?.abort();
    activeHandleRef.current = null;
    setIsRunning(false);
  }, []);

  // Abort any active execution and dispose pending dialogs on unmount or tab change
  useEffect(() => {
    return () => {
      stopActiveRun();
    };
  }, [tab.id, stopActiveRun]);

  // Keep output scrolled to the latest entry without disturbing outer page scroll
  useEffect(() => {
    const el = outputContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [entries]);

  const handleRunCode = useCallback(async () => {
    stopActiveRun();
    const currentRunId = runIdRef.current;

    const runtime = consoleRuntimeRegistry.getForLanguage(language);
    if (!runtime) {
      setEntries((prev) => [
        ...prev,
        createEntry(
          "info",
          `Running ${language.toUpperCase()} in browser engine is ready.`,
        ),
      ]);
      return;
    }

    setIsRunning(true);
    let emittedOutputCount = 0;

    const host = createDialogConsoleHost(
      {
        emit(level, message) {
          if (runIdRef.current !== currentRunId) return;
          if (
            level === "log" ||
            level === "info" ||
            level === "warn" ||
            level === "error" ||
            level === "debug" ||
            level === "table" ||
            level === "result"
          ) {
            emittedOutputCount += 1;
          }
          setEntries((prev) => [...prev, createEntry(level, message)]);
        },
        clear() {
          if (runIdRef.current !== currentRunId) return;
          emittedOutputCount = 0;
          setEntries([createEntry("system", "Console cleared")]);
        },
      },
      `Console · ${name}`,
    );

    activeHostRef.current = host;
    const handle = runtime.execute(content, language, host);
    activeHandleRef.current = handle;

    const res = await handle.promise;
    if (runIdRef.current !== currentRunId) {
      return;
    }

    host.dispose();
    activeHostRef.current = null;
    activeHandleRef.current = null;

    if (res.aborted) {
      setEntries((prev) => [...prev, createEntry("system", "Execution stopped.")]);
    } else if (!res.success) {
      setEntries((prev) => [
        ...prev,
        createEntry("error", res.error ?? "Unknown error"),
      ]);
    } else if (emittedOutputCount === 0 && res.output) {
      setEntries((prev) => [...prev, createEntry("result", res.output)]);
    }

    setIsRunning(false);
  }, [content, language, name, stopActiveRun]);

  const handleStop = useCallback(() => {
    stopActiveRun();
    setEntries((prev) => [...prev, createEntry("system", "Execution stopped.")]);
  }, [stopActiveRun]);

  const handleClear = useCallback(() => {
    setEntries([createEntry("system", "Console cleared")]);
  }, []);

  // Inject trailing actions into unified PreviewPanel header
  useEffect(() => {
    setHeaderActions?.(
      <div className="flex items-center gap-1.5 select-none">
        {isRunning ? (
          <button
            onClick={handleStop}
            style={{
              backgroundColor: "var(--status-danger-bg)",
              borderColor: "var(--status-danger-border)",
              color: "var(--status-danger-text)",
            }}
            className="flex items-center gap-1 px-2.5 py-0.5 rounded border font-semibold hover:brightness-110 transition-all text-[0.625rem] cursor-pointer"
            title="Stop execution"
          >
            <Square className="w-2.5 h-2.5 fill-current" />
            <span>Stop</span>
          </button>
        ) : (
          <button
            onClick={handleRunCode}
            className="flex items-center gap-1 px-2.5 py-0.5 rounded bg-[var(--accent)] text-[var(--text-on-accent)] font-semibold hover:brightness-110 transition-all text-[0.625rem] cursor-pointer"
            title="Run Code"
          >
            <Play className="w-3 h-3 fill-current" />
            <span>Run</span>
          </button>
        )}
        <button
          onClick={handleClear}
          className="p-1 text-[var(--text-muted)] hover:text-[var(--text-highlight)] transition-colors rounded hover:bg-[var(--bg-surface-elevated)] cursor-pointer"
          title="Clear console"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>,
    );

    return () => setHeaderActions?.(null);
  }, [setHeaderActions, handleRunCode, handleClear, handleStop, isRunning]);

  return (
    <div className="h-full w-full flex flex-col bg-[var(--bg-statusbar)] text-[var(--text-main)] font-mono text-xs overflow-hidden select-none">
      {/* Output Stream */}
      <div
        ref={outputContainerRef}
        className="flex-1 p-4 overflow-auto space-y-1.5 select-text leading-relaxed"
      >
        {entries.map((entry) => (
          <div
            key={entry.id}
            style={getEntryStyle(entry.level)}
            className="flex items-start gap-2 whitespace-pre-wrap break-words"
          >
            <span className="shrink-0 opacity-80 text-[0.6875rem] leading-[1.35rem]">
              [{entry.timestamp}]
            </span>
            <span className="shrink-0 opacity-90 font-semibold text-[0.625rem] leading-[1.35rem] uppercase tracking-wider min-w-[3.1rem]">
              {getLevelPrefix(entry.level)}
            </span>
            <pre className="flex-1 whitespace-pre-wrap break-words font-mono m-0">
              {entry.message}
            </pre>
          </div>
        ))}
      </div>
    </div>
  );
};
