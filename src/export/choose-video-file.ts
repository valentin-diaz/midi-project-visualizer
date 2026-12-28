interface SaveFilePickerOptions {
  suggestedName: string;
  types: { description: string; accept: Record<string, string[]> }[];
}

/** Only Chrome and Edge have it, so TypeScript doesn't include it. */
type WindowWithSaveFilePicker = Window & {
  showSaveFilePicker: (options: SaveFilePickerOptions) => Promise<FileSystemFileHandle>;
};

/** Returns null when the user closes the window without choosing. */
export async function chooseVideoFile(suggestedName: string): Promise<FileSystemFileHandle | null> {
  try {
    return await (window as unknown as WindowWithSaveFilePicker).showSaveFilePicker({
      suggestedName,
      types: [{ description: "MP4 video", accept: { "video/mp4": [".mp4"] } }],
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return null;
    }
    throw error;
  }
}
