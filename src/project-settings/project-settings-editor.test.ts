/** Checks that every change of the settings can be undone, redone and watched. */

import { beforeEach, describe, expect, it } from "vitest";
import { changeTrack, type ProjectSettings } from "./project-settings";
import { ProjectSettingsEditor } from "./project-settings-editor";

const initialSettings: ProjectSettings = {
  tracks: [{ visibleName: "Violins", color: "#559ee7", opacityPercentage: 100, isHidden: false }],
};

function setOpacity(opacityPercentage: number) {
  return (settings: ProjectSettings) => changeTrack(settings, 0, { opacityPercentage });
}

describe("ProjectSettingsEditor", () => {
  let editor: ProjectSettingsEditor;

  beforeEach(() => {
    editor = new ProjectSettingsEditor(initialSettings);
  });

  function getOpacity(): number {
    return editor.getSettings().tracks[0].opacityPercentage;
  }

  function countUndoSteps(): number {
    return editor.store.temporal.getState().pastStates.length;
  }

  it("undoes and redoes one change at a time", () => {
    editor.apply(setOpacity(80));
    editor.apply(setOpacity(60));

    editor.undo();
    expect(getOpacity()).toBe(80);
    editor.undo();
    expect(getOpacity()).toBe(100);
    editor.redo();
    editor.redo();
    expect(getOpacity()).toBe(60);
  });

  it("does nothing when there is nothing to undo or redo", () => {
    editor.undo();
    editor.redo();

    expect(editor.getSettings()).toEqual(initialSettings);
  });

  it("forgets the undone changes after a new one", () => {
    editor.apply(setOpacity(80));
    editor.undo();
    editor.apply(setOpacity(30));

    editor.redo();

    expect(getOpacity()).toBe(30);
  });

  it("undoes a continuous change in one step", () => {
    editor.apply(setOpacity(90));
    for (const opacityPercentage of [80, 70, 60]) {
      editor.applyContinuously(setOpacity(opacityPercentage));
      expect(getOpacity()).toBe(opacityPercentage);
    }
    editor.finishContinuousChange();

    expect(getOpacity()).toBe(60);
    editor.undo();
    expect(getOpacity()).toBe(90);
    editor.redo();
    expect(getOpacity()).toBe(60);
  });

  it("keeps an unfinished continuous change apart from the next change", () => {
    editor.applyContinuously(setOpacity(50));
    editor.apply(setOpacity(20));

    editor.undo();
    expect(getOpacity()).toBe(50);
    editor.undo();
    expect(getOpacity()).toBe(100);
  });

  it("can undo a continuous change that has not finished", () => {
    editor.applyContinuously(setOpacity(50));

    editor.undo();

    expect(getOpacity()).toBe(100);
  });

  it("adds no step when nothing changed in the end", () => {
    editor.apply(setOpacity(100));
    editor.applyContinuously(setOpacity(50));
    editor.applyContinuously(setOpacity(100));
    editor.finishContinuousChange();

    expect(countUndoSteps()).toBe(0);
  });

  it("tells about every change until asked to stop", () => {
    const seenOpacities: number[] = [];
    const stop = editor.subscribe(() => seenOpacities.push(getOpacity()));

    editor.apply(setOpacity(80));
    editor.undo();
    stop();
    editor.apply(setOpacity(30));

    expect(seenOpacities).toEqual([80, 100]);
  });

  it("knows whether the settings differ from the initial ones", () => {
    expect(editor.hasChanges()).toBe(false);

    editor.apply(setOpacity(50));
    expect(editor.hasChanges()).toBe(true);

    editor.undo();
    expect(editor.hasChanges()).toBe(false);
  });
});
