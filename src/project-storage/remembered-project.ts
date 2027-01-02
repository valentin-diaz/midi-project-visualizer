/**
 * Remembers which project this tab shows. The app uses it to go back to that project when
 * the page is reloaded.
 */

/** Session storage survives a reload, and each tab has its own. */
const STORAGE_KEY = "open-project-id";

/** Null when there is none, or when the browser blocks the storage. */
export function readRememberedProjectId(): string | null {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Replaces the remembered project. Null forgets it. */
export function rememberProject(projectId: string | null): void {
  try {
    if (projectId === null) {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(STORAGE_KEY, projectId);
    }
  } catch {
    // The browser blocks the storage. The app works the same, but a reload shows the list.
  }
}
