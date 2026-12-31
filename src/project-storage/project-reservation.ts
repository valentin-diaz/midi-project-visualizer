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
 * tab closes, even after a crash. Fails with a ProjectInUseError when another tab has it.
 */
export async function reserveProject(projectId: string): Promise<() => void> {
  try {
    return await requestProjectLock(projectId, {
      signal: AbortSignal.timeout(MAXIMUM_WAIT_MILLISECONDS),
    });
  } catch (error) {
    throw isTimeout(error) ? new ProjectInUseError() : error;
  }
}

/**
 * Like `reserveProject`, for a project just created. No other tab can have it, so a slow
 * answer only means that the browser is busy, and there is no limit to the wait.
 */
export function reserveNewProject(projectId: string): Promise<() => void> {
  return requestProjectLock(projectId, {});
}

function requestProjectLock(projectId: string, options: LockOptions): Promise<() => void> {
  return new Promise((resolve, reject) => {
    navigator.locks
      .request(
        `project:${projectId}`,
        options,
        // The browser keeps the lock until this promise ends.
        () => new Promise<void>((release) => resolve(release)),
      )
      .catch(reject);
  });
}

/** The message for the user when a project could not be opened. */
export function describeProjectFailure(error: unknown, defaultMessage: string): string {
  return error instanceof ProjectInUseError ? error.message : defaultMessage;
}

function isTimeout(error: unknown): boolean {
  return error instanceof DOMException && error.name === "TimeoutError";
}
