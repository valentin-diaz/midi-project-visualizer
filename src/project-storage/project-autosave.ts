/**
 * Decides when the open project is saved: shortly after its last change, or at once
 * when the user leaves it. The app creates one for each project it opens.
 */

import type { ProjectSettings } from "../project-settings/project-settings";
import {
  haveSameContent,
  type ProjectSettingsEditor,
} from "../project-settings/project-settings-editor";
import { findSaveFailure, type SaveFailure } from "./save-failure";

const SAVE_DELAY_MILLISECONDS = 500;

interface ProjectAutosaveOptions {
  editor: ProjectSettingsEditor;
  /** What the browser already keeps, or null for a project that was never saved. */
  savedSettings: ProjectSettings | null;
  saveSettings: (settings: ProjectSettings) => Promise<void>;
}

interface SaveStatus {
  failure: SaveFailure | null;
  hasUnsavedChanges: boolean;
}

export class ProjectAutosave {
  readonly #editor: ProjectSettingsEditor;
  readonly #saveSettings: (settings: ProjectSettings) => Promise<void>;
  readonly #stopWatchingChanges: () => void;
  readonly #statusListeners = new Set<() => void>();
  #savedSettings: ProjectSettings | null;
  #saveTimer: ReturnType<typeof setTimeout> | undefined;
  #lastSave: Promise<boolean> = Promise.resolve(true);
  #failure: SaveFailure | null = null;
  #hasUnsavedChanges: boolean;

  constructor({ editor, savedSettings, saveSettings }: ProjectAutosaveOptions) {
    this.#editor = editor;
    this.#savedSettings = savedSettings;
    this.#hasUnsavedChanges = savedSettings === null;
    this.#saveSettings = saveSettings;
    this.#stopWatchingChanges = editor.subscribe(() => this.#saveSoon());
  }

  /** Never fails: it tells whether the current settings are saved in the end. */
  saveNow(): Promise<boolean> {
    clearTimeout(this.#saveTimer);
    // One after another: an old save must not finish after a newer one.
    this.#lastSave = this.#lastSave.then(() => this.#saveIfNeeded());
    return this.#lastSave;
  }

  /** Stops saving. What was not saved is lost. */
  stop() {
    clearTimeout(this.#saveTimer);
    this.#stopWatchingChanges();
  }

  /** Why the last save failed, or null when it didn't. */
  readonly getFailure = (): SaveFailure | null => this.#failure;

  /** True from the moment something changes, not only while it is being written. */
  readonly hasUnsavedChanges = (): boolean => this.#hasUnsavedChanges;

  /** Calls the function when the failure or the unsaved changes do. Returns how to stop. */
  readonly subscribeToStatus = (onStatusChange: () => void): (() => void) => {
    this.#statusListeners.add(onStatusChange);
    return () => this.#statusListeners.delete(onStatusChange);
  };

  #saveSoon() {
    this.#changeStatus({ failure: this.#failure, hasUnsavedChanges: true });
    clearTimeout(this.#saveTimer);
    this.#saveTimer = setTimeout(() => this.saveNow(), SAVE_DELAY_MILLISECONDS);
  }

  async #saveIfNeeded(): Promise<boolean> {
    try {
      let settings = this.#editor.getSettings();
      // Repeats, because something may change while the project is being saved.
      while (!this.#savedSettings || !haveSameContent(settings, this.#savedSettings)) {
        await this.#saveSettings(settings);
        this.#savedSettings = settings;
        settings = this.#editor.getSettings();
      }
      this.#changeStatus({ failure: null, hasUnsavedChanges: false });
      return true;
    } catch (error) {
      console.error(error);
      this.#changeStatus({ failure: findSaveFailure(error), hasUnsavedChanges: true });
      return false;
    }
  }

  #changeStatus({ failure, hasUnsavedChanges }: SaveStatus) {
    if (failure === this.#failure && hasUnsavedChanges === this.#hasUnsavedChanges) {
      return;
    }
    this.#failure = failure;
    this.#hasUnsavedChanges = hasUnsavedChanges;
    for (const notifyListener of this.#statusListeners) {
      notifyListener();
    }
  }
}
