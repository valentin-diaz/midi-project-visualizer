import { FrameTimingOverlay, isFrameTimingRequested } from "../frame-timing/FrameTimingOverlay";
import { PlaybackControls } from "../playback/PlaybackControls";
import { useProjectSettings } from "../project-settings/use-project-settings";
import { useUndoShortcuts } from "../project-settings/use-undo-shortcuts";
import { TrackPanel } from "../track-panel/TrackPanel";
import { PianoRollPreview } from "../video/PianoRollPreview";
import type { ImportedWork } from "./import-midi-file";

interface WorkspaceProps {
  importedWork: ImportedWork;
  /** Shortcuts listen to the whole window, so a dialog on top must turn them off. */
  areShortcutsEnabled: boolean;
}

/** Everything that can be done with an imported work: watch it, play it and change it. */
export function Workspace({ importedWork, areShortcutsEnabled }: WorkspaceProps) {
  const { importId, work, clock, settingsEditor } = importedWork;
  const { tracks } = useProjectSettings(settingsEditor);
  useUndoShortcuts(settingsEditor, areShortcutsEnabled);
  return (
    <div className="flex min-h-0 flex-1 gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <PianoRollPreview
          work={work}
          tracks={tracks}
          getPositionSeconds={() => clock.getPositionSeconds()}
        />
        <PlaybackControls clock={clock} areShortcutsEnabled={areShortcutsEnabled} />
        {isFrameTimingRequested() && <FrameTimingOverlay clock={clock} />}
      </div>
      <TrackPanel key={importId} work={work} editor={settingsEditor} />
    </div>
  );
}
