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

export class ProjectAutosave {
  readonly #editor: ProjectSettingsEditor;
  readonly #saveSettings: (settings: ProjectSettings) => Promise<void>;
  readonly #stopWatchingChanges: () => void;
  readonly #failureListeners = new Set<() => void>();
  #savedSettings: ProjectSettings | null;
  #saveTimer: ReturnType<typeof setTimeout> | undefined;
  #lastSave: Promise<boolean> = Promise.resolve(true);
  #failure: SaveFailure | null = null;

  constructor({ editor, savedSettings, saveSettings }: ProjectAutosaveOptions) {
    this.#editor = editor;
    this.#savedSettings = savedSettings;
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

  readonly subscribeToFailure = (onFailureChange: () => void): (() => void) => {
    this.#failureListeners.add(onFailureChange);
    return () => this.#failureListeners.delete(onFailureChange);
  };

  #saveSoon() {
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
      this.#changeFailure(null);
      return true;
    } catch (error) {
      console.error(error);
      this.#changeFailure(findSaveFailure(error));
      return false;
    }
  }

  #changeFailure(failure: SaveFailure | null) {
    this.#failure = failure;
    for (const notifyListener of this.#failureListeners) {
      notifyListener();
    }
  }
}
