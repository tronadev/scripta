import { useState, useRef, useEffect, useCallback } from "react";

export interface UseCopyFeedbackResult {
  copiedKey: string | null;
  copyText: (text: string, key: string) => void;
}

/**
 * Shared clipboard copy hook with auto-clearing visual confirmation key.
 */
export function useCopyFeedback(durationMs = 1500): UseCopyFeedbackResult {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const copyText = useCallback(
    (text: string, key: string) => {
      navigator.clipboard?.writeText(text);
      setCopiedKey(key);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setCopiedKey(null);
        timerRef.current = null;
      }, durationMs);
    },
    [durationMs],
  );

  return { copiedKey, copyText };
}
