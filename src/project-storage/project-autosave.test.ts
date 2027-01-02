/** Checks when the automatic saving saves, what it saves, what it tells and how it recovers. */

import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { changeTrack, type ProjectSettings } from "../project-settings/project-settings";
import { ProjectSettingsEditor } from "../project-settings/project-settings-editor";
import { ProjectAutosave } from "./project-autosave";

const initialSettings: ProjectSettings = {
  tracks: [
    {
      visibleName: "Violins",
      color: "#559ee7",
      opacityPercentage: 100,
      isHidden: false,
      groupId: null,
      validRange: { lowestPitch: null, highestPitch: null },
    },
  ],
  groups: [],
  keyboardRange: { lowestPitch: 21, highestPitch: 108 },
};

function setOpacity(opacityPercentage: number) {
  return (settings: ProjectSettings) => changeTrack(settings, 0, { opacityPercentage });
}

/** Creates the automatic saving of a project, and notes the opacity of each save. */
function startAutosave({ isAlreadySaved }: { isAlreadySaved: boolean }) {
  const editor = new ProjectSettingsEditor(initialSettings);
  const savedOpacities: (number | null)[] = [];
  const saveSettings = vi.fn(async (settings: ProjectSettings) => {
    savedOpacities.push(settings.tracks[0].opacityPercentage);
  });
  const autosave = new ProjectAutosave({
    editor,
    savedSettings: isAlreadySaved ? initialSettings : null,
    saveSettings,
  });
  return { editor, autosave, saveSettings, savedOpacities };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("saves once, half a second after the last of several changes", async () => {
  const { editor, savedOpacities } = startAutosave({ isAlreadySaved: true });

  editor.apply(setOpacity(80));
  await vi.advanceTimersByTimeAsync(400);
  editor.apply(setOpacity(60));
  await vi.advanceTimersByTimeAsync(499);
  expect(savedOpacities).toEqual([]);

  await vi.advanceTimersByTimeAsync(1);
  expect(savedOpacities).toEqual([60]);
});

it("saves a new project without waiting for a change", async () => {
  const { autosave, savedOpacities } = startAutosave({ isAlreadySaved: false });

  expect(await autosave.saveNow()).toBe(true);

  expect(savedOpacities).toEqual([100]);
});

it("doesn't save what is already saved", async () => {
  const { editor, autosave, savedOpacities } = startAutosave({ isAlreadySaved: true });

  await autosave.saveNow();
  editor.apply(setOpacity(80));
  editor.undo();
  await vi.advanceTimersByTimeAsync(500);

  expect(savedOpacities).toEqual([]);
});

it("waits for the current save before starting the next one", async () => {
  const { editor, autosave, saveSettings, savedOpacities } = startAutosave({
    isAlreadySaved: true,
  });
  let finishFirstSave = () => {};
  saveSettings.mockImplementationOnce(async () => {
    await new Promise<void>((resolve) => {
      finishFirstSave = resolve;
    });
    savedOpacities.push(80);
  });

  editor.apply(setOpacity(80));
  const firstSave = autosave.saveNow();
  await vi.advanceTimersByTimeAsync(0);
  editor.apply(setOpacity(60));
  const secondSave = autosave.saveNow();
  await vi.advanceTimersByTimeAsync(0);
  expect(saveSettings).toHaveBeenCalledTimes(1);

  finishFirstSave();
  await Promise.all([firstSave, secondSave]);
  expect(savedOpacities).toEqual([80, 60]);
});

it("also saves a change made during the save before leaving", async () => {
  const { editor, autosave, saveSettings, savedOpacities } = startAutosave({
    isAlreadySaved: true,
  });
  let finishFirstSave = () => {};
  saveSettings.mockImplementationOnce(async () => {
    await new Promise<void>((resolve) => {
      finishFirstSave = resolve;
    });
    savedOpacities.push(80);
  });

  editor.apply(setOpacity(80));
  const saveBeforeLeaving = autosave.saveNow();
  await vi.advanceTimersByTimeAsync(0);
  editor.apply(setOpacity(60));
  finishFirstSave();
  const isEverythingSaved = await saveBeforeLeaving;
  autosave.stop();

  expect(isEverythingSaved).toBe(true);
  expect(savedOpacities).toEqual([80, 60]);
});

it("tells about a failure until a later save works", async () => {
  const { editor, autosave, saveSettings, savedOpacities } = startAutosave({
    isAlreadySaved: true,
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
  saveSettings.mockRejectedValueOnce(new DOMException("", "QuotaExceededError"));

  editor.apply(setOpacity(80));
  const handleStatusChange = vi.fn();
  autosave.subscribeToStatus(handleStatusChange);
  expect(await autosave.saveNow()).toBe(false);
  expect(autosave.getFailure()).toBe("storage-full");
  expect(handleStatusChange).toHaveBeenCalledTimes(1);

  expect(await autosave.saveNow()).toBe(true);
  expect(autosave.getFailure()).toBeNull();
  expect(savedOpacities).toEqual([80]);
});

it("has unsaved changes from the change until it is saved", async () => {
  const { editor, autosave } = startAutosave({ isAlreadySaved: true });
  const handleStatusChange = vi.fn();
  autosave.subscribeToStatus(handleStatusChange);
  expect(autosave.hasUnsavedChanges()).toBe(false);

  editor.apply(setOpacity(80));
  expect(autosave.hasUnsavedChanges()).toBe(true);
  expect(handleStatusChange).toHaveBeenCalledTimes(1);

  await vi.advanceTimersByTimeAsync(499);
  expect(autosave.hasUnsavedChanges()).toBe(true);
  await vi.advanceTimersByTimeAsync(1);
  expect(autosave.hasUnsavedChanges()).toBe(false);
  expect(handleStatusChange).toHaveBeenCalledTimes(2);
});

it("has unsaved changes in a new project until its first save", async () => {
  const { autosave } = startAutosave({ isAlreadySaved: false });
  expect(autosave.hasUnsavedChanges()).toBe(true);

  await autosave.saveNow();

  expect(autosave.hasUnsavedChanges()).toBe(false);
});

it("has no unsaved changes after undoing them before the save", async () => {
  const { editor, autosave } = startAutosave({ isAlreadySaved: true });

  editor.apply(setOpacity(80));
  editor.undo();
  await vi.advanceTimersByTimeAsync(500);

  expect(autosave.hasUnsavedChanges()).toBe(false);
});

it("tells nothing when there was nothing to save", async () => {
  const { autosave } = startAutosave({ isAlreadySaved: true });
  const handleStatusChange = vi.fn();
  autosave.subscribeToStatus(handleStatusChange);

  await autosave.saveNow();

  expect(handleStatusChange).not.toHaveBeenCalled();
});

it("keeps the changes as unsaved when the save fails", async () => {
  const { editor, autosave, saveSettings } = startAutosave({ isAlreadySaved: true });
  vi.spyOn(console, "error").mockImplementation(() => {});
  saveSettings.mockRejectedValueOnce(new Error());

  editor.apply(setOpacity(80));
  await autosave.saveNow();
  expect(autosave.hasUnsavedChanges()).toBe(true);

  await autosave.saveNow();
  expect(autosave.hasUnsavedChanges()).toBe(false);
});

it("saves nothing more after stopping", async () => {
  const { editor, autosave, savedOpacities } = startAutosave({ isAlreadySaved: true });

  editor.apply(setOpacity(80));
  autosave.stop();
  editor.apply(setOpacity(60));
  await vi.advanceTimersByTimeAsync(1000);

  expect(savedOpacities).toEqual([]);
});
