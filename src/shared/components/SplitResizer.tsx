import React from "react";

interface SplitResizerProps {
  onMouseDown: (e: React.MouseEvent<HTMLDivElement>) => void;
  onDoubleClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  isDragging?: boolean;
  title?: string;
}

export const SplitResizer: React.FC<SplitResizerProps> = ({
  onMouseDown,
  onDoubleClick,
  isDragging = false,
  title = "Drag to resize",
}) => {
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      onMouseDown={onMouseDown}
      onDoubleClick={onDoubleClick}
      title={title}
      data-dragging={isDragging ? "true" : "false"}
      className="relative w-px shrink-0 z-20 select-none group cursor-col-resize"
    >
      {/* Expanded invisible hit target for easy grabbing */}
      <div className="absolute inset-y-0 -inset-x-1 cursor-col-resize" />

      {/* Visual divider: 1px at rest, expands to 3px on hover/drag without shifting layout */}
      <div
        className={`absolute inset-y-0 left-1/2 -translate-x-1/2 pointer-events-none transition-[width,background-color] duration-150 ${
          isDragging
            ? "w-[3px] bg-[var(--accent)]"
            : "w-px bg-[var(--border-color)] group-hover:w-[3px] group-hover:bg-[var(--accent-blue)] group-hover:delay-100"
        }`}
      />
    </div>
  );
};
