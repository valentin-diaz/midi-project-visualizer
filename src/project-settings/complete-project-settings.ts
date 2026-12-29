/**
 * Fills in what the settings of a saved project lack. It is used when a project is
 * opened, because an older version of the app, with fewer settings, may have saved it.
 */

import type { ProjectSettings } from "./project-settings";

/** Despite their type, saved settings may lack the ones added to the app later. */
export function completeProjectSettings(
  savedSettings: ProjectSettings,
  defaultSettings: ProjectSettings,
): ProjectSettings {
  return {
    ...defaultSettings,
    ...savedSettings,
    tracks: defaultSettings.tracks.map((defaultTrack, trackIndex) => ({
      ...defaultTrack,
      ...savedSettings.tracks[trackIndex],
    })),
  };
}
