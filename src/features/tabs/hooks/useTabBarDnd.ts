import { useState } from "react";
import { PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import type {
  DragEndEvent,
  DragMoveEvent,
  DragStartEvent,
} from "@dnd-kit/core";
import type { FileTab, TabGroup } from "../../../core/types/file.types";
import { useEditorStore } from "../store";

export const TABBAR_END_ID = "tabbar-end";
const GROUP_HEADER_PREFIX = "group-header:";

export const toGroupHeaderId = (groupId: string): string =>
  `${GROUP_HEADER_PREFIX}${groupId}`;

export const parseGroupHeaderId = (id: string): string | null =>
  id.startsWith(GROUP_HEADER_PREFIX)
    ? id.slice(GROUP_HEADER_PREFIX.length)
    : null;

const isCrossAxisDetach = (
  delta: { x: number; y: number },
  isVertical: boolean,
): boolean =>
  isVertical ? Math.abs(delta.x) >= 64 : Math.abs(delta.y) >= 48;

interface UseTabBarDndOptions {
  tabs: FileTab[];
  tabGroups: TabGroup[];
  isVertical: boolean;
  isWrapped?: boolean;
}

export function useTabBarDnd({
  tabs,
  tabGroups,
  isVertical,
  isWrapped = false,
}: UseTabBarDndOptions) {
  const reorderTabs = useEditorStore((s) => s.reorderTabs);
  const assignTabToGroup = useEditorStore((s) => s.assignTabToGroup);
  const moveTabToEnd = useEditorStore((s) => s.moveTabToEnd);
  const moveTabGroupToTarget = useEditorStore((s) => s.moveTabGroupToTarget);

  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [isDetachIntent, setIsDetachIntent] = useState(false);

  // Requires 8px movement before dragging begins so normal clicks/taps pass through cleanly
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
  );

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragId(String(event.active.id));
    setIsDetachIntent(false);
  };

  const handleDragMove = (event: DragMoveEvent) => {
    const activeId = String(event.active.id);
    if (parseGroupHeaderId(activeId) !== null) {
      if (isDetachIntent) setIsDetachIntent(false);
      return;
    }

    const draggedTab = tabs.find((t) => t.id === activeId);
    if (!draggedTab?.groupId) {
      if (isDetachIntent) setIsDetachIntent(false);
      return;
    }

    const nextIntent = !isWrapped && isCrossAxisDetach(event.delta, isVertical);
    if (nextIntent !== isDetachIntent) {
      setIsDetachIntent(nextIntent);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over, delta } = event;
    const activeId = String(active.id);
    setActiveDragId(null);
    setIsDetachIntent(false);

    const sourceGroupId = parseGroupHeaderId(activeId);

    // 0. Cross-axis pull gesture detaches a grouped tab from its group (single-axis strips only)
    if (sourceGroupId === null && !isWrapped) {
      const draggedTab = tabs.find((t) => t.id === activeId);
      if (draggedTab?.groupId && isCrossAxisDetach(delta, isVertical)) {
        assignTabToGroup(draggedTab.id, null);
        return;
      }
    }

    if (!over || active.id === over.id) return;

    const overId = String(over.id);
    const targetGroupId = parseGroupHeaderId(overId);

    // 1. Dragging a whole tab group via its color dot
    if (sourceGroupId !== null) {
      if (overId === TABBAR_END_ID) {
        moveTabGroupToTarget(sourceGroupId, { type: "end" });
      } else if (targetGroupId !== null) {
        moveTabGroupToTarget(sourceGroupId, {
          type: "group",
          groupId: targetGroupId,
        });
      } else {
        moveTabGroupToTarget(sourceGroupId, { type: "tab", tabId: overId });
      }
      return;
    }

    // 2. Dragging a tab into the trailing end zone (ungroup + move to end)
    if (overId === TABBAR_END_ID) {
      moveTabToEnd(activeId);
      return;
    }

    // 3. Dragging a tab onto a group header chip (join group)
    if (targetGroupId !== null) {
      const activeTab = tabs.find((t) => t.id === activeId);
      if (activeTab && !activeTab.isPinned) {
        assignTabToGroup(activeTab.id, targetGroupId);
      }
      return;
    }

    // 4. Dragging a tab onto another tab
    const fromIndex = tabs.findIndex((t) => t.id === activeId);
    const toIndex = tabs.findIndex((t) => t.id === overId);
    if (fromIndex !== -1 && toIndex !== -1) {
      reorderTabs(fromIndex, toIndex);
    }
  };

  const handleDragCancel = () => {
    setActiveDragId(null);
    setIsDetachIntent(false);
  };

  const activeGroupId =
    activeDragId !== null ? parseGroupHeaderId(activeDragId) : null;
  const isDraggingAnyGroup = activeGroupId !== null;
  const activeDragGroup =
    activeGroupId !== null
      ? tabGroups.find((g) => g.id === activeGroupId) ?? null
      : null;
  const activeDragTab =
    activeDragId !== null && activeGroupId === null
      ? tabs.find((t) => t.id === activeDragId) ?? null
      : null;

  return {
    sensors,
    activeDragId,
    isDraggingAnyGroup,
    isDetachIntent,
    activeDragGroup,
    activeDragTab,
    handleDragStart,
    handleDragMove,
    handleDragEnd,
    handleDragCancel,
  };
}
