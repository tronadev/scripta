import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import { useEditorStore } from "../../tabs/store";
import type { FileTab } from "../../../core/types/file.types";
import type { TabAssetRef } from "../services/tabGroupAssetResolver";

export type GroupedAssetKind = "html" | "css";

const EMPTY_STRINGS: string[] = [];
const EMPTY_SIBLINGS: readonly TabAssetRef[] = [];

function matchesAssetKind(tab: FileTab, kind: GroupedAssetKind): boolean {
  const lower = tab.name.toLowerCase();
  if (kind === "html") {
    return (
      tab.language === "html" ||
      lower.endsWith(".html") ||
      lower.endsWith(".htm")
    );
  }
  return tab.language === "css" || lower.endsWith(".css");
}

/**
 * Subscribes only to sibling tabs of the specified kind inside the same TabGroup.
 * Avoids re-rendering previews when unrelated tabs elsewhere in the workspace change.
 * Note: we flatten to primitive tuples for useShallow comparison, then memoize the
 * projected TabAssetRef[] so downstream effects/memos keep stable references.
 */
export function useGroupedSiblingTabs(
  tabId: string,
  groupId: string | undefined,
  kind: GroupedAssetKind,
): readonly TabAssetRef[] {
  const flat = useEditorStore(
    useShallow((state) => {
      if (!groupId) return EMPTY_STRINGS;
      const out: string[] = [];
      for (const tab of state.tabs) {
        if (
          tab.id !== tabId &&
          tab.groupId === groupId &&
          matchesAssetKind(tab, kind)
        ) {
          out.push(tab.id, tab.name, tab.content);
        }
      }
      return out.length === 0 ? EMPTY_STRINGS : out;
    }),
  );

  return useMemo(() => {
    if (!groupId || flat.length === 0) return EMPTY_SIBLINGS;

    const result: TabAssetRef[] = [];
    for (let i = 0; i < flat.length; i += 3) {
      result.push({
        id: flat[i],
        name: flat[i + 1],
        content: flat[i + 2],
      });
    }
    return result;
  }, [groupId, flat]);
}
