import { useEffect, useEffectEvent } from "react";

/** Accepts a file dropped anywhere in the window. */
export function useMidiFileDrop(onFileDropped: (file: File) => void) {
  const notifyFileDropped = useEffectEvent(onFileDropped);

  useEffect(() => {
    function allowDrop(event: DragEvent) {
      event.preventDefault();
    }

    function handleDrop(event: DragEvent) {
      // Without this, the browser would leave the app and open the file.
      event.preventDefault();
      const droppedFile = event.dataTransfer?.files[0];
      if (droppedFile) {
        notifyFileDropped(droppedFile);
      }
    }

    window.addEventListener("dragover", allowDrop);
    window.addEventListener("drop", handleDrop);
    return () => {
      window.removeEventListener("dragover", allowDrop);
      window.removeEventListener("drop", handleDrop);
    };
  }, []);
}
