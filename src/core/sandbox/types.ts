export type ConsoleLogLevel =
  | "log"
  | "info"
  | "warn"
  | "error"
  | "debug"
  | "table"
  | "result"
  | "system"
  | "dialog";

export interface ConsoleEntry {
  id: string;
  level: ConsoleLogLevel;
  message: string;
  timestamp: string;
}

export type ConsoleDialogKind = "prompt" | "confirm" | "alert";

export interface ConsoleDialogRequest {
  requestId: number;
  kind: ConsoleDialogKind;
  message: string;
  defaultValue?: string;
}

export type ConsoleDialogResult = string | boolean | null | undefined;

export interface ConsoleOutputPort {
  emit(level: ConsoleLogLevel, message: string): void;
  clear(): void;
}

export interface ConsoleDialogPort {
  prompt(message: string, defaultValue?: string): Promise<string | null>;
  confirm(message: string): Promise<boolean>;
  alert(message: string): Promise<void>;
}

export interface ConsoleHostPort
  extends ConsoleOutputPort,
    Partial<ConsoleDialogPort> {}

export type ConsoleTransportMode = "sab-sync" | "async-rpc";

export interface ConsoleExecutionOptions {
  timeoutMs?: number;
  host?: ConsoleHostPort;
  signal?: AbortSignal;
  preferSab?: boolean;
}

export interface ConsoleExecutionResult {
  success: boolean;
  output: string;
  error: string | null;
  aborted?: boolean;
  timedOut?: boolean;
  transport: ConsoleTransportMode;
  durationMs: number;
}

export interface ConsoleExecutionHandle {
  promise: Promise<ConsoleExecutionResult>;
  abort: () => void;
}

/** Legacy facade result kept for backward compatibility */
export interface ConsoleEvalResult {
  success: boolean;
  output: string;
  error: string | null;
}

export interface SabChannelBuffers {
  controlBuffer: SharedArrayBuffer;
  dataBuffer: SharedArrayBuffer;
}

export type ConsoleMainToWorkerMessage =
  | {
      mode: "eval-console";
      code: string;
      transport?: ConsoleTransportMode;
      sab?: SabChannelBuffers;
    }
  | {
      type: "dialog-response";
      requestId: number;
      value: ConsoleDialogResult;
    };

export type ConsoleWorkerToMainMessage =
  | {
      type: "console-entry";
      level: ConsoleLogLevel;
      message: string;
    }
  | {
      type: "console-clear";
    }
  | {
      type: "dialog-request";
      requestId: number;
      kind: ConsoleDialogKind;
      message: string;
      defaultValue?: string;
      syncSab: boolean;
    }
  | {
      mode: "eval-console";
      success: boolean;
      output: string;
      error: string | null;
      durationMs: number;
    };
