# El compositor agrupa pistas que comparten estilo, con excepciones por pista

## Context

**Cómo funciona hoy.** Los ajustes de un proyecto son un objeto simple, `ProjectSettings` (`src/project-settings/project-settings.ts`), con una lista `tracks`: una entrada por pista, en el orden del MIDI, con nombre, color, opacidad y si está oculta. Todo cambio pasa por `ProjectSettingsEditor`, que guarda el historial. `ProjectAutosave` observa ese editor y guarda el objeto completo.

Ese mismo objeto llega al dibujo por dos caminos. En la preview, `WorkspacePage` pasa `tracks` a `PianoRollPreview`. En la exportación, `write-video-file.ts` toma `settings.tracks` dentro del Worker. Ambos llaman a `createPianoRollScene`, y por eso se ven igual. El panel, `TrackPanel`, muestra una `TrackRow` por pista.

**Qué falta.** Cada pista guarda siempre su propio color y su propia opacidad. No hay forma de decir «esta pista usa el estilo de Cuerdas», así que dar aspecto a 80 pistas exige 80 ajustes.

**La solución.** Los ajustes suman una lista `groups`, y cada pista dice a qué grupo pertenece. El panel muestra los grupos como secciones plegables y permite marcar pistas para moverlas juntas.

**La idea clave: una pista guarda solo lo que es suyo, y su aspecto se calcula.** Dentro de un grupo, un color `null` significa «el del grupo». Una sola función combina pista y grupo, y la usan la preview, el video y el panel. Así, cambiar el grupo cambia sus pistas sin tocarlas, y «volver a heredar» es escribir `null`.

Source: `docs/roadmaps/2026-12-27-1433-midi-to-video.md`, step 5.

## Agreed decisions

- **Al entrar a un grupo, la pista toma su color y opacidad completos.** Las excepciones se hacen después, ya dentro. («El del grupo, completo»)
- **Al salir, o al eliminarse el grupo, conserva el aspecto que se veía.** El video no cambia. («El que se veía en el grupo»)
- **Ocultar un grupo oculta todas sus pistas.** Cada una recuerda si estaba oculta por sí misma. («Se ocultan todas»)
- **Las pistas se asignan con casillas y un menú «Move to…».** El menú ofrece «New group», los grupos existentes y «Ungrouped». La selección sobrevive a los cambios de búsqueda y se limpia al mover. (Explicado en el chat y aceptado: «Escribe»)
- **El panel tiene secciones plegables**, con las pistas sueltas al final. Plegar no se guarda ni se deshace. («Secciones plegables»)
- **Un grupo nuevo toma color y opacidad de la primera pista marcada**, según el orden del MIDI. Uno vacío usa un color automático. («El de la primera pista»)
- **Color y opacidad se restablecen por separado.** («Color y opacidad por separado»)
- **Los grupos tienen «Only».** Muestra todas sus pistas y oculta lo demás, en un paso de deshacer. («Sí»)
- **Detalles aceptados con el resumen** («Escribe»):
  - La opacidad de la pista reemplaza a la del grupo; no se multiplican.
  - Al pasar de un grupo a otro se pierden las excepciones.
  - Elegir el mismo valor del grupo sigue siendo una excepción.
  - «Only» en una pista de un grupo oculto también muestra el grupo. «Show all» muestra todo.
  - Eliminar un grupo no pide confirmar. Las pistas que ocultaba quedan ocultas.
  - Puede haber grupos vacíos.
  - Los nombres parten como «Group 1», listos para escribir encima. Se pueden repetir, y uno vacío vuelve al anterior.
  - Los grupos van en orden de creación y sus pistas, en el del MIDI. Agrupar no cambia qué nota se dibuja delante.
  - El buscador también encuentra por nombre de grupo y muestra resultados de grupos plegados. Una casilla marca todo lo encontrado.
  - Los proyectos ya guardados se abren igual, sin grupos.
- **Una pista que pasa de un grupo oculto a uno visible, o a uno nuevo, reaparece en el video.** Si estaba oculta por sí misma, sigue oculta. (2026-12-31, test plan)
- **Un doble clic actúa una sola vez** cuando otro botón ocupa el lugar del pulsado: «Delete» de un grupo, «New group» y «Use group opacity» ignoran el segundo clic. (2026-12-31, test plan)

## Approach

De adentro hacia afuera, como en el paso 3 del roadmap. Primero se separa «lo que la pista guarda» de «cómo se ve», sin cambiar nada (1). Con eso, los ajustes admiten grupos (2) y se agregan sus operaciones (3), que se prueban sin navegador. Después se prepara el panel: controles que sirvan para pistas y grupos (4) y el reparto en secciones (5). Recién entonces aparecen los grupos (6), la selección (7), el menú para mover (8) y las excepciones (9). Al final se prueba que el video y el guardado los respetan (10).

Cada paso deja la app funcionando. Hasta el 6 no hay cambios a la vista.

## Out of scope

- Ícono del grupo y leyenda (paso 18 del roadmap), e intensidades (pasos 13 y 14).
- Arrastrar y soltar, reordenar grupos, grupos dentro de grupos y marcar un grupo entero con un clic: no se eligieron.
- Actualizar el estado del roadmap: se hace al integrar la rama.

## Risks and open items

- **Risk:** el código se escribió leyendo, sin ejecutarlo → cada Verify lo comprueba. Si Biome pide otro formato, `npm run format` lo resuelve.
- **Risk:** el panel pasa de 320 a 384 px y achica la preview. «exports the whole work, and it looks like the preview» compara ambas con un límite de 2, y se midió 0,8 → paso 6. Si falla por poco, se mide de nuevo y se anota; no se sube a ciegas.
- **Risk:** el foco del menú de Radix puede competir con el del nombre del grupo nuevo → el paso 8 actúa cuando el menú ya se cerró, y una prueba lo comprueba.
- **Risk:** más controles podrían afectar la fluidez con 100 pistas → las filas siguen memorizadas y se mide en la Verification final.

## Files

| File | New / Modified | Step | What changes |
|---|---|---|---|
| `src/project-settings/compute-track-styles.ts` y su prueba | New en 1, Modified en 2 | 1, 2 | Calcula cómo se ve cada pista |
| `src/video/piano-roll-renderer.ts`, `src/video/PianoRollPreview.tsx` | Modified | 1 | Reciben el aspecto calculado |
| `src/pages/workspace/WorkspacePage.tsx`, `src/export/write-video-file.ts` | Modified | 1 | Calculan el aspecto antes de dibujar |
| `src/project-settings/project-settings.ts` y su prueba | Modified | 2, 3 | Grupos, herencia y «Only» |
| `src/project-settings/create-default-project-settings.ts` y su prueba | Modified | 2 | Un proyecto parte sin grupos |
| `complete-project-settings.test.ts`, `project-settings-editor.test.ts`, `project-autosave.test.ts` | Modified | 2 | Datos de prueba con los campos nuevos |
| `src/track-panel/TrackRow.tsx` | Modified | 2, 4, 6, 7, 9 | Estilo calculado, sangría, casilla y excepciones |
| `src/track-panel/TrackPanel.tsx` | Modified | 2, 5, 6, 7, 8 | Secciones, grupos y selección |
| `e2e/saved-projects.spec.ts` | Modified | 2, 10 | Proyectos antiguos y grupos guardados |
| `AGENTS.md` | Modified | 2, 6 | Regla de la herencia y descripción del panel |
| `src/project-settings/track-groups.ts` y su prueba | New | 3 | Crear, cambiar, mover y eliminar |
| `src/track-panel/ColorInput.tsx`, `OpacitySlider.tsx` | Renamed | 4 | Antes `TrackColorInput` y `TrackOpacitySlider` |
| `src/track-panel/find-tracks-by-name.ts` y su prueba | Modified | 5 | Busca por nombre de grupo |
| `src/track-panel/arrange-track-sections.ts` y su prueba | New | 5 | Reparte las pistas en secciones |
| `src/shared/NameInput.tsx` | Modified | 6 | Etiqueta propia y texto seleccionado al aparecer |
| `src/shared/is-repeated-click.ts` | New | 6 | Reconoce el segundo clic de un doble clic |
| `src/track-panel/GroupHeader.tsx` | New | 6 | Controles de un grupo |
| `e2e/track-groups.spec.ts` | New en 6, Modified en 7, 8 y 9 | 6, 7, 8, 9 | Recorridos |
| `src/track-panel/SelectionCheckbox.tsx` | New | 7 | La casilla |
| `src/track-panel/TrackSelectionToolbar.tsx` | New en 7, Modified en 8 | 7, 8 | La barra de la selección |
| `src/track-panel/MoveTracksMenu.tsx` | New | 8 | El menú «Move to…» |
| `e2e/export-video.spec.ts` | Modified | 10 | El MP4 respeta los grupos |

## How to verify

- **Run the app:** `npm run dev` → http://localhost:5173. La inicia el usuario; la implementación solo comprueba que responde.
- **Data:** las pruebas construyen sus MIDI con `test-support/midi-file-builder.ts`. Para los recorridos a mano sirve cualquier MIDI propio con varias pistas, o `stress-test.mid`, que se crea con `npm run generate:stress-midi`; git lo ignora.
- **Login:** not needed.
- **Integrations:** all off. La app no llama a ningún servidor. Los proyectos se guardan en la base `midi-project-visualizer` (IndexedDB) del navegador que se use.
- **Playwright:** `npm run test:e2e`. Con `-- --headed` se ve en una ventana. Cada prueba usa un perfil temporal, así que no toca los proyectos del usuario.
- **Sobre los diffs:** cada hunk se ubica por su contexto; no lleva números de línea.

## Steps index

1. **Dibujar desde el aspecto calculado de cada pista.** Separa lo que una pista guarda de cómo se ve. A la vista no cambia nada.
2. **Admitir grupos en los ajustes.** Una pista puede pertenecer a un grupo y heredar su color y opacidad. Los proyectos antiguos siguen abriendo.
3. **Definir las operaciones de los grupos.** Crear, cambiar, mover pistas, eliminar y mostrar solo un grupo, sin interfaz.
4. **Generalizar los controles de color y opacidad.** Los cambia de nombre para que sirvan a pistas y grupos.
5. **Repartir las pistas en secciones.** Decide qué secciones y pistas se muestran según la búsqueda, incluido el nombre del grupo.
6. **Mostrar los grupos en el panel.** Se pueden crear vacíos, renombrar, ajustar, plegar, ocultar y eliminar.
7. **Seleccionar pistas y agruparlas.** Agrega las casillas, y «New group» reúne las pistas marcadas.
8. **Mover pistas con un menú.** «Move to…» las lleva a otro grupo, a uno nuevo o las deja sueltas.
9. **Devolver una pista al estilo de su grupo.** Muestra qué es propio y permite volver a heredarlo.
10. **Probar que el video y el guardado respetan los grupos.** Exporta y vuelve a abrir un proyecto con grupos.

## Steps

### Step 1 — Dibujar desde el aspecto calculado de cada pista

Hoy el dibujo lee directamente los ajustes de la pista. Con grupos, eso mostraría un color equivocado o ninguno. Antes de agregarlos, creamos el lugar único donde se decide cómo se ve una pista. Si cada consumidor hiciera su propia mezcla de pista y grupo, tarde o temprano la preview y el video diferirían.

**What we'll implement:**
- Crear `TrackStyle`, con `color`, `opacityPercentage` e `isHidden`, y `computeTrackStyles`, que lo obtiene para todas las pistas. Por ahora solo copia los valores.
- Hacer que `createPianoRollScene` y `PianoRollPreview` reciban `TrackStyle`.
- Calcular los estilos en `WorkspacePage`, para la preview, y en `write-video-file.ts`, para el video.

**New** `src/project-settings/compute-track-styles.ts`
```ts
/**
 * Works out how each track looks in the video. The preview, the export and the track
 * panel use it, so that all of them show the same.
 */

import type { ProjectSettings } from "./project-settings";

export interface TrackStyle {
  /** Hexadecimal, such as "#559ee7". */
  color: string;
  /** From 0, invisible, to 100, solid. */
  opacityPercentage: number;
  isHidden: boolean;
}

/** Returns one style per track of the work, in the same order. */
export function computeTrackStyles({ tracks }: ProjectSettings): TrackStyle[] {
  return tracks.map(({ color, opacityPercentage, isHidden }) => ({
    color,
    opacityPercentage,
    isHidden,
  }));
}
```

**New** `src/project-settings/compute-track-styles.test.ts`
```ts
/** Checks how a track looks in the video, given its settings. */

import { expect, it } from "vitest";
import { computeTrackStyles } from "./compute-track-styles";

it("uses the settings of each track", () => {
  const settings = {
    tracks: [
      { visibleName: "Violins", color: "#0000ff", opacityPercentage: 80, isHidden: false },
      { visibleName: "Flute", color: "#00ff00", opacityPercentage: 100, isHidden: true },
    ],
  };

  expect(computeTrackStyles(settings)).toEqual([
    { color: "#0000ff", opacityPercentage: 80, isHidden: false },
    { color: "#00ff00", opacityPercentage: 100, isHidden: true },
  ]);
});
```

**Modified** `src/video/piano-roll-renderer.ts`
```diff
@@ top of the file @@
+/** Draws the frames of the video with the graphics card. The preview and the export use it. */
+
 import {
   autoDetectRenderer,
   Color,
@@ imports @@
   Texture,
   WebWorkerAdapter,
 } from "pixi.js";
-import type { TrackSettings } from "../project-settings/project-settings";
+import type { TrackStyle } from "../project-settings/compute-track-styles";
 import { computeVisibleNoteRectangles, type NoteTimeline } from "./piano-roll-layout";
 import type { VideoTheme } from "./video-theme";
 
-/** The settings of a track, ready to draw, so frames don't parse color text. */
+/** The style of a track, ready to draw, so frames don't parse color text. */
 interface TrackAppearance {
   tint: number;
   /** From 0 to 1. */
@@ export function createPianoRollScene @@
 export function createPianoRollScene(
   timeline: NoteTimeline,
-  tracks: readonly TrackSettings[],
+  trackStyles: readonly TrackStyle[],
 ): PianoRollScene {
   return {
     timeline,
-    trackAppearances: tracks.map(({ color, opacityPercentage, isHidden }) => ({
+    trackAppearances: trackStyles.map(({ color, opacityPercentage, isHidden }) => ({
       tint: new Color(color).toNumber(),
       alpha: opacityPercentage / 100,
       isHidden,
```

