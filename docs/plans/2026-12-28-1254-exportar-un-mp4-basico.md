# Un compositor exporta su obra como un MP4 listo para publicar

## Context

**Cómo funciona hoy.** Al importar un MIDI, `src/app/import-midi-file.ts` crea una `MusicalWork` (pistas con notas en segundos) y un `PlaybackClock` (en qué instante vamos). En cada repintado de la pantalla, `src/video/PianoRollPreview.tsx` pide a `src/video/piano-roll-renderer.ts` que dibuje el instante actual. El dibujo depende solo de la obra, el tema y el tiempo: no recuerda el cuadro anterior.

**Qué falta.** La obra solo se ve dentro de la app. No hay un archivo que publicar.

**La solución.** Un botón **Export video** pregunta dónde guardar. Luego un Web Worker (un hilo aparte, sin pantalla) dibuja la obra cuadro por cuadro, la codifica en H.264 y la escribe directo al disco. Mientras tanto, un diálogo tapa la app y muestra el progreso.

**La idea clave: exportar es pedir los mismos cuadros, pero con un tiempo calculado en vez del reloj.** El cuadro 300 a 60 fps es siempre el segundo 5, tarde lo que tarde en dibujarse. Por eso el video no pierde cuadros en un equipo lento, y se ve igual que la preview: es el mismo código de dibujo.

Source: `docs/roadmaps/2026-12-27-1433-midi-to-video.md`, step 2.

## Agreed decisions

- **Mediabunny sobre WebCodecs, MP4 con H.264, 1080p, 16:9, sin audio.** (Roadmap)
- **60 fps.** Las notas se desplazan sin parar, y a 30 se nota entrecortado. («60 fps»)
- **12 Mbps.** Lo que YouTube recomienda para 1080p a 60 fps; hasta unos 90 MB por minuto. («12 Mbps»)
- **Elegir el archivo al empezar y escribir directo al disco.** Una obra larga puede pesar cerca de 1 GB y no debe acumularse en memoria. («Elegir archivo al empezar»)
- **La exportación sigue al cambiar de pestaña**, en un Web Worker. («Sigue exportando»)
- **Un diálogo tapa la app mientras exporta.** No se puede reproducir ni importar, tampoco arrastrando un archivo. («Nada: un diálogo tapa la app»)
- **Barra, porcentaje y tiempo restante.** («Barra, porcentaje y tiempo restante»)
- **Al cancelar o fallar no queda nada.** Si se iba a reemplazar un video, el anterior se conserva. («No queda nada»)
- **Prueba automática en Chrome real dentro de WSL.** El Chromium de Playwright no codifica H.264. («Instalar Chrome en WSL»)
- **Detalles aceptados con el resumen:** **Cancel** no pide confirmación; Escape no hace nada mientras exporta; cerrar o recargar la pestaña pide confirmar; la duración se redondea hacia arriba al cuadro siguiente; sin soporte para codificar, el botón aparece desactivado y con la explicación a la vista. («Acepto»)

## Approach

Primero los cálculos puros, que se prueban sin navegador (1). Después el dibujo aprende a funcionar sin pantalla (2). Sobre eso va el motor: codificar, escribir y cancelar (3). Con el motor listo se conecta la pantalla (4), se automatiza el recorrido completo (5) y se mide con la obra grande (6).

La exportación vive en una carpeta nueva, `src/export/`. No contiene nada visual del video: recibe el `VideoTheme` como dato. Así, cuando el paso 3 del roadmap permita editar estilos, la exportación no cambia.

## Out of scope

- Audio (paso 7), 9:16, 1440p, 4K y elegir fps o calidad (paso 8), exportar un fragmento (paso 21).
- Exportar en navegadores que no pueden codificar H.264 o escribir al disco: se explica, no se ofrece una alternativa.
- Actualizar el estado del roadmap: se hace al integrar la rama, como en el paso 1.

## Risks and open items

- **Risk:** PixiJS dentro de un Worker se comprobó leyendo su código, no ejecutándolo → paso 4, primera exportación real. Si falla, el respaldo es exportar en el hilo principal: cambia `start-video-export.ts`, no el resto.
- **Risk:** el Chrome de Linux podría no codificar esta configuración de H.264, porque usa un codificador por software → paso 5. Si falla, la exportación se prueba a mano en Chrome de Windows y se anota en `AGENTS.md`.
- **Risk:** convertir los colores de pantalla al formato del video puede desviarlos un poco → la prueba del paso 5 compara el video con la preview.
- **Risk:** la obra de 100 pistas puede tardar mucho → se mide en el paso 6. No hay una meta de velocidad acordada: se anota el resultado.
- **Risk:** el código se escribió leyendo tipos y fuentes, sin ejecutarlo → cada Verify lo comprueba. Si Biome pide otro formato, `npm run format` lo resuelve.
- **Open:** instalar Chrome en WSL pide sudo, así que lo ejecuta el usuario → paso 5.

## Files

| File | New / Modified | Step | What changes |
|---|---|---|---|
| `src/export/video-export-settings.ts` | New | 1 | Tamaño, fps, códec y bitrate |
| `src/export/video-export-schedule.ts` y su prueba | New | 1 | Cantidad de cuadros y tiempo restante |
| `src/export/create-video-file-name.ts` y su prueba | New | 1 | Nombre sugerido |
| `src/video/piano-roll-renderer.ts` | Modified | 2 | Dibuja también en un Worker |
| `package.json` | Modified | 3 | Mediabunny |
| `package-lock.json` | Generated | 3 | Lo genera `npm install` |
| `vite.config.ts` | Modified | 3 | Formato del Worker |
| `src/export/video-export-messages.ts` | New | 3 | Contrato entre la pantalla y el Worker |
| `src/export/write-video-file.ts` | New | 3 | Dibuja, codifica y escribe |
| `src/export/video-export-worker.ts` | New | 3 | Entrada del Worker |
| `src/export/start-video-export.ts` | New | 3 | Inicia y cancela desde la pantalla |
| `src/export/video-export-availability.ts` | New | 4 | Si el navegador puede exportar |
| `src/export/choose-video-file.ts` | New | 4 | «Guardar como» |
| `src/export/use-video-export.ts` | New | 4 | Estado de la exportación |
| `src/export/VideoExportDialog.tsx` | New | 4 | Diálogo |
| `src/styles/interface-theme.css` | Modified | 4 | Color del velo |
| `src/playback/use-playback-shortcuts.ts`, `src/playback/PlaybackControls.tsx` | Modified | 4 | Atajos desactivables |
| `src/app/App.tsx` | Modified | 4 | Botón, aviso y diálogo |
| `playwright.config.ts` | Modified | 5 | Proyecto con Chrome real |
| `e2e/export-video.spec.ts`, `e2e/export-unavailable.spec.ts` | New | 5 | Recorridos |
| `AGENTS.md` | Modified | 5 | Comando y carpeta nuevos |
| `docs/performance.md` | Modified | 6 | Medición de la exportación |

## How to verify

- **Run the app:** `npm run dev` → http://localhost:5173. La inicia el usuario; la implementación solo comprueba que responde.
- **Data:** las pruebas construyen sus MIDI con `test-support/midi-file-builder.ts`. La obra grande se crea con `npm run generate:stress-midi`, que escribe `stress-test.mid` en la raíz; git lo ignora.
- **Login:** not needed.
- **Integrations:** all off. La app no llama a ningún servidor.
- **Playwright:** `npm run test:e2e`. Los recorridos de exportación usan Google Chrome de Linux, que el usuario instala una vez con `npx playwright install chrome` (pide sudo). La ventana «Guardar como» es del sistema y Playwright no la controla: las pruebas la sustituyen por un archivo del almacenamiento privado del navegador, que se borra con el perfil temporal.

