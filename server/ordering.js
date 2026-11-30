export const POSITION_STEP = 1000;

/**
 * Computes a new integer position for inserting an item at `targetIndex`
 * among `orderedItems` (already sorted ascending by `position`, excluding the moving item).
 */
export function computeInsertPosition(orderedItems, targetIndex) {
  const count = orderedItems.length;
  if (count === 0) {
    return { position: POSITION_STEP, needsRebalance: false };
  }

  const clampedIndex = Math.max(0, Math.min(targetIndex, count));

  if (clampedIndex === 0) {
    const firstPos = orderedItems[0].position;
    if (firstPos > 1) {
      return { position: Math.floor(firstPos / 2), needsRebalance: false };
    }
    return { position: POSITION_STEP, needsRebalance: true };
  }

  if (clampedIndex === count) {
    const lastPos = orderedItems[count - 1].position;
    return { position: lastPos + POSITION_STEP, needsRebalance: false };
  }

  const prevPos = orderedItems[clampedIndex - 1].position;
  const nextPos = orderedItems[clampedIndex].position;
  if (nextPos - prevPos > 1) {
    return { position: Math.floor((prevPos + nextPos) / 2), needsRebalance: false };
  }

  return { position: POSITION_STEP, needsRebalance: true };
}

/**
 * Rebalances positions cleanly to 1000, 2000, 3000... for a list of item IDs.
 */
export function rebalanceOrderedIds(db, tableName, orderedIds) {
  const allowedTables = new Set(['lists', 'cards']);
  if (!allowedTables.has(tableName)) {
    throw new Error(`Invalid table for rebalance: ${tableName}`);
  }
  const stmt = db.prepare(`UPDATE ${tableName} SET position = ? WHERE id = ?`);
  orderedIds.forEach((id, index) => {
    stmt.run((index + 1) * POSITION_STEP, id);
  });
}