**Modified** `src/video/PianoRollPreview.tsx`
```diff
@@ top of the file @@
+/** Shows the video at the current position. The project screen uses it. */
+
 import { useEffect, useMemo, useRef, useState } from "react";
 import type { MusicalWork } from "../midi/musical-work";
-import type { TrackSettings } from "../project-settings/project-settings";
+import type { TrackStyle } from "../project-settings/compute-track-styles";
 import { useAnimationFrame } from "../shared/use-animation-frame";
 import { createNoteTimeline } from "./piano-roll-layout";
 import {
@@ interface PianoRollPreviewProps @@
 interface PianoRollPreviewProps {
   work: MusicalWork;
-  tracks: readonly TrackSettings[];
+  /** One per track of the work. A new list prepares the scene again. */
+  trackStyles: readonly TrackStyle[];
   getPositionSeconds: () => number;
 }
 
-export function PianoRollPreview({ work, tracks, getPositionSeconds }: PianoRollPreviewProps) {
+export function PianoRollPreview({ work, trackStyles, getPositionSeconds }: PianoRollPreviewProps) {
   const containerRef = useRef<HTMLDivElement>(null);
   const [renderer, setRenderer] = useState<PianoRollRenderer | null>(null);
   const [hasDrawingFailed, setHasDrawingFailed] = useState(false);
   const timeline = useMemo(() => createNoteTimeline(work), [work]);
-  const scene = useMemo(() => createPianoRollScene(timeline, tracks), [timeline, tracks]);
+  const scene = useMemo(() => createPianoRollScene(timeline, trackStyles), [timeline, trackStyles]);
 
   useEffect(() => {
     const container = containerRef.current;
```

**Modified** `src/pages/workspace/WorkspacePage.tsx`
```diff
@@ imports @@
 /** The screen of an open project: the preview, the playback controls and the track panel. */
 
+import { useMemo } from "react";
 import { FrameTimingOverlay, isFrameTimingRequested } from "../../frame-timing/FrameTimingOverlay";
 import type { OpenProject } from "../../open-project/open-project";
 import { PlaybackControls } from "../../playback/PlaybackControls";
+import { computeTrackStyles } from "../../project-settings/compute-track-styles";
 import { useProjectSettings } from "../../project-settings/use-project-settings";
 import { useUndoShortcuts } from "../../project-settings/use-undo-shortcuts";
 import { useSaveBeforeLeaving } from "../../project-storage/use-save-before-leaving";
@@ export function WorkspacePage @@
 export function WorkspacePage({ project, areShortcutsEnabled }: WorkspacePageProps) {
   const { id, work, clock, settingsEditor, autosave } = project;
-  const { tracks } = useProjectSettings(settingsEditor);
+  const settings = useProjectSettings(settingsEditor);
+  const trackStyles = useMemo(() => computeTrackStyles(settings), [settings]);
   useUndoShortcuts(settingsEditor, areShortcutsEnabled);
   useSaveBeforeLeaving(autosave);
   return (
@@ PianoRollPreview @@
         <PianoRollPreview
           work={work}
-          tracks={tracks}
+          trackStyles={trackStyles}
           getPositionSeconds={() => clock.getPositionSeconds()}
         />
```

**Modified** `src/export/write-video-file.ts`
```diff
@@ top of the file @@
+/** Draws and encodes the whole video into the chosen file. The export worker uses it. */
+
 import {
   CanvasSource,
   Mp4OutputFormat,
@@ imports @@
   StreamTarget,
   type StreamTargetChunk,
 } from "mediabunny";
+import { computeTrackStyles } from "../project-settings/compute-track-styles";
 import { createNoteTimeline } from "../video/piano-roll-layout";
 import { createPianoRollRenderer, createPianoRollScene } from "../video/piano-roll-renderer";
 import type { VideoExportRequest } from "./video-export-messages";
@@ async function encodeVideo @@
   const { codec, width, height, framesPerSecond, bitsPerSecond } = videoExportSettings;
   const totalFrameCount = countVideoFrames(work.durationSeconds, framesPerSecond);
-  const scene = createPianoRollScene(createNoteTimeline(work), settings.tracks);
+  const scene = createPianoRollScene(createNoteTimeline(work), computeTrackStyles(settings));
 
   const canvas = new OffscreenCanvas(width, height);
   let hasLostGraphicsCard = false;
```

El `useMemo` importa: sin él habría una lista nueva en cada render y la escena se prepararía otra vez sin motivo. El Worker sigue recibiendo los ajustes, no los estilos: es un dato que ya se copia entre hilos, y ambos lados usan la misma función.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores de tipos ni de linter; todas las pruebas pasan.
2. `auto (command)` — `npm run test:e2e` → todos los recorridos pasan. «exports the colors, opacities and hidden tracks of the preview» confirma que ambos caminos siguen iguales.
3. `manual (happy path)` — la app se ve y responde igual que antes.
   - **Steps:** 1. Abre http://localhost:5173 e importa un MIDI. You should see: sus notas, con los colores de siempre. 2. Cambia el color de una pista y pulsa **Hide** en otra. You should see: ambos cambios en la preview.
   - **Leaves:** un proyecto en el navegador; se elimina desde **Projects**.

**Suggested commit name:** `refactor: draw from the computed style of each track`

---

### Step 2 — Admitir grupos en los ajustes

Aquí nace la herencia. Hay dos formas de representarla: guardar siempre un color y una marca «es propio», o permitir que el color sea `null`. Elegimos `null` porque no admite contradicciones, y porque TypeScript obliga a resolverlo: quien intente dibujar con `track.color` ya no compila.

Un color guardado sigue significando lo mismo que antes, como exige `AGENTS.md`.

**What we'll implement:**
- Crear `TrackGroup`, con `id`, `visibleName`, `color`, `opacityPercentage` e `isHidden`, y agregar `groups` a `ProjectSettings`.
- Agregar `groupId` a `TrackSettings`, y permitir que `color` y `opacityPercentage` sean `null`.
- Agregar `findTrackGroup` y `computeTrackStyle`, que combina una pista con su grupo.
- Partir sin grupos en `createDefaultProjectSettings`. Eso basta para que los proyectos antiguos se completen.
- Hacer que `TrackRow` reciba su grupo y muestre el aspecto calculado.
- Actualizar los datos de las pruebas y anotar la regla en `AGENTS.md`.

**Modified** `src/project-settings/project-settings.ts`
```diff
@@ top of the file @@
+/**
+ * Defines what the user can decide about a work, and the changes to its tracks. The
+ * track panel makes these changes, and the preview, the export and the saving use the result.
+ */
+
 export interface TrackSettings {
   /** The name shown to people. The original one stays in the MusicalTrack. */
   visibleName: string;
+  /** Hexadecimal, such as "#559ee7". Null when it is the group's: only tracks in a group can. */
+  color: string | null;
+  /** From 0, invisible, to 100, solid. Null when it is the group's, like the color. */
+  opacityPercentage: number | null;
+  /** Whether the track itself is hidden. Its group can also hide it. */
+  isHidden: boolean;
+  /** Null when the track is in no group. */
+  groupId: number | null;
+}
+
+/** Tracks that share a look. The user creates it: a MIDI file has no groups. */
+export interface TrackGroup {
+  /** Never changes, unlike the name, which can also be repeated. */
+  id: number;
+  visibleName: string;
   /** Hexadecimal, such as "#559ee7". */
   color: string;
   /** From 0, invisible, to 100, solid. */
   opacityPercentage: number;
+  /** Hides all its tracks, whatever their own settings are. */
   isHidden: boolean;
 }
 
@@ export interface ProjectSettings @@
 export interface ProjectSettings {
   /** One per track of the work, in the same order. */
   tracks: TrackSettings[];
+  /** In the order in which they were created. */
+  groups: TrackGroup[];
 }
```

**Modified** `src/project-settings/compute-track-styles.ts`
```diff
@@ imports @@
-import type { ProjectSettings } from "./project-settings";
+import type { ProjectSettings, TrackGroup, TrackSettings } from "./project-settings";
 
 export interface TrackStyle {
@@ end of the file @@
 /** Returns one style per track of the work, in the same order. */
-export function computeTrackStyles({ tracks }: ProjectSettings): TrackStyle[] {
-  return tracks.map(({ color, opacityPercentage, isHidden }) => ({
-    color,
-    opacityPercentage,
-    isHidden,
-  }));
+export function computeTrackStyles({ tracks, groups }: ProjectSettings): TrackStyle[] {
+  return tracks.map((track) => computeTrackStyle(track, findTrackGroup(track, groups)));
+}
+
+/** What the track doesn't have of its own comes from its group. */
+export function computeTrackStyle(track: TrackSettings, group: TrackGroup | null): TrackStyle {
+  const color = track.color ?? group?.color;
+  const opacityPercentage = track.opacityPercentage ?? group?.opacityPercentage;
+  if (color === undefined || opacityPercentage === undefined) {
+    throw new Error("A track without a group must have its own color and opacity.");
+  }
+  return { color, opacityPercentage, isHidden: track.isHidden || group?.isHidden === true };
+}
+
+export function findTrackGroup(
+  { groupId }: TrackSettings,
+  groups: readonly TrackGroup[],
+): TrackGroup | null {
+  return groups.find(({ id }) => id === groupId) ?? null;
 }
```

**Modified** `src/project-settings/compute-track-styles.test.ts`: el contenido completo pasa a ser
```ts
/** Checks how a track looks in the video, given its settings and those of its group. */

import { expect, it } from "vitest";
import { computeTrackStyle, computeTrackStyles } from "./compute-track-styles";
import type { TrackGroup, TrackSettings } from "./project-settings";

const strings: TrackGroup = {
  id: 1,
  visibleName: "Strings",
  color: "#0000ff",
  opacityPercentage: 50,
  isHidden: false,
};

const trackThatInherits: TrackSettings = {
  visibleName: "Violins",
  color: null,
  opacityPercentage: null,
  isHidden: false,
  groupId: 1,
};

it("uses the look of the group, except for what the track has of its own", () => {
  const settings = {
    tracks: [
      trackThatInherits,
      { ...trackThatInherits, color: "#000088" },
      { ...trackThatInherits, opacityPercentage: 80 },
      { ...trackThatInherits, color: "#00ff00", opacityPercentage: 100, groupId: null },
    ],
    groups: [strings],
  };

  expect(computeTrackStyles(settings)).toEqual([
    { color: "#0000ff", opacityPercentage: 50, isHidden: false },
    { color: "#000088", opacityPercentage: 50, isHidden: false },
    // Its own opacity replaces the group's: they are not multiplied.
    { color: "#0000ff", opacityPercentage: 80, isHidden: false },
    { color: "#00ff00", opacityPercentage: 100, isHidden: false },
  ]);
});

it("keeps an own opacity of zero", () => {
  expect(
    computeTrackStyle({ ...trackThatInherits, opacityPercentage: 0 }, strings).opacityPercentage,
  ).toBe(0);
});

it.each([
  { isTrackHidden: false, isGroupHidden: false, isHidden: false },
  { isTrackHidden: true, isGroupHidden: false, isHidden: true },
  { isTrackHidden: false, isGroupHidden: true, isHidden: true },
  { isTrackHidden: true, isGroupHidden: true, isHidden: true },
])("hides a track when it or its group is hidden: %o", (visibility) => {
  const track = { ...trackThatInherits, isHidden: visibility.isTrackHidden };
  const group = { ...strings, isHidden: visibility.isGroupHidden };

  expect(computeTrackStyle(track, group).isHidden).toBe(visibility.isHidden);
});
```

**Modified** `src/project-settings/create-default-project-settings.ts`
```diff
@@ top of the file @@
+/**
+ * Chooses the settings a work starts with. They are used when importing a MIDI file, and
+ * to fill in what a project saved by an older version lacks.
+ */
+
 import type { MusicalWork } from "../midi/musical-work";
 import type { ProjectSettings } from "./project-settings";
 
@@ export function createDefaultProjectSettings @@
       color: getDefaultTrackColor(trackIndex),
       opacityPercentage: 100,
       isHidden: false,
+      groupId: null,
     })),
+    groups: [],
   };
 }
```

**Modified** `src/project-settings/create-default-project-settings.test.ts`
```diff
@@ top of the file @@
+/** Checks the names, colors and other settings a work starts with. */
+
 import { expect, it } from "vitest";
 import { createDefaultProjectSettings } from "./create-default-project-settings";
 
@@ it("starts with the names of the file and the given colors") @@
         color: "#559ee7",
         opacityPercentage: 100,
         isHidden: false,
+        groupId: null,
       },
       {
         visibleName: "Track 2",
         color: "#e7cf55",
         opacityPercentage: 100,
         isHidden: false,
+        groupId: null,
       },
     ],
+    groups: [],
   });
 });
```

**Modified** `src/project-settings/complete-project-settings.test.ts`
```diff
@@ const defaultTrack @@
   color: "#559ee7",
   opacityPercentage: 100,
   isHidden: false,
+  groupId: null,
 };
 
 it("keeps every saved setting", () => {
   const savedSettings: ProjectSettings = {
-    tracks: [{ visibleName: "Solo", color: "#ff0000", opacityPercentage: 0, isHidden: true }],
+    tracks: [
+      { visibleName: "Solo", color: null, opacityPercentage: 0, isHidden: true, groupId: 1 },
+    ],
+    groups: [
+      { id: 1, visibleName: "Strings", color: "#ff0000", opacityPercentage: 50, isHidden: true },
+    ],
   };
 
-  expect(completeProjectSettings(savedSettings, { tracks: [defaultTrack] })).toEqual(savedSettings);
+  expect(completeProjectSettings(savedSettings, { tracks: [defaultTrack], groups: [] })).toEqual(
+    savedSettings,
+  );
 });
 
 it("uses the default value of a setting that did not exist when saving", () => {
   const savedSettings = {
     tracks: [{ visibleName: "Solo", color: "#ff0000" }],
   } as unknown as ProjectSettings;
 
-  expect(completeProjectSettings(savedSettings, { tracks: [defaultTrack] })).toEqual({
-    tracks: [{ visibleName: "Solo", color: "#ff0000", opacityPercentage: 100, isHidden: false }],
+  expect(completeProjectSettings(savedSettings, { tracks: [defaultTrack], groups: [] })).toEqual({
+    tracks: [{ ...defaultTrack, visibleName: "Solo", color: "#ff0000" }],
+    groups: [],
   });
 });
 
 it("returns one setting per track of the work", () => {
-  const defaultSettings = { tracks: [defaultTrack, defaultTrack] };
+  const defaultSettings = { tracks: [defaultTrack, defaultTrack], groups: [] };
 
-  expect(completeProjectSettings({ tracks: [] }, defaultSettings)).toEqual(defaultSettings);
+  expect(completeProjectSettings({ tracks: [], groups: [] }, defaultSettings)).toEqual(
+    defaultSettings,
+  );
 });
```

**Modified** `src/project-settings/project-settings-editor.test.ts`
```diff
@@ const initialSettings @@
 const initialSettings: ProjectSettings = {
-  tracks: [{ visibleName: "Violins", color: "#559ee7", opacityPercentage: 100, isHidden: false }],
+  tracks: [
+    {
+      visibleName: "Violins",
+      color: "#559ee7",
+      opacityPercentage: 100,
+      isHidden: false,
+      groupId: null,
+    },
+  ],
+  groups: [],
 };
@@ function getOpacity @@
-  function getOpacity(): number {
+  function getOpacity(): number | null {
     return editor.getSettings().tracks[0].opacityPercentage;
   }
@@ it("tells about every change until asked to stop") @@
-    const seenOpacities: number[] = [];
+    const seenOpacities: (number | null)[] = [];
     const stop = editor.subscribe(() => seenOpacities.push(getOpacity()));
```

