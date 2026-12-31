import { useCallback, useRef, useState } from "react";
import type { RefObject, TouchEvent as ReactTouchEvent } from "react";

export interface UseSwipeToDismissOptions {
  enabled: boolean;
  onDismiss: () => void;
  scrollContainerRef?: RefObject<HTMLElement | null>;
  thresholdPx?: number;
  velocityThreshold?: number;
}

interface TouchHandlers {
  onTouchStart: (e: ReactTouchEvent) => void;
  onTouchMove: (e: ReactTouchEvent) => void;
  onTouchEnd: () => void;
  onTouchCancel: () => void;
}

export interface UseSwipeToDismissResult {
  offsetY: number;
  isDragging: boolean;
  prefersReducedMotion: boolean;
  handleProps: TouchHandlers;
  contentProps: TouchHandlers;
}

const DEFAULT_THRESHOLD_PX = 80;
const DEFAULT_VELOCITY_THRESHOLD = 0.45;
const MIN_FLICK_DISTANCE_PX = 28;
const DIRECTION_LOCK_PX = 8;

function getPrefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Touch swipe-down-to-dismiss hook for mobile bottom sheets.
 * - `handleProps`: attach to the drag handle/header (always responds to downward drags).
 * - `contentProps`: attach to the scrollable body (only activates when `scrollTop <= 0`).
 */
export function useSwipeToDismiss({
  enabled,
  onDismiss,
  scrollContainerRef,
  thresholdPx = DEFAULT_THRESHOLD_PX,
  velocityThreshold = DEFAULT_VELOCITY_THRESHOLD,
}: UseSwipeToDismissOptions): UseSwipeToDismissResult {
  const [offsetY, setOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const trackingRef = useRef(false);
  const draggingRef = useRef(false);
  const fromContentRef = useRef(false);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const startTimeRef = useRef(0);
  const lastOffsetRef = useRef(0);

  const resetGesture = useCallback(() => {
    trackingRef.current = false;
    draggingRef.current = false;
    fromContentRef.current = false;
    lastOffsetRef.current = 0;
    setIsDragging(false);
    setOffsetY(0);
  }, []);

  const beginTouch = useCallback(
    (e: ReactTouchEvent, fromContent: boolean) => {
      if (!enabled || e.touches.length !== 1) return;
      if (fromContent) {
        const scroller = scrollContainerRef?.current;
        if (scroller && scroller.scrollTop > 0) {
          return;
        }
      }
      const touch = e.touches[0];
      trackingRef.current = true;
      draggingRef.current = false;
      fromContentRef.current = fromContent;
      startXRef.current = touch.clientX;
      startYRef.current = touch.clientY;
      startTimeRef.current = Date.now();
      lastOffsetRef.current = 0;
    },
    [enabled, scrollContainerRef],
  );

  const moveTouch = useCallback(
    (e: ReactTouchEvent) => {
      if (!enabled || !trackingRef.current || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dx = touch.clientX - startXRef.current;
      const dy = touch.clientY - startYRef.current;

      if (!draggingRef.current) {
        if (fromContentRef.current) {
          const scroller = scrollContainerRef?.current;
          if (scroller && scroller.scrollTop > 0) {
            trackingRef.current = false;
            return;
          }
        }
        if (Math.abs(dx) < DIRECTION_LOCK_PX && Math.abs(dy) < DIRECTION_LOCK_PX) {
          return;
        }
        // Ignore upward scrolls or predominantly horizontal swipes
        if (dy <= 0 || Math.abs(dx) > Math.abs(dy)) {
          trackingRef.current = false;
          return;
        }
        draggingRef.current = true;
        setIsDragging(true);
      }

      const nextOffset = Math.max(0, dy);
      lastOffsetRef.current = nextOffset;
      setOffsetY(nextOffset);
    },
    [enabled, scrollContainerRef],
  );

  const endTouch = useCallback(() => {
    if (!trackingRef.current) return;
    const wasDragging = draggingRef.current;
    const distance = lastOffsetRef.current;
    const elapsed = Math.max(1, Date.now() - startTimeRef.current);
    const velocity = distance / elapsed;

    resetGesture();

    if (
      wasDragging &&
      (distance >= thresholdPx ||
        (distance >= MIN_FLICK_DISTANCE_PX && velocity >= velocityThreshold))
    ) {
      onDismiss();
    }
  }, [onDismiss, resetGesture, thresholdPx, velocityThreshold]);

  const handleProps: TouchHandlers = {
    onTouchStart: (e) => beginTouch(e, false),
    onTouchMove: moveTouch,
    onTouchEnd: endTouch,
    onTouchCancel: resetGesture,
  };

  const contentProps: TouchHandlers = {
    onTouchStart: (e) => beginTouch(e, true),
    onTouchMove: moveTouch,
    onTouchEnd: endTouch,
    onTouchCancel: resetGesture,
  };

  return {
    offsetY,
    isDragging,
    prefersReducedMotion: getPrefersReducedMotion(),
    handleProps,
    contentProps,
  };
}
