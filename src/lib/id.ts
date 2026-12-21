/**
 * Generates a URL- and Realtime-Database-safe identifier without native
 * crypto dependencies. The timestamp prefix keeps IDs sortable; the random
 * suffix avoids collisions between multiple clients.
 */
export function createFeatureId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 10);
  return `ftr_${timestamp}_${random}`;
}

export function createDraftId(): string {
  return `draft_${Date.now().toString(36)}`;
}
