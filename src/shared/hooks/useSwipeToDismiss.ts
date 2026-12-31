import { useCallback, useRef, useState } from "react";
import type { RefObject, TouchEvent as ReactTouchEvent } from "react";

export type SwipeDismissDirection = "down" | "left" | "right";

export interface UseSwipeToDismissOptions {
  enabled: boolean;
  onDismiss: () => void;
  direction?: SwipeDismissDirection;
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
  offsetX: number;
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
 * Touch swipe-to-dismiss hook for mobile overlays (bottom sheets and side drawers).
 * - `direction`: `"down"` (default for bottom sheets), `"left"` (left drawers), or `"right"` (right drawers).
 * - `handleProps`: attach to the drag handle/header (always responds to matching drags).
 * - `contentProps`: attach to the scrollable body (for `"down"`, only activates when `scrollTop <= 0`).
 */
export function useSwipeToDismiss({
  enabled,
  onDismiss,
  direction = "down",
  scrollContainerRef,
  thresholdPx = DEFAULT_THRESHOLD_PX,
  velocityThreshold = DEFAULT_VELOCITY_THRESHOLD,
}: UseSwipeToDismissOptions): UseSwipeToDismissResult {
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const trackingRef = useRef(false);
  const draggingRef = useRef(false);
  const fromContentRef = useRef(false);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const startTimeRef = useRef(0);
  const lastDistanceRef = useRef(0);

  const resetGesture = useCallback(() => {
    trackingRef.current = false;
    draggingRef.current = false;
    fromContentRef.current = false;
    lastDistanceRef.current = 0;
    setIsDragging(false);
    setOffsetX(0);
    setOffsetY(0);
  }, []);

  const beginTouch = useCallback(
    (e: ReactTouchEvent, fromContent: boolean) => {
      if (!enabled || e.touches.length !== 1) return;
      if (fromContent && direction === "down") {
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
      lastDistanceRef.current = 0;
    },
    [enabled, direction, scrollContainerRef],
  );

  const moveTouch = useCallback(
    (e: ReactTouchEvent) => {
      if (!enabled || !trackingRef.current || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dx = touch.clientX - startXRef.current;
      const dy = touch.clientY - startYRef.current;

      if (!draggingRef.current) {
        if (fromContentRef.current && direction === "down") {
          const scroller = scrollContainerRef?.current;
          if (scroller && scroller.scrollTop > 0) {
            trackingRef.current = false;
            return;
          }
        }
        if (Math.abs(dx) < DIRECTION_LOCK_PX && Math.abs(dy) < DIRECTION_LOCK_PX) {
          return;
        }
        const isValidDirection =
          direction === "down"
            ? dy > 0 && Math.abs(dx) <= Math.abs(dy)
            : direction === "left"
              ? dx < 0 && Math.abs(dx) > Math.abs(dy)
              : dx > 0 && Math.abs(dx) > Math.abs(dy);

        if (!isValidDirection) {
          trackingRef.current = false;
          return;
        }
        draggingRef.current = true;
        setIsDragging(true);
      }

      if (direction === "down") {
        const nextY = Math.max(0, dy);
        lastDistanceRef.current = nextY;
        setOffsetY(nextY);
      } else if (direction === "left") {
        const nextX = Math.min(0, dx);
        lastDistanceRef.current = -nextX;
        setOffsetX(nextX);
      } else {
        const nextX = Math.max(0, dx);
        lastDistanceRef.current = nextX;
        setOffsetX(nextX);
      }
    },
    [enabled, direction, scrollContainerRef],
  );

  const endTouch = useCallback(() => {
    if (!trackingRef.current) return;
    const wasDragging = draggingRef.current;
    const distance = lastDistanceRef.current;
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
    offsetX,
    offsetY,
    isDragging,
    prefersReducedMotion: getPrefersReducedMotion(),
    handleProps,
    contentProps,
  };
}
