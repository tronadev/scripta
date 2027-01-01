import React, { useRef } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import type { TabGroup } from "../../../core/types/file.types";
import { TAB_GROUP_COLOR_MAP } from "../../../core/constants/tabGroups";
import { toGroupHeaderId } from "../hooks/useTabBarDnd";

export interface TabGroupChipProps {
  group: TabGroup;
  tabCount: number;
  hiddenCount?: number;
  isVertical: boolean;
  onToggleCollapse: (groupId: string) => void;
  onContextMenu: (e: React.MouseEvent, group: TabGroup) => void;
  onLongPress: (group: TabGroup, x: number, y: number) => void;
}

export const TabGroupChip: React.FC<TabGroupChipProps> = ({
  group,
  tabCount,
  hiddenCount = 0,
  isVertical,
  onToggleCollapse,
  onContextMenu,
  onLongPress,
}) => {
  const colorVar = TAB_GROUP_COLOR_MAP[group.color] || "var(--accent-blue)";
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
    isOver,
  } = useSortable({
    id: toGroupHeaderId(group.id),
  });
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggeredRef = useRef(false);

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : undefined,
  };

  const clearTimer = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  return (
    <button
      ref={setNodeRef}
      style={style}
      {...attributes}
      type="button"
      onClick={() => {
        if (longPressTriggeredRef.current) {
          longPressTriggeredRef.current = false;
          return;
        }
        onToggleCollapse(group.id);
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        clearTimer();
        onContextMenu(e, group);
      }}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        clearTimer();
        longPressTriggeredRef.current = false;
        const x = e.clientX;
        const y = e.clientY;
        holdTimerRef.current = setTimeout(() => {
          longPressTriggeredRef.current = true;
          onLongPress(group, x, y);
        }, 400);
      }}
      onPointerUp={clearTimer}
      onPointerLeave={clearTimer}
      onPointerCancel={clearTimer}
      className={`group flex items-center gap-1.5 border border-[var(--border-color)] text-[0.6875rem] font-semibold transition-colors shrink-0 cursor-pointer select-none ${
        isDragging ? "opacity-40 ring-2 ring-dashed ring-[var(--accent)]" : ""
      } ${isOver && !isDragging ? "ring-2 ring-[var(--accent)]" : ""} ${
        isVertical
          ? "w-full rounded px-2 py-1 mt-1 bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-tab-hover)] text-[var(--text-main)]"
          : "h-[28px] rounded-t px-2.5 bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] text-[var(--text-main)]"
      }`}
      title={`${group.name} (${tabCount} ${tabCount === 1 ? "tab" : "tabs"} total${hiddenCount > 0 ? `, ${hiddenCount} hidden` : ""}) • Drag dot to reorder group, Click to ${group.collapsed ? "expand" : "collapse"}, Right-click for options`}
    >
      <span
        {...listeners}
        onClick={(e) => e.stopPropagation()}
        title="Drag to reorder group"
        className="shrink-0 flex items-center justify-center p-1 -m-1 rounded hover:bg-[var(--bg-surface-elevated)] cursor-grab active:cursor-grabbing touch-none"
      >
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: colorVar }}
        />
      </span>
      <span className="truncate max-w-[100px]">{group.name}</span>
      {group.collapsed && (
        <span className="text-[0.625rem] font-mono text-[var(--text-muted)]">
          {hiddenCount > 0 && hiddenCount < tabCount
            ? `+${hiddenCount}`
            : `(${tabCount})`}
        </span>
      )}
      {group.collapsed ? (
        <ChevronRight className="w-3 h-3 text-[var(--text-muted)] shrink-0 ml-auto" />
      ) : isVertical ? (
        <ChevronDown className="w-3 h-3 text-[var(--text-muted)] shrink-0 ml-auto" />
      ) : (
        <ChevronLeft className="w-3 h-3 text-[var(--text-muted)] shrink-0 ml-auto" />
      )}
    </button>
  );
};
