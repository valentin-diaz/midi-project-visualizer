/**
 * The screen of an open project: the preview, the playback controls, the keyboard range and
 * the track panel.
 */

import { useState } from "react";
import { FrameTimingOverlay, isFrameTimingRequested } from "../../frame-timing/FrameTimingOverlay";
import type { OpenProject } from "../../open-project/open-project";
import { PlaybackControls } from "../../playback/PlaybackControls";
import { useProjectSettings } from "../../project-settings/use-project-settings";
import { useUndoShortcuts } from "../../project-settings/use-undo-shortcuts";
import { useSaveBeforeLeaving } from "../../project-storage/use-save-before-leaving";
import { TrackPanel } from "../../track-panel/TrackPanel";
import { PianoRollPreview } from "../../video/PianoRollPreview";
import { KeyboardRangeControls } from "./KeyboardRangeControls";

interface WorkspacePageProps {
  project: OpenProject;
  /** Shortcuts listen to the whole window, so a dialog on top must turn them off. */
  areShortcutsEnabled: boolean;
}

export function WorkspacePage({ project, areShortcutsEnabled }: WorkspacePageProps) {
  const { id, work, clock, settingsEditor, autosave } = project;
  const settings = useProjectSettings(settingsEditor);
  const [isNoteRangeOpen, setIsNoteRangeOpen] = useState(false);
  // That window starts from the limits of the tracks, which must not change behind it.
  useUndoShortcuts(settingsEditor, areShortcutsEnabled && !isNoteRangeOpen);
  useSaveBeforeLeaving(autosave);
  return (
    <div className="flex min-h-0 flex-1 gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <PianoRollPreview
          work={work}
          settings={settings}
          getPositionSeconds={() => clock.getPositionSeconds()}
        />
        <PlaybackControls clock={clock} areShortcutsEnabled={areShortcutsEnabled} />
        <KeyboardRangeControls key={id} work={work} settings={settings} editor={settingsEditor} />
        {isFrameTimingRequested() && <FrameTimingOverlay clock={clock} />}
      </div>
      <TrackPanel
        key={id}
        work={work}
        editor={settingsEditor}
        onNoteRangeOpenChange={setIsNoteRangeOpen}
      />
    </div>
  );
}
