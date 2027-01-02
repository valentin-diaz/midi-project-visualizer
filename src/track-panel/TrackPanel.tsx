/** The side panel where the user finds the tracks and changes how they look. */

import { useCallback, useMemo, useState } from "react";
import type { MusicalWork } from "../midi/musical-work";
import { findTrackGroup } from "../project-settings/compute-track-styles";
import { getDefaultTrackName } from "../project-settings/create-default-project-settings";
import { changeValidRanges, findSharedLimits } from "../project-settings/note-ranges";
import { type PitchLimits, showAllTracks } from "../project-settings/project-settings";
import type { ProjectSettingsEditor } from "../project-settings/project-settings-editor";
import { createGroup, getNextGroupId, moveTracksToGroup } from "../project-settings/track-groups";
import { useProjectSettings } from "../project-settings/use-project-settings";
import { createTrackColor } from "../video/track-colors";
import { videoTheme } from "../video/video-theme";
import { arrangeTrackSections } from "./arrange-track-sections";
import { findGroupsByName, findTracksByName } from "./find-tracks-by-name";
import { GroupHeader } from "./GroupHeader";
import { TrackRow } from "./TrackRow";
import { TrackSelectionToolbar } from "./TrackSelectionToolbar";
import { useValueHeldWhilePressing } from "./use-value-held-while-pressing";

interface TrackPanelProps {
  work: MusicalWork;
  editor: ProjectSettingsEditor;
  /** Tells when the window with the range of the selected tracks opens and closes. */
  onNoteRangeOpenChange: (isOpen: boolean) => void;
}