## Steps index

1. **Calcular los cuadros, el tiempo restante y el nombre del archivo.** Reúne los ajustes del video y las cuentas que no necesitan navegador.
2. **Permitir que el dibujo funcione sin pantalla.** El mismo código de la preview podrá dibujar en un hilo aparte.
3. **Dibujar, codificar y escribir el video en un hilo aparte.** Crea el motor de exportación, con progreso y cancelación, sin conectarlo aún a la pantalla.
4. **Exportar desde la pantalla.** Agrega el botón, el diálogo de progreso y el aviso cuando no se puede exportar.
5. **Probar la exportación en Chrome real.** Automatiza el recorrido completo, incluida la comparación entre el video y la preview.
6. **Medir la exportación de la obra grande.** Comprueba que 10 minutos y 100 pistas se exportan sin agotar la memoria.

## Steps

### Step 1 — Calcular los cuadros, el tiempo restante y el nombre del archivo

Aquí están los errores fáciles de cometer: un cuadro de más o de menos, o un tiempo restante absurdo al empezar. Como funciones puras, se prueban en milisegundos y sin navegador.

**What we'll implement:**
- Crear `videoExportSettings` con el códec, el tamaño, 60 fps y 12 Mbps.
- Crear `countVideoFrames`, que redondea hacia arriba y devuelve al menos un cuadro.
- Crear `describeRemainingTime`, que convierte el avance en un texto corto.
- Crear `createVideoFileName`, que cambia la extensión del MIDI por `.mp4`.
- Pruebas unitarias de las tres funciones.

**New** `src/export/video-export-settings.ts`
```ts
/** The file's technical settings. What the video looks like lives in src/video/video-theme.ts. */
export const videoExportSettings = {
  /** H.264, the codec that every common player opens. */
  codec: "avc",
  width: 1920,
  height: 1080,
  framesPerSecond: 60,
  /** What YouTube recommends for 1080p at 60 frames per second. */
  bitsPerSecond: 12_000_000,
} as const;
```

**New** `src/export/video-export-schedule.ts`
```ts
/** Absorbs rounding errors, so that a work of exactly 10 seconds doesn't get an extra frame. */
const FRAME_COUNT_TOLERANCE = 1e-6;

/** Early speed says little: the encoder is still warming up. */
const SHORTEST_RELIABLE_MILLISECONDS = 2000;

const MILLISECONDS_PER_MINUTE = 60_000;

/** Rounds up, so that the end of the last note is never cut. */
export function countVideoFrames(durationSeconds: number, framesPerSecond: number): number {
  return Math.max(Math.ceil(durationSeconds * framesPerSecond - FRAME_COUNT_TOLERANCE), 1);
}

export interface ExportProgress {
  completedFrameCount: number;
  totalFrameCount: number;
  elapsedMilliseconds: number;
}

/** Assumes that the remaining frames take as long as the completed ones, on average. */
export function describeRemainingTime({
  completedFrameCount,
  totalFrameCount,
  elapsedMilliseconds,
}: ExportProgress): string {
  if (completedFrameCount >= totalFrameCount) {
    return "finishing";
  }
  if (completedFrameCount === 0 || elapsedMilliseconds < SHORTEST_RELIABLE_MILLISECONDS) {
    return "estimating time left";
  }
  const remainingFrameCount = totalFrameCount - completedFrameCount;
  const remainingMilliseconds = (elapsedMilliseconds * remainingFrameCount) / completedFrameCount;
  if (remainingMilliseconds < MILLISECONDS_PER_MINUTE) {
    return "less than a minute left";
  }
  return `about ${Math.round(remainingMilliseconds / MILLISECONDS_PER_MINUTE)} min left`;
}
```

**New** `src/export/video-export-schedule.test.ts`
```ts
import { describe, expect, it } from "vitest";
import { countVideoFrames, describeRemainingTime } from "./video-export-schedule";

describe("countVideoFrames", () => {
  it("covers a whole number of seconds exactly", () => {
    expect(countVideoFrames(10, 60)).toBe(600);
  });

  it("rounds up when the last note ends between two frames", () => {
    expect(countVideoFrames(10.001, 60)).toBe(601);
  });

  it("ignores rounding errors in the duration", () => {
    expect(countVideoFrames(0.1 + 0.2, 10)).toBe(3);
  });

  it("gives at least one frame", () => {
    expect(countVideoFrames(0, 60)).toBe(1);
  });
});

describe("describeRemainingTime", () => {
  it("waits before estimating", () => {
    const text = describeRemainingTime({
      completedFrameCount: 30,
      totalFrameCount: 600,
      elapsedMilliseconds: 1000,
    });

    expect(text).toBe("estimating time left");
  });

  it("does not estimate without any completed frame", () => {
    const text = describeRemainingTime({
      completedFrameCount: 0,
      totalFrameCount: 600,
      elapsedMilliseconds: 5000,
    });

    expect(text).toBe("estimating time left");
  });

  it("projects the average speed so far", () => {
    const text = describeRemainingTime({
      completedFrameCount: 100,
      totalFrameCount: 400,
      elapsedMilliseconds: 60_000,
    });

    expect(text).toBe("about 3 min left");
  });

  it("does not count seconds during the last minute", () => {
    const text = describeRemainingTime({
      completedFrameCount: 300,
      totalFrameCount: 400,
      elapsedMilliseconds: 60_000,
    });

    expect(text).toBe("less than a minute left");
  });

  it("says that the file is being closed once every frame is done", () => {
    const text = describeRemainingTime({
      completedFrameCount: 400,
      totalFrameCount: 400,
      elapsedMilliseconds: 60_000,
    });

    expect(text).toBe("finishing");
  });
});
```

**New** `src/export/create-video-file-name.ts`
```ts
/** Suggests a video name from the MIDI's, for example "quartet.mid" as "quartet.mp4". */
export function createVideoFileName(midiFileName: string): string {
  return `${midiFileName.replace(/\.midi?$/i, "")}.mp4`;
}
```

**New** `src/export/create-video-file-name.test.ts`
```ts
import { expect, it } from "vitest";
import { createVideoFileName } from "./create-video-file-name";

it.each([
  ["quartet.mid", "quartet.mp4"],
  ["Quartet.MIDI", "Quartet.mp4"],
  ["quartet.v2.mid", "quartet.v2.mp4"],
  ["quartet", "quartet.mp4"],
])("suggests a video name for %s", (midiFileName, videoFileName) => {
  expect(createVideoFileName(midiFileName)).toBe(videoFileName);
});
```

La tolerancia existe porque los computadores guardan los decimales con errores mínimos: `0.1 + 0.2` da `0.30000000000000004`. Sin ella, redondear hacia arriba agregaría un cuadro que nadie pidió.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores; pasan las pruebas nuevas y las existentes.

**Suggested commit name:** `feat: compute the frames and the time left of a video export`

---

### Step 2 — Permitir que el dibujo funcione sin pantalla

Un Web Worker no tiene `document`: no puede crear un `<canvas>`. En su lugar existe `OffscreenCanvas`, un lienzo sin página. PixiJS crea lienzos auxiliares con `document`, salvo que se le indique otro adaptador; sin este cambio fallaría apenas empezar.

**What we'll implement:**
- `createPianoRollRenderer` acepta también un `OffscreenCanvas`.
- Cuando no hay `document`, PixiJS recibe su `WebWorkerAdapter` antes de crear nada.