**Modified** `src/project-storage/project-autosave.test.ts`
```diff
@@ const initialSettings @@
 const initialSettings: ProjectSettings = {
-  tracks: [{ visibleName: "Violins", color: "#559ee7", opacityPercentage: 100, isHidden: false }],
+  tracks: [
+    {
+      visibleName: "Violins",
+      color: "#559ee7",
+      opacityPercentage: 100,
+      isHidden: false,
+      groupId: null,
+    },
+  ],
+  groups: [],
 };
@@ function startAutosave @@
   const editor = new ProjectSettingsEditor(initialSettings);
-  const savedOpacities: number[] = [];
+  const savedOpacities: (number | null)[] = [];
   const saveSettings = vi.fn(async (settings: ProjectSettings) => {
```

**Modified** `src/project-settings/project-settings.test.ts`
```diff
@@ top of the file @@
+/** Checks the changes to the look of the tracks, and which ones are shown. */
+
 import { expect, it } from "vitest";
@@ function createTrack @@
 function createTrack(visibleName: string): TrackSettings {
-  return { visibleName, color: "#559ee7", opacityPercentage: 100, isHidden: false };
+  return {
+    visibleName,
+    color: "#559ee7",
+    opacityPercentage: 100,
+    isHidden: false,
+    groupId: null,
+  };
 }
 
 const settings: ProjectSettings = {
   tracks: [createTrack("Violins"), createTrack("Violas"), createTrack("Cellos")],
+  groups: [],
 };
```

**Modified** `src/track-panel/TrackRow.tsx`
```diff
@@ imports @@
 import { memo } from "react";
+import { computeTrackStyle } from "../project-settings/compute-track-styles";
 import {
   changeTrack,
   showOnlyTrack,
+  type TrackGroup,
   type TrackSettings,
 } from "../project-settings/project-settings";
@@ interface TrackRowProps @@
   trackIndex: number;
   track: TrackSettings;
+  /** Null when the track is in no group. */
+  group: TrackGroup | null;
   defaultName: string;
   isOriginalNameShown: boolean;
 }
@@ export const TrackRow @@
   trackIndex,
   track,
+  group,
   defaultName,
   isOriginalNameShown,
 }: TrackRowProps) {
-  const { visibleName, color, opacityPercentage, isHidden } = track;
+  const { visibleName, isHidden } = track;
+  const style = computeTrackStyle(track, group);
 
   function changeInOneStep(change: Partial<TrackSettings>) {
@@ return @@
     <li
-      className={`flex flex-col gap-1 border-t border-outline px-3 py-2 ${isHidden ? "opacity-60" : ""}`}
+      className={`flex flex-col gap-1 border-t border-outline px-3 py-2 ${style.isHidden ? "opacity-60" : ""}`}
     >
       <div className="flex items-center gap-2">
         <TrackColorInput
           trackName={visibleName}
-          color={color}
+          color={style.color}
           onColorChange={(newColor) => changeContinuously({ color: newColor })}
@@ TrackOpacitySlider @@
       <TrackOpacitySlider
         trackName={visibleName}
-        opacityPercentage={opacityPercentage}
+        opacityPercentage={style.opacityPercentage}
         onOpacityChange={(newOpacityPercentage) =>
```

**Modified** `src/track-panel/TrackPanel.tsx`
```diff
@@ top of the file @@
+/** The side panel where the user finds the tracks and changes how they look. */
+
 import { useMemo, useState } from "react";
 import type { MusicalWork } from "../midi/musical-work";
+import { findTrackGroup } from "../project-settings/compute-track-styles";
 import { getDefaultTrackName } from "../project-settings/create-default-project-settings";
@@ export function TrackPanel @@
-  const { tracks } = useProjectSettings(editor);
+  const { tracks, groups } = useProjectSettings(editor);
   const [searchText, setSearchText] = useState("");
@@ TrackRow @@
             trackIndex={trackIndex}
             track={tracks[trackIndex]}
+            group={findTrackGroup(tracks[trackIndex], groups)}
             defaultName={defaultNames[trackIndex]}
```

**Modified** `e2e/saved-projects.spec.ts`
```diff
@@ async function forgetNewerSettings @@
     delete project.settings.tracks[0].opacityPercentage;
     delete project.settings.tracks[0].isHidden;
+    delete project.settings.tracks[0].groupId;
+    delete project.settings.groups;
     await waitFor(store.put(project));
```

**Modified** `AGENTS.md`
```diff
@@ Conventions @@
 - **Settings change only through `ProjectSettingsEditor`**, so that every change can
   be undone. They are plain data, and the `MusicalWork` never changes: it keeps
   what the MIDI file says.
+- **A track in a group keeps only what differs from it**: a color or opacity of `null` is
+  the group's. To know how a track looks, use `computeTrackStyle` or `computeTrackStyles`.
 - **Projects saved by older versions must keep opening.** Give each new setting a
```

- **La trampa del cero.** `??` solo reemplaza `null` y `undefined`. Con `||`, una opacidad propia de 0 se ignoraría y la pista aparecería.
- **La fila recibe pista y grupo, no el estilo ya calculado.** Un estilo es un objeto nuevo en cada cálculo y anularía el `memo`: arrastrar una opacidad redibujaría las 100 filas.
- **Los proyectos antiguos no necesitan otro cambio.** `completeProjectSettings` ya parte de los valores iniciales y pone encima lo guardado; `groups: []` y `groupId: null` llegan solos.
- **El error de `computeTrackStyle` no debería ocurrir nunca.** Las operaciones del paso 3 dan valores propios a toda pista que queda suelta.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores; todas las pruebas pasan, incluidas las de herencia.
2. `auto (command)` — `npm run test:e2e` → todos pasan. El recorrido que usa `forgetNewerSettings` abre un proyecto sin `groups` ni `groupId`.
3. `manual (happy path)` — un proyecto anterior se abre igual.
   - **Steps:** 1. Abre http://localhost:5173 y, en la lista, un proyecto que hayas guardado antes de este cambio. You should see: sus colores, opacidades, nombres y pistas ocultas, tal como estaban. 2. Cambia una opacidad y pulsa **Undo**. You should see: el valor anterior.
   - **Leaves:** nothing.

**Suggested commit name:** `feat: let the settings hold track groups`

---

### Step 3 — Definir las operaciones de los grupos

Las reglas acordadas viven aquí, como funciones puras: reciben unos ajustes y devuelven otros. Así se prueban sin navegador y cada una es un solo paso de deshacer al pasarla a `editor.apply`.

**What we'll implement:**
- Crear `track-groups.ts` con `getNextGroupId`, `createGroup`, `changeGroup`, `moveTracksToGroup` y `deleteGroup`.
- Hacer que `showOnlyTrack` y `showAllTracks` consideren los grupos, y agregar `showOnlyGroup`.
- Probar cada regla acordada.

**New** `src/project-settings/track-groups.ts`
```ts
/**
 * Creates, changes and deletes groups of tracks, and moves tracks between them. The
 * track panel uses it to let the user give a common look to many tracks.
 */

import { computeTrackStyle, computeTrackStyles, findTrackGroup } from "./compute-track-styles";
import type { ProjectSettings, TrackGroup } from "./project-settings";

/** The id that `createGroup` will use. Groups are also named after it. */
export function getNextGroupId({ groups }: ProjectSettings): number {
  return Math.max(0, ...groups.map(({ id }) => id)) + 1;
}

/**
 * The group starts with the look of the first of its tracks, so that grouping keeps what the
 * user already chose. The automatic color is for a group without tracks.
 */
export function createGroup(
  settings: ProjectSettings,
  trackIndexes: readonly number[],
  automaticColor: string,
): ProjectSettings {
  const id = getNextGroupId(settings);
  const firstTrackStyle = computeTrackStyles(settings).find((_, trackIndex) =>
    trackIndexes.includes(trackIndex),
  );
  const group: TrackGroup = {
    id,
    visibleName: `Group ${id}`,
    color: firstTrackStyle?.color ?? automaticColor,
    opacityPercentage: firstTrackStyle?.opacityPercentage ?? 100,
    isHidden: false,
  };
  const settingsWithGroup = { ...settings, groups: [...settings.groups, group] };
  return moveTracksToGroup(settingsWithGroup, trackIndexes, id);
}

export function changeGroup(
  settings: ProjectSettings,
  groupId: number,
  change: Partial<Omit<TrackGroup, "id">>,
): ProjectSettings {
  return {
    ...settings,
    groups: settings.groups.map((group) =>
      group.id === groupId ? { ...group, ...change } : group,
    ),
  };
}

/**
 * Tracks take the whole look of the group they enter. With a null group they are left
 * without one, and keep the look they had. Tracks already there don't change.
 */
export function moveTracksToGroup(
  settings: ProjectSettings,
  trackIndexes: readonly number[],
  groupId: number | null,
): ProjectSettings {
  return {
    ...settings,
    tracks: settings.tracks.map((track, trackIndex) => {
      if (!trackIndexes.includes(trackIndex) || track.groupId === groupId) {
        return track;
      }
      if (groupId === null) {
        const style = computeTrackStyle(track, findTrackGroup(track, settings.groups));
        return { ...track, ...style, groupId };
      }
      return { ...track, color: null, opacityPercentage: null, groupId };
    }),
  };
}

/** Its tracks are not deleted: they keep their look, without a group. */
export function deleteGroup(settings: ProjectSettings, groupId: number): ProjectSettings {
  const trackIndexes = settings.tracks.flatMap((track, trackIndex) =>
    track.groupId === groupId ? [trackIndex] : [],
  );
  const settingsWithoutItsTracks = moveTracksToGroup(settings, trackIndexes, null);
  return {
    ...settingsWithoutItsTracks,
    groups: settings.groups.filter(({ id }) => id !== groupId),
  };
}
```

**New** `src/project-settings/track-groups.test.ts`
```ts
/** Checks what happens to the look of the tracks when groups are created, changed or deleted. */

import { expect, it } from "vitest";
import { computeTrackStyles } from "./compute-track-styles";
import { changeTrack, type ProjectSettings, type TrackSettings } from "./project-settings";
import { changeGroup, createGroup, deleteGroup, moveTracksToGroup } from "./track-groups";

const AUTOMATIC_COLOR = "#ffffff";

function createTrack(visibleName: string, color: string): TrackSettings {
  return { visibleName, color, opacityPercentage: 100, isHidden: false, groupId: null };
}

const settings: ProjectSettings = {
  tracks: [
    createTrack("Violins", "#0000ff"),
    createTrack("Cellos", "#ffff00"),
    createTrack("Flute", "#00ff00"),
  ],
  groups: [],
};

function listColors(anySettings: ProjectSettings): string[] {
  return computeTrackStyles(anySettings).map(({ color }) => color);
}

it("creates a group with the look of its first track, in the order of the file", () => {
  const fadedSettings = changeTrack(settings, 0, { opacityPercentage: 40 });

  const groupedSettings = createGroup(fadedSettings, [1, 0], AUTOMATIC_COLOR);

  expect(groupedSettings.groups).toEqual([
    { id: 1, visibleName: "Group 1", color: "#0000ff", opacityPercentage: 40, isHidden: false },
  ]);
  expect(computeTrackStyles(groupedSettings).slice(0, 2)).toEqual([
    { color: "#0000ff", opacityPercentage: 40, isHidden: false },
    { color: "#0000ff", opacityPercentage: 40, isHidden: false },
  ]);
  expect(groupedSettings.tracks[2]).toBe(settings.tracks[2]);
});

it("creates empty groups, each with its own number", () => {
  const twoGroups = createGroup(createGroup(settings, [], "#111111"), [], "#222222");

  expect(twoGroups.groups.map(({ visibleName, color }) => [visibleName, color])).toEqual([
    ["Group 1", "#111111"],
    ["Group 2", "#222222"],
  ]);
  expect(twoGroups.tracks).toEqual(settings.tracks);
  // The number of a group that still exists is never used again.
  expect(createGroup(deleteGroup(twoGroups, 1), [], "#333333").groups[1].id).toBe(3);
});

it("changes the tracks of a group, except those with a color of their own", () => {
  const groupedSettings = changeTrack(createGroup(settings, [0, 1], AUTOMATIC_COLOR), 1, {
    color: "#000088",
  });

  const changedSettings = changeGroup(groupedSettings, 1, { color: "#ff0000" });
  expect(listColors(changedSettings)).toEqual(["#ff0000", "#000088", "#00ff00"]);

  const restoredSettings = changeTrack(changedSettings, 1, { color: null });
  expect(listColors(restoredSettings)).toEqual(["#ff0000", "#ff0000", "#00ff00"]);
});

it("gives a track the whole look of the group it enters, but not its visibility", () => {
  const twoGroups = createGroup(
    createGroup(settings, [0], AUTOMATIC_COLOR),
    [2],
    AUTOMATIC_COLOR,
  );
  const customizedSettings = changeTrack(twoGroups, 0, {
    color: "#ff0000",
    opacityPercentage: 10,
    isHidden: true,
  });

  const movedSettings = moveTracksToGroup(customizedSettings, [0], 2);

  expect(computeTrackStyles(movedSettings)[0]).toEqual({
    color: "#00ff00",
    opacityPercentage: 100,
    isHidden: true,
  });
});

it("doesn't change a track that already is in the group", () => {
  const groupedSettings = changeTrack(createGroup(settings, [0, 1], AUTOMATIC_COLOR), 1, {
    color: "#000088",
  });

  expect(moveTracksToGroup(groupedSettings, [1], 1)).toEqual(groupedSettings);
});

it("keeps the look of the tracks that leave a group", () => {
  const groupedSettings = changeGroup(createGroup(settings, [0, 1], AUTOMATIC_COLOR), 1, {
    color: "#ff0000",
    opacityPercentage: 30,
  });

  const movedSettings = moveTracksToGroup(groupedSettings, [1], null);

  expect(movedSettings.tracks[1]).toEqual({
    ...createTrack("Cellos", "#ff0000"),
    opacityPercentage: 30,
  });
});

it("keeps the look of every track when its group is deleted, even if it was hidden", () => {
  const groupedSettings = changeGroup(createGroup(settings, [0, 1], AUTOMATIC_COLOR), 1, {
    isHidden: true,
  });

  const settingsWithoutGroup = deleteGroup(groupedSettings, 1);

  expect(settingsWithoutGroup.groups).toEqual([]);
  expect(settingsWithoutGroup.tracks.map(({ groupId }) => groupId)).toEqual([null, null, null]);
  expect(computeTrackStyles(settingsWithoutGroup)).toEqual(computeTrackStyles(groupedSettings));
});
```

