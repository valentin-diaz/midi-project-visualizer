/**
 * Works out where each note is drawn at a given time. The renderer of the video uses it, for
 * the preview and for the export.
 */

import type { MusicalNote, MusicalWork } from "../midi/musical-work";
import { isPitchInRange } from "../project-settings/note-ranges";
import type { PitchRange } from "../project-settings/project-settings";
import { countSortedItemsUpTo } from "../shared/sorted-search";
import type { VideoTheme } from "./video-theme";

interface TimelineNote extends MusicalNote {
  trackIndex: number;
}

export interface NoteTimeline {
  /** The notes of every track, sorted by start time. */
  notes: TimelineNote[];
  longestNoteSeconds: number;
}

export interface NoteRectangle {
  trackIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export function createNoteTimeline(work: MusicalWork): NoteTimeline {
  const notes = work.tracks
    .flatMap((track, trackIndex) => track.notes.map((note) => ({ ...note, trackIndex })))
    .sort((first, second) => first.startSeconds - second.startSeconds);
  const longestNoteSeconds = notes.reduce(
    (longest, note) => Math.max(longest, note.durationSeconds),
    0,
  );
  return { notes, longestNoteSeconds };
}

/**
 * Notes fall toward the "now" line and are cut there, as if the line consumed them. The
 * keyboard range fills the width of the frame, and the notes outside it are left out.
 */
export function computeVisibleNoteRectangles(
  timeline: NoteTimeline,
  timeSeconds: number,
  theme: VideoTheme,
  keyboardRange: PitchRange,
  isNoteShown: (note: TimelineNote) => boolean,
): NoteRectangle[] {
  const { frame, nowLine, notes: noteTheme } = theme;
  const nowLineY = frame.height - nowLine.distanceFromBottom;
  const pixelsPerSecond = nowLineY / noteTheme.visibleSecondsAhead;
  const minimumDrawnSeconds = noteTheme.minimumHeight / pixelsPerSecond;
  const keyCount = keyboardRange.highestPitch - keyboardRange.lowestPitch + 1;
  const keyWidth = frame.width / keyCount;

  // Notes before the first index have ended, even the longest one. Notes from the
  // last index on have not reached the top of the frame yet.
  const longestDrawnSeconds = Math.max(timeline.longestNoteSeconds, minimumDrawnSeconds);
  const firstIndex = countSortedItemsUpTo(
    timeline.notes,
    timeSeconds - longestDrawnSeconds,
    (note) => note.startSeconds,
  );
  const endIndex = countSortedItemsUpTo(
    timeline.notes,
    timeSeconds + noteTheme.visibleSecondsAhead,
    (note) => note.startSeconds,
  );

  const rectangles: NoteRectangle[] = [];
  for (let index = firstIndex; index < endIndex; index += 1) {
    const note = timeline.notes[index];
    if (!isPitchInRange(note.pitch, keyboardRange) || !isNoteShown(note)) {
      continue;
    }
    const drawnSeconds = Math.max(note.durationSeconds, minimumDrawnSeconds);
    const secondsUntilStart = note.startSeconds - timeSeconds;
    const secondsUntilEnd = secondsUntilStart + drawnSeconds;
    const bottom = nowLineY - Math.max(secondsUntilStart, 0) * pixelsPerSecond;
    const top = Math.max(nowLineY - secondsUntilEnd * pixelsPerSecond + noteTheme.gap, 0);
    if (top < bottom) {
      rectangles.push({
        trackIndex: note.trackIndex,
        x: (note.pitch - keyboardRange.lowestPitch) * keyWidth + noteTheme.gap / 2,
        y: top,
        width: keyWidth - noteTheme.gap,
        height: bottom - top,
      });
    }
  }
  return rectangles;
}