**Modified** `src/video/piano-roll-renderer.ts`
```diff
@@ -1,4 +1,12 @@
-import { autoDetectRenderer, Color, Container, Sprite, Texture } from "pixi.js";
+import {
+  autoDetectRenderer,
+  Color,
+  Container,
+  DOMAdapter,
+  Sprite,
+  Texture,
+  WebWorkerAdapter,
+} from "pixi.js";
 import type { MusicalWork } from "../midi/musical-work";
 import {
   computeVisibleNoteRectangles,
@@ -32,9 +40,13 @@
 }
 
 export async function createPianoRollRenderer(
-  canvas: HTMLCanvasElement,
+  canvas: HTMLCanvasElement | OffscreenCanvas,
   theme: VideoTheme,
 ): Promise<PianoRollRenderer> {
+  // A worker has no document, and PixiJS uses it by default to create auxiliary canvases.
+  if (typeof document === "undefined") {
+    DOMAdapter.set(WebWorkerAdapter);
+  }
   const pixiRenderer = await autoDetectRenderer({
     canvas,
     width: theme.frame.width,
```

El adaptador se fija aquí y no en el Worker porque, según `AGENTS.md`, solo este archivo importa `pixi.js`. La alternativa era escribir un segundo dibujo para exportar: habría que mantenerlos idénticos a mano, y tarde o temprano el video dejaría de parecerse a la preview.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores.
2. `auto (command)` — `npm run test:e2e` → pasan los recorridos existentes: la preview sigue dibujando.

**Suggested commit name:** `feat: let the piano roll be drawn inside a worker`

---

### Step 3 — Dibujar, codificar y escribir el video en un hilo aparte

Es el corazón de la exportación. Va en un Worker por dos motivos: la pantalla no se traba, y Chrome no lo frena cuando la pestaña queda oculta, como sí hace con `requestAnimationFrame`.

**Left half-done:** nada lo llama todavía. El paso 4 lo conecta y hace la primera exportación real.

**What we'll implement:**
- Instalar `mediabunny` 1.66.8, con versión exacta como las demás dependencias.
- Vite empaqueta los Workers como módulos, porque PixiJS carga partes de sí mismo bajo demanda.
- Crear los tipos de mensaje: `start` y `cancel` hacia el Worker; `progress` y `finished` de vuelta.
- Crear `writeVideoFile`, que dibuja cada cuadro, lo codifica, lo escribe y solo confirma el archivo si todo salió bien.
- Crear el Worker, que traduce mensajes y errores.
- Crear `startVideoExport`, que inicia el Worker, permite cancelar y borra el archivo vacío si no hubo video.

**Command:** `npm install --save-exact mediabunny@1.66.8`

**Modified** `package.json`
```diff
@@ -19,6 +19,7 @@
     "check": "npm run typecheck && npm run lint && npm run test"
   },
   "dependencies": {
+    "mediabunny": "1.66.8",
     "midi-file": "1.2.4",
     "pixi.js": "8.24.0",
     "radix-ui": "1.10.1",
```

**Modified** `vite.config.ts`
```diff
@@ -4,6 +4,10 @@
 
 export default defineConfig({
   plugins: [react(), tailwindcss()],
+  worker: {
+    // PixiJS loads parts of itself on demand, which the default format doesn't allow.
+    format: "es",
+  },
   test: {
     include: ["src/**/*.test.ts"],
   },
```

**New** `src/export/video-export-messages.ts`
```ts
import type { MusicalWork } from "../midi/musical-work";
import type { VideoTheme } from "../video/video-theme";

/** Everything the worker needs. It must be data that the browser can copy between threads. */
export interface VideoExportRequest {
  work: MusicalWork;
  theme: VideoTheme;
  outputFile: FileSystemFileHandle;
}

export type VideoExportResult = "completed" | "canceled" | "disk-full" | "failed";

export type MessageToExportWorker =
  | { type: "start"; request: VideoExportRequest }
  | { type: "cancel" };

export type MessageFromExportWorker =
  | { type: "progress"; completedFrameCount: number }
  | { type: "finished"; result: VideoExportResult };
```

**New** `src/export/write-video-file.ts`
```ts
import {
  CanvasSource,
  Mp4OutputFormat,
  Output,
  Quality,
  StreamTarget,
  type StreamTargetChunk,
} from "mediabunny";
import { createPianoRollRenderer, createPianoRollScene } from "../video/piano-roll-renderer";
import type { VideoExportRequest } from "./video-export-messages";
import { countVideoFrames } from "./video-export-schedule";
import { videoExportSettings } from "./video-export-settings";

const FRAMES_BETWEEN_PROGRESS_REPORTS = 30;

interface WriteVideoFileOptions {
  onProgress: (completedFrameCount: number) => void;
  cancelSignal: AbortSignal;
}

/**
 * Writes the whole video, or nothing. The browser keeps what is written in a
 * temporary file and only replaces the chosen one when the stream is closed.
 */
export async function writeVideoFile(request: VideoExportRequest, options: WriteVideoFileOptions) {
  const fileStream = await request.outputFile.createWritable();
  try {
    await encodeVideo(request, fileStream, options);
    options.cancelSignal.throwIfAborted();
    await fileStream.close();
  } catch (error) {
    // Discards the temporary file. It fails when the stream is already broken, which is fine.
    await fileStream.abort().catch(() => {});
    throw error;
  }
}

async function encodeVideo(
  { work, theme }: VideoExportRequest,
  fileStream: FileSystemWritableFileStream,
  { onProgress, cancelSignal }: WriteVideoFileOptions,
) {
  const { codec, width, height, framesPerSecond, bitsPerSecond } = videoExportSettings;
  const totalFrameCount = countVideoFrames(work.durationSeconds, framesPerSecond);
  const scene = createPianoRollScene(work, theme);

  const canvas = new OffscreenCanvas(width, height);
  let hasLostGraphicsCard = false;
  canvas.addEventListener("webglcontextlost", () => {
    hasLostGraphicsCard = true;
  });
  const renderer = await createPianoRollRenderer(canvas, theme);
  const output = new Output({
    // Fast start would keep the whole video in memory until the end.
    format: new Mp4OutputFormat({ fastStart: false }),
    target: new StreamTarget(createStreamThatNeverClosesTheFile(fileStream), { chunked: true }),
  });

  try {
    renderer.resize(width, height);
    const canvasSource = new CanvasSource(canvas, {
      codec,
      quality: new Quality({ bitrate: bitsPerSecond }),
    });
    output.addVideoTrack(canvasSource, { frameRate: framesPerSecond });
    await output.start();

    for (let frameIndex = 0; frameIndex < totalFrameCount; frameIndex += 1) {
      const timeSeconds = frameIndex / framesPerSecond;
      renderer.renderFrame(scene, timeSeconds);
      // Must capture right after drawing: the browser clears the canvas once this task ends.
      await canvasSource.add(timeSeconds, 1 / framesPerSecond);

      const completedFrameCount = frameIndex + 1;
      if (
        completedFrameCount % FRAMES_BETWEEN_PROGRESS_REPORTS === 0 ||
        completedFrameCount === totalFrameCount
      ) {
        onProgress(completedFrameCount);
        await letPendingMessagesArrive();
        cancelSignal.throwIfAborted();
        if (hasLostGraphicsCard) {
          throw new Error("The graphics card stopped drawing during the export.");
        }
      }
    }
    await output.finalize();
  } catch (error) {
    await output.cancel();
    throw error;
  } finally {
    renderer.destroy();
  }
}

/**
 * Mediabunny closes its stream even when the export is canceled, and closing the
 * real file would save the partial video over the chosen file. This stream
 * forwards the writes and leaves that decision to writeVideoFile.
 */
function createStreamThatNeverClosesTheFile(
  fileStream: FileSystemWritableFileStream,
): WritableStream<StreamTargetChunk> {
  return new WritableStream({
    write: (chunk) => fileStream.write(chunk),
  });
}

/** Awaiting a promise is not enough for a "cancel" message to be handled; a timer is. */
function letPendingMessagesArrive(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}
```

