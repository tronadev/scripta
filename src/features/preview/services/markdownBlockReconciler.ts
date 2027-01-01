/**
 * Pure key-reconciliation utility for block-level React Markdown rendering.
 *
 * Assigns stable `id` keys across document edits so unchanged blocks (Mermaid
 * diagrams, interactive File Trees, code blocks, tables) never unmount/remount
 * when unrelated blocks above or below them are edited.
 */

export interface ReconcilableBlock {
  kind: string;
  id: string;
  fingerprint: string;
}

/**
 * Creates a monotonically increasing block ID generator scoped to an adapter instance.
 */
export function createBlockIdGenerator(prefix = "md-blk"): () => string {
  let seq = 0;
  return () => `${prefix}-${++seq}`;
}

/**
 * Reconciles `nextBlocks` against `prevBlocks`:
 * 1. Exact matches (`kind` + `fingerprint`) inherit the first unused previous `id`.
 * 2. In-place edits at the same index with the same `kind` inherit the unused
 *    previous `id` so React updates props instead of remounting (preserving local
 *    UI state like collapsed folders, Raw toggle, and last rendered Mermaid SVG).
 * 3. Newly inserted blocks receive a fresh `id` from `nextId`.
 */
export function reconcileBlockKeys<T extends ReconcilableBlock>(
  prevBlocks: readonly T[],
  nextBlocks: readonly T[],
  nextId: () => string,
): T[] {
  if (prevBlocks.length === 0) {
    return nextBlocks.map((block) => ({
      ...block,
      id: block.id || nextId(),
    }));
  }

  const usedPrevIndices = new Set<number>();
  const exactPool = new Map<string, number[]>();

  for (let i = 0; i < prevBlocks.length; i++) {
    const prev = prevBlocks[i];
    const key = `${prev.kind}\u0000${prev.fingerprint}`;
    const bucket = exactPool.get(key);
    if (bucket) {
      bucket.push(i);
    } else {
      exactPool.set(key, [i]);
    }
  }

  const assignedIds: Array<string | null> = new Array(nextBlocks.length).fill(null);

  // Pass 1: Exact `kind + fingerprint` matches (handles insertions/deletions above).
  for (let i = 0; i < nextBlocks.length; i++) {
    const next = nextBlocks[i];
    const key = `${next.kind}\u0000${next.fingerprint}`;
    const bucket = exactPool.get(key);
    if (!bucket) continue;
    while (bucket.length > 0) {
      const candidateIdx = bucket.shift()!;
      if (!usedPrevIndices.has(candidateIdx)) {
        usedPrevIndices.add(candidateIdx);
        assignedIds[i] = prevBlocks[candidateIdx].id;
        break;
      }
    }
  }

  // Pass 2: Same-index, same-kind in-place edits (preserves state while typing inside a block).
  for (let i = 0; i < nextBlocks.length; i++) {
    if (assignedIds[i] !== null) continue;
    if (i < prevBlocks.length && !usedPrevIndices.has(i)) {
      const prev = prevBlocks[i];
      if (prev.kind === nextBlocks[i].kind) {
        usedPrevIndices.add(i);
        assignedIds[i] = prev.id;
      }
    }
  }

  // Pass 3: Assign fresh IDs for truly new blocks.
  return nextBlocks.map((block, i) => ({
    ...block,
    id: assignedIds[i] ?? nextId(),
  }));
}