**Modified** `src/project-settings/project-settings.ts`
```diff
@@ export function showOnlyTrack @@
+/** Also shows the group of the track: a hidden one would keep it out of sight. */
 export function showOnlyTrack(settings: ProjectSettings, trackIndex: number): ProjectSettings {
+  const { groupId: shownGroupId } = settings.tracks[trackIndex];
   return {
     ...settings,
-    tracks: settings.tracks.map((track, index) => ({ ...track, isHidden: index !== trackIndex })),
+    tracks: settings.tracks.map((track, index) =>
+      isInOtherGroup(track, shownGroupId) ? track : { ...track, isHidden: index !== trackIndex },
+    ),
+    groups: hideOtherGroups(settings.groups, shownGroupId),
+  };
+}
+
+export function showOnlyGroup(settings: ProjectSettings, shownGroupId: number): ProjectSettings {
+  return {
+    ...settings,
+    tracks: settings.tracks.map((track) =>
+      isInOtherGroup(track, shownGroupId)
+        ? track
+        : { ...track, isHidden: track.groupId !== shownGroupId },
+    ),
+    groups: hideOtherGroups(settings.groups, shownGroupId),
   };
 }
 
 export function showAllTracks(settings: ProjectSettings): ProjectSettings {
   return {
     ...settings,
     tracks: settings.tracks.map((track) => ({ ...track, isHidden: false })),
+    groups: settings.groups.map((group) => ({ ...group, isHidden: false })),
   };
 }
+
+/** Hiding their group is enough for these tracks. Showing it again brings them all back. */
+function isInOtherGroup({ groupId }: TrackSettings, shownGroupId: number | null): boolean {
+  return groupId !== null && groupId !== shownGroupId;
+}
+
+function hideOtherGroups(groups: readonly TrackGroup[], shownGroupId: number | null): TrackGroup[] {
+  return groups.map((group) => ({ ...group, isHidden: group.id !== shownGroupId }));
+}
```

**Modified** `src/project-settings/project-settings.test.ts`
```diff
@@ imports @@
-import { expect, it } from "vitest";
+import { describe, expect, it } from "vitest";
+import { computeTrackStyles } from "./compute-track-styles";
 import {
   changeTrack,
   type ProjectSettings,
   showAllTracks,
+  showOnlyGroup,
   showOnlyTrack,
   type TrackSettings,
 } from "./project-settings";
+import { changeGroup, createGroup } from "./track-groups";
@@ function listHiddenStates @@
-function listHiddenStates({ tracks }: ProjectSettings): boolean[] {
-  return tracks.map((track) => track.isHidden);
+function listHiddenStates(anySettings: ProjectSettings): boolean[] {
+  return computeTrackStyles(anySettings).map((style) => style.isHidden);
 }
@@ end of the file @@
     false,
     false,
   ]);
 });
+
+describe("with groups", () => {
+  // Violins and Violas in the first group, Cellos in the second.
+  const twoGroups = createGroup(createGroup(settings, [0, 1], "#ffffff"), [2], "#ffffff");
+
+  it("shows only one track, even if its group was hidden", () => {
+    const settingsWithHiddenGroup = changeGroup(twoGroups, 1, { isHidden: true });
+
+    const shownSettings = showOnlyTrack(settingsWithHiddenGroup, 1);
+
+    expect(listHiddenStates(shownSettings)).toEqual([true, false, true]);
+  });
+
+  it("shows all the tracks of only one group", () => {
+    const settingsWithHiddenTrack = changeTrack(twoGroups, 0, { isHidden: true });
+
+    const shownSettings = showOnlyGroup(settingsWithHiddenTrack, 1);
+
+    expect(listHiddenStates(shownSettings)).toEqual([false, false, true]);
+    // The other group comes back whole.
+    expect(listHiddenStates(changeGroup(shownSettings, 2, { isHidden: false }))).toEqual([
+      false,
+      false,
+      false,
+    ]);
+  });
+
+  it("hides the tracks without a group when showing only a group", () => {
+    const oneGroup = createGroup(settings, [0], "#ffffff");
+
+    expect(listHiddenStates(showOnlyGroup(oneGroup, 1))).toEqual([false, true, true]);
+  });
+
+  it("shows every track, even those hidden by their group", () => {
+    expect(listHiddenStates(showAllTracks(showOnlyGroup(twoGroups, 2)))).toEqual([
+      false,
+      false,
+      false,
+    ]);
+  });
+});
```

- **Por qué un `id` numérico y no el nombre.** Los nombres se repiten y cambian. Un número calculado mantiene pura la función, algo que un `id` al azar rompería. Si se elimina el último grupo, su número puede volver a usarse; no hay conflicto porque ninguna pista queda apuntando a él, y deshacer restaura el objeto completo.
- **`{ ...track, ...style, groupId }`** copia color, opacidad y visibilidad calculados. Así una pista de un grupo oculto queda oculta al salir, y el video no cambia.
- **«Only» oculta los otros grupos, no cada una de sus pistas.** Después basta un clic en **Show** para recuperar la sección completa.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores; pasan todas las pruebas, incluidas las de `track-groups.test.ts`.
2. `auto (command)` — `npm run test:e2e -- track-settings` → pasan todas: «Only» y «Show all» funcionan igual sin grupos.
3. `manual (happy path)` — Deferred to step 6: aún no hay botones de grupos. El recorrido del paso 6 muestra crear, cambiar, ocultar y eliminar; el del 7, agrupar pistas, y el del 8, moverlas.

**Suggested commit name:** `feat: add the operations on track groups`

---

### Step 4 — Generalizar los controles de color y opacidad

Un grupo tendrá los mismos controles que una pista. Sus reglas son delicadas, como que un arrastre sea un solo paso, así que conviene reutilizarlos y no copiarlos. Solo su nombre dice que son de una pista. Es un cambio mecánico y por eso va solo.

**What we'll implement:**
- Renombrar `TrackColorInput` a `ColorInput` y `TrackOpacitySlider` a `OpacitySlider`, archivos incluidos (`git mv`).
- Cambiar su propiedad `trackName` por `ownerName`.
- Usar los nombres nuevos en `TrackRow`.

**Renamed** `src/track-panel/TrackColorInput.tsx` → `src/track-panel/ColorInput.tsx`
```diff
@@ top of the file @@
+/** The control that changes the color of a track or a group in the track panel. */
+
 import { useEffect, useEffectEvent, useRef } from "react";
 
-interface TrackColorInputProps {
-  trackName: string;
+interface ColorInputProps {
+  /** What has the color, such as "Violins". Screen readers say it. */
+  ownerName: string;
   color: string;
@@ export function @@
-export function TrackColorInput({
-  trackName,
-  color,
-  onColorChange,
-  onColorChangeEnd,
-}: TrackColorInputProps) {
+export function ColorInput({ ownerName, color, onColorChange, onColorChangeEnd }: ColorInputProps) {
   const inputRef = useRef<HTMLInputElement>(null);
@@ return @@
       type="color"
-      aria-label={`Color of ${trackName}`}
+      aria-label={`Color of ${ownerName}`}
       value={color}
```

**Renamed** `src/track-panel/TrackOpacitySlider.tsx` → `src/track-panel/OpacitySlider.tsx`
```diff
@@ top of the file @@
+/** The control that changes the opacity of a track or a group in the track panel. */
+
 import { Slider } from "radix-ui";
 import { useRef } from "react";
 
-interface TrackOpacitySliderProps {
-  trackName: string;
+interface OpacitySliderProps {
+  /** What has the opacity, such as "Violins". Screen readers say it. */
+  ownerName: string;
   opacityPercentage: number;
@@ export function @@
-export function TrackOpacitySlider({
-  trackName,
+export function OpacitySlider({
+  ownerName,
   opacityPercentage,
   onOpacityChange,
   onOpacityChangeEnd,
-}: TrackOpacitySliderProps) {
+}: OpacitySliderProps) {
   const isDraggingRef = useRef(false);
@@ Slider.Thumb @@
         <Slider.Thumb
-          aria-label={`Opacity of ${trackName}`}
+          aria-label={`Opacity of ${ownerName}`}
           aria-valuetext={opacityText}
```

**Modified** `src/track-panel/TrackRow.tsx`
```diff
@@ imports @@
 import type { ProjectSettingsEditor } from "../project-settings/project-settings-editor";
 import { NameInput } from "../shared/NameInput";
-import { TrackColorInput } from "./TrackColorInput";
-import { TrackOpacitySlider } from "./TrackOpacitySlider";
+import { ColorInput } from "./ColorInput";
+import { OpacitySlider } from "./OpacitySlider";
@@ return @@
       <div className="flex items-center gap-2">
-        <TrackColorInput
-          trackName={visibleName}
+        <ColorInput
+          ownerName={visibleName}
           color={style.color}
@@ TrackOpacitySlider @@
-      <TrackOpacitySlider
-        trackName={visibleName}
+      <OpacitySlider
+        ownerName={visibleName}
         opacityPercentage={style.opacityPercentage}
```

**Verify:**
1. `auto (command)` — `npm run check` → sin errores. TypeScript detecta cualquier nombre olvidado.
2. `auto (command)` — `npm run test:e2e -- track-settings` → pasan todas; las etiquetas accesibles no cambiaron.
3. `manual (happy path)` — los controles funcionan igual.
   - **Steps:** 1. Abre un proyecto. 2. Cambia el color de una pista y arrastra su opacidad. You should see: ambos cambios en la preview. 3. Pulsa **Undo** una vez. You should see: la opacidad vuelve completa a su valor anterior.
   - **Leaves:** el color cambiado; **Undo** lo revierte.

**Suggested commit name:** `refactor: let groups reuse the color and opacity controls`

---

### Step 5 — Repartir las pistas en secciones

El panel necesita saber qué grupos mostrar y qué pistas van en cada uno. Con una búsqueda activa no es obvio: buscar «strings» debe traer todas las pistas del grupo, aunque ninguna se llame así. Lo resolvemos en funciones puras, fuera del componente.

**Left half-done:** `arrangeTrackSections` y `findGroupsByName` aún no se usan en la app; lo hace el paso 6.

**What we'll implement:**
- Agregar `groupName` a `TrackNames`, para que `findTracksByName` también busque en él.
- Agregar `findGroupsByName`, que devuelve los `id` de los grupos cuyo nombre coincide.
- Crear `arrangeTrackSections`, que devuelve una `TrackSection` por grupo visible y una última para las pistas sueltas.
- Pasar el nombre del grupo desde `TrackPanel`.

**Modified** `src/track-panel/find-tracks-by-name.ts`
```diff
@@ top of the file @@
+/** Finds tracks and groups by their names, for the search field of the track panel. */
+
 /** Every name a track can be found by. */
 export interface TrackNames {
   visibleName: string;
   defaultName: string;
+  /** Null when the track is in no group. */
+  groupName: string | null;
 }
 
 /** Returns the positions of the tracks whose names contain the text. An empty text finds all. */
 export function findTracksByName(tracks: readonly TrackNames[], searchText: string): number[] {
-  const simplifiedSearchText = simplifyText(searchText.trim());
-  return tracks.flatMap(({ visibleName, defaultName }, trackIndex) =>
-    [visibleName, defaultName].some((name) => simplifyText(name).includes(simplifiedSearchText))
+  return tracks.flatMap(({ visibleName, defaultName, groupName }, trackIndex) =>
+    [visibleName, defaultName, groupName ?? ""].some((name) => containsText(name, searchText))
       ? [trackIndex]
       : [],
   );
 }
 
+/** Returns the ids of the groups whose name contains the text. An empty text finds all. */
+export function findGroupsByName(
+  groups: readonly { id: number; visibleName: string }[],
+  searchText: string,
+): number[] {
+  return groups.flatMap(({ id, visibleName }) =>
+    containsText(visibleName, searchText) ? [id] : [],
+  );
+}
+
+function containsText(name: string, searchText: string): boolean {
+  return simplifyText(name).includes(simplifyText(searchText.trim()));
+}
+
 /** Ignores case and accents, so that "violin" finds "Violín". */
 function simplifyText(text: string): string {
```

**Modified** `src/track-panel/find-tracks-by-name.test.ts`
```diff
@@ top of the file @@
+/** Checks which tracks and groups the search of the track panel finds. */
+
 import { expect, it } from "vitest";
-import { findTracksByName } from "./find-tracks-by-name";
+import { findGroupsByName, findTracksByName } from "./find-tracks-by-name";
 
 const tracks = [
-  { visibleName: "Violín I", defaultName: "Violín I" },
-  { visibleName: "Low strings", defaultName: "Cellos" },
-  { visibleName: "Flute", defaultName: "Track 3" },
+  { visibleName: "Violín I", defaultName: "Violín I", groupName: "Orchestra" },
+  { visibleName: "Low strings", defaultName: "Cellos", groupName: "Orchestra" },
+  { visibleName: "Flute", defaultName: "Track 3", groupName: null },
 ];
@@ it.each @@
   { searchText: "cello", expectedIndexes: [1] },
+  { searchText: "orchestra", expectedIndexes: [0, 1] },
   { searchText: "timpani", expectedIndexes: [] },
 ])('finds $expectedIndexes with "$searchText"', ({ searchText, expectedIndexes }) => {
   expect(findTracksByName(tracks, searchText)).toEqual(expectedIndexes);
 });
+
+it("finds groups by name", () => {
+  const groups = [
+    { id: 1, visibleName: "Cuerdas" },
+    { id: 4, visibleName: "Percusión" },
+  ];
+
+  expect(findGroupsByName(groups, "percusion")).toEqual([4]);
+  expect(findGroupsByName(groups, "")).toEqual([1, 4]);
+});
```

**New** `src/track-panel/arrange-track-sections.ts`
```ts
/** Decides which groups the track panel shows, and which tracks go under each one. */

import type { ProjectSettings, TrackGroup } from "../project-settings/project-settings";

export interface TrackSection {
  /** Null for the tracks that are in no group. */
  group: TrackGroup | null;
  trackIndexes: number[];
}

/**
 * Groups keep their order, and tracks keep that of the file. A group without tracks to show
 * only appears when it was found itself. The tracks in no group go last.
 */
export function arrangeTrackSections(
  { tracks, groups }: ProjectSettings,
  foundTrackIndexes: readonly number[],
  foundGroupIds: readonly number[],
): TrackSection[] {
  function listTracksIn(groupId: number | null): number[] {
    return foundTrackIndexes.filter((trackIndex) => tracks[trackIndex].groupId === groupId);
  }

  const groupSections: TrackSection[] = groups
    .filter(({ id }) => foundGroupIds.includes(id) || listTracksIn(id).length > 0)
    .map((group) => ({ group, trackIndexes: listTracksIn(group.id) }));
  const ungroupedTrackIndexes = listTracksIn(null);
  return ungroupedTrackIndexes.length > 0
    ? [...groupSections, { group: null, trackIndexes: ungroupedTrackIndexes }]
    : groupSections;
}
```