**New** `src/export/video-export-worker.ts`
```ts
import type {
  MessageFromExportWorker,
  MessageToExportWorker,
  VideoExportRequest,
  VideoExportResult,
} from "./video-export-messages";
import { writeVideoFile } from "./write-video-file";

const cancelController = new AbortController();

function sendToPage(message: MessageFromExportWorker) {
  self.postMessage(message);
}

async function runExport(request: VideoExportRequest): Promise<VideoExportResult> {
  try {
    await writeVideoFile(request, {
      cancelSignal: cancelController.signal,
      onProgress: (completedFrameCount) => sendToPage({ type: "progress", completedFrameCount }),
    });
    return "completed";
  } catch (error) {
    if (cancelController.signal.aborted) {
      return "canceled";
    }
    // The screen shows a short explanation; the console keeps the technical cause.
    console.error(error);
    const isDiskFull = error instanceof Error && error.name === "QuotaExceededError";
    return isDiskFull ? "disk-full" : "failed";
  }
}

self.addEventListener("message", async ({ data }: MessageEvent<MessageToExportWorker>) => {
  if (data.type === "cancel") {
    cancelController.abort();
    return;
  }
  sendToPage({ type: "finished", result: await runExport(data.request) });
});
```

**New** `src/export/start-video-export.ts`
```ts
import type {
  MessageFromExportWorker,
  MessageToExportWorker,
  VideoExportRequest,
  VideoExportResult,
} from "./video-export-messages";

export interface RunningVideoExport {
  /** Never rejects: a failure is also a result. */
  result: Promise<VideoExportResult>;
  cancel: () => void;
}

export function startVideoExport(
  request: VideoExportRequest,
  onProgress: (completedFrameCount: number) => void,
): RunningVideoExport {
  const worker = new Worker(new URL("./video-export-worker.ts", import.meta.url), {
    type: "module",
  });

  function sendToWorker(message: MessageToExportWorker) {
    worker.postMessage(message);
  }

  async function waitForResult(): Promise<VideoExportResult> {
    const result = await new Promise<VideoExportResult>((resolve) => {
      worker.addEventListener("message", ({ data }: MessageEvent<MessageFromExportWorker>) => {
        if (data.type === "progress") {
          onProgress(data.completedFrameCount);
        } else {
          resolve(data.result);
        }
      });
      // Fires when the worker could not even load.
      worker.addEventListener("error", () => resolve("failed"));
    });
    worker.terminate();
    if (result !== "completed") {
      await removeFileIfEmpty(request.outputFile);
    }
    return result;
  }

  const result = waitForResult();
  sendToWorker({ type: "start", request });
  return { result, cancel: () => sendToWorker({ type: "cancel" }) };
}

/**
 * Choosing a new name creates an empty file right away, so an export without a
 * video must remove it. A file with content is a previous video and is kept.
 */
async function removeFileIfEmpty(fileHandle: FileSystemFileHandle) {
  try {
    const file = await fileHandle.getFile();
    if (file.size === 0) {
      await (fileHandle as FileSystemFileHandle & { remove: () => Promise<void> }).remove();
    }
  } catch {
    // An empty file left behind is harmless, and there is nothing else to try.
  }
}
```

Tres cosas que mirar:

- **La trampa principal: cancelar no descarta.** `output.cancel()` de Mediabunny termina en `StreamTarget._release()` (`src/target.ts`), que hace `writer.close()`. Sobre un archivo real, cerrar es **confirmar**: guardaría un video cortado y pisaría el anterior. Por eso Mediabunny escribe en un flujo intermedio y solo `writeVideoFile` decide entre `close()` y `abort()`.
- **Dibujar y capturar van seguidos.** El navegador puede borrar un lienzo WebGL cuando termina la tarea en curso. `canvasSource.add()` copia la imagen en el acto; un `await` entre ambas líneas podría producir cuadros negros.
- **`await canvasSource.add()` también es el freno.** Se resuelve cuando el codificador y el disco pueden recibir más. Sin ese `await`, 36.000 cuadros se acumularían en memoria.

**Known uncertainty.** `remove()` no figura en los tipos de TypeScript y se comprobó solo por documentación. El paso 5 lo prueba en el almacenamiento privado del navegador, y el paso 4 con un archivo real. Si falla, queda un archivo vacío con el nombre elegido: habría que avisarlo en el diálogo.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores.
2. `auto (command)` — `npm run build` → termina bien. El Worker todavía no aparece en `dist/`, porque nada lo importa.

**Suggested commit name:** `feat: encode the work as an MP4 file in a worker`

---

### Step 4 — Exportar desde la pantalla

Conecta el motor con el usuario. Además del botón y el diálogo, hay que cerrar dos puertas laterales: los atajos de teclado y soltar un archivo se escuchan en toda la ventana, así que un diálogo encima no los detiene.

**What we'll implement:**
- Crear `canExportVideo`: comprueba que el navegador pueda elegir un archivo y codificar con los ajustes exactos.
- Crear `chooseVideoFile`, que abre «Guardar como» y devuelve `null` si el usuario se arrepiente.
- Crear `useVideoExport`: estado de la exportación, inicio, cancelación y confirmación al cerrar la pestaña.
- Crear `VideoExportDialog` con barra, porcentaje, tiempo restante y los mensajes finales.
- Agregar el color `overlay` al tema de la interfaz.
- `usePlaybackShortcuts` y `PlaybackControls` reciben si los atajos están activos.
- `App` muestra el botón y el aviso, pausa la preview al exportar e ignora archivos soltados.

**New** `src/export/video-export-availability.ts`
```ts
import { canEncodeVideo, Quality } from "mediabunny";
import { useEffect, useState } from "react";
import { videoExportSettings } from "./video-export-settings";

async function canExportVideo(): Promise<boolean> {
  if (!("showSaveFilePicker" in window)) {
    return false;
  }
  const { codec, width, height, framesPerSecond, bitsPerSecond } = videoExportSettings;
  return canEncodeVideo(codec, {
    width,
    height,
    frameRate: framesPerSecond,
    quality: new Quality({ bitrate: bitsPerSecond }),
  });
}

/** Returns null until the browser answers. */
export function useVideoExportAvailability(): boolean | null {
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    canExportVideo().then(setIsAvailable, () => setIsAvailable(false));
  }, []);

  return isAvailable;
}
```

**New** `src/export/choose-video-file.ts`
```ts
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
```

