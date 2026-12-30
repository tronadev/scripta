import { useCallback, useEffect, useRef, useState } from "react";
import type React from "react";

export function extractSvgNaturalSize(
  svgEl: SVGSVGElement,
  fallbackZoom = 1,
): { width: number; height: number } | null {
  const viewBoxAttr = svgEl.getAttribute("viewBox");
  if (viewBoxAttr) {
    const parts = viewBoxAttr.trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
      return { width: parts[2], height: parts[3] };
    }
  }

  const baseVal = svgEl.viewBox?.baseVal;
  if (baseVal && baseVal.width > 0 && baseVal.height > 0) {
    return { width: baseVal.width, height: baseVal.height };
  }

  const attrW = svgEl.getAttribute("width") || "";
  const attrH = svgEl.getAttribute("height") || "";
  const parsedW = !attrW.includes("%") ? parseFloat(attrW) : 0;
  const parsedH = !attrH.includes("%") ? parseFloat(attrH) : 0;
  if (parsedW > 0 && parsedH > 0) {
    return { width: parsedW, height: parsedH };
  }

  const rect = svgEl.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0 && fallbackZoom > 0) {
    return {
      width: rect.width / fallbackZoom,
      height: rect.height / fallbackZoom,
    };
  }

  return null;
}

interface UseVectorPanZoomOptions {
  svgContent: string;
  active: boolean;
  autoFit?: boolean;
  autoFitKey?: string;
  initialZoom?: number;
  initialPan?: { x: number; y: number };
  onTransformChange?: (zoom: number, pan: { x: number; y: number }) => void;
}

export function useVectorPanZoom({
  svgContent,
  active,
  autoFit = true,
  autoFitKey,
  initialZoom,
  initialPan,
  onTransformChange,
}: UseVectorPanZoomOptions) {
  const [zoom, setZoom] = useState(initialZoom ?? 1);
  const [pan, setPan] = useState<{ x: number; y: number }>(
    initialPan ?? { x: 0, y: 0 },
  );
  const [isPanning, setIsPanning] = useState(false);

  const canvasRef = useRef<HTMLDivElement>(null);
  const svgWrapperRef = useRef<HTMLDivElement>(null);
  const hasInitialTransform =
    initialZoom !== undefined || initialPan !== undefined;
  const hasAutoFitForKeyRef = useRef<string | null>(
    hasInitialTransform && autoFitKey ? autoFitKey : null,
  );
  const onTransformChangeRef = useRef(onTransformChange);
  const isFirstTransformEffectRef = useRef(true);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(
    new Map(),
  );
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);

  useEffect(() => {
    onTransformChangeRef.current = onTransformChange;
  }, [onTransformChange]);

  useEffect(() => {
    if (isFirstTransformEffectRef.current) {
      isFirstTransformEffectRef.current = false;
      return;
    }
    onTransformChangeRef.current?.(zoom, pan);
  }, [zoom, pan]);

  const handleResetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  // Apply natural pixel size from viewBox so flex containers don't shrink-wrap
  // width="100%" SVGs down to ~300px, then optionally auto-fit once per key load.
  useEffect(() => {
    if (!svgContent || !active) {
      return;
    }

    const svgEl = svgWrapperRef.current?.querySelector("svg");
    if (svgEl) {
      const naturalSize = extractSvgNaturalSize(svgEl);
      if (naturalSize) {
        svgEl.style.width = `${naturalSize.width}px`;
        svgEl.style.height = `${naturalSize.height}px`;
        svgEl.style.maxWidth = "none";
      }
    }

    if (!autoFit) {
      return;
    }

    if (autoFitKey && hasAutoFitForKeyRef.current === autoFitKey) {
      return;
    }

    const frameId = window.requestAnimationFrame(() => {
      const container = canvasRef.current;
      const targetSvg = svgWrapperRef.current?.querySelector("svg");
      if (!container || !targetSvg) return;
      if (container.clientWidth <= 0 || container.clientHeight <= 0) return;

      const naturalSize = extractSvgNaturalSize(targetSvg);
      if (!naturalSize) return;

      const availW = Math.max(100, container.clientWidth - 48);
      const availH = Math.max(100, container.clientHeight - 48);
      const fitScale = Math.min(
        availW / naturalSize.width,
        availH / naturalSize.height,
        1.5,
      );
      const clampedZoom = Math.max(0.5, Number(fitScale.toFixed(2)));
      if (autoFitKey) {
        hasAutoFitForKeyRef.current = autoFitKey;
      }
      setZoom(clampedZoom);
      setPan({ x: 0, y: 0 });
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [svgContent, active, autoFit, autoFitKey]);

  const handleFitToView = useCallback(() => {
    const container = canvasRef.current;
    const svgEl = svgWrapperRef.current?.querySelector("svg");
    if (!container || !svgEl) return;

    const naturalSize = extractSvgNaturalSize(svgEl, zoom);
    if (!naturalSize) return;

    const availW = Math.max(100, container.clientWidth - 64);
    const availH = Math.max(100, container.clientHeight - 64);
    const fitScale = Math.min(
      availW / naturalSize.width,
      availH / naturalSize.height,
      2.5,
    );
    setZoom(Math.max(0.2, Number(fitScale.toFixed(2))));
    setPan({ x: 0, y: 0 });
  }, [zoom]);

  // Non-passive wheel listener for smooth mouse-wheel / trackpad zoom
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || !active) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      setZoom((prev) =>
        Math.max(0.2, Math.min(5, Number((prev * factor).toFixed(2)))),
      );
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [svgContent, active]);

  const getPointerDistance = (
    p1: { x: number; y: number },
    p2: { x: number; y: number },
  ) => Math.hypot(p2.x - p1.x, p2.y - p1.y);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointersRef.current.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
    });

    if (activePointersRef.current.size === 1) {
      setIsPanning(true);
      pinchStartDistRef.current = null;
    } else if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      pinchStartDistRef.current = getPointerDistance(pts[0], pts[1]);
      pinchStartZoomRef.current = zoom;
      setIsPanning(false);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prevPoint = activePointersRef.current.get(e.pointerId);
    if (!prevPoint) return;

    const nextPoint = { x: e.clientX, y: e.clientY };
    activePointersRef.current.set(e.pointerId, nextPoint);

    if (activePointersRef.current.size === 1) {
      const dx = nextPoint.x - prevPoint.x;
      const dy = nextPoint.y - prevPoint.y;
      setPan((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
    } else if (
      activePointersRef.current.size === 2 &&
      pinchStartDistRef.current &&
      pinchStartDistRef.current > 0
    ) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = getPointerDistance(pts[0], pts[1]);
      const nextZoom = Math.max(
        0.2,
        Math.min(
          5,
          Number(
            (
              pinchStartZoomRef.current *
              (dist / pinchStartDistRef.current)
            ).toFixed(2),
          ),
        ),
      );
      setZoom(nextZoom);
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (activePointersRef.current.size < 2) {
      pinchStartDistRef.current = null;
    }
    if (activePointersRef.current.size === 0) {
      setIsPanning(false);
    }
  };

  return {
    zoom,
    setZoom,
    pan,
    isPanning,
    canvasRef,
    svgWrapperRef,
    handleFitToView,
    handleResetView,
    pointerHandlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerEnd,
      onPointerCancel: handlePointerEnd,
    },
  };
}