**New** `src/track-panel/arrange-track-sections.test.ts`
```ts
/** Checks which groups and tracks the track panel shows, and in which order. */

import { expect, it } from "vitest";
import type { ProjectSettings } from "../project-settings/project-settings";
import { createGroup } from "../project-settings/track-groups";
import { arrangeTrackSections } from "./arrange-track-sections";

const ungroupedSettings: ProjectSettings = {
  tracks: ["Violins", "Flute", "Cellos", "Harp"].map((visibleName) => ({
    visibleName,
    color: "#559ee7",
    opacityPercentage: 100,
    isHidden: false,
    groupId: null,
  })),
  groups: [],
};
// Group 1 has Violins and Cellos; group 2 is empty.
const settings = createGroup(createGroup(ungroupedSettings, [0, 2], "#ffffff"), [], "#ffffff");

function listSections(foundTrackIndexes: number[], foundGroupIds: number[]) {
  return arrangeTrackSections(settings, foundTrackIndexes, foundGroupIds).map(
    ({ group, trackIndexes }) => [group?.id ?? null, trackIndexes],
  );
}

it("puts the groups first, even the empty ones, and the other tracks last", () => {
  expect(listSections([0, 1, 2, 3], [1, 2])).toEqual([
    [1, [0, 2]],
    [2, []],
    [null, [1, 3]],
  ]);
});

it("shows the group of a track that was found", () => {
  expect(listSections([2], [])).toEqual([[1, [2]]]);
});

it("shows an empty group that was found by its own name", () => {
  expect(listSections([], [2])).toEqual([[2, []]]);
});

it("shows nothing when nothing was found", () => {
  expect(listSections([], [])).toEqual([]);
});
```

**Modified** `src/track-panel/TrackPanel.tsx`
```diff
@@ trackNames @@
   const trackNames = useValueHeldWhilePressing(
-    tracks.map(({ visibleName }, trackIndex) => ({
-      visibleName,
+    tracks.map((track, trackIndex) => ({
+      visibleName: track.visibleName,
       defaultName: defaultNames[trackIndex],
+      groupName: findTrackGroup(track, groups)?.visibleName ?? null,
     })),
   );
```

`groupName ?? ""` no provoca coincidencias falsas: un texto vacío solo «contiene» otra búsqueda vacía, y esa ya encuentra todo.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores; pasan las pruebas del buscador y de las secciones.
2. `auto (command)` — `npm run test:e2e -- track-settings` → pasan todas.
3. `manual (happy path)` — Deferred to step 6: el reparto aún no se muestra. El recorrido del paso 6 muestra las secciones, y el del 7, la búsqueda por grupo.

**Suggested commit name:** `feat: arrange the tracks by group and find them by its name`

---

### Step 6 — Mostrar los grupos en el panel

Aparecen los grupos: una cabecera con sus controles y, debajo, sus pistas. Todavía no se pueden mover pistas, así que los grupos nuevos parten vacíos.

**Left half-done:** el paso 7 permite poner pistas en un grupo y reemplaza el botón suelto **New group** por una barra completa.

**What we'll implement:**
- Agregar a `NameInput` una etiqueta opcional (`label`) y la opción de aparecer enfocado con el texto seleccionado (`isSelectedAtStart`).
- Crear `isRepeatedClick`, que reconoce el segundo clic de un doble clic.
- Crear `GroupHeader`, con plegar, color, nombre, «Hide», «Only», opacidad y «Delete», que ignora ese segundo clic.
- Mostrar en `TrackPanel` las secciones del paso 5, recordar cuáles están plegadas y agregar **New group**.
- Dar sangría a las filas de un grupo.
- Probar los recorridos en `e2e/track-groups.spec.ts` y actualizar `AGENTS.md`.

**Modified** `src/shared/NameInput.tsx`
```diff
@@ top of the file @@
 /** The text field that renames something. The track panel and the project list use it. */
 
-import type { FocusEvent, KeyboardEvent } from "react";
+import { type FocusEvent, type KeyboardEvent, useEffect, useRef } from "react";
 
 interface NameInputProps {
   name: string;
   /** Used when the field is left empty. */
   nameWhenEmpty: string;
+  /** What screen readers say. */
+  label?: string;
+  /** Whether it appears ready to be written over, as for something just created. */
+  isSelectedAtStart?: boolean;
   onRename: (newName: string) => void;
 }
 
 /** Renames when the field loses the focus, so that a whole name is one change. */
-export function NameInput({ name, nameWhenEmpty, onRename }: NameInputProps) {
+export function NameInput({
+  name,
+  nameWhenEmpty,
+  label = `Name of ${name}`,
+  isSelectedAtStart = false,
+  onRename,
+}: NameInputProps) {
+  const inputRef = useRef<HTMLInputElement>(null);
+
+  useEffect(() => {
+    if (isSelectedAtStart) {
+      inputRef.current?.focus();
+      inputRef.current?.select();
+    }
+  }, [isSelectedAtStart]);
+
   function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
@@ return @@
     <input
       // The field keeps its own text while typing. A new key replaces it, as after undoing.
       key={name}
+      ref={inputRef}
       type="text"
-      aria-label={`Name of ${name}`}
+      aria-label={label}
       defaultValue={name}
```

**New** `src/shared/is-repeated-click.ts`
```ts
/**
 * Recognizes the second click of a double click. The track panel uses it in the buttons that
 * can appear under the pointer after a click on another one, so that they don't get it too.
 */

/** The keyboard also clicks buttons, but its clicks are never repeated ones. */
export function isRepeatedClick({ detail }: { detail: number }): boolean {
  return detail > 1;
}
```

**New** `src/track-panel/GroupHeader.tsx`
```tsx
/** The top of a group in the track panel, with the controls that change all its tracks. */

import { showOnlyGroup, type TrackGroup } from "../project-settings/project-settings";
import type { ProjectSettingsEditor } from "../project-settings/project-settings-editor";
import { changeGroup, deleteGroup } from "../project-settings/track-groups";
import { isRepeatedClick } from "../shared/is-repeated-click";
import { NameInput } from "../shared/NameInput";
import { ColorInput } from "./ColorInput";
import { OpacitySlider } from "./OpacitySlider";

const BUTTON_CLASSES = "shrink-0 cursor-pointer rounded border border-outline px-2 py-0.5 text-sm";

interface GroupHeaderProps {
  editor: ProjectSettingsEditor;
  group: TrackGroup;
  isExpanded: boolean;
  /** False during a search, which shows the tracks it finds in every group. */
  canCollapse: boolean;
  /** Whether it was just created, so its name is ready to be written over. */
  isNew: boolean;
  onExpandedToggle: () => void;
  /** Called when the user leaves the name, changed or not. */
  onNameLeft: () => void;
}

export function GroupHeader({
  editor,
  group,
  isExpanded,
  canCollapse,
  isNew,
  onExpandedToggle,
  onNameLeft,
}: GroupHeaderProps) {
  const { id, visibleName, color, opacityPercentage, isHidden } = group;
  // Tells the controls of a group from those of a track with the same name.
  const ownerName = `group ${visibleName}`;

  function changeInOneStep(change: Partial<TrackGroup>) {
    editor.apply((settings) => changeGroup(settings, id, change));
  }

  function changeContinuously(change: Partial<TrackGroup>) {
    editor.applyContinuously((settings) => changeGroup(settings, id, change));
  }

  function finishChange() {
    editor.finishContinuousChange();
  }

  function handleRename(newName: string) {
    onNameLeft();
    changeInOneStep({ visibleName: newName });
  }

  return (
    <div
      className={`flex flex-col gap-1 border-t border-outline bg-surface px-3 py-2 ${isHidden ? "opacity-60" : ""}`}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`Tracks of ${ownerName}`}
          aria-expanded={isExpanded}
          className="w-4 shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
          disabled={!canCollapse}
          onClick={onExpandedToggle}
        >
          {isExpanded ? "▾" : "▸"}
        </button>
        <ColorInput
          ownerName={ownerName}
          color={color}
          onColorChange={(newColor) => changeContinuously({ color: newColor })}
          onColorChangeEnd={finishChange}
        />
        <NameInput
          name={visibleName}
          nameWhenEmpty={visibleName}
          label={`Name of ${ownerName}`}
          isSelectedAtStart={isNew}
          onRename={handleRename}
        />
        <button
          type="button"
          aria-label={`${isHidden ? "Show" : "Hide"} ${ownerName}`}
          className={BUTTON_CLASSES}
          onClick={() => changeInOneStep({ isHidden: !isHidden })}
        >
          {isHidden ? "Show" : "Hide"}
        </button>
        <button
          type="button"
          aria-label={`Show only ${ownerName}`}
          className={BUTTON_CLASSES}
          onClick={() => editor.apply((settings) => showOnlyGroup(settings, id))}
        >
          Only
        </button>
      </div>
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <OpacitySlider
            ownerName={ownerName}
            opacityPercentage={opacityPercentage}
            onOpacityChange={(newOpacityPercentage) =>
              changeContinuously({ opacityPercentage: newOpacityPercentage })
            }
            onOpacityChangeEnd={finishChange}
          />
        </div>
        <button
          type="button"
          aria-label={`Delete ${ownerName}`}
          className={BUTTON_CLASSES}
          onClick={(event) => {
            // The next group moves to the place of a deleted one.
            if (!isRepeatedClick(event)) {
              editor.apply((settings) => deleteGroup(settings, id));
            }
          }}
        >
          Delete
        </button>
      </div>
    </div>
  );
}
```

**Modified** `src/track-panel/TrackPanel.tsx`
```diff
@@ imports @@
 import { showAllTracks } from "../project-settings/project-settings";
 import type { ProjectSettingsEditor } from "../project-settings/project-settings-editor";
+import { createGroup, getNextGroupId } from "../project-settings/track-groups";
 import { useProjectSettings } from "../project-settings/use-project-settings";
-import { findTracksByName } from "./find-tracks-by-name";
+import { createTrackColor } from "../video/track-colors";
+import { videoTheme } from "../video/video-theme";
+import { arrangeTrackSections } from "./arrange-track-sections";
+import { findGroupsByName, findTracksByName } from "./find-tracks-by-name";
+import { GroupHeader } from "./GroupHeader";
 import { TrackRow } from "./TrackRow";
@@ export function TrackPanel @@
-  const { tracks, groups } = useProjectSettings(editor);
+  const settings = useProjectSettings(editor);
+  const { tracks, groups } = settings;
   const [searchText, setSearchText] = useState("");
+  const [collapsedGroupIds, setCollapsedGroupIds] = useState<ReadonlySet<number>>(new Set());
+  /** The group whose name is ready to be written over, or null. */
+  const [newGroupId, setNewGroupId] = useState<number | null>(null);
   const defaultNames = useMemo(
@@ trackNames @@
-  const trackNames = useValueHeldWhilePressing(
-    tracks.map((track, trackIndex) => ({
+  const { trackNames, groupNames } = useValueHeldWhilePressing({
+    trackNames: tracks.map((track, trackIndex) => ({
       visibleName: track.visibleName,
       defaultName: defaultNames[trackIndex],
       groupName: findTrackGroup(track, groups)?.visibleName ?? null,
     })),
-  );
-  const foundTrackIndexes = findTracksByName(trackNames, searchText);
+    groupNames: groups.map(({ id, visibleName }) => ({ id, visibleName })),
+  });
+  const isSearching = searchText.trim() !== "";
+  const sections = arrangeTrackSections(
+    settings,
+    findTracksByName(trackNames, searchText),
+    findGroupsByName(groupNames, searchText),
+  );
+
+  function changeCollapsed(groupId: number, isCollapsed: boolean) {
+    const newCollapsedGroupIds = new Set(collapsedGroupIds);
+    if (isCollapsed) {
+      newCollapsedGroupIds.add(groupId);
+    } else {
+      newCollapsedGroupIds.delete(groupId);
+    }
+    setCollapsedGroupIds(newCollapsedGroupIds);
+  }
+
+  function addGroup() {
+    const groupId = getNextGroupId(editor.getSettings());
+    // Continues the colors of the tracks, so that it looks different from all of them.
+    const automaticColor = createTrackColor(tracks.length + groupId - 1, videoTheme.trackColors);
+    editor.apply((currentSettings) => createGroup(currentSettings, [], automaticColor));
+    setNewGroupId(groupId);
+    // A deleted group may have had the same id, and a search could leave the new one out.
+    changeCollapsed(groupId, false);
+    setSearchText("");
+  }
 
   return (
     <aside
       aria-label="Tracks"
-      className="flex w-80 shrink-0 flex-col rounded border border-outline bg-surface-raised"
+      className="flex w-96 shrink-0 flex-col rounded border border-outline bg-surface-raised"
     >
@@ Show all @@
           className="shrink-0 cursor-pointer rounded border border-outline px-2 py-1 disabled:cursor-not-allowed disabled:opacity-50"
-          disabled={!tracks.some((track) => track.isHidden)}
+          disabled={![...tracks, ...groups].some(({ isHidden }) => isHidden)}
           onClick={() => editor.apply(showAllTracks)}
         >
           Show all
         </button>
       </div>
-      {foundTrackIndexes.length === 0 && (
+      <div className="flex justify-end px-3 pb-3">
+        <button
+          type="button"
+          className="cursor-pointer rounded border border-outline px-2 py-0.5 text-sm"
+          onClick={addGroup}
+        >
+          New group
+        </button>
+      </div>
+      {sections.length === 0 && (
         <p className="px-3 pb-3 text-content-muted">No tracks match.</p>
       )}
-      <ul className="min-h-0 flex-1 overflow-y-auto">
-        {foundTrackIndexes.map((trackIndex) => (
-          <TrackRow
-            key={trackIndex}
-            editor={editor}
-            trackIndex={trackIndex}
-            track={tracks[trackIndex]}
-            group={findTrackGroup(tracks[trackIndex], groups)}
-            defaultName={defaultNames[trackIndex]}
-            isOriginalNameShown={
-              trackNames[trackIndex].visibleName !== trackNames[trackIndex].defaultName
-            }
-          />
-        ))}
-      </ul>
+      <div className="min-h-0 flex-1 overflow-y-auto">
+        {sections.map(({ group, trackIndexes }) => {
+          const isExpanded = group === null || isSearching || !collapsedGroupIds.has(group.id);
+          return (
+            <div key={group?.id ?? "ungrouped"}>
+              {group && (
+                <GroupHeader
+                  editor={editor}
+                  group={group}
+                  isExpanded={isExpanded}
+                  canCollapse={!isSearching}
+                  isNew={group.id === newGroupId}
+                  onExpandedToggle={() => changeCollapsed(group.id, isExpanded)}
+                  onNameLeft={() => setNewGroupId(null)}
+                />
+              )}
+              {!group && groups.length > 0 && (
+                <h2 className="border-t border-outline bg-surface px-3 py-2 text-content-muted">
+                  Ungrouped
+                </h2>
+              )}
+              {isExpanded && (
+                <ul aria-label={group ? `Tracks in ${group.visibleName}` : "Ungrouped tracks"}>
+                  {trackIndexes.map((trackIndex) => (
+                    <TrackRow
+                      key={trackIndex}
+                      editor={editor}
+                      trackIndex={trackIndex}
+                      track={tracks[trackIndex]}
+                      group={group}
+                      defaultName={defaultNames[trackIndex]}
+                      isOriginalNameShown={
+                        trackNames[trackIndex].visibleName !== trackNames[trackIndex].defaultName
+                      }
+                    />
+                  ))}
+                </ul>
+              )}
+            </div>
+          );
+        })}
+      </div>
     </aside>
   );
 }
```