**New** `src/export/use-video-export.ts`
```ts
import { useEffect, useRef, useState } from "react";
import type { MusicalWork } from "../midi/musical-work";
import { videoTheme } from "../video/video-theme";
import { chooseVideoFile } from "./choose-video-file";
import { createVideoFileName } from "./create-video-file-name";
import { type RunningVideoExport, startVideoExport } from "./start-video-export";
import type { VideoExportResult } from "./video-export-messages";
import { countVideoFrames, type ExportProgress } from "./video-export-schedule";
import { videoExportSettings } from "./video-export-settings";

export type VideoExportState =
  | { status: "exporting"; progress: ExportProgress }
  | { status: "completed"; fileName: string }
  | { status: "failed"; message: string };

const FAILURE_MESSAGE = "Something went wrong and no video was saved. Try again.";
const DISK_FULL_MESSAGE = "There is not enough disk space, so no video was saved.";

export function useVideoExport() {
  /** Null while there is nothing to show. */
  const [state, setState] = useState<VideoExportState | null>(null);
  const runningExportRef = useRef<RunningVideoExport | null>(null);
  const hasStartedRef = useRef(false);
  const isExporting = state?.status === "exporting";

  useEffect(() => {
    if (!isExporting) {
      return;
    }
    function askBeforeLeaving(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", askBeforeLeaving);
    return () => window.removeEventListener("beforeunload", askBeforeLeaving);
  }, [isExporting]);

  async function start(work: MusicalWork, midiFileName: string) {
    // The button stays clickable while "Save as" is open, for example on a double click.
    if (hasStartedRef.current) {
      return;
    }
    hasStartedRef.current = true;
    try {
      const outputFile = await chooseVideoFile(createVideoFileName(midiFileName));
      if (!outputFile) {
        return;
      }
      const totalFrameCount = countVideoFrames(
        work.durationSeconds,
        videoExportSettings.framesPerSecond,
      );
      const startedAtMilliseconds = performance.now();
      const showProgress = (completedFrameCount: number) => {
        const elapsedMilliseconds = performance.now() - startedAtMilliseconds;
        setState({
          status: "exporting",
          progress: { completedFrameCount, totalFrameCount, elapsedMilliseconds },
        });
      };
      showProgress(0);
      const runningExport = startVideoExport({ work, theme: videoTheme, outputFile }, showProgress);
      runningExportRef.current = runningExport;
      setState(describeResult(await runningExport.result, outputFile.name));
    } catch (error) {
      console.error(error);
      setState({ status: "failed", message: FAILURE_MESSAGE });
    } finally {
      hasStartedRef.current = false;
      runningExportRef.current = null;
    }
  }

  return {
    state,
    start,
    cancel: () => runningExportRef.current?.cancel(),
    dismiss: () => setState(null),
  };
}

function describeResult(result: VideoExportResult, fileName: string): VideoExportState | null {
  switch (result) {
    case "completed":
      return { status: "completed", fileName };
    case "canceled":
      return null;
    case "disk-full":
      return { status: "failed", message: DISK_FULL_MESSAGE };
    case "failed":
      return { status: "failed", message: FAILURE_MESSAGE };
  }
}
```

**New** `src/export/VideoExportDialog.tsx`
```tsx
import { AlertDialog, Progress } from "radix-ui";
import type { VideoExportState } from "./use-video-export";
import { describeRemainingTime, type ExportProgress } from "./video-export-schedule";

interface VideoExportDialogProps {
  state: VideoExportState;
  onCancel: () => void;
  onDismiss: () => void;
}

const TITLES: Record<VideoExportState["status"], string> = {
  exporting: "Exporting video",
  completed: "Video exported",
  failed: "Export failed",
};

export function VideoExportDialog({ state, onCancel, onDismiss }: VideoExportDialogProps) {
  const isExporting = state.status === "exporting";
  return (
    <AlertDialog.Root open onOpenChange={isExporting ? onCancel : onDismiss}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 bg-overlay" />
        <AlertDialog.Content
          className="fixed top-1/2 left-1/2 flex w-md max-w-[90vw] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded border border-outline bg-surface-raised p-6 text-content"
          onEscapeKeyDown={(event) => {
            // A stray key must not throw away a long export.
            if (isExporting) {
              event.preventDefault();
            }
          }}
        >
          <AlertDialog.Title className="font-semibold">{TITLES[state.status]}</AlertDialog.Title>
          {state.status === "exporting" && <ExportProgressBar progress={state.progress} />}
          <AlertDialog.Description className="break-words text-content-muted">
            {describeState(state)}
          </AlertDialog.Description>
          <AlertDialog.Cancel className="cursor-pointer self-end rounded border border-outline px-3 py-1.5">
            {isExporting ? "Cancel" : "Close"}
          </AlertDialog.Cancel>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

function ExportProgressBar({ progress }: { progress: ExportProgress }) {
  const percentage = calculatePercentage(progress);
  return (
    <div className="flex flex-col gap-2">
      <Progress.Root
        aria-label="Export progress"
        value={percentage}
        className="h-1.5 overflow-hidden rounded-full bg-outline"
      >
        <Progress.Indicator className="h-full bg-accent" style={{ width: `${percentage}%` }} />
      </Progress.Root>
      <p className="tabular-nums">{`${percentage}% · ${describeRemainingTime(progress)}`}</p>
    </div>
  );
}

function calculatePercentage({ completedFrameCount, totalFrameCount }: ExportProgress): number {
  return Math.floor((completedFrameCount * 100) / totalFrameCount);
}

function describeState(state: VideoExportState): string {
  switch (state.status) {
    case "exporting":
      return "You can switch to another tab, but keep this one open.";
    case "completed":
      return `Saved as ${state.fileName}.`;
    case "failed":
      return state.message;
  }
}
```

**Modified** `src/styles/interface-theme.css`
```diff
@@ -12,6 +12,7 @@
   --color-surface: #14161b;
   --color-surface-raised: #1e2128;
   --color-outline: #343944;
+  --color-overlay: #000000b3;
   --color-content: #eceef2;
   --color-content-muted: #a3a9b6;
   --color-accent: #7cb7ff;
```

**Modified** `src/playback/use-playback-shortcuts.ts`
```diff
@@ -4,8 +4,12 @@
 
 const JUMP_SECONDS = 5;
 
-export function usePlaybackShortcuts(clock: PlaybackClock) {
+export function usePlaybackShortcuts(clock: PlaybackClock, isEnabled: boolean) {
   useEffect(() => {
+    if (!isEnabled) {
+      return;
+    }
+
     function runShortcut(event: KeyboardEvent): boolean {
       switch (event.key) {
         case " ":
@@ -39,5 +43,5 @@
 
     window.addEventListener("keydown", handleKeyDown, { capture: true });
     return () => window.removeEventListener("keydown", handleKeyDown, { capture: true });
-  }, [clock]);
+  }, [clock, isEnabled]);
 }
```

**Modified** `src/playback/PlaybackControls.tsx`
```diff
@@ -8,7 +8,13 @@
 
 const SEEK_STEP_SECONDS = 0.01;
 
-export function PlaybackControls({ clock }: { clock: PlaybackClock }) {
+interface PlaybackControlsProps {
+  clock: PlaybackClock;
+  /** Shortcuts listen to the whole window, so a dialog on top must turn them off. */
+  areShortcutsEnabled: boolean;
+}
+
+export function PlaybackControls({ clock, areShortcutsEnabled }: PlaybackControlsProps) {
   const [positionSeconds, setPositionSeconds] = useState(() => clock.getPositionSeconds());
   const [isPlaying, setIsPlaying] = useState(() => clock.isPlaying());
 
@@ -17,7 +23,7 @@
     setPositionSeconds(clock.getPositionSeconds());
     setIsPlaying(clock.isPlaying());
   });
-  usePlaybackShortcuts(clock);
+  usePlaybackShortcuts(clock, areShortcutsEnabled);
 
   const positionText = formatPlaybackTime(positionSeconds);
   const durationText = formatPlaybackTime(clock.durationSeconds);
```