export function TrackPanel({ work, editor, onNoteRangeOpenChange }: TrackPanelProps) {
  const settings = useProjectSettings(editor);
  const { tracks, groups } = settings;
  const [searchText, setSearchText] = useState("");
  const [selectedTrackIndexes, setSelectedTrackIndexes] = useState<ReadonlySet<number>>(new Set());
  const [collapsedGroupIds, setCollapsedGroupIds] = useState<ReadonlySet<number>>(new Set());
  /** The group whose name is ready to be written over, or null. */
  const [newGroupId, setNewGroupId] = useState<number | null>(null);
  const defaultNames = useMemo(
    () => work.tracks.map((_, trackIndex) => getDefaultTrackName(work, trackIndex)),
    [work],
  );
  // A click elsewhere also confirms the name or the note being written. These values decide
  // which rows are shown and their height, so they wait for the click to reach its button.
  const { trackNames, groupNames, haveValidRangeLimits } = useValueHeldWhilePressing({
    trackNames: tracks.map((track, trackIndex) => ({
      visibleName: track.visibleName,
      defaultName: defaultNames[trackIndex],
      groupName: findTrackGroup(track, groups)?.visibleName ?? null,
    })),
    groupNames: groups.map(({ id, visibleName }) => ({ id, visibleName })),
    haveValidRangeLimits: tracks.map(
      ({ validRange }) => validRange.lowestPitch !== null || validRange.highestPitch !== null,
    ),
  });
  const isSearching = searchText.trim() !== "";
  const foundTrackIndexes = findTracksByName(trackNames, searchText);
  const sections = arrangeTrackSections(
    settings,
    foundTrackIndexes,
    findGroupsByName(groupNames, searchText),
  );

  // Always the same function, so that selecting one track doesn't redraw the other rows.
  const changeSelection = useCallback((trackIndexes: readonly number[], isSelected: boolean) => {
    setSelectedTrackIndexes((previousTrackIndexes) => {
      const newTrackIndexes = new Set(previousTrackIndexes);
      for (const trackIndex of trackIndexes) {
        if (isSelected) {
          newTrackIndexes.add(trackIndex);
        } else {
          newTrackIndexes.delete(trackIndex);
        }
      }
      return newTrackIndexes;
    });
  }, []);

  function clearSelection() {
    setSelectedTrackIndexes(new Set());
  }

  function changeCollapsed(groupId: number, isCollapsed: boolean) {
    const newCollapsedGroupIds = new Set(collapsedGroupIds);
    if (isCollapsed) {
      newCollapsedGroupIds.add(groupId);
    } else {
      newCollapsedGroupIds.delete(groupId);
    }
    setCollapsedGroupIds(newCollapsedGroupIds);
  }

  function addGroup() {
    const groupId = getNextGroupId(editor.getSettings());
    // Continues the colors of the tracks, so that it looks different from all of them.
    const automaticColor = createTrackColor(tracks.length + groupId - 1, videoTheme.trackColors);
    editor.apply((currentSettings) =>
      createGroup(currentSettings, [...selectedTrackIndexes], automaticColor),
    );
    setNewGroupId(groupId);
    // A deleted group may have had the same id, and a search could leave the new one out.
    changeCollapsed(groupId, false);
    setSearchText("");
    clearSelection();
  }

  function moveSelectedTracks(groupId: number | null) {
    editor.apply((currentSettings) =>
      moveTracksToGroup(currentSettings, [...selectedTrackIndexes], groupId),
    );
    clearSelection();
  }

  function changeSelectedValidRanges(change: Partial<PitchLimits>) {
    editor.apply((currentSettings) =>
      changeValidRanges(currentSettings, [...selectedTrackIndexes], change),
    );
  }

  return (
    <aside
      aria-label="Tracks"
      className="flex w-96 shrink-0 flex-col rounded border border-outline bg-surface-raised"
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
          disabled={![...tracks, ...groups].some(({ isHidden }) => isHidden)}
          onClick={() => editor.apply(showAllTracks)}
        >
          Show all
        </button>
      </div>
      <TrackSelectionToolbar
        groups={groups}
        foundTrackIndexes={foundTrackIndexes}
        selectedTrackIndexes={selectedTrackIndexes}
        onSelectionChange={changeSelection}
        onSelectionClear={clearSelection}
        onGroupCreate={addGroup}
        onMove={moveSelectedTracks}
        sharedLimits={findSharedLimits(settings, [...selectedTrackIndexes])}
        onValidRangeChange={changeSelectedValidRanges}
        onNoteRangeOpenChange={onNoteRangeOpenChange}
      />
      {sections.length === 0 && <p className="px-3 pb-3 text-content-muted">No tracks match.</p>}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {sections.map(({ group, trackIndexes }) => {
          const isExpanded = group === null || isSearching || !collapsedGroupIds.has(group.id);
          return (
            <div key={group?.id ?? "ungrouped"}>
              {group && (
                <GroupHeader
                  editor={editor}
                  group={group}
                  isExpanded={isExpanded}
                  canCollapse={!isSearching}
                  isNew={group.id === newGroupId}
                  onExpandedToggle={() => changeCollapsed(group.id, isExpanded)}
                  onNameLeft={() => setNewGroupId(null)}
                />
              )}
              {!group && groups.length > 0 && (
                <h2 className="border-t border-outline bg-surface px-3 py-2 text-content-muted">
                  Ungrouped
                </h2>
              )}
              {isExpanded && (
                <ul aria-label={group ? `Tracks in ${group.visibleName}` : "Ungrouped tracks"}>
                  {trackIndexes.map((trackIndex) => (
                    <TrackRow
                      key={trackIndex}
                      editor={editor}
                      trackIndex={trackIndex}
                      track={tracks[trackIndex]}
                      originalTrack={work.tracks[trackIndex]}
                      group={group}
                      defaultName={defaultNames[trackIndex]}
                      isOriginalNameShown={
                        trackNames[trackIndex].visibleName !== trackNames[trackIndex].defaultName
                      }
                      isLeftOutCountShown={haveValidRangeLimits[trackIndex]}
                      isSelected={selectedTrackIndexes.has(trackIndex)}
                      onSelectionChange={changeSelection}
                    />
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
