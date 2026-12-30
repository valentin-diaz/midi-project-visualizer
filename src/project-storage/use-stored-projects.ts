/** Gives the project list the saved projects, and keeps them up to date. */

import { liveQuery } from "dexie";
import { useEffect, useState } from "react";
import type { StoredProject } from "./project-database";
import { listProjects } from "./project-storage";

export type StoredProjectsState =
  { status: "loading" } | { status: "ready"; projects: StoredProject[] } | { status: "failed" };

export function useStoredProjects(): StoredProjectsState {
  const [state, setState] = useState<StoredProjectsState>({ status: "loading" });

  useEffect(() => {
    // Dexie repeats the query when its result changes, even from another tab.
    const subscription = liveQuery(listProjects).subscribe({
      next: (projects) => setState({ status: "ready", projects }),
      error: (error) => {
        console.error(error);
        setState({ status: "failed" });
      },
    });
    return () => subscription.unsubscribe();
  }, []);

  return state;
}