**Modified** `src/app/App.tsx`
```diff
@@ -1,5 +1,8 @@
 import { useState } from "react";
 import { UnsupportedBrowserNotice } from "../browser-support/UnsupportedBrowserNotice";
+import { useVideoExport } from "../export/use-video-export";
+import { VideoExportDialog } from "../export/VideoExportDialog";
+import { useVideoExportAvailability } from "../export/video-export-availability";
 import { FrameTimingOverlay, isFrameTimingRequested } from "../frame-timing/FrameTimingOverlay";
 import { MidiImportError } from "../midi/read-musical-work";
 import { PlaybackControls } from "../playback/PlaybackControls";
@@ -12,8 +15,14 @@
 export function App() {
   const [importedWork, setImportedWork] = useState<ImportedWork | null>(null);
   const [importErrorMessage, setImportErrorMessage] = useState<string | null>(null);
+  const isExportAvailable = useVideoExportAvailability();
+  const videoExport = useVideoExport();
 
   async function handleMidiFile(file: File) {
+    // The export dialog covers the app, but a file can still be dropped on it.
+    if (videoExport.state) {
+      return;
+    }
     try {
       setImportedWork(await importMidiFile(file));
       setImportErrorMessage(null);
@@ -26,14 +35,34 @@
 
   useMidiFileDrop(handleMidiFile);
 
+  function handleExportClick({ clock, work, fileName }: ImportedWork) {
+    clock.pause();
+    void videoExport.start(work, fileName);
+  }
+
   return (
     <div className="flex h-dvh flex-col bg-surface text-content">
       <header className="flex items-center gap-4 border-b border-outline px-4 py-3">
         <h1 className="shrink-0 font-semibold">MIDI Project Visualizer</h1>
         <ImportMidiButton onFileSelected={handleMidiFile} />
         {importedWork && <WorkSummary importedWork={importedWork} />}
+        {importedWork && (
+          <button
+            type="button"
+            className="ml-auto shrink-0 cursor-pointer rounded bg-accent px-3 py-1.5 font-medium text-accent-content disabled:cursor-not-allowed disabled:opacity-50"
+            disabled={!isExportAvailable}
+            onClick={() => handleExportClick(importedWork)}
+          >
+            Export video
+          </button>
+        )}
       </header>
       <UnsupportedBrowserNotice />
+      {importedWork && isExportAvailable === false && (
+        <p role="status" className="bg-warning-surface px-4 py-2 text-warning-content">
+          This browser can't export video. Use an up-to-date Chrome or Edge on a computer.
+        </p>
+      )}
       {importErrorMessage && (
         <p role="alert" className="bg-danger-surface px-4 py-2 text-danger-content">
           {importErrorMessage}
@@ -51,13 +80,23 @@
               work={importedWork.work}
               getPositionSeconds={() => importedWork.clock.getPositionSeconds()}
             />
-            <PlaybackControls clock={importedWork.clock} />
+            <PlaybackControls
+              clock={importedWork.clock}
+              areShortcutsEnabled={videoExport.state === null}
+            />
             {isFrameTimingRequested() && <FrameTimingOverlay clock={importedWork.clock} />}
           </>
         ) : (
           <p className="m-auto text-content-muted">Import a MIDI file, or drop it here.</p>
         )}
       </main>
+      {videoExport.state && (
+        <VideoExportDialog
+          state={videoExport.state}
+          onCancel={videoExport.cancel}
+          onDismiss={videoExport.dismiss}
+        />
+      )}
     </div>
   );
 }
```

`usePlaybackShortcuts` escucha en la fase de **captura**: recibe la tecla antes que el botón enfocado y la detiene. Sin desactivarlo, Espacio sobre **Cancel** reproduciría la preview en lugar de cancelar.

**Una sola exportación a la vez (2026-12-28, tras la revisión).** Mientras «Guardar como» está abierto todavía no hay un diálogo que tape la app, y el botón sigue activo. En un doble clic, Chrome rechaza la segunda ventana y la app mostraba «Export failed» sin que nada fallara. Por eso `start` ignora las llamadas hasta que termina la anterior. `e2e/export-video.spec.ts` lo comprueba.

La disponibilidad se pregunta con los ajustes exactos, no con «¿existe WebCodecs?». Un navegador puede tener WebCodecs y no saber codificar H.264: es justo el caso del Chromium de Playwright.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores.
2. `auto (command)` — `npm run build` → termina bien y `dist/assets/` contiene un archivo `video-export-worker-*.js`.
3. `auto (command)` — `npm run test:e2e` → pasan los recorridos existentes. En ese Chromium aparece además el aviso de que no se puede exportar.
4. `manual` — en Chrome de Windows, con `npm run dev` iniciado. Necesita la ventana «Guardar como» del sistema y un reproductor de Windows, que Playwright no controla.
   1. Importar un MIDI propio corto y presionar **Export video**. Expected: se abre «Guardar como» con el nombre del MIDI y extensión `.mp4`.
   2. Cerrar esa ventana sin guardar. Expected: la app sigue igual, sin diálogo ni error.
   3. Exportar de nuevo y guardar. Expected: la barra avanza, aparece el tiempo restante y termina en «Video exported».
   4. Abrir el archivo en el reproductor de Windows. Expected: 1920×1080, la misma duración que la obra y sin cuadros negros.
   5. Exportar con el mismo nombre, aceptar el reemplazo y presionar **Cancel** a mitad de camino. Expected: el video anterior sigue intacto.
   6. Exportar con un nombre nuevo y cancelar. Expected: no queda ningún archivo con ese nombre, tampoco uno `.crswap`.

**Suggested commit name:** `feat: export the work as a video from the screen`

---

### Step 5 — Probar la exportación en Chrome real

Sin esta prueba, un cambio futuro en el dibujo podría romper el video sin que nadie lo note: la preview seguiría viéndose bien.

**What we'll implement:**
- Agregar a Playwright un proyecto `chrome`, que usa Google Chrome y ejecuta solo `export-video.spec.ts`; el proyecto `chromium` ejecuta el resto.
- Crear `export-video.spec.ts`: el video completo e igual a la preview, la cancelación, el bloqueo de la app, la confirmación al salir y el fallo del Worker.
- Crear `export-unavailable.spec.ts`: el botón desactivado y su explicación.
- Documentar en `AGENTS.md` la instalación de Chrome y la carpeta nueva.

**Before starting:** el usuario ejecuta `npx playwright install chrome` en su terminal, porque pide la contraseña de sudo.

**Modified** `playwright.config.ts`
```diff
@@ -1,13 +1,26 @@
 import { defineConfig, devices } from "@playwright/test";
 
 const APP_URL = "http://localhost:5173";
+const VIDEO_EXPORT_TESTS = "export-video.spec.ts";
 
 export default defineConfig({
   testDir: "e2e",
   use: {
     baseURL: APP_URL,
   },
-  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
+  projects: [
+    {
+      name: "chromium",
+      testIgnore: VIDEO_EXPORT_TESTS,
+      use: { ...devices["Desktop Chrome"] },
+    },
+    {
+      // Playwright's own Chromium can't encode H.264.
+      name: "chrome",
+      testMatch: VIDEO_EXPORT_TESTS,
+      use: { ...devices["Desktop Chrome"], channel: "chrome" },
+    },
+  ],
   webServer: {
     command: "npm run dev -- --port 5173 --strictPort",
     url: APP_URL,
```

