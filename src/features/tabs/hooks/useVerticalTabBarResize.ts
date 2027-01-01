import { useCallback, useEffect, useRef, useState } from "react";
import type React from "react";
import type { TabBarPosition } from "../../../core/types/file.types";
import {
  TAB_BAR_WIDTH,
  clampTabBarWidth,
} from "../../../core/constants/tabBar";

interface UseVerticalTabBarResizeOptions {
  position: TabBarPosition;
  width: number;
  onWidthChange: (width: number) => void;
}

export function useVerticalTabBarResize({
  position,
  width,
  onWidthChange,
}: UseVerticalTabBarResizeOptions) {
  const [isDragging, setIsDragging] = useState(false);
  const isDraggingRef = useRef(false);
  const startXRef = useRef(0);
  const startWidthRef = useRef(width);
  const positionRef = useRef(position);
  const onWidthChangeRef = useRef(onWidthChange);

  useEffect(() => {
    positionRef.current = position;
    onWidthChangeRef.current = onWidthChange;
  }, [position, onWidthChange]);

  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      e.preventDefault();
      isDraggingRef.current = true;
      startXRef.current = e.clientX;
      startWidthRef.current = clampTabBarWidth(width, window.innerWidth);
      setIsDragging(true);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    },
    [width],
  );

  const handleDoubleClick = useCallback(() => {
    onWidthChangeRef.current(TAB_BAR_WIDTH.DEFAULT);
  }, []);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDraggingRef.current) return;
      const delta =
        positionRef.current === "right"
          ? startXRef.current - e.clientX
          : e.clientX - startXRef.current;
      const nextWidth = clampTabBarWidth(
        startWidthRef.current + delta,
        window.innerWidth,
      );
      onWidthChangeRef.current(nextWidth);
    };

    const handleMouseUp = () => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      setIsDragging(false);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      if (isDraggingRef.current) {
        isDraggingRef.current = false;
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
      }
    };
  }, []);

  return {
    isDragging,
    handleMouseDown,
    handleDoubleClick,
  };
}