**Modified** `src/track-panel/TrackRow.tsx`
```diff
@@ return @@
     <li
-      className={`flex flex-col gap-1 border-t border-outline px-3 py-2 ${style.isHidden ? "opacity-60" : ""}`}
+      className={`flex flex-col gap-1 border-t border-outline py-2 pr-3 ${group ? "pl-6" : "pl-3"} ${style.isHidden ? "opacity-60" : ""}`}
     >
```

**New** `e2e/track-groups.spec.ts`
```ts
/** Browser journeys for grouping tracks and giving each group a common look. */

import { expect, type Page, test } from "@playwright/test";
import {
  createMidiFileBytes,
  createNoteOff,
  createNoteOn,
  createTrackName,
} from "../test-support/midi-file-builder";

const VIOLIN_PITCH = 72;
const CELLO_PITCH = 48;
const FLUTE_PITCH = 60;

const TRIO_BYTES = createMidiFileBytes(
  [
    { name: "Violins", pitch: VIOLIN_PITCH },
    { name: "Cellos", pitch: CELLO_PITCH },
    { name: "Flute", pitch: FLUTE_PITCH },
  ].map(({ name, pitch }) => [
    createTrackName(name),
    createNoteOn(0, pitch),
    createNoteOff(9600, pitch),
  ]),
);

function getGroupNameInput(page: Page, groupName: string) {
  return page.getByRole("textbox", { name: `Name of group ${groupName}` });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("MIDI file").setInputFiles({
    name: "trio.mid",
    mimeType: "audio/midi",
    buffer: Buffer.from(TRIO_BYTES),
  });
  await expect(page.getByText("trio · 3 tracks · 0:10")).toBeVisible();
});

test("creates, renames and deletes a group, and undoes each change", async ({ page }) => {
  const undoButton = page.getByRole("button", { name: "Undo" });

  await page.getByRole("button", { name: "New group" }).click();
  await expect(getGroupNameInput(page, "Group 1")).toBeFocused();
  // Written over the name, without deleting it first.
  await page.keyboard.type("Strings");
  await page.keyboard.press("Enter");
  await expect(getGroupNameInput(page, "Strings")).toHaveValue("Strings");

  await getGroupNameInput(page, "Strings").fill("");
  await page.keyboard.press("Enter");
  await expect(getGroupNameInput(page, "Strings")).toHaveValue("Strings");

  await page.getByRole("button", { name: "Delete group Strings" }).click();
  await expect(getGroupNameInput(page, "Strings")).toBeHidden();

  await undoButton.click();
  await expect(getGroupNameInput(page, "Strings")).toBeVisible();
  await undoButton.click();
  await expect(getGroupNameInput(page, "Group 1")).toBeVisible();
  await undoButton.click();
  await expect(getGroupNameInput(page, "Group 1")).toBeHidden();
  await expect(undoButton).toBeDisabled();
});

test("finds an empty group by name, and creates another during a search", async ({ page }) => {
  const searchInput = page.getByRole("searchbox", { name: "Search tracks" });
  await page.getByRole("button", { name: "New group" }).click();
  await expect(getGroupNameInput(page, "Group 1")).toBeFocused();
  await page.keyboard.type("Brass");
  await page.keyboard.press("Enter");

  await searchInput.fill("brass");
  await expect(getGroupNameInput(page, "Brass")).toBeVisible();
  await expect(page.getByRole("button", { name: "Hide Flute" })).toBeHidden();

  await page.getByRole("button", { name: "New group" }).click();
  await expect(searchInput).toHaveValue("");
  await expect(getGroupNameInput(page, "Group 2")).toBeFocused();
});
```

**Modified** `AGENTS.md`
```diff
@@ Where things live @@
-| `src/track-panel/` | The list where the user changes each track |
+| `src/track-panel/` | The list where the user changes each track and group |
```

- **Los nombres se retienen, los grupos no.** `useValueHeldWhilePressing` evita que la lista se mueva a mitad de un clic. Si retuviera los grupos completos, después de eliminar uno el panel seguiría buscándolo por un instante.
- **`onNameLeft` apaga `isNew`.** Sin eso, el nombre volvería a robar el foco cada vez que la cabecera reaparece, por ejemplo después de una búsqueda.
- **Por qué «Delete» mira `event.detail`.** El navegador cuenta ahí los clics seguidos en un mismo punto, aunque el botón haya cambiado. Al eliminar un grupo, el siguiente sube a su lugar: sin ese control, un doble clic eliminaría los dos.
- **El color automático sale del tema del video**, así que los colores siguen en un solo lugar.
- **Sin `autoFocus`:** el linter lo desaconseja y además no selecciona el texto.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores.
2. `auto (command)` — `npm run test:e2e` → pasan todos, incluidos los dos de `track-groups.spec.ts`. Si «exports the whole work, and it looks like the preview» supera su límite por poco, sigue lo indicado en Risks.
3. `auto (browser)` — recorre los grupos vacíos en la app local.
   - **Needs:** la app iniciada y un MIDI de tres pistas, construido como en `track-groups.spec.ts`.
   - **Consequences:** en IndexedDB del perfil temporal, un proyecto con su MIDI. Nada fuera del navegador.
   - **Undo:** not needed; el perfil se descarta.
   - **Steps:** 1. Importa el MIDI. Expected: no aparece «Ungrouped». 2. Pulsa **New group**, escribe «Strings» y Enter. Expected: la sección «Strings» arriba y «Ungrouped» sobre las tres pistas. 3. Pulsa el botón «Tracks of group Strings». Expected: su `aria-expanded` pasa a `false`. 4. Pulsa **Only** en Strings. Expected: las tres pistas quedan atenuadas y con **Show**. 5. Pulsa **Show all**. Expected: vuelven a **Hide**.
   - **Look yourself at:** que la cabecera se distinga de las filas y que los nombres largos se lean bien.
4. `manual (happy path)` — creas y ajustas un grupo.
   - **Steps:** 1. Abre un proyecto y pulsa **New group**. You should see: «Group 1» arriba de la lista, con el nombre seleccionado. 2. Escribe «Strings» y pulsa Enter. You should see: el grupo renombrado. 3. Cambia su color y opacidad. You should see: los valores en la cabecera; la preview no cambia, porque está vacío. 4. Pulsa **Delete**. You should see: el grupo desaparece. 5. Pulsa **Undo**. You should see: vuelve con su color.
   - **Leaves:** un grupo vacío; se quita con **Delete**.

**Suggested commit name:** `feat: show track groups in the panel`

---

### Step 7 — Seleccionar pistas y agruparlas

Es lo que hace útil la función: buscar «viol», marcar todo y agruparlo en segundos.

**Left half-done:** las pistas marcadas solo pueden ir a un grupo nuevo. El paso 8 agrega el menú para elegir otro destino.

**What we'll implement:**
- Crear `SelectionCheckbox`, una casilla que admite el estado «algunas marcadas» y responde a Enter.
- Crear `TrackSelectionToolbar`, la barra con la casilla que marca todo lo encontrado, el contador, **Clear** y **New group**, que ignora el segundo clic de un doble clic.
- Guardar la selección en `TrackPanel`, crear los grupos con ella y mostrar una casilla en cada `TrackRow`.
- Probar agrupar, ocultar, plegar y seleccionar entre búsquedas.

**New** `src/track-panel/SelectionCheckbox.tsx`
```tsx
/** The checkbox that selects tracks in the track panel, one by one or all at once. */

import { type KeyboardEvent, useEffect, useRef } from "react";

interface SelectionCheckboxProps {
  /** What screen readers say. */
  label: string;
  isChecked: boolean;
  /** Shows a dash: only some of the tracks are selected. */
  isPartlyChecked?: boolean;
  isDisabled?: boolean;
  onCheckedChange: (isChecked: boolean) => void;
}

export function SelectionCheckbox({
  label,
  isChecked,
  isPartlyChecked = false,
  isDisabled = false,
  onCheckedChange,
}: SelectionCheckboxProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  // HTML has no attribute for it.
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.indeterminate = isPartlyChecked;
    }
  }, [isPartlyChecked]);

  // In this app the space bar always plays the work, so Enter does its job.
  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" && !event.repeat) {
      onCheckedChange(!isChecked);
    }
  }

  return (
    <input
      ref={inputRef}
      type="checkbox"
      aria-label={label}
      checked={isChecked}
      disabled={isDisabled}
      className="size-4 shrink-0 cursor-pointer accent-accent disabled:cursor-not-allowed"
      onChange={(event) => onCheckedChange(event.target.checked)}
      onKeyDown={handleKeyDown}
    />
  );
}
```

**New** `src/track-panel/TrackSelectionToolbar.tsx`
```tsx
/** The bar above the tracks. It selects them, and offers what can be done with the selection. */

import type { MouseEvent } from "react";
import { isRepeatedClick } from "../shared/is-repeated-click";
import { SelectionCheckbox } from "./SelectionCheckbox";

const BUTTON_CLASSES = "shrink-0 cursor-pointer rounded border border-outline px-2 py-0.5 text-sm";

interface TrackSelectionToolbarProps {
  /** The tracks that match the search, or all of them, even in collapsed groups. */
  foundTrackIndexes: readonly number[];
  /** May include tracks that the search leaves out. */
  selectedTrackIndexes: ReadonlySet<number>;
  onSelectionChange: (trackIndexes: readonly number[], isSelected: boolean) => void;
  onSelectionClear: () => void;
  /** Creates it with the selected tracks, or empty when there are none. */
  onGroupCreate: () => void;
}

export function TrackSelectionToolbar({
  foundTrackIndexes,
  selectedTrackIndexes,
  onSelectionChange,
  onSelectionClear,
  onGroupCreate,
}: TrackSelectionToolbarProps) {
  const selectedFoundCount = foundTrackIndexes.filter((trackIndex) =>
    selectedTrackIndexes.has(trackIndex),
  ).length;
  const areAllSelected =
    foundTrackIndexes.length > 0 && selectedFoundCount === foundTrackIndexes.length;

  // Once the selection is cleared, "New group" takes the place of "Clear".
  function handleNewGroupClick(event: MouseEvent) {
    if (!isRepeatedClick(event)) {
      onGroupCreate();
    }
  }

  return (
    <div className="flex items-center gap-2 px-3 pb-3">
      <SelectionCheckbox
        label="Select all"
        isChecked={areAllSelected}
        isPartlyChecked={selectedFoundCount > 0 && !areAllSelected}
        isDisabled={foundTrackIndexes.length === 0}
        onCheckedChange={(isChecked) => onSelectionChange(foundTrackIndexes, isChecked)}
      />
      <p className="min-w-0 flex-1 text-content-muted text-sm">
        {selectedTrackIndexes.size > 0 ? `${selectedTrackIndexes.size} selected` : "Select all"}
      </p>
      <button type="button" className={BUTTON_CLASSES} onClick={handleNewGroupClick}>
        New group
      </button>
      {selectedTrackIndexes.size > 0 && (
        <button type="button" className={BUTTON_CLASSES} onClick={onSelectionClear}>
          Clear
        </button>
      )}
    </div>
  );
}
```

**Modified** `src/track-panel/TrackPanel.tsx`
```diff
@@ imports @@
-import { useMemo, useState } from "react";
+import { useCallback, useMemo, useState } from "react";
 import type { MusicalWork } from "../midi/musical-work";
@@ imports @@
 import { GroupHeader } from "./GroupHeader";
 import { TrackRow } from "./TrackRow";
+import { TrackSelectionToolbar } from "./TrackSelectionToolbar";
 import { useValueHeldWhilePressing } from "./use-value-held-while-pressing";
@@ export function TrackPanel @@
   const [searchText, setSearchText] = useState("");
+  const [selectedTrackIndexes, setSelectedTrackIndexes] = useState<ReadonlySet<number>>(new Set());
   const [collapsedGroupIds, setCollapsedGroupIds] = useState<ReadonlySet<number>>(new Set());
@@ sections @@
   const isSearching = searchText.trim() !== "";
+  const foundTrackIndexes = findTracksByName(trackNames, searchText);
   const sections = arrangeTrackSections(
     settings,
-    findTracksByName(trackNames, searchText),
+    foundTrackIndexes,
     findGroupsByName(groupNames, searchText),
   );
 
+  // Always the same function, so that selecting one track doesn't redraw the other rows.
+  const changeSelection = useCallback((trackIndexes: readonly number[], isSelected: boolean) => {
+    setSelectedTrackIndexes((previousTrackIndexes) => {
+      const newTrackIndexes = new Set(previousTrackIndexes);
+      for (const trackIndex of trackIndexes) {
+        if (isSelected) {
+          newTrackIndexes.add(trackIndex);
+        } else {
+          newTrackIndexes.delete(trackIndex);
+        }
+      }
+      return newTrackIndexes;
+    });
+  }, []);
+
+  function clearSelection() {
+    setSelectedTrackIndexes(new Set());
+  }
+
   function changeCollapsed(groupId: number, isCollapsed: boolean) {
@@ function addGroup @@
-    editor.apply((currentSettings) => createGroup(currentSettings, [], automaticColor));
+    editor.apply((currentSettings) =>
+      createGroup(currentSettings, [...selectedTrackIndexes], automaticColor),
+    );
     setNewGroupId(groupId);
     // A deleted group may have had the same id, and a search could leave the new one out.
     changeCollapsed(groupId, false);
     setSearchText("");
+    clearSelection();
   }
@@ New group @@
-      <div className="flex justify-end px-3 pb-3">
-        <button
-          type="button"
-          className="cursor-pointer rounded border border-outline px-2 py-0.5 text-sm"
-          onClick={addGroup}
-        >
-          New group
-        </button>
-      </div>
+      <TrackSelectionToolbar
+        foundTrackIndexes={foundTrackIndexes}
+        selectedTrackIndexes={selectedTrackIndexes}
+        onSelectionChange={changeSelection}
+        onSelectionClear={clearSelection}
+        onGroupCreate={addGroup}
+      />
       {sections.length === 0 && (
@@ TrackRow @@
                       isOriginalNameShown={
                         trackNames[trackIndex].visibleName !== trackNames[trackIndex].defaultName
                       }
+                      isSelected={selectedTrackIndexes.has(trackIndex)}
+                      onSelectionChange={changeSelection}
                     />
```

