/**
 * Holds the settings of the open project and their undo history. The track panel, the
 * undo buttons and the shortcuts change them here, and the automatic saving watches them.
 */

import { temporal } from "zundo";
import { createStore } from "zustand";
import type { ProjectSettings } from "./project-settings";

type SettingsChange = (settings: ProjectSettings) => ProjectSettings;

function createStoreWithHistory(initialSettings: ProjectSettings) {
  return createStore<ProjectSettings>()(temporal(() => initialSettings));
}

/**
 * The only way to change the settings of a work, so that every change can be
 * undone. The history covers the whole object: a new setting needs nothing else.
 */
export class ProjectSettingsEditor {
  /** Only for the hooks in use-project-settings.ts. Changing it directly skips the rules below. */
  readonly store: ReturnType<typeof createStoreWithHistory>;
  /** Null unless a continuous change, such as dragging a slider, is in progress. */
  #settingsBeforeContinuousChange: ProjectSettings | null = null;

  constructor(initialSettings: ProjectSettings) {
    this.store = createStoreWithHistory(initialSettings);
  }

  getSettings(): ProjectSettings {
    return this.store.getState();
  }

  /** Calls the function after every change, undoing included. Returns how to stop. */
  subscribe(onChange: () => void): () => void {
    return this.store.subscribe(onChange);
  }

  hasChanges(): boolean {
    return !haveSameContent(this.getSettings(), this.store.getInitialState());
  }

  /** Makes a change that is undone in one step. */
  apply(change: SettingsChange) {
    this.finishContinuousChange();
    this.#record(change(this.getSettings()));
  }

  /** Makes one of many quick changes. All of them, until the finish, are undone in one step. */
  applyContinuously(change: SettingsChange) {
    if (!this.#settingsBeforeContinuousChange) {
      this.#settingsBeforeContinuousChange = this.getSettings();
      this.#history.pause();
    }
    this.store.setState(change(this.getSettings()), true);
  }

  /** Does nothing when no continuous change is in progress. */
  finishContinuousChange() {
    const previousSettings = this.#settingsBeforeContinuousChange;
    if (!previousSettings) {
      return;
    }
    const finalSettings = this.getSettings();
    // Going back to the start and changing once leaves a single step in the history.
    this.store.setState(previousSettings, true);
    this.#settingsBeforeContinuousChange = null;
    this.#history.resume();
    this.#record(finalSettings);
  }

  undo() {
    this.finishContinuousChange();
    this.#history.undo();
  }

  redo() {
    this.finishContinuousChange();
    this.#history.redo();
  }

  get #history() {
    return this.store.temporal.getState();
  }

  /** Skips changes that change nothing: undoing them would look broken. */
  #record(newSettings: ProjectSettings) {
    if (!haveSameContent(newSettings, this.getSettings())) {
      this.store.setState(newSettings, true);
    }
  }
}

/** Settings are plain data whose keys always come in the same order, so their text is enough. */
export function haveSameContent(first: ProjectSettings, second: ProjectSettings): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}
