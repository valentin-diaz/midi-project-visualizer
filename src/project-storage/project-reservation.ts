/**
 * Makes sure that only one tab works with a project at a time. It is used to open,
 * rename and delete projects, so that no tab overwrites the work of another.
 */

/** Enough for a rename that is finishing, for example when "Open" is clicked right after. */
const MAXIMUM_WAIT_MILLISECONDS = 500;

export class ProjectInUseError extends Error {
  override name = "ProjectInUseError";

  constructor() {
    super("This project is open in another tab.");
  }
}

/**
 * Returns the function that frees the project. The browser also frees it when the
 * tab closes, even after a crash.
 */
export function reserveProject(projectId: string): Promise<() => void> {
  return new Promise((resolve, reject) => {
    navigator.locks
      .request(
        `project:${projectId}`,
        { signal: AbortSignal.timeout(MAXIMUM_WAIT_MILLISECONDS) },
        // The browser keeps the lock until this promise ends.
        () => new Promise<void>((release) => resolve(release)),
      )
      .catch((error: unknown) => reject(isTimeout(error) ? new ProjectInUseError() : error));
  });
}

/** The message for the user when a project could not be opened. */
export function describeProjectFailure(error: unknown, defaultMessage: string): string {
  return error instanceof ProjectInUseError ? error.message : defaultMessage;
}

function isTimeout(error: unknown): boolean {
  return error instanceof DOMException && error.name === "TimeoutError";
}