**Modified** `src/track-panel/TrackRow.tsx`
```diff
@@ imports @@
 import { ColorInput } from "./ColorInput";
 import { OpacitySlider } from "./OpacitySlider";
+import { SelectionCheckbox } from "./SelectionCheckbox";
@@ interface TrackRowProps @@
   defaultName: string;
   isOriginalNameShown: boolean;
+  isSelected: boolean;
+  onSelectionChange: (trackIndexes: readonly number[], isSelected: boolean) => void;
 }
@@ export const TrackRow @@
   defaultName,
   isOriginalNameShown,
+  isSelected,
+  onSelectionChange,
 }: TrackRowProps) {
@@ return @@
       <div className="flex items-center gap-2">
+        <SelectionCheckbox
+          label={`Select ${visibleName}`}
+          isChecked={isSelected}
+          onCheckedChange={(isChecked) => onSelectionChange([trackIndex], isChecked)}
+        />
         <ColorInput
           ownerName={visibleName}
```

**Modified** `e2e/track-groups.spec.ts`
```diff
@@ imports @@
   createNoteOn,
   createTrackName,
 } from "../test-support/midi-file-builder";
+import { BACKGROUND_COLOR, expectNoteColorInPreview } from "../test-support/note-colors";
@@ function getGroupNameInput @@
 function getGroupNameInput(page: Page, groupName: string) {
   return page.getByRole("textbox", { name: `Name of group ${groupName}` });
 }
 
+/** Puts violins and cellos in a red group called Strings. */
+async function createRedStrings(page: Page) {
+  await page.getByLabel("Color of Violins").fill("#ff0000");
+  for (const trackName of ["Cellos", "Violins"]) {
+    await page.getByRole("checkbox", { name: `Select ${trackName}` }).check();
+  }
+  await page.getByRole("button", { name: "New group" }).click();
+  await expect(getGroupNameInput(page, "Group 1")).toBeFocused();
+  await page.keyboard.type("Strings");
+  await page.keyboard.press("Enter");
+  await expect(getGroupNameInput(page, "Strings")).toBeVisible();
+}
+
 test.beforeEach(async ({ page }) => {
@@ end of the file @@
   await expect(searchInput).toHaveValue("");
   await expect(getGroupNameInput(page, "Group 2")).toBeFocused();
 });
+
+test("groups tracks with the look of the first one, and changes them together", async ({
+  page,
+}) => {
+  await createRedStrings(page);
+  await expect(page.getByRole("checkbox", { name: "Select Violins" })).not.toBeChecked();
+  await expectNoteColorInPreview(page, CELLO_PITCH, [255, 0, 0]);
+
+  await page.getByLabel("Color of group Strings").fill("#0000ff");
+  await expectNoteColorInPreview(page, VIOLIN_PITCH, [0, 0, 255]);
+  await expectNoteColorInPreview(page, CELLO_PITCH, [0, 0, 255]);
+
+  await page.getByRole("button", { name: "Hide group Strings" }).click();
+  await expectNoteColorInPreview(page, VIOLIN_PITCH, BACKGROUND_COLOR);
+  await expectNoteColorInPreview(page, CELLO_PITCH, BACKGROUND_COLOR);
+
+  await page.getByRole("button", { name: "Show only Cellos" }).click();
+  await expectNoteColorInPreview(page, CELLO_PITCH, [0, 0, 255]);
+  await expectNoteColorInPreview(page, VIOLIN_PITCH, BACKGROUND_COLOR);
+});
+
+test("keeps the selection between searches, and selects all that is found", async ({ page }) => {
+  const searchInput = page.getByRole("searchbox", { name: "Search tracks" });
+  const selectAllCheckbox = page.getByRole("checkbox", { name: "Select all" });
+
+  await searchInput.fill("viol");
+  await selectAllCheckbox.check();
+  await searchInput.fill("cell");
+  await expect(selectAllCheckbox).not.toBeChecked();
+  await selectAllCheckbox.check();
+  await expect(page.getByText("2 selected")).toBeVisible();
+
+  await searchInput.fill("");
+  await expect(page.getByRole("checkbox", { name: "Select Flute" })).not.toBeChecked();
+  await expect(selectAllCheckbox).toHaveJSProperty("indeterminate", true);
+
+  await page.getByRole("button", { name: "Clear" }).click();
+  await expect(page.getByText("2 selected")).toBeHidden();
+  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
+});
+
+test("shows what a search finds inside a collapsed group", async ({ page }) => {
+  await createRedStrings(page);
+  const hideCellosButton = page.getByRole("button", { name: "Hide Cellos" });
+  await page.getByRole("button", { name: "Tracks of group Strings" }).click();
+  await expect(hideCellosButton).toBeHidden();
+
+  await page.getByRole("searchbox", { name: "Search tracks" }).fill("strings");
+  await expect(hideCellosButton).toBeVisible();
+  await expect(page.getByRole("button", { name: "Hide Flute" })).toBeHidden();
+
+  await page.getByRole("searchbox", { name: "Search tracks" }).fill("");
+  await expect(hideCellosButton).toBeHidden();
+});
```

- **La barra mide lo mismo con y sin selección**, así que marcar la primera pista no mueve la lista.
- **Al pulsar «Clear», «New group» queda bajo el cursor.** Por eso ignora el segundo clic: un doble clic en «Clear» crearía un grupo.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores.
2. `auto (command)` — `npm run test:e2e` → pasan todos, incluidos los tres nuevos de `track-groups.spec.ts`.
3. `auto (browser)` — agrupa pistas en la app local.
   - **Needs:** la app iniciada y el MIDI de tres pistas de `track-groups.spec.ts`.
   - **Consequences:** en IndexedDB del perfil temporal, un proyecto con su MIDI y un grupo. Nada fuera del navegador.
   - **Undo:** not needed; el perfil se descarta.
   - **Steps:** 1. Importa el MIDI y busca «viol». Expected: solo Violins. 2. Marca **Select all**, busca «cell» y márcala de nuevo. Expected: «2 selected». 3. Pulsa **New group**. Expected: la búsqueda se vacía y «Group 1» tiene ambas pistas, con el nombre enfocado. 4. Escribe «Strings» y Enter. Expected: ambas notas con el mismo color en la preview.
   - **Look yourself at:** que las filas con casilla no se vean apretadas.
4. `manual (happy path)` — agrupas una sección de una obra propia.
   - **Steps:** 1. Abre un proyecto con varias pistas y busca parte de un nombre común, como «viol». You should see: solo esas pistas. 2. Marca **Select all** y pulsa **New group**. You should see: el grupo con esas pistas, del color de la primera. 3. Escribe un nombre y pulsa Enter. 4. Cambia el color del grupo. You should see: todas sus notas cambian juntas. 5. Pliega el grupo y busca su nombre. You should see: aparecen todas sus pistas, aunque esté plegado.
   - **Leaves:** un grupo en ese proyecto; **Delete** lo quita, y las pistas conservan su nuevo color.

**Suggested commit name:** `feat: group the selected tracks`

---

### Step 8 — Mover pistas con un menú

Falta llevar pistas a un grupo que ya existe, cambiarlas de grupo y sacarlas. Un solo menú, con todos los destinos, cubre los tres casos.

**What we'll implement:**
- Crear `MoveTracksMenu`, el menú «Move to…» con «New group», los grupos y «Ungrouped».
- Mostrarlo en `TrackSelectionToolbar` cuando hay pistas marcadas, en lugar del botón **New group**.
- Mover las pistas desde `TrackPanel` en un solo paso de deshacer.
- Probar mover, sacar, eliminar el grupo y hacerlo todo con el teclado.

**New** `src/track-panel/MoveTracksMenu.tsx`
```tsx
/** The menu that moves the selected tracks to a group, to a new one, or out of theirs. */

import { DropdownMenu } from "radix-ui";
import { useRef } from "react";
import type { TrackGroup } from "../project-settings/project-settings";

const ITEM_CLASSES =
  "cursor-pointer truncate rounded px-2 py-1 outline-none data-highlighted:bg-accent data-highlighted:text-accent-content";

interface MoveTracksMenuProps {
  groups: readonly TrackGroup[];
  onMoveToNewGroup: () => void;
  /** Null takes the tracks out of their groups. */
  onMove: (groupId: number | null) => void;
}

export function MoveTracksMenu({ groups, onMoveToNewGroup, onMove }: MoveTracksMenuProps) {
  const chosenMoveRef = useRef<(() => void) | null>(null);

  function chooseMove(move: () => void) {
    chosenMoveRef.current = move;
  }

  // An open menu keeps the focus to itself. Once closed, the name of a new group can take it.
  function handleMenuClosed(event: Event) {
    const move = chosenMoveRef.current;
    if (move) {
      chosenMoveRef.current = null;
      event.preventDefault();
      move();
    }
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className="shrink-0 cursor-pointer rounded border border-outline px-2 py-0.5 text-sm">
        Move to…
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          data-uses-arrow-keys
          align="end"
          sideOffset={4}
          className="max-h-(--radix-dropdown-menu-content-available-height) w-56 overflow-y-auto rounded border border-outline bg-surface-raised p-1 text-content text-sm"
          onCloseAutoFocus={handleMenuClosed}
        >
          <DropdownMenu.Item
            className={ITEM_CLASSES}
            onSelect={() => chooseMove(onMoveToNewGroup)}
          >
            New group
          </DropdownMenu.Item>
          {groups.length > 0 && (
            <>
              <DropdownMenu.Separator className="my-1 h-px bg-outline" />
              {groups.map(({ id, visibleName }) => (
                <DropdownMenu.Item
                  key={id}
                  className={ITEM_CLASSES}
                  onSelect={() => chooseMove(() => onMove(id))}
                >
                  {visibleName}
                </DropdownMenu.Item>
              ))}
              <DropdownMenu.Separator className="my-1 h-px bg-outline" />
              <DropdownMenu.Item
                className={ITEM_CLASSES}
                onSelect={() => chooseMove(() => onMove(null))}
              >
                Ungrouped
              </DropdownMenu.Item>
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
```

**Modified** `src/track-panel/TrackSelectionToolbar.tsx`
```diff
@@ imports @@
 /** The bar above the tracks. It selects them, and offers what can be done with the selection. */
 
 import type { MouseEvent } from "react";
+import type { TrackGroup } from "../project-settings/project-settings";
 import { isRepeatedClick } from "../shared/is-repeated-click";
+import { MoveTracksMenu } from "./MoveTracksMenu";
 import { SelectionCheckbox } from "./SelectionCheckbox";
@@ interface TrackSelectionToolbarProps @@
 interface TrackSelectionToolbarProps {
+  groups: readonly TrackGroup[];
   /** The tracks that match the search, or all of them, even in collapsed groups. */
@@ interface TrackSelectionToolbarProps @@
   /** Creates it with the selected tracks, or empty when there are none. */
   onGroupCreate: () => void;
+  /** Null takes the selected tracks out of their groups. */
+  onMove: (groupId: number | null) => void;
 }
 
 export function TrackSelectionToolbar({
+  groups,
   foundTrackIndexes,
   selectedTrackIndexes,
   onSelectionChange,
   onSelectionClear,
   onGroupCreate,
+  onMove,
 }: TrackSelectionToolbarProps) {
@@ return @@
-      <button type="button" className={BUTTON_CLASSES} onClick={handleNewGroupClick}>
-        New group
-      </button>
-      {selectedTrackIndexes.size > 0 && (
-        <button type="button" className={BUTTON_CLASSES} onClick={onSelectionClear}>
-          Clear
+      {selectedTrackIndexes.size > 0 ? (
+        <>
+          <MoveTracksMenu groups={groups} onMoveToNewGroup={onGroupCreate} onMove={onMove} />
+          <button type="button" className={BUTTON_CLASSES} onClick={onSelectionClear}>
+            Clear
+          </button>
+        </>
+      ) : (
+        <button type="button" className={BUTTON_CLASSES} onClick={handleNewGroupClick}>
+          New group
         </button>
       )}
     </div>
```

**Modified** `src/track-panel/TrackPanel.tsx`
```diff
@@ imports @@
-import { createGroup, getNextGroupId } from "../project-settings/track-groups";
+import { createGroup, getNextGroupId, moveTracksToGroup } from "../project-settings/track-groups";
 import { useProjectSettings } from "../project-settings/use-project-settings";
@@ function addGroup @@
     setSearchText("");
     clearSelection();
   }
 
+  function moveSelectedTracks(groupId: number | null) {
+    editor.apply((currentSettings) =>
+      moveTracksToGroup(currentSettings, [...selectedTrackIndexes], groupId),
+    );
+    clearSelection();
+  }
+
   return (
@@ TrackSelectionToolbar @@
       <TrackSelectionToolbar
+        groups={groups}
         foundTrackIndexes={foundTrackIndexes}
         selectedTrackIndexes={selectedTrackIndexes}
         onSelectionChange={changeSelection}
         onSelectionClear={clearSelection}
         onGroupCreate={addGroup}
+        onMove={moveSelectedTracks}
       />
```

**Modified** `e2e/track-groups.spec.ts`
```diff
@@ function createRedStrings @@
+/** Selects the tracks and chooses an option of the "Move to…" menu. */
+async function moveTracks(page: Page, trackNames: string[], destination: string) {
+  for (const trackName of trackNames) {
+    await page.getByRole("checkbox", { name: `Select ${trackName}` }).check();
+  }
+  await page.getByRole("button", { name: "Move to…" }).click();
+  await page.getByRole("menuitem", { name: destination }).click();
+}
+
 /** Puts violins and cellos in a red group called Strings. */
 async function createRedStrings(page: Page) {
   await page.getByLabel("Color of Violins").fill("#ff0000");
-  for (const trackName of ["Cellos", "Violins"]) {
-    await page.getByRole("checkbox", { name: `Select ${trackName}` }).check();
-  }
-  await page.getByRole("button", { name: "New group" }).click();
+  await moveTracks(page, ["Cellos", "Violins"], "New group");
   await expect(getGroupNameInput(page, "Group 1")).toBeFocused();
@@ end of the file @@
   await page.getByRole("searchbox", { name: "Search tracks" }).fill("");
   await expect(hideCellosButton).toBeHidden();
 });
+
+test("moves tracks out of a group and into another, one step at a time", async ({ page }) => {
+  await createRedStrings(page);
+  const strings = page.getByRole("list", { name: "Tracks in Strings" });
+  const ungrouped = page.getByRole("list", { name: "Ungrouped tracks" });
+
+  await moveTracks(page, ["Violins", "Cellos"], "Ungrouped");
+  await expect(strings.getByRole("listitem")).toHaveCount(0);
+  await expect(ungrouped.getByRole("listitem")).toHaveCount(3);
+  await expectNoteColorInPreview(page, CELLO_PITCH, [255, 0, 0]);
+
+  await page.getByRole("button", { name: "Undo" }).click();
+  await expect(strings.getByRole("listitem")).toHaveCount(2);
+
+  await moveTracks(page, ["Flute"], "Strings");
+  await expect(strings.getByRole("listitem")).toHaveCount(3);
+  await expectNoteColorInPreview(page, FLUTE_PITCH, [255, 0, 0]);
+
+  await page.getByRole("button", { name: "Delete group Strings" }).click();
+  await expect(ungrouped.getByRole("listitem")).toHaveCount(3);
+  await expectNoteColorInPreview(page, FLUTE_PITCH, [255, 0, 0]);
+});
+
+test("groups tracks using only the keyboard", async ({ page }) => {
+  await page.getByRole("checkbox", { name: "Select Cellos" }).focus();
+  await page.keyboard.press("Enter");
+  await page.getByRole("button", { name: "Move to…" }).focus();
+  await page.keyboard.press("Enter");
+  await expect(page.getByRole("menuitem", { name: "New group" })).toBeFocused();
+  await page.keyboard.press("Enter");
+
+  await expect(getGroupNameInput(page, "Group 1")).toBeFocused();
+  await expect(
+    page.getByRole("list", { name: "Tracks in Group 1" }).getByRole("listitem"),
+  ).toHaveCount(1);
+});
```

