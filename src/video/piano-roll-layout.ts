import type { MusicalNote, MusicalWork } from "../midi/musical-work";
import { countSortedItemsUpTo } from "../shared/sorted-search";
import type { VideoTheme } from "./video-theme";

const LOWEST_PIANO_PITCH = 21;
const HIGHEST_PIANO_PITCH = 108;
const PIANO_KEY_COUNT = HIGHEST_PIANO_PITCH - LOWEST_PIANO_PITCH + 1;

interface TimelineNote extends MusicalNote {
  trackIndex: number;
}

export interface NoteTimeline {
  /** The notes of every track within the piano's range, sorted by start time. */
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
    .filter((note) => note.pitch >= LOWEST_PIANO_PITCH && note.pitch <= HIGHEST_PIANO_PITCH)
    .sort((first, second) => first.startSeconds - second.startSeconds);
  const longestNoteSeconds = notes.reduce(
    (longest, note) => Math.max(longest, note.durationSeconds),
    0,
  );
  return { notes, longestNoteSeconds };
}

/** Notes fall toward the "now" line and are cut there, as if the line consumed them. */
export function computeVisibleNoteRectangles(
  timeline: NoteTimeline,
  timeSeconds: number,
  theme: VideoTheme,
  isTrackHidden: (trackIndex: number) => boolean,
): NoteRectangle[] {
  const { frame, nowLine, notes: noteTheme } = theme;
  const nowLineY = frame.height - nowLine.distanceFromBottom;
  const pixelsPerSecond = nowLineY / noteTheme.visibleSecondsAhead;
  const minimumDrawnSeconds = noteTheme.minimumHeight / pixelsPerSecond;
  const keyWidth = frame.width / PIANO_KEY_COUNT;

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
    if (isTrackHidden(note.trackIndex)) {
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
        x: (note.pitch - LOWEST_PIANO_PITCH) * keyWidth + noteTheme.gap / 2,
        y: top,
        width: keyWidth - noteTheme.gap,
        height: bottom - top,
      });
    }
  }
  return rectangles;
}