**New** `e2e/export-video.spec.ts`
```ts
import { expect, type Page, test } from "@playwright/test";
import {
  createMidiFileBytes,
  createNoteOff,
  createNoteOn,
  createTrackName,
} from "../test-support/midi-file-builder";

const TICKS_PER_SECOND = 960;
const PREVIOUS_VIDEO_TEXT = "previous video";

// Without a graphics card, drawing and encoding are slow.
test.setTimeout(180_000);

/** Two tracks with one note per second. */
function createWorkBytes(durationSeconds: number): Uint8Array {
  return createMidiFileBytes(
    [72, 48].map((firstPitch) => [
      createTrackName(`Track from ${firstPitch}`),
      ...Array.from({ length: durationSeconds }, (_, noteIndex) => [
        createNoteOn(0, firstPitch + (noteIndex % 5)),
        createNoteOff(TICKS_PER_SECOND, firstPitch + (noteIndex % 5)),
      ]).flat(),
    ]),
  );
}

async function openWork(page: Page, durationSeconds: number) {
  // The system's "Save as" window can't be automated, so the video goes to the browser's storage.
  await page.addInitScript(() => {
    Object.assign(window, {
      showSaveFilePicker: async ({ suggestedName }: { suggestedName: string }) => {
        const storageFolder = await navigator.storage.getDirectory();
        return storageFolder.getFileHandle(suggestedName, { create: true });
      },
    });
  });
  await page.goto("/");
  await page.getByLabel("MIDI file").setInputFiles({
    name: "steady.mid",
    mimeType: "audio/midi",
    buffer: Buffer.from(createWorkBytes(durationSeconds)),
  });
}

async function startExport(page: Page) {
  await page.getByRole("button", { name: "Export video" }).click();
  await expect(page.getByRole("alertdialog", { name: "Exporting video" })).toBeVisible();
}

async function listStoredFiles(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const storageFolder = await navigator.storage.getDirectory();
    const entries = storageFolder as unknown as { keys: () => AsyncIterable<string> };
    const fileNames: string[] = [];
    for await (const fileName of entries.keys()) {
      fileNames.push(fileName);
    }
    return fileNames;
  });
}

async function readVideoProperties(page: Page) {
  return page.evaluate(async () => {
    const storageFolder = await navigator.storage.getDirectory();
    const file = await (await storageFolder.getFileHandle("steady.mp4")).getFile();
    const video = document.createElement("video");
    video.src = URL.createObjectURL(file);
    await new Promise((resolve, reject) => {
      video.onloadedmetadata = resolve;
      video.onerror = reject;
    });
    return { width: video.videoWidth, height: video.videoHeight, duration: video.duration };
  });
}

/** Average difference per color channel, from 0 to 255, between an image and a video frame. */
async function measureDifferenceFromVideo(page: Page, imageBytes: Buffer, timeSeconds: number) {
  return page.evaluate(
    async ({ imageUrl, videoTimeSeconds }) => {
      const width = 320;
      const height = 180;

      function readPixels(source: CanvasImageSource): Uint8ClampedArray {
        const context = new OffscreenCanvas(width, height).getContext("2d");
        if (!context) {
          throw new Error("The browser could not create a canvas.");
        }
        context.drawImage(source, 0, 0, width, height);
        return context.getImageData(0, 0, width, height).data;
      }

      const image = new Image();
      image.src = imageUrl;
      await image.decode();

      const storageFolder = await navigator.storage.getDirectory();
      const file = await (await storageFolder.getFileHandle("steady.mp4")).getFile();
      const video = document.createElement("video");
      video.src = URL.createObjectURL(file);
      await new Promise((resolve, reject) => {
        video.onseeked = resolve;
        video.onerror = reject;
        video.currentTime = videoTimeSeconds;
      });

      const imagePixels = readPixels(image);
      const videoPixels = readPixels(video);
      const totalDifference = imagePixels.reduce(
        (total, value, index) => total + Math.abs(value - videoPixels[index]),
        0,
      );
      return totalDifference / imagePixels.length;
    },
    {
      imageUrl: `data:image/png;base64,${imageBytes.toString("base64")}`,
      videoTimeSeconds: timeSeconds,
    },
  );
}

test("exports the whole work, and it looks like the preview", async ({ page }) => {
  await openWork(page, 6);
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("0:05 / 0:06")).toBeVisible();
  // Gives the renderer time to draw the new position.
  await page.waitForTimeout(500);
  const previewImage = await page.getByRole("img", { name: "Piano roll preview" }).screenshot();

  await startExport(page);
  await expect(page.getByRole("alertdialog", { name: "Video exported" })).toBeVisible({
    timeout: 150_000,
  });
  await expect(page.getByText("Saved as steady.mp4.")).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("alertdialog")).toBeHidden();

  const properties = await readVideoProperties(page);
  expect(properties).toMatchObject({ width: 1920, height: 1080 });
  expect(properties.duration).toBeCloseTo(6, 1);

  // Half a frame later, so that rounding can't select the previous frame.
  const halfFrameSeconds = 0.5 / 60;
  const sameInstant = await measureDifferenceFromVideo(page, previewImage, 5 + halfFrameSeconds);
  const otherInstant = await measureDifferenceFromVideo(page, previewImage, 2.5);
  // Measured: 1.3 and 3.2. Most of the 1.3 is the background, one level off after encoding.
  expect(sameInstant).toBeLessThan(2);
  expect(sameInstant).toBeLessThan(otherInstant / 2);
});

test("leaves no file when canceled", async ({ page }) => {
  await openWork(page, 120);
  await startExport(page);
  await expect(page.getByText(/^[1-9]\d*% ·/)).toBeVisible({ timeout: 60_000 });

  await page.getByRole("button", { name: "Cancel" }).click();

  await expect(page.getByRole("alertdialog")).toBeHidden();
  expect(await listStoredFiles(page)).toEqual([]);
});

test("keeps the previous video when its replacement is canceled", async ({ page }) => {
  await openWork(page, 120);
  await page.evaluate(async (text) => {
    const storageFolder = await navigator.storage.getDirectory();
    const fileHandle = await storageFolder.getFileHandle("steady.mp4", { create: true });
    const fileStream = await fileHandle.createWritable();
    await fileStream.write(text);
    await fileStream.close();
  }, PREVIOUS_VIDEO_TEXT);
  await startExport(page);
  await expect(page.getByText(/^[1-9]\d*% ·/)).toBeVisible({ timeout: 60_000 });

  await page.getByRole("button", { name: "Cancel" }).click();

  await expect(page.getByRole("alertdialog")).toBeHidden();
  const keptText = await page.evaluate(async () => {
    const storageFolder = await navigator.storage.getDirectory();
    return (await (await storageFolder.getFileHandle("steady.mp4")).getFile()).text();
  });
  expect(keptText).toBe(PREVIOUS_VIDEO_TEXT);
});

test("blocks the app while exporting, and asks before leaving", async ({ page }) => {
  await openWork(page, 120);
  await startExport(page);

  await page.keyboard.press("Escape");
  await page.keyboard.press("ArrowRight");
  const dataTransfer = await page.evaluateHandle((bytes) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([new Uint8Array(bytes)], "dropped.mid"));
    return transfer;
  }, Array.from(createWorkBytes(3)));
  await page.dispatchEvent("main", "drop", { dataTransfer });
  // Gives an import or a jump the chance to happen, if it were not blocked.
  await page.waitForTimeout(500);

  await expect(page.getByRole("alertdialog", { name: "Exporting video" })).toBeVisible();
  await expect(page.getByText("0:00 / 2:00")).toBeVisible();
  await expect(page.getByText("steady.mid · 2 tracks · 2:00")).toBeVisible();

  const leaveQuestion = page.waitForEvent("dialog");
  await page.evaluate(() => {
    setTimeout(() => window.location.reload(), 0);
  });
  const dialog = await leaveQuestion;
  expect(dialog.type()).toBe("beforeunload");
  await dialog.dismiss();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("alertdialog")).toBeHidden();
});

test("explains a failure and leaves no file", async ({ page }) => {
  await page.route(/video-export-worker/, (route) => route.abort());
  await openWork(page, 6);

  await page.getByRole("button", { name: "Export video" }).click();

  await expect(page.getByRole("alertdialog", { name: "Export failed" })).toBeVisible();
  await expect(
    page.getByText("Something went wrong and no video was saved. Try again."),
  ).toBeVisible();
  expect(await listStoredFiles(page)).toEqual([]);
});
```

