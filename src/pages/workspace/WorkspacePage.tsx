/** The screen of an open project: the preview, the playback controls and the track panel. */

import { useMemo } from "react";
import { FrameTimingOverlay, isFrameTimingRequested } from "../../frame-timing/FrameTimingOverlay";
import type { OpenProject } from "../../open-project/open-project";
import { PlaybackControls } from "../../playback/PlaybackControls";
import { computeTrackStyles } from "../../project-settings/compute-track-styles";
import { useProjectSettings } from "../../project-settings/use-project-settings";
import { useUndoShortcuts } from "../../project-settings/use-undo-shortcuts";
import { useSaveBeforeLeaving } from "../../project-storage/use-save-before-leaving";
import { TrackPanel } from "../../track-panel/TrackPanel";
import { PianoRollPreview } from "../../video/PianoRollPreview";

interface WorkspacePageProps {
  project: OpenProject;
  /** Shortcuts listen to the whole window, so a dialog on top must turn them off. */
  areShortcutsEnabled: boolean;
}

export function WorkspacePage({ project, areShortcutsEnabled }: WorkspacePageProps) {
  const { id, work, clock, settingsEditor, autosave } = project;
  const settings = useProjectSettings(settingsEditor);
  const trackStyles = useMemo(() => computeTrackStyles(settings), [settings]);
  useUndoShortcuts(settingsEditor, areShortcutsEnabled);
  useSaveBeforeLeaving(autosave);
  return (
    <div className="flex min-h-0 flex-1 gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <PianoRollPreview
          work={work}
          trackStyles={trackStyles}
          getPositionSeconds={() => clock.getPositionSeconds()}
        />
        <PlaybackControls clock={clock} areShortcutsEnabled={areShortcutsEnabled} />
        {isFrameTimingRequested() && <FrameTimingOverlay clock={clock} />}
      </div>
      <TrackPanel key={id} work={work} editor={settingsEditor} />
    </div>
  );
}
