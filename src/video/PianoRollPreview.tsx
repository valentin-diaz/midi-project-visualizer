/** Shows the video at the current position. The project screen uses it. */

import { useEffect, useMemo, useRef, useState } from "react";
import type { MusicalWork } from "../midi/musical-work";
import type { TrackStyle } from "../project-settings/compute-track-styles";
import { useAnimationFrame } from "../shared/use-animation-frame";
import { createNoteTimeline } from "./piano-roll-layout";
import {
  createPianoRollRenderer,
  createPianoRollScene,
  type PianoRollRenderer,
} from "./piano-roll-renderer";
import { videoTheme } from "./video-theme";

interface PianoRollPreviewProps {
  work: MusicalWork;
  /** One per track of the work. A new list prepares the scene again. */
  trackStyles: readonly TrackStyle[];
  getPositionSeconds: () => number;
}

export function PianoRollPreview({ work, trackStyles, getPositionSeconds }: PianoRollPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [renderer, setRenderer] = useState<PianoRollRenderer | null>(null);
  const [hasDrawingFailed, setHasDrawingFailed] = useState(false);
  const timeline = useMemo(() => createNoteTimeline(work), [work]);
  const scene = useMemo(() => createPianoRollScene(timeline, trackStyles), [timeline, trackStyles]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    // A canvas can't be reused once its renderer is destroyed, so each mount creates its own.
    const canvas = document.createElement("canvas");
    canvas.className = "absolute inset-0 h-full w-full";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "Piano roll preview");
    container.append(canvas);

    let isUnmounted = false;
    let createdRenderer: PianoRollRenderer | null = null;
    createPianoRollRenderer(canvas, videoTheme).then(
      (newRenderer) => {
        if (isUnmounted) {
          newRenderer.destroy();
          return;
        }
        createdRenderer = newRenderer;
        setRenderer(newRenderer);
      },
      () => {
        if (!isUnmounted) {
          setHasDrawingFailed(true);
        }
      },
    );

    return () => {
      isUnmounted = true;
      setRenderer(null);
      createdRenderer?.destroy();
      canvas.remove();
    };
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !renderer) {
      return;
    }
    const resizeObserver = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) {
        renderer.resize(
          Math.round(width * window.devicePixelRatio),
          Math.round(height * window.devicePixelRatio),
        );
      }
    });
    resizeObserver.observe(container);
    return () => resizeObserver.disconnect();
  }, [renderer]);

  useAnimationFrame(() => renderer?.renderFrame(scene, getPositionSeconds()));

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center [container-type:size]">
      <div
        ref={containerRef}
        className="relative aspect-video w-[min(100cqw,calc(100cqh*16/9))] overflow-hidden"
      >
        {hasDrawingFailed && (
          <p role="alert" className="p-4 text-danger-content">
            Your browser could not draw the preview. Check that hardware acceleration is on.
          </p>
        )}
      </div>
    </div>
  );
}
