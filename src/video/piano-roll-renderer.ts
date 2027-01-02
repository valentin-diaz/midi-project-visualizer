/** Draws the frames of the video with the graphics card. The preview and the export use it. */

import {
  autoDetectRenderer,
  Color,
  Container,
  DOMAdapter,
  Sprite,
  Texture,
  WebWorkerAdapter,
} from "pixi.js";
import { computeTrackStyles } from "../project-settings/compute-track-styles";
import { isPitchInRange } from "../project-settings/note-ranges";
import type {
  PitchLimits,
  PitchRange,
  ProjectSettings,
} from "../project-settings/project-settings";
import { computeVisibleNoteRectangles, type NoteTimeline } from "./piano-roll-layout";
import type { VideoTheme } from "./video-theme";

/** How a track is drawn. The color is ready to use, so frames don't parse its text. */
interface TrackAppearance {
  tint: number;
  /** From 0 to 1. */
  alpha: number;
  isHidden: boolean;
  /** Its notes outside are not drawn. */
  validRange: PitchLimits;
}

/** Everything a frame needs besides the time. Prepared again when a setting changes. */
export interface PianoRollScene {
  timeline: NoteTimeline;
  /** One per track of the work, in the same order. */
  trackAppearances: TrackAppearance[];
  keyboardRange: PitchRange;
}

export interface PianoRollRenderer {
  renderFrame: (scene: PianoRollScene, timeSeconds: number) => void;
  /** Sets the size of the drawing, in real pixels. */
  resize: (widthInPixels: number, heightInPixels: number) => void;
  destroy: () => void;
}

export function createPianoRollScene(
  timeline: NoteTimeline,
  settings: ProjectSettings,
): PianoRollScene {
  return {
    timeline,
    trackAppearances: computeTrackStyles(settings).map(
      ({ color, opacityPercentage, isHidden }, trackIndex) => ({
        tint: new Color(color).toNumber(),
        alpha: opacityPercentage / 100,
        isHidden,
        validRange: settings.tracks[trackIndex].validRange,
      }),
    ),
    keyboardRange: settings.keyboardRange,
  };
}

export async function createPianoRollRenderer(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  theme: VideoTheme,
): Promise<PianoRollRenderer> {
  // A worker has no document, and PixiJS uses it by default to create auxiliary canvases.
  if (typeof document === "undefined") {
    DOMAdapter.set(WebWorkerAdapter);
  }
  const pixiRenderer = await autoDetectRenderer({
    canvas,
    width: theme.frame.width,
    height: theme.frame.height,
    background: theme.backgroundColor,
    preference: "webgl",
    antialias: true,
  });

  const stage = new Container();
  const noteLayer = new Container();
  stage.addChild(noteLayer, createNowLine(theme));
  const noteSprites: Sprite[] = [];

  function getNoteSprite(spriteIndex: number): Sprite {
    const existingSprite = noteSprites[spriteIndex];
    if (existingSprite) {
      return existingSprite;
    }
    const newSprite = new Sprite(Texture.WHITE);
    noteSprites.push(newSprite);
    noteLayer.addChild(newSprite);
    return newSprite;
  }

  return {
    renderFrame(scene, timeSeconds) {
      const rectangles = computeVisibleNoteRectangles(
        scene.timeline,
        timeSeconds,
        theme,
        scene.keyboardRange,
        ({ trackIndex, pitch }) => {
          const { isHidden, validRange } = scene.trackAppearances[trackIndex];
          return !isHidden && isPitchInRange(pitch, validRange);
        },
      );
      for (const [spriteIndex, rectangle] of rectangles.entries()) {
        const noteSprite = getNoteSprite(spriteIndex);
        noteSprite.visible = true;
        const { tint, alpha } = scene.trackAppearances[rectangle.trackIndex];
        noteSprite.tint = tint;
        noteSprite.alpha = alpha;
        noteSprite.position.set(rectangle.x, rectangle.y);
        noteSprite.setSize(rectangle.width, rectangle.height);
      }
      for (const unusedSprite of noteSprites.slice(rectangles.length)) {
        unusedSprite.visible = false;
      }
      pixiRenderer.render({ container: stage });
    },
    resize(widthInPixels, heightInPixels) {
      pixiRenderer.resize(widthInPixels, heightInPixels);
      stage.scale.set(widthInPixels / theme.frame.width, heightInPixels / theme.frame.height);
    },
    destroy() {
      stage.destroy({ children: true });
      pixiRenderer.destroy();
    },
  };
}

function createNowLine({ frame, nowLine }: VideoTheme): Sprite {
  const nowLineSprite = new Sprite(Texture.WHITE);
  nowLineSprite.tint = nowLine.color;
  nowLineSprite.position.set(0, frame.height - nowLine.distanceFromBottom);
  nowLineSprite.setSize(frame.width, nowLine.thickness);
  return nowLineSprite;
}