- **Por qué no un `<select>` del navegador.** En Windows, las flechas cambian su valor sin abrirlo, y cada pulsación movería las pistas. Un menú solo actúa al elegir.
- **Mover al cerrar el menú, no al elegir.** Radix encierra el foco mientras el menú está abierto: si el grupo se creara en `onSelect`, su nombre recibiría el foco y el menú se lo quitaría. Por eso `onCloseAutoFocus` hace el trabajo y cancela el regreso del foco al botón. Se ve en `@radix-ui/react-focus-scope` (`handleFocusIn`) y `@radix-ui/react-dropdown-menu` (`onCloseAutoFocus`).
- **`data-uses-arrow-keys` en el menú.** Sin esa marca, los atajos de reproducción se quedarían con Inicio y las flechas laterales.

**Known uncertainty.** No se pudo confirmar leyendo que el nombre conserve el foco en todos los casos después de cerrar el menú. Lo comprueban `createRedStrings` y la prueba de teclado. Si falla, la alternativa es `modal={false}` en `DropdownMenu.Root`, que no encierra el foco.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores.
2. `auto (command)` — `npm run test:e2e -- track-groups track-settings` → pasan todas, incluidas las dos nuevas.
3. `auto (browser)` — mueve pistas en la app local.
   - **Needs:** la app iniciada y el MIDI de tres pistas de `track-groups.spec.ts`.
   - **Consequences:** en IndexedDB del perfil temporal, un proyecto con su MIDI y un grupo. Nada fuera del navegador.
   - **Undo:** not needed; el perfil se descarta.
   - **Steps:** 1. Importa el MIDI, marca Violins y elige **Move to…** → **New group**. Expected: «Group 1» con Violins y el nombre enfocado. 2. Marca Cellos y elige **Move to…** → **Group 1**. Expected: ambas en el grupo y ninguna casilla marcada. 3. Marca Cellos y elige **Move to…** → **Ungrouped**. Expected: Cellos pasa a «Ungrouped» con el color del grupo.
   - **Look yourself at:** que el menú quede sobre el panel, sin cortarse.
4. `manual (happy path)` — mueves pistas entre grupos.
   - **Steps:** 1. Abre un proyecto con un grupo, marca una pista suelta y elige ese grupo en **Move to…**. You should see: la pista entra y toma su color. 2. Márcala de nuevo y elige **Ungrouped**. You should see: sale con el mismo color. 3. Pulsa **Undo**. You should see: vuelve al grupo.
   - **Leaves:** la pista en el grupo; **Undo** lo revierte.

**Suggested commit name:** `feat: move tracks between groups`

---

### Step 9 — Devolver una pista al estilo de su grupo

Ya se puede dar un color propio a los chelos, pero no hay forma de volver atrás ni de ver qué es una excepción.

**What we'll implement:**
- Mostrar en `TrackRow`, bajo la opacidad, **Use group color** y **Use group opacity**, cada uno solo si ese valor es propio.
- Probar que un valor propio resiste los cambios del grupo y que cada uno se restablece por separado.

**Modified** `src/track-panel/TrackRow.tsx`
```diff
@@ imports @@
 import type { ProjectSettingsEditor } from "../project-settings/project-settings-editor";
+import { isRepeatedClick } from "../shared/is-repeated-click";
 import { NameInput } from "../shared/NameInput";
@@ const BUTTON_CLASSES @@
 const BUTTON_CLASSES = "shrink-0 cursor-pointer rounded border border-outline px-2 py-0.5 text-sm";
+const RESTORE_BUTTON_CLASSES = "cursor-pointer text-accent text-sm underline";
@@ export const TrackRow @@
   const { visibleName, isHidden } = track;
   const style = computeTrackStyle(track, group);
+  const hasOwnColor = group !== null && track.color !== null;
+  const hasOwnOpacity = group !== null && track.opacityPercentage !== null;
@@ end of the row @@
         onOpacityChangeEnd={finishChange}
       />
+      {(hasOwnColor || hasOwnOpacity) && (
+        // Below the slider, so that it doesn't move when this appears during a drag.
+        <div className="flex gap-4">
+          {hasOwnColor && (
+            <button
+              type="button"
+              aria-label={`Use group color for ${visibleName}`}
+              className={RESTORE_BUTTON_CLASSES}
+              onClick={() => changeInOneStep({ color: null })}
+            >
+              Use group color
+            </button>
+          )}
+          {hasOwnOpacity && (
+            <button
+              type="button"
+              aria-label={`Use group opacity for ${visibleName}`}
+              className={RESTORE_BUTTON_CLASSES}
+              onClick={(event) => {
+                // It moves to the place of "Use group color" when that one disappears.
+                if (!isRepeatedClick(event)) {
+                  changeInOneStep({ opacityPercentage: null });
+                }
+              }}
+            >
+              Use group opacity
+            </button>
+          )}
+        </div>
+      )}
     </li>
   );
 });
```

**Modified** `e2e/track-groups.spec.ts`
```diff
@@ end of the file @@
     page.getByRole("list", { name: "Tracks in Group 1" }).getByRole("listitem"),
   ).toHaveCount(1);
 });
+
+test("keeps the own color and opacity of a track until it uses the group's again", async ({
+  page,
+}) => {
+  await createRedStrings(page);
+  const opacitySlider = page.getByRole("slider", { name: "Opacity of Cellos" });
+  const useGroupColorButton = page.getByRole("button", { name: "Use group color for Cellos" });
+  const useGroupOpacityButton = page.getByRole("button", { name: "Use group opacity for Cellos" });
+  await expect(useGroupColorButton).toBeHidden();
+  await expect(useGroupOpacityButton).toBeHidden();
+
+  await page.getByLabel("Color of Cellos").fill("#00ff00");
+  await opacitySlider.focus();
+  await page.keyboard.press("PageDown");
+  await expect(opacitySlider).toHaveAttribute("aria-valuenow", "90");
+  await page.getByLabel("Color of group Strings").fill("#0000ff");
+  await expectNoteColorInPreview(page, VIOLIN_PITCH, [0, 0, 255]);
+  await expect(page.getByLabel("Color of Cellos")).toHaveValue("#00ff00");
+
+  await useGroupOpacityButton.click();
+  await expect(opacitySlider).toHaveAttribute("aria-valuenow", "100");
+  await expect(useGroupOpacityButton).toBeHidden();
+  await expectNoteColorInPreview(page, CELLO_PITCH, [0, 255, 0]);
+
+  await useGroupColorButton.click();
+  await expect(useGroupColorButton).toBeHidden();
+  await expectNoteColorInPreview(page, CELLO_PITCH, [0, 0, 255]);
+
+  await page.getByRole("button", { name: "Undo" }).click();
+  await expectNoteColorInPreview(page, CELLO_PITCH, [0, 255, 0]);
+});
```

- **`group !== null` es necesario:** toda pista suelta tiene valores propios y mostraría botones sin sentido.
- **Un doble clic en «Use group color» no debe tocar la opacidad.** Al desaparecer ese botón, «Use group opacity» se corre a su lugar; por eso ignora el segundo clic.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores.
2. `auto (command)` — `npm run test:e2e -- track-groups track-settings` → pasan todas.
3. `manual (happy path)` — haces una excepción y la quitas.
   - **Steps:** 1. En un proyecto con un grupo, cambia el color de una de sus pistas. You should see: su color cambia y aparece **Use group color**. 2. Cambia el color del grupo. You should see: cambian las demás pistas, no esa. 3. Arrastra la opacidad de la misma pista. You should see: aparece **Use group opacity** sin que el control salte. 4. Pulsa **Use group color**. You should see: toma el color del grupo y conserva su opacidad.
   - **Leaves:** los cambios de color y opacidad; **Undo** los revierte.

**Suggested commit name:** `feat: return a track to the style of its group`

---

### Step 10 — Probar que el video y el guardado respetan los grupos

Ambos deberían funcionar sin código nuevo: el video usa la misma función que la preview, y el guardado escribe el objeto completo. Estas pruebas impiden que un cambio futuro lo rompa en silencio.

**What we'll implement:**
- Probar que el MP4 muestra el color heredado, la opacidad del grupo y una excepción.
- Probar que un proyecto reabierto conserva grupos, pertenencia y excepciones.

**Modified** `e2e/export-video.spec.ts`
```diff
@@ end of the file @@
   const hiddenTrackColor = await readNoteColorInVideo(page, 48);
   expect(measureColorDistance(hiddenTrackColor, BACKGROUND_COLOR)).toBeLessThan(allowedDistance);
 });
+
+test("exports the look that tracks take from their group", async ({ page }) => {
+  await openWork(page, 6);
+  await page.getByRole("checkbox", { name: "Select all" }).check();
+  await page.getByRole("button", { name: "Move to…" }).click();
+  await page.getByRole("menuitem", { name: "New group" }).click();
+  await expect(page.getByRole("textbox", { name: "Name of group Group 1" })).toBeFocused();
+  await page.keyboard.press("Enter");
+  await page.getByLabel("Color of group Group 1").fill("#ff0000");
+  await page.getByRole("slider", { name: "Opacity of group Group 1" }).focus();
+  for (let pressCount = 0; pressCount < 3; pressCount += 1) {
+    await page.keyboard.press("PageDown");
+  }
+  await page.getByLabel("Color of Track from 48").fill("#0000ff");
+  // Red and blue at 70% over the background.
+  await expectNoteColorInPreview(page, 72, [182, 4, 5]);
+  await expectNoteColorInPreview(page, 48, [3, 4, 184]);
+
+  await startExport(page);
+  await expect(page.getByRole("alertdialog", { name: "Video exported" })).toBeVisible({
+    timeout: 150_000,
+  });
+
+  // The same margin as in the test above.
+  const allowedDistance = 20;
+  const inheritedColor = await readNoteColorInVideo(page, 72);
+  expect(measureColorDistance(inheritedColor, [182, 4, 5])).toBeLessThan(allowedDistance);
+  const ownColor = await readNoteColorInVideo(page, 48);
+  expect(measureColorDistance(ownColor, [3, 4, 184])).toBeLessThan(allowedDistance);
+});
```

**Modified** `e2e/saved-projects.spec.ts`
```diff
@@ end of the file @@
+
+test("keeps the groups of a project, and what its tracks have of their own", async ({ page }) => {
+  await page.goto("/");
+  await importDuet(page, "grouped");
+  await page.getByRole("checkbox", { name: "Select all" }).check();
+  await page.getByRole("button", { name: "Move to…" }).click();
+  await page.getByRole("menuitem", { name: "New group" }).click();
+  await expect(page.getByRole("textbox", { name: "Name of group Group 1" })).toBeFocused();
+  await page.keyboard.type("Strings");
+  await page.keyboard.press("Enter");
+  await page.getByLabel("Color of group Strings").fill("#ff0000");
+  await page.getByLabel("Color of Cellos").fill("#0000ff");
+
+  await goToProjectList(page);
+  await page.reload();
+  await openProject(page, "grouped");
+
+  await expect(
+    page.getByRole("list", { name: "Tracks in Strings" }).getByRole("listitem"),
+  ).toHaveCount(2);
+  await expectNoteColorInPreview(page, 72, [255, 0, 0]);
+  await expectNoteColorInPreview(page, 48, [0, 0, 255]);
+  await expect(page.getByRole("button", { name: "Use group color for Cellos" })).toBeVisible();
+  await expect(page.getByRole("button", { name: "Use group color for Violins" })).toBeHidden();
+});
```

El azul esperado sale de mezclar `#0000ff` al 70 % con el fondo `[11, 13, 18]`: 0,7 × 255 + 0,3 × 18 ≈ 184.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores.
2. `auto (command)` — `npm run test:e2e -- export-video saved-projects` → pasan todas. Requiere Google Chrome.
3. `manual (happy path)` — exportas y reabres un proyecto con grupos.
   - **Steps:** 1. Agrupa dos pistas, cambia el color del grupo y dale color propio a una. 2. Pulsa **Export video** y guarda el archivo. You should see: «Video exported». 3. Abre el video. You should see: los mismos colores de la preview. 4. Vuelve a la app, pulsa **Projects**, recarga la página y abre el proyecto. You should see: el grupo, sus pistas y la excepción.
   - **Leaves:** un archivo de video y un grupo; se borra el archivo y se usa **Delete** en el grupo.

**Suggested commit name:** `test: check that groups reach the video and the saved project`

## Verification

1. `auto (command)` — `npm run check` → sin errores; todas las pruebas pasan.
2. `auto (command)` — `npm run build` → termina sin errores y genera el Worker de exportación en `dist/`.
3. `auto (command)` — `npm run test:e2e` → pasan todos los recorridos. Cubren cada criterio del encargo:
   - Al cambiar el color de un grupo cambian sus pistas, salvo las que tienen color propio: pasos 7 y 9.
   - Una pista vuelve a heredar lo que había cambiado: paso 9.
   - Crear, renombrar y eliminar un grupo, y mover pistas: pasos 6, 7 y 8.
   - Aspecto al salir o eliminar, y ocultar un grupo: pasos 3, 7 y 8.
   - Guardado, proyectos antiguos y video igual a la preview: pasos 2 y 10.
4. `auto (browser)` — la función completa con 100 pistas.
   - **Needs:** la app iniciada y `stress-test.mid`.
   - **Consequences:** en IndexedDB del perfil temporal, un proyecto con su MIDI. Nada fuera del navegador.
   - **Undo:** not needed; el perfil se descarta.
   - **Steps:** 1. Importa el archivo, marca **Select all** y elige **Move to…** → **New group**. Expected: un grupo con 100 pistas. 2. Pliégalo. Expected: solo queda la cabecera. 3. Arrastra su opacidad de 100 a cerca de 50 y pulsa **Undo** una vez. Expected: vuelve a 100. 4. Pulsa **Undo** otra vez. Expected: las 100 pistas quedan sueltas, con sus colores iniciales.
   - **Look yourself at:** que el arrastre se sienta fluido con el grupo abierto y cerrado.
5. `manual` — fluidez, según `docs/performance.md`, con las 100 pistas repartidas en varios grupos. Expected: al menos 95 % de los cuadros a tiempo; se anota en la tabla. No se automatiza porque depende del equipo y la pantalla del usuario.
