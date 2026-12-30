import React from "react";
import type { VectorCanvasBackground } from "./vectorCanvasOptions";

interface VectorCanvasProps {
  svgContent: string;
  zoom: number;
  pan: { x: number; y: number };
  isPanning: boolean;
  canvasRef: React.RefObject<HTMLDivElement | null>;
  svgWrapperRef: React.RefObject<HTMLDivElement | null>;
  pointerHandlers: {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => void;
    onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => void;
    onPointerCancel: (e: React.PointerEvent<HTMLDivElement>) => void;
  };
  background?: VectorCanvasBackground;
  paddingClassName?: string;
  hintText?: string;
}

const BG_SURFACE_CLASS: Record<VectorCanvasBackground, string> = {
  dots: "bg-canvas-dots",
  light: "bg-white",
  dark: "bg-[#0f172a]",
};

export const VectorCanvas: React.FC<VectorCanvasProps> = ({
  svgContent,
  zoom,
  pan,
  isPanning,
  canvasRef,
  svgWrapperRef,
  pointerHandlers,
  background = "dots",
  paddingClassName = "p-6",
  hintText = "Drag to pan • Scroll or Pinch to zoom",
}) => {
  return (
    <div
      ref={canvasRef}
      {...pointerHandlers}
      className={`flex-1 w-full h-full overflow-hidden flex items-center justify-center relative select-none touch-none ${
        BG_SURFACE_CLASS[background]
      } ${isPanning ? "cursor-grabbing" : "cursor-grab"}`}
    >
      <div
        ref={svgWrapperRef}
        className={`shrink-0 transition-transform duration-75 ease-out flex items-center justify-center ${paddingClassName}`}
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: "center center",
        }}
        dangerouslySetInnerHTML={{ __html: svgContent }}
      />

      {hintText && (
        <div className="pointer-events-none absolute bottom-2 right-3 text-[0.625rem] text-[var(--text-muted)] opacity-60 select-none">
          {hintText}
        </div>
      )}
    </div>
  );
};
