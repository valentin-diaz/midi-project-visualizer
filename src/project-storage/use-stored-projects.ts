/** Gives the project list the saved projects, and keeps them up to date. */

import { liveQuery } from "dexie";
import { useEffect, useState } from "react";
import { projectDatabase, type StoredProject } from "./project-database";
import { listProjects } from "./project-storage";

export type StoredProjectsState =
  { status: "loading" } | { status: "ready"; projects: StoredProject[] } | { status: "failed" };

export function useStoredProjects(): StoredProjectsState {
  const [state, setState] = useState<StoredProjectsState>({ status: "loading" });

  useEffect(() => {
    function handleError(error: unknown) {
      console.error(error);
      setState({ status: "failed" });
    }

    // The query below stays silent when the database can't be opened.
    projectDatabase.open().catch(handleError);
    // Dexie repeats the query when its result changes, even from another tab.
    const subscription = liveQuery(listProjects).subscribe({
      next: (projects) => setState({ status: "ready", projects }),
      error: handleError,
    });
    return () => subscription.unsubscribe();
  }, []);

  return state;
}
