/** Suggests the name of the exported video, so the user doesn't have to type one. */

export function createVideoFileName(projectName: string): string {
  // Windows doesn't allow these characters in file names.
  return `${projectName.replace(/[\\/:*?"<>|]/g, "-")}.mp4`;
}
