import { formatDateTime } from "../../../../core/utils/dateUtils";
import type { SyncedWorkspaceFileInfo } from "../../services/workspaceSyncService";

export function formatRelativeSyncTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 15) return "Just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}h ago`;
  return formatDateTime(timestamp);
}

export function getShortWorkspaceId(workspaceId: string): string {
  return workspaceId.slice(0, 6);
}

export function getDuplicateWorkspaceNames(
  files: SyncedWorkspaceFileInfo[],
): Set<string> {
  const counts = new Map<string, number>();
  for (const file of files) {
    const key = file.name.trim().toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const duplicates = new Set<string>();
  for (const [key, count] of counts) {
    if (count > 1) duplicates.add(key);
  }
  return duplicates;
}
