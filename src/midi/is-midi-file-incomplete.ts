/** Every chunk starts with a 4-byte name and a 4-byte length. */
const CHUNK_HEADER_BYTES = 8;
const TRACK_COUNT_OFFSET = CHUNK_HEADER_BYTES + 2;

/**
 * Tells whether a file ends before all the content it declares, as an interrupted
 * download does. midi-file reads such files without complaining. It expects a file
 * that `readMusicalWork` accepts.
 */
export function isMidiFileIncomplete(fileBytes: Uint8Array): boolean {
  const fileView = new DataView(fileBytes.buffer, fileBytes.byteOffset, fileBytes.byteLength);

  function findChunkEnd(chunkStart: number): number {
    const contentStart = chunkStart + CHUNK_HEADER_BYTES;
    if (contentStart > fileBytes.length) {
      return contentStart;
    }
    return contentStart + fileView.getUint32(chunkStart + 4);
  }

  let chunkEnd = findChunkEnd(0);
  if (chunkEnd > fileBytes.length) {
    return true;
  }
  const trackCount = fileView.getUint16(TRACK_COUNT_OFFSET);
  // Stops at the last declared track, because some programs add extra bytes after it.
  for (let trackIndex = 0; trackIndex < trackCount; trackIndex += 1) {
    chunkEnd = findChunkEnd(chunkEnd);
    if (chunkEnd > fileBytes.length) {
      return true;
    }
  }
  return false;
}
