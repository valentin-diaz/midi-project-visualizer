/** The side panel where the user finds the tracks and changes how they look. */

import { useMemo, useState } from "react";
import type { MusicalWork } from "../midi/musical-work";
import { findTrackGroup } from "../project-settings/compute-track-styles";
import { getDefaultTrackName } from "../project-settings/create-default-project-settings";
import { showAllTracks } from "../project-settings/project-settings";
import type { ProjectSettingsEditor } from "../project-settings/project-settings-editor";
import { useProjectSettings } from "../project-settings/use-project-settings";
import { findTracksByName } from "./find-tracks-by-name";
import { TrackRow } from "./TrackRow";
import { useValueHeldWhilePressing } from "./use-value-held-while-pressing";

interface TrackPanelProps {
  work: MusicalWork;
  editor: ProjectSettingsEditor;
}

export function TrackPanel({ work, editor }: TrackPanelProps) {
  const { tracks, groups } = useProjectSettings(editor);
  const [searchText, setSearchText] = useState("");
  const defaultNames = useMemo(
    () => work.tracks.map((_, trackIndex) => getDefaultTrackName(work, trackIndex)),
    [work],
  );
  // A click elsewhere also confirms the name being written. These names decide which rows
  // are shown and their height, so they wait for the click to reach its button.
  const trackNames = useValueHeldWhilePressing(
    tracks.map((track, trackIndex) => ({
      visibleName: track.visibleName,
      defaultName: defaultNames[trackIndex],
      groupName: findTrackGroup(track, groups)?.visibleName ?? null,
    })),
  );
  const foundTrackIndexes = findTracksByName(trackNames, searchText);

  return (
    <aside
      aria-label="Tracks"
      className="flex w-80 shrink-0 flex-col rounded border border-outline bg-surface-raised"
    >
      <div className="flex items-center gap-2 p-3">
        <input
          type="search"
          aria-label="Search tracks"
          placeholder="Search tracks"
          value={searchText}
          className="min-w-0 flex-1 rounded border border-outline bg-surface px-2 py-1"
          onChange={(event) => setSearchText(event.target.value)}
        />
        <button
          type="button"
          className="shrink-0 cursor-pointer rounded border border-outline px-2 py-1 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={!tracks.some((track) => track.isHidden)}
          onClick={() => editor.apply(showAllTracks)}
        >
          Show all
        </button>
      </div>
      {foundTrackIndexes.length === 0 && (
        <p className="px-3 pb-3 text-content-muted">No tracks match.</p>
      )}
      <ul className="min-h-0 flex-1 overflow-y-auto">
        {foundTrackIndexes.map((trackIndex) => (
          <TrackRow
            key={trackIndex}
            editor={editor}
            trackIndex={trackIndex}
            track={tracks[trackIndex]}
            group={findTrackGroup(tracks[trackIndex], groups)}
            defaultName={defaultNames[trackIndex]}
            isOriginalNameShown={
              trackNames[trackIndex].visibleName !== trackNames[trackIndex].defaultName
            }
          />
        ))}
      </ul>
    </aside>
  );
}
