/**
 * Finds out why a project could not be saved. The automatic saving uses it, so that
 * the app can tell the user whether the problem is a lack of space.
 */

export type SaveFailure = "storage-full" | "unknown";

export function findSaveFailure(error: unknown): SaveFailure {
  return isStorageFull(error) ? "storage-full" : "unknown";
}

function isStorageFull(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  // Dexie may wrap the error of the browser in one of its own.
  return error.name === "QuotaExceededError" || ("inner" in error && isStorageFull(error.inner));
}
