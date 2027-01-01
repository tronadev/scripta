import type { ConsoleDialogResult, SabChannelBuffers } from "./types";

const STATE_IDLE = 0;
const STATE_READY = 1;
const CONTROL_STATE_INDEX = 0;
const CONTROL_LENGTH_INDEX = 1;
const DEFAULT_DATA_BYTES = 64 * 1024;

/**
 * Detects whether synchronous Worker <-> Main blocking via SharedArrayBuffer
 * and Atomics.wait is supported in the current runtime environment.
 */
export function isSabSyncSupported(): boolean {
  try {
    return (
      typeof globalThis.crossOriginIsolated === "boolean" &&
      globalThis.crossOriginIsolated &&
      typeof SharedArrayBuffer !== "undefined" &&
      typeof Atomics !== "undefined" &&
      typeof Atomics.wait === "function"
    );
  } catch {
    return false;
  }
}

export function createSabChannel(
  dataBytes = DEFAULT_DATA_BYTES,
): SabChannelBuffers {
  return {
    controlBuffer: new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT * 2),
    dataBuffer: new SharedArrayBuffer(dataBytes),
  };
}

export function writeSabResponse(
  sab: SabChannelBuffers,
  value: ConsoleDialogResult,
): void {
  const control = new Int32Array(sab.controlBuffer);
  const dataView = new Uint8Array(sab.dataBuffer);
  const encoder = new TextEncoder();
  const encoded = encoder.encode(JSON.stringify({ value }));

  if (encoded.byteLength > dataView.byteLength) {
    const fallback = encoder.encode(JSON.stringify({ value: null }));
    dataView.set(fallback, 0);
    Atomics.store(control, CONTROL_LENGTH_INDEX, fallback.byteLength);
  } else {
    dataView.set(encoded, 0);
    Atomics.store(control, CONTROL_LENGTH_INDEX, encoded.byteLength);
  }

  Atomics.store(control, CONTROL_STATE_INDEX, STATE_READY);
  Atomics.notify(control, CONTROL_STATE_INDEX, 1);
}

export function waitSabResponse(sab: SabChannelBuffers): ConsoleDialogResult {
  const control = new Int32Array(sab.controlBuffer);
  const dataView = new Uint8Array(sab.dataBuffer);

  Atomics.wait(control, CONTROL_STATE_INDEX, STATE_IDLE);
  const byteLength = Atomics.load(control, CONTROL_LENGTH_INDEX);
  const copy = new Uint8Array(byteLength);
  copy.set(dataView.subarray(0, byteLength));
  Atomics.store(control, CONTROL_STATE_INDEX, STATE_IDLE);
  Atomics.store(control, CONTROL_LENGTH_INDEX, 0);

  if (byteLength === 0) return null;
  const decoded = new TextDecoder().decode(copy);
  try {
    const parsed = JSON.parse(decoded) as { value?: ConsoleDialogResult };
    return parsed.value;
  } catch {
    return null;
  }
}