**New** `e2e/export-unavailable.spec.ts`
```ts
import { expect, test } from "@playwright/test";
import { createMidiFileBytes, createNoteOff, createNoteOn } from "../test-support/midi-file-builder";

test("explains that the browser can't export video", async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "VideoEncoder");
  });
  await page.goto("/");
  await page.getByLabel("MIDI file").setInputFiles({
    name: "note.mid",
    mimeType: "audio/midi",
    buffer: Buffer.from(createMidiFileBytes([[createNoteOn(0, 60), createNoteOff(960, 60)]])),
  });

  await expect(
    page.getByText(
      "This browser can't export video. Use an up-to-date Chrome or Edge on a computer.",
    ),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Export video" })).toBeDisabled();
});
```

**Modified** `AGENTS.md`
```diff
@@ -9,7 +9,7 @@
 |---|---|
 | `npm run dev` | Starts the app at http://localhost:5173 |
 | `npm run check` | Types, linter and unit tests. Run it before every commit |
-| `npm run test:e2e` | Browser journeys. Needs `npx playwright install chromium` once. Add `-- --headed` to watch |
+| `npm run test:e2e` | Browser journeys. Needs `npx playwright install chromium chrome` once: only real Chrome can encode video. Add `-- --headed` to watch |
 | `npm run format` | Fixes formatting, import order and safe lint problems |
 | `npm run build` | Checks types and builds the static site into `dist/` |
 | `npm run generate:stress-midi` | Creates `stress-test.mid`, to measure smoothness as `docs/performance.md` explains |
@@ -21,6 +21,7 @@
 | `src/app/` | The screen, and how the other modules connect |
 | `src/midi/` | Turns MIDI bytes into a `MusicalWork`. In the app, only this folder imports `midi-file` |
 | `src/video/` | What the video looks like. Only `piano-roll-renderer.ts` imports `pixi.js` |
+| `src/export/` | Turns a work into an MP4 file, in a worker. Only this folder imports `mediabunny` |
 | `src/playback/` | The current position, and its controls |
 | `src/frame-timing/` | The smoothness meter, shown with `?stats` in the address |
 | `src/shared/` | Small helpers used by several modules |
```

La prueba de imagen compara el mismo instante **y** otro distinto. Con solo un límite fijo, dos imágenes casi negras se parecerían siempre y la prueba pasaría aunque el video fuera incorrecto.

**Límites medidos (2026-12-28, al implementar el paso 5).** Los límites eran una estimación: `4` y «cuatro veces menos». En Chrome 159 de Linux, el mismo instante difiere 1,27 y el otro, 3,21. Las dos imágenes se ven iguales: casi todo el 1,27 es el fondo, que cambia 1 nivel de 255 al convertir el color. Por eso los límites son `2` y «la mitad». Si la prueba falla más adelante, hay que mirar ambas imágenes antes de tocar los números.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores.
2. `auto (command)` — `npm run test:e2e` → pasan los recorridos de los proyectos `chromium` y `chrome`.
3. `auto (browser)` — `npm run test:e2e -- --project=chrome --headed`: exporta y cancela en una ventana visible.
   - **Needs:** Google Chrome instalado en WSL.
   - **Consequences:** crea `steady.mp4` en el almacenamiento privado de un perfil temporal. No toca los archivos del usuario ni sistemas externos.
   - **Undo:** not needed; el perfil se borra al terminar.
   - **Steps:** 1. Ejecutar el comando. Expected: seis recorridos aprobados (el sexto se agregó tras la revisión).
   - **Look yourself at:** que el diálogo se lea bien y la barra avance sin saltos raros.

**Suggested commit name:** `test: cover the video export in real Chrome`

---

### Step 6 — Medir la exportación de la obra grande

El requisito es que 10 minutos y 100 pistas se exporten sin agotar la memoria. El diseño lo busca, pero solo una medición lo demuestra.

**What we'll implement:**
- Agregar a `docs/performance.md` cómo medir la exportación y una tabla de resultados.
- Medir la obra generada y anotar la fila con los valores reales.

**Modified** `docs/performance.md`
```diff
@@ -20,3 +20,24 @@
 |---|---|---|---|---|---|---|
 | 2026-12-27 | `stress-test.mid` | 100 pistas, 10:00 | AMD Ryzen 7, RTX 5060, pantalla 2K de 165 Hz | 165,0 | 100,0 % (10 724 cuadros) | Menos de 1 s |
 | 2026-12-27 | Obra propia | 22 pistas, 2:43 | AMD Ryzen 7, RTX 5060, pantalla 2K de 165 Hz | 165 | 100 % | Menos de 1 s |
+
+# Exportación
+
+**Meta:** una obra de 10 minutos y 100 pistas se exporta completa, y la memoria no
+crece durante la exportación. La velocidad se anota, sin una meta.
+
+## Cómo medir la exportación
+
+1. Seguir los pasos 1 y 2 de «Cómo medir» y abrir http://localhost:4173 en Chrome.
+2. Importar `stress-test.mid` y abrir el administrador de tareas de Chrome
+   (Mayús + Esc).
+3. Presionar **Export video**, guardar y empezar a cronometrar.
+4. Anotar la memoria de la pestaña cerca del 10 % y del 90 %.
+5. Cerca del 50 %, cambiar a otra pestaña durante un minuto y volver: el
+   porcentaje debe haber avanzado. Anotar si avanzó.
+6. Al terminar, abrir el video en un reproductor y anotar su duración y su peso.
+
+## Resultados de la exportación
+
+| Fecha | Obra | Equipo | Tiempo | Memoria al 10 % y al 90 % | Avanza en segundo plano | Duración y peso del video |
+|---|---|---|---|---|---|---|
```

**Verify:**
1. `manual` — seguir «Cómo medir la exportación» en Chrome de Windows. Necesita la tarjeta gráfica real, que WSL puede no aprovechar, y mirar la memoria del sistema.
   Expected: el video dura 10:00 y se abre bien; la memoria al 90 % es parecida a la del 10 %; con la pestaña oculta, siguió avanzando. Agregar la fila a la tabla con los valores medidos.
2. `manual` — saltar a tres instantes del video y a los mismos en la preview. Expected: las mismas notas, en el mismo lugar y con el mismo color. Es un juicio visual sobre la obra grande; el paso 5 lo automatiza con una pequeña.

Si la memoria crece sin parar, el sospechoso es el freno descrito en el paso 3: revisar que cada `add()` se espere y que `fastStart` siga en `false`.

**Suggested commit name:** `docs: record the export of the stress test`

## Verification

1. `auto (command)` — `npm run check` → tipos, linter y pruebas unitarias sin errores.
2. `auto (command)` — `npm run build` → termina bien, con el Worker en `dist/assets/`.
3. `auto (command)` — `npm run test:e2e` → pasan todos los recorridos. Cubre: MP4 de 1920×1080 con la duración de la obra, imagen igual a la preview, progreso, cancelación sin restos, app bloqueada, fallo explicado y navegador sin soporte, además de importar y reproducir.
4. `manual` — sobre la versión compilada (`npm run build` y `npx vite preview`), exportar una obra propia en Chrome de Windows y abrirla en un reproductor común. La versión compilada empaqueta el Worker de otra forma que `npm run dev`, y «Guardar como» no se puede automatizar. Expected: el video se abre, dura lo mismo que la obra y se ve como la preview.
5. `manual` — fila de `stress-test.mid` anotada en `docs/performance.md`: 10 minutos y 100 pistas exportados sin que crezca la memoria (paso 6).
