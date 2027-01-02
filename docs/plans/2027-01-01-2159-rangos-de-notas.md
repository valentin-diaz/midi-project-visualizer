# El compositor oculta los keyswitches y elige qué parte del teclado se ve

## Context

**Cómo funciona hoy.** `readMusicalWork` entrega una `MusicalWork`: pistas con notas, cada una con su altura MIDI (`pitch`, de 0 a 127). `createNoteTimeline` (`src/video/piano-roll-layout.ts`) junta las notas de todas las pistas y descarta las que no caben en un piano de 88 teclas, de la 21 a la 108. En cada cuadro, `computeVisibleNoteRectangles` toma las notas cercanas al instante actual y calcula sus rectángulos, con un ancho de tecla fijo: el cuadro dividido en 88.

Lo que decide el usuario vive en `ProjectSettings`. Todo cambio pasa por `ProjectSettingsEditor`, que da deshacer, y `ProjectAutosave` guarda el objeto completo. La preview (`PianoRollPreview`) y la exportación (`write-video-file.ts`) preparan el dibujo con `createPianoRollScene`, y por eso se ven igual.

**Qué falta.** Un keyswitch es una nota que cambia la articulación de una librería y no suena, pero se dibuja como música. Y el teclado es siempre el mismo: una obra que usa tres octavas desperdicia la mitad del ancho, y las notas fuera del piano se pierden sin aviso.

**La solución.** Cada pista suma un rango válido: fuera de él, sus notas no se dibujan. El proyecto suma un rango del teclado, que ocupa todo el ancho. La app cuenta las notas reales que quedan fuera y ofrece ajustarlo.

**La idea clave: los rangos filtran al dibujar, no al preparar las notas.** La lista ordenada de notas se crea una vez por obra. En cada cuadro solo se miran las pocas notas cercanas, y ahí se descartan las que no van, igual que hoy con las pistas ocultas. Así, cambiar un rango o arrastrar una opacidad no reordena cientos de miles de notas.

Source: `docs/roadmaps/2026-12-27-1433-midi-to-video.md`, step 6.

## Agreed decisions

- **Las pistas ocultas no cuentan** en el aviso ni en el ajuste automático. (Respuesta del usuario)
- **El rango se define por pista, y también para varias pistas marcadas a la vez.** No hay detección automática de keyswitches. (Respuesta del usuario)
- **Dos campos con nombre de nota**, tanto para una pista como para el teclado. (Respuesta del usuario)
- **El Do central, nota 60, es C3.** Es lo habitual en Cubase, Logic, Live y Kontakt. Las notas van de C-2 a G8, y el piano, de A-1 a C7. (Respuesta del usuario)
- **El teclado parte en las 88 teclas**, también en los proyectos ya guardados. (Respuesta del usuario)
- **El ajuste elige octavas completas**, de un Do a un Si. (Respuesta del usuario)
- **El rango del teclado va bajo los controles de reproducción**, con su aviso y el botón «Fit to notes». (Respuesta del usuario)
- **Una pista sin rango muestra sus notas extremas**, y con rango dice cuántas notas quedaron fuera. (Respuesta del usuario)
- **Reglas aceptadas con el resumen** («Acepto»):
  1. Cada extremo es independiente. Vaciar un campo de una pista quita ese límite, y «Show all notes» quita ambos.
  2. En «Notes…», un campo vacío no cambia nada (precisado el 2027-01-01: ver la decisión sobre los campos prellenados). Un botón quita los límites de todas las pistas marcadas.
  3. Se aceptan `c#2`, `C#2` y `Db2`. Un texto que no es una nota entre C-2 y G8 restaura el valor anterior, igual que Escape. En el teclado, vaciar un campo también lo restaura.
  4. Si el grave supera al agudo, el otro extremo se mueve a la misma nota.
  5. El rango es de la pista: no se hereda del grupo ni cambia al moverla.
  6. Cada fila del panel crece una línea.
- **Al entrar a un campo de nota se selecciona todo su texto**, así que lo escrito reemplaza la nota anterior. (2027-01-01, test plan)
- **En «Notes…», Enter solo confirma la nota del campo.** La ventana sigue abierta, y los cambios se aplican con «Apply». (2027-01-01, test plan)
- **«Notes…» se abre con los límites que comparten las pistas marcadas.** Donde difieren, el campo queda vacío y dice «Mixed». «Apply» aplica solo los campos que se cambiaron, y vaciar uno que traía una nota quita ese límite. (2027-01-01, while implementing step 8)
- **Un botón, «88 keys», devuelve el teclado al piano completo** en un solo paso de deshacer. Queda desactivado cuando el teclado ya está así. (2027-01-01, while implementing step 6)
- **Detalles decididos al escribir el plan, por confirmar al revisarlo:**
  - Un extremo que nadie fijó se ve en un color más suave.
  - Las notas se muestran con sostenidos: escribir `Db2` deja `C#2`.
  - Aplicar «Notes…» conserva la selección, a diferencia de mover. Así se puede corregir sin marcar las pistas otra vez.

## Approach

De adentro hacia afuera. Primero, los nombres de las notas (1), los ajustes (2) y sus operaciones (3), que se prueban sin navegador. Después el dibujo: un refactor para que reciba los ajustes completos (4), y los rangos (5). Recién entonces aparecen los controles: el teclado (6), cada pista (7) y varias pistas (8). Al final se prueba que el video y el guardado los respetan (9).

Hasta el paso 5 no hay cambios a la vista.

## Out of scope

- Dibujar el teclado (paso 10 del roadmap).
- Detectar keyswitches, usar deslizadores y elegir el nombre del Do central: no se eligieron.
- Keyswitches situados entre notas reales: un rango no puede separarlos.
- Rango por grupo: para un grupo entero se marcan sus pistas.
- Actualizar el estado del roadmap: lo hace `/feature-roadmap`. El paso 5 todavía figura «Pending», aunque ya está integrado.

## Risks and open items

- **Risk:** el código se escribió leyendo, sin ejecutarlo → cada Verify lo comprueba. Si Biome pide otro formato u orden de imports, `npm run format` lo resuelve.
- **Risk:** confirmar un campo puede hacer crecer la fila justo mientras se pulsa otro botón, y el navegador pierde ese clic → el paso 7 usa `useValueHeldWhilePressing`, que ya resuelve lo mismo con los nombres, y una prueba lo comprueba.
- **Risk:** contar notas recorre toda la obra con cada cambio, incluso al arrastrar una opacidad → es un recorrido simple y solo ocurre al cambiar un ajuste, no en cada cuadro. Se comprueba con 100 pistas en la Verification final.
- **Risk:** la barra nueva le quita unos 45 px de alto a la preview en ventanas bajas → aceptado al elegir su ubicación.
- **Open:** la rama actual, `feat/track-groups`, ya está integrada con el PR #7 → antes del paso 1, el usuario actualiza `main` y crea una rama, por ejemplo `feat/note-ranges`.

## Files

| File | New / Modified | Step | What changes |
|---|---|---|---|
| `src/shared/note-names.ts` y su prueba | New | 1 | Convierte entre alturas MIDI y nombres |
| `src/project-settings/project-settings.ts` | Modified | 2 | Rango válido y rango del teclado |
| `src/project-settings/create-default-project-settings.ts` y su prueba | Modified | 2 | Valores iniciales |
| `complete-project-settings.test.ts`, `compute-track-styles.test.ts`, `project-settings.test.ts`, `project-settings-editor.test.ts`, `track-groups.test.ts` | Modified | 2 | Datos de prueba con los campos nuevos |
| `src/project-storage/project-autosave.test.ts`, `src/track-panel/arrange-track-sections.test.ts` | Modified | 2 | Lo mismo |
| `AGENTS.md` | Modified | 1, 2 | Nombres de notas y límites |
| `src/project-settings/note-ranges.ts` y su prueba | New | 3 | Cambiar rangos, contar y ajustar |
| `src/video/piano-roll-renderer.ts` | Modified | 4, 5 | La escena sale de los ajustes y lleva los rangos |
| `src/video/PianoRollPreview.tsx` | Modified | 4 | Recibe los ajustes |
| `src/pages/workspace/WorkspacePage.tsx` | Modified | 4, 6 | Pasa los ajustes y muestra la barra |
| `src/export/write-video-file.ts` | Modified | 4 | Pasa los ajustes |
| `src/video/piano-roll-layout.ts` y su prueba | Modified | 5 | Reparte el rango en el ancho |
| `src/shared/PitchRangeInputs.tsx` | New | 6 | Los dos campos de un rango |
| `src/pages/workspace/KeyboardRangeControls.tsx` | New | 6 | Rango del teclado, ajuste y aviso |
| `src/pages/workspace/KeyboardRangeControls.tsx`, `src/project-settings/create-default-project-settings.ts` | Modified | 6b | Botón «88 keys» |
| `test-support/note-colors.ts` | Modified | 6 | Ubica notas con otro rango |
| `e2e/note-ranges.spec.ts` | New en 6, Modified en 6b, 7 y 8 | 6, 6b, 7, 8 | Recorridos |
| `src/track-panel/TrackRow.tsx` | Modified | 7 | Campos de la pista |
| `src/track-panel/TrackPanel.tsx` | Modified | 7, 8 | Conecta los rangos |
| `src/track-panel/NoteRangePopover.tsx` | New | 8 | «Notes…» |
| `src/project-settings/note-ranges.ts` y su prueba, `src/shared/PitchRangeInputs.tsx` | Modified | 8 | Límites compartidos y «Mixed» |
| `src/track-panel/TrackSelectionToolbar.tsx` | Modified | 8 | Muestra «Notes…» |
| `e2e/export-video.spec.ts`, `e2e/saved-projects.spec.ts` | Modified | 9 | Video, guardado y proyectos antiguos |

## How to verify

- **Run the app:** `npm run dev` → http://localhost:5173. La inicia el usuario; la implementación solo comprueba que responde.
- **Data:** las pruebas construyen sus MIDI. Para los recorridos a mano sirve un MIDI propio, ojalá con keyswitches, o `stress-test.mid`, que se crea con `npm run generate:stress-midi`.
- **Login:** not needed.
- **Integrations:** all off. La app no llama a ningún servidor. Los proyectos se guardan en la base `midi-project-visualizer` (IndexedDB) del navegador que se use.
- **Playwright:** `npm run test:e2e`. Con `-- --headed` se ve en una ventana. Cada prueba usa un perfil temporal, así que no toca los proyectos del usuario.
- **Sobre los diffs:** cada hunk se ubica por su contexto; no lleva números de línea.

## Steps index

1. **Convertir alturas en nombres de notas.** Traduce entre el número MIDI y textos como «C3», en ambos sentidos.
2. **Admitir rangos en los ajustes.** Cada pista puede tener límites, y el proyecto, un rango del teclado. Los proyectos antiguos siguen abriendo.
3. **Definir las operaciones de los rangos.** Cambiarlos, contar lo que queda fuera y calcular el ajuste automático, sin interfaz.
4. **Preparar el dibujo desde los ajustes completos.** La preview y la exportación entregan los ajustes, no los estilos. A la vista no cambia nada.
5. **Dibujar solo las notas dentro de ambos rangos.** El rango del teclado ocupa todo el ancho del video.
6. **Mostrar el rango del teclado en el proyecto.** Agrega los dos campos, el aviso y el botón de ajuste.
   - **6b. Volver a las 88 teclas.** Agrega un botón que devuelve el teclado al piano completo.
7. **Mostrar el rango de cada pista en el panel.** Cada fila permite definirlo y dice cuántas notas deja fuera.
8. **Dar un rango a las pistas marcadas.** Un botón abre los mismos campos para toda la selección.
9. **Comprobar los rangos en el video y en los proyectos guardados.** Agrega recorridos de navegador, sin cambiar la app.

## Steps

### Step 1 — Convertir alturas en nombres de notas

El MIDI guarda números, pero un músico piensa en «G2». Esta traducción va sola porque tiene una trampa: no hay acuerdo sobre la octava del Do central. Si cada pantalla la calculara por su cuenta, tarde o temprano una quedaría corrida doce notas.

**What we'll implement:**
- `formatNoteName`: de altura a nombre, con sostenidos y el Do central como C3.
- `parseNoteName`: de texto a altura. Acepta mayúsculas o minúsculas, sostenidos y bemoles, y devuelve `null` si no es una nota MIDI.
- Sus pruebas, y la convención en `AGENTS.md`.

**New** `src/shared/note-names.ts`
```ts
/**
 * Translates between MIDI note numbers and names such as "C3". The fields that choose a range
 * of notes use it, so that the user writes the names of their music software.
 */

const PITCH_CLASS_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const PITCHES_PER_OCTAVE = 12;
/** Makes middle C, the note 60, "C3", as in Cubase, Logic and Kontakt. Others call it "C4". */
const LOWEST_OCTAVE = -2;
const HIGHEST_MIDI_PITCH = 127;
/** A letter, an optional sharp or flat, and the octave. */
const NOTE_NAME_PATTERN = /^([a-g])([#♯b♭]?)(-?\d)$/i;

/** Always uses sharps: a pitch alone doesn't tell whether it was written as a flat. */
export function formatNoteName(pitch: number): string {
  const octave = Math.floor(pitch / PITCHES_PER_OCTAVE) + LOWEST_OCTAVE;
  return `${PITCH_CLASS_NAMES[pitch % PITCHES_PER_OCTAVE]}${octave}`;
}

/** Returns null when the text is not the name of a MIDI note, from C-2 to G8. */
export function parseNoteName(text: string): number | null {
  const match = NOTE_NAME_PATTERN.exec(text.trim());
  if (!match) {
    return null;
  }
  const [, letter, accidental, octaveText] = match;
  const pitchOfOctave = (Number(octaveText) - LOWEST_OCTAVE) * PITCHES_PER_OCTAVE;
  const pitch =
    pitchOfOctave +
    PITCH_CLASS_NAMES.indexOf(letter.toUpperCase()) +
    getAccidentalOffset(accidental);
  return pitch >= 0 && pitch <= HIGHEST_MIDI_PITCH ? pitch : null;
}

function getAccidentalOffset(accidental: string): number {
  if (accidental === "") {
    return 0;
  }
  return accidental === "#" || accidental === "♯" ? 1 : -1;
}
```

**New** `src/shared/note-names.test.ts`
```ts
/** Checks the names of the notes, and the texts accepted as one. */

import { expect, it } from "vitest";
import { formatNoteName, parseNoteName } from "./note-names";

it.each([
  [0, "C-2"],
  [21, "A-1"],
  [60, "C3"],
  [61, "C#3"],
  [108, "C7"],
  [127, "G8"],
])("names the pitch %i as %s, and reads it back", (pitch, noteName) => {
  expect(formatNoteName(pitch)).toBe(noteName);
  expect(parseNoteName(noteName)).toBe(pitch);
});

it.each([
  [" c#2 ", 49],
  ["Db2", 49],
  ["d♭2", 49],
  ["b2", 59],
  ["bb2", 58],
  // These two belong to the octave of their letter, not to the one where they sound.
  ["Cb3", 59],
  ["B#2", 60],
])("reads %j", (text, pitch) => {
  expect(parseNoteName(text)).toBe(pitch);
});

it.each(["", "C", "3", "H2", "C##2", "C10", "G#8", "Cb-2", "60"])("rejects %j", (text) => {
  expect(parseNoteName(text)).toBeNull();
});
```

**Modified** `AGENTS.md`
```diff
@@ ## Conventions
   the group's. To know how a track looks, use `computeTrackStyle` or `computeTrackStyles`.
+- **Middle C, the MIDI note 60, is C3.** Only `src/shared/note-names.ts` turns notes into
+  text and back.
 - **Projects saved by older versions must keep opening.** Give each new setting a
```

La trampa está en «b»: puede ser la nota Si o un bemol. La expresión exige primero una letra, así que `b2` es Si y `bb2` es Si bemol.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores de tipos ni de linter; todas las pruebas pasan, incluidas las de `note-names.test.ts`.
2. `manual (happy path)` — Deferred to step 6: nadie usa los nombres todavía. El recorrido de ese paso muestra «A-1» y «C7», y acepta notas escritas.

**Suggested commit name:** `feat: translate between MIDI pitches and note names`

---

### Step 2 — Admitir rangos en los ajustes

Hay dos rangos distintos, y conviene que los tipos lo digan. El teclado siempre tiene dos extremos. Una pista puede no tener ninguno, y ahí `null` significa «sin límite». La alternativa era guardar sus notas extremas desde el inicio, pero entonces no se sabría si el usuario las eligió.

**What we'll implement:**
- El tipo `PitchRange`, con `lowestPitch` y `highestPitch`, y `PitchLimits`, igual pero con extremos que pueden ser `null`.
- `validRange` en `TrackSettings` y `keyboardRange` en `ProjectSettings`.
- Valores iniciales: pistas sin límites y teclado de 88 teclas.
- Los datos de prueba completados, y la convención en `AGENTS.md`.

**Modified** `src/project-settings/project-settings.ts`
```diff
@@
  * track panel makes these changes, and the preview, the export and the saving use the result.
  */
 
+/** Both ends are included. They are MIDI note numbers, from 0 to 127. */
+export interface PitchRange {
+  lowestPitch: number;
+  highestPitch: number;
+}
+
+/** A range where null means that there is no limit on that side. */
+export interface PitchLimits {
+  lowestPitch: number | null;
+  highestPitch: number | null;
+}
+
 export interface TrackSettings {
@@
   /** Null when the track is in no group. */
   groupId: number | null;
+  /**
+   * The real notes of the track. The others are keyswitches: they change how an instrument
+   * plays and don't sound, so they are not drawn.
+   */
+  validRange: PitchLimits;
 }
@@
   /** In the order in which they were created. */
   groups: TrackGroup[];
+  /** The notes that fill the width of the video. */
+  keyboardRange: PitchRange;
 }
```

**Modified** `src/project-settings/create-default-project-settings.ts`
```diff
@@
 import type { MusicalWork } from "../midi/musical-work";
-import type { ProjectSettings } from "./project-settings";
+import type { PitchRange, ProjectSettings } from "./project-settings";
+
+/** The 88 keys of a piano. */
+const PIANO_RANGE: PitchRange = { lowestPitch: 21, highestPitch: 108 };
 
 /** The caller chooses the colors, so that the settings don't depend on how the video looks. */
@@
       isHidden: false,
       groupId: null,
+      validRange: { lowestPitch: null, highestPitch: null },
     })),
     groups: [],
+    keyboardRange: PIANO_RANGE,
   };
 }
```

**Modified** `src/project-settings/create-default-project-settings.test.ts`
```diff
@@
-/** Checks the names, colors and other settings a work starts with. */
+/** Checks the names, colors, ranges and other settings a work starts with. */
@@
         visibleName: "Violins",
         color: "#559ee7",
         opacityPercentage: 100,
         isHidden: false,
         groupId: null,
+        validRange: { lowestPitch: null, highestPitch: null },
       },
@@
         visibleName: "Track 2",
         color: "#e7cf55",
         opacityPercentage: 100,
         isHidden: false,
         groupId: null,
+        validRange: { lowestPitch: null, highestPitch: null },
       },
     ],
     groups: [],
+    keyboardRange: { lowestPitch: 21, highestPitch: 108 },
   });
 });
```

**Modified** `src/project-settings/complete-project-settings.test.ts`
```diff
@@
   isHidden: false,
   groupId: null,
+  validRange: { lowestPitch: null, highestPitch: null },
+};
+
+const defaultSettings: ProjectSettings = {
+  tracks: [defaultTrack],
+  groups: [],
+  keyboardRange: { lowestPitch: 21, highestPitch: 108 },
 };
 
 it("keeps every saved setting", () => {
   const savedSettings: ProjectSettings = {
     tracks: [
-      { visibleName: "Solo", color: null, opacityPercentage: 0, isHidden: true, groupId: 1 },
+      {
+        visibleName: "Solo",
+        color: null,
+        opacityPercentage: 0,
+        isHidden: true,
+        groupId: 1,
+        validRange: { lowestPitch: 55, highestPitch: null },
+      },
     ],
     groups: [
       { id: 1, visibleName: "Strings", color: "#ff0000", opacityPercentage: 50, isHidden: true },
     ],
+    keyboardRange: { lowestPitch: 36, highestPitch: 95 },
   };
 
-  expect(completeProjectSettings(savedSettings, { tracks: [defaultTrack], groups: [] })).toEqual(
-    savedSettings,
-  );
+  expect(completeProjectSettings(savedSettings, defaultSettings)).toEqual(savedSettings);
 });
@@
   } as unknown as ProjectSettings;
 
-  expect(completeProjectSettings(savedSettings, { tracks: [defaultTrack], groups: [] })).toEqual({
+  expect(completeProjectSettings(savedSettings, defaultSettings)).toEqual({
+    ...defaultSettings,
     tracks: [{ ...defaultTrack, visibleName: "Solo", color: "#ff0000" }],
-    groups: [],
   });
 });
 
 it("returns one setting per track of the work", () => {
-  const defaultSettings = { tracks: [defaultTrack, defaultTrack], groups: [] };
+  const settingsOfTwoTracks = { ...defaultSettings, tracks: [defaultTrack, defaultTrack] };
 
-  expect(completeProjectSettings({ tracks: [], groups: [] }, defaultSettings)).toEqual(
-    defaultSettings,
-  );
+  expect(
+    completeProjectSettings({ ...defaultSettings, tracks: [] }, settingsOfTwoTracks),
+  ).toEqual(settingsOfTwoTracks);
 });
```

**Modified** `src/project-settings/compute-track-styles.test.ts`
```diff
@@
   isHidden: false,
   groupId: 1,
+  validRange: { lowestPitch: null, highestPitch: null },
 };
@@
     groups: [strings],
+    keyboardRange: { lowestPitch: 21, highestPitch: 108 },
   };
```

**Modified** `src/project-settings/project-settings.test.ts`
```diff
@@
     isHidden: false,
     groupId: null,
+    validRange: { lowestPitch: null, highestPitch: null },
   };
 }
@@
   tracks: [createTrack("Violins"), createTrack("Violas"), createTrack("Cellos")],
   groups: [],
+  keyboardRange: { lowestPitch: 21, highestPitch: 108 },
 };
```

**Modified** `src/project-settings/project-settings-editor.test.ts`
```diff
@@
       isHidden: false,
       groupId: null,
+      validRange: { lowestPitch: null, highestPitch: null },
     },
   ],
   groups: [],
+  keyboardRange: { lowestPitch: 21, highestPitch: 108 },
 };
```

**Modified** `src/project-settings/track-groups.test.ts`
```diff
@@
 function createTrack(visibleName: string, color: string): TrackSettings {
-  return { visibleName, color, opacityPercentage: 100, isHidden: false, groupId: null };
+  return {
+    visibleName,
+    color,
+    opacityPercentage: 100,
+    isHidden: false,
+    groupId: null,
+    validRange: { lowestPitch: null, highestPitch: null },
+  };
 }
@@
     createTrack("Flute", "#00ff00"),
   ],
   groups: [],
+  keyboardRange: { lowestPitch: 21, highestPitch: 108 },
 };
```

**Modified** `src/project-storage/project-autosave.test.ts`
```diff
@@
       isHidden: false,
       groupId: null,
+      validRange: { lowestPitch: null, highestPitch: null },
     },
   ],
   groups: [],
+  keyboardRange: { lowestPitch: 21, highestPitch: 108 },
 };
```

**Modified** `src/track-panel/arrange-track-sections.test.ts`
```diff
@@
     isHidden: false,
     groupId: null,
+    validRange: { lowestPitch: null, highestPitch: null },
   })),
   groups: [],
+  keyboardRange: { lowestPitch: 21, highestPitch: 108 },
 };
```

**Modified** `AGENTS.md`
```diff
@@ ## Conventions
 - **Middle C, the MIDI note 60, is C3.** Only `src/shared/note-names.ts` turns notes into
   text and back.
+- **A track's `validRange` leaves out its keyswitches**, and a `null` end means no limit. The
+  `keyboardRange` is what the whole video shows. A note is drawn only inside both.
 - **Projects saved by older versions must keep opening.** Give each new setting a
```

`completeProjectSettings` no cambia: ya completa lo que le falta a un proyecto antiguo. Mover una pista de grupo tampoco toca su rango, porque `moveTracksToGroup` copia la pista y solo reemplaza el estilo.

**Left half-done:** los rangos se guardan, pero nada los usa hasta el paso 5.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores; todas las pruebas pasan.
2. `auto (command)` — `npm run test:e2e -- saved-projects` → todos pasan: los proyectos se guardan y abren igual.
3. `manual (happy path)` — un proyecto anterior se abre igual.
   - **Steps:** 1. Abre http://localhost:5173 y, en la lista, un proyecto guardado antes de este cambio. You should see: sus colores, grupos y nombres de siempre. 2. Cambia una opacidad y pulsa **Undo**. You should see: el valor anterior.
   - **Leaves:** nothing.

**Suggested commit name:** `feat: let the settings hold note ranges`

---

### Step 3 — Definir las operaciones de los rangos

Las reglas acordadas viven aquí, como funciones puras: reciben ajustes y devuelven otros. Así se prueban sin navegador, y cada una es un solo paso de deshacer al pasarla a `editor.apply`.

**What we'll implement:**
- `isPitchInRange`: dice si una altura está dentro de un rango. Sirve para ambos rangos.
- `changePitchLimits`: cambia un extremo y, si se cruzan, mueve el otro a la misma nota.
- `changeValidRanges`, para una o varias pistas, y `changeKeyboardRange`.
- `computeShownRange`: lo que muestran los campos de una pista, con sus notas extremas donde no hay límite.
- `countNotesOutsideValidRange` y `countNotesOutsideKeyboard`.
- `fitKeyboardRange`: las octavas completas donde entran todas las notas reales, o `null` si no hay ninguna a la vista.

**New** `src/project-settings/note-ranges.ts`
```ts
/**
 * Changes which notes of each track are real and which part of the keyboard the video shows,
 * and works out what is left out. The video, the track panel and the project screen use it.
 */

import type { MusicalNote, MusicalTrack, MusicalWork } from "../midi/musical-work";
import { computeTrackStyles } from "./compute-track-styles";
import type { PitchLimits, PitchRange, ProjectSettings } from "./project-settings";

const HIGHEST_MIDI_PITCH = 127;
const PITCHES_PER_OCTAVE = 12;

export function isPitchInRange(
  pitch: number,
  { lowestPitch, highestPitch }: PitchLimits,
): boolean {
  return (
    (lowestPitch === null || pitch >= lowestPitch) &&
    (highestPitch === null || pitch <= highestPitch)
  );
}

/** When the ends would cross, the one that was not chosen moves to the same note. */
export function changePitchLimits(range: PitchRange, change: Partial<PitchRange>): PitchRange;
export function changePitchLimits(range: PitchLimits, change: Partial<PitchLimits>): PitchLimits;
export function changePitchLimits(range: PitchLimits, change: Partial<PitchLimits>): PitchLimits {
  const changedRange = { ...range, ...change };
  const { lowestPitch, highestPitch } = changedRange;
  if (lowestPitch === null || highestPitch === null || lowestPitch <= highestPitch) {
    return changedRange;
  }
  const chosenPitch = change.lowestPitch ?? highestPitch;
  return { lowestPitch: chosenPitch, highestPitch: chosenPitch };
}

/** An end that the change doesn't mention stays as it is in each track. */
export function changeValidRanges(
  settings: ProjectSettings,
  trackIndexes: readonly number[],
  change: Partial<PitchLimits>,
): ProjectSettings {
  return {
    ...settings,
    tracks: settings.tracks.map((track, trackIndex) =>
      trackIndexes.includes(trackIndex)
        ? { ...track, validRange: changePitchLimits(track.validRange, change) }
        : track,
    ),
  };
}

export function changeKeyboardRange(
  settings: ProjectSettings,
  change: Partial<PitchRange>,
): ProjectSettings {
  return { ...settings, keyboardRange: changePitchLimits(settings.keyboardRange, change) };
}

/** Where there is no limit, it is the lowest or highest note of the track, which has some. */
export function computeShownRange(
  { notes }: MusicalTrack,
  { lowestPitch, highestPitch }: PitchLimits,
): PitchRange {
  const usedRange = findUsedRange(notes);
  // A limit beyond the notes of the track must not make the range look reversed.
  return {
    lowestPitch:
      lowestPitch ?? Math.min(usedRange.lowestPitch, highestPitch ?? usedRange.lowestPitch),
    highestPitch:
      highestPitch ?? Math.max(usedRange.highestPitch, lowestPitch ?? usedRange.highestPitch),
  };
}

export function countNotesOutsideValidRange(
  { notes }: MusicalTrack,
  validRange: PitchLimits,
): number {
  return notes.filter(({ pitch }) => !isPitchInRange(pitch, validRange)).length;
}

/** Keyswitches and the notes of hidden tracks don't count: they would not be seen anyway. */
export function countNotesOutsideKeyboard(work: MusicalWork, settings: ProjectSettings): number {
  return listShownNotes(work, settings).filter(
    ({ pitch }) => !isPitchInRange(pitch, settings.keyboardRange),
  ).length;
}

/** The whole octaves, from a C to a B, with all the notes. Null when there are none to show. */
export function fitKeyboardRange(work: MusicalWork, settings: ProjectSettings): PitchRange | null {
  const shownNotes = listShownNotes(work, settings);
  if (shownNotes.length === 0) {
    return null;
  }
  const { lowestPitch, highestPitch } = findUsedRange(shownNotes);
  const endOfHighestOctave = findStartOfOctave(highestPitch) + PITCHES_PER_OCTAVE - 1;
  return {
    lowestPitch: findStartOfOctave(lowestPitch),
    // The last MIDI octave ends in G.
    highestPitch: Math.min(endOfHighestOctave, HIGHEST_MIDI_PITCH),
  };
}

/** The real notes of the tracks that are not hidden, wherever they are on the keyboard. */
function listShownNotes(work: MusicalWork, settings: ProjectSettings): MusicalNote[] {
  const trackStyles = computeTrackStyles(settings);
  return work.tracks.flatMap(({ notes }, trackIndex) => {
    const { validRange } = settings.tracks[trackIndex];
    return trackStyles[trackIndex].isHidden
      ? []
      : notes.filter(({ pitch }) => isPitchInRange(pitch, validRange));
  });
}

/** A loop, because Math.min can't take as many values as a long work has notes. */
function findUsedRange(notes: readonly MusicalNote[]): PitchRange {
  let lowestPitch = HIGHEST_MIDI_PITCH;
  let highestPitch = 0;
  for (const { pitch } of notes) {
    lowestPitch = Math.min(lowestPitch, pitch);
    highestPitch = Math.max(highestPitch, pitch);
  }
  return { lowestPitch, highestPitch };
}

function findStartOfOctave(pitch: number): number {
  return Math.floor(pitch / PITCHES_PER_OCTAVE) * PITCHES_PER_OCTAVE;
}
```

**New** `src/project-settings/note-ranges.test.ts`
```ts
/** Checks the changes to the ranges of notes, what they leave out, and the automatic range. */

import { describe, expect, it } from "vitest";
import type { MusicalWork } from "../midi/musical-work";
import { createDefaultProjectSettings } from "./create-default-project-settings";
import {
  changeKeyboardRange,
  changePitchLimits,
  changeValidRanges,
  computeShownRange,
  countNotesOutsideKeyboard,
  countNotesOutsideValidRange,
  fitKeyboardRange,
} from "./note-ranges";
import { changeTrack } from "./project-settings";
import { changeGroup, createGroup, moveTracksToGroup } from "./track-groups";

const NO_LIMITS = { lowestPitch: null, highestPitch: null };

function createWork(...pitchesOfTracks: number[][]): MusicalWork {
  return {
    tracks: pitchesOfTracks.map((pitches) => ({
      name: "",
      notes: pitches.map((pitch) => ({ pitch, startSeconds: 0, durationSeconds: 1 })),
    })),
    durationSeconds: 1,
  };
}

// The first track has a keyswitch at 24, and the last one is above the piano.
const work = createWork([24, 60, 72], [36, 48], [110]);
const settings = createDefaultProjectSettings(work, () => "#559ee7");

describe("changePitchLimits", () => {
  const range = { lowestPitch: 48, highestPitch: 72 };

  it.each([
    [{ lowestPitch: 50 }, { lowestPitch: 50, highestPitch: 72 }],
    [{ lowestPitch: 80 }, { lowestPitch: 80, highestPitch: 80 }],
    [{ highestPitch: 40 }, { lowestPitch: 40, highestPitch: 40 }],
  ])("keeps the ends in order after %o", (change, expectedRange) => {
    expect(changePitchLimits(range, change)).toEqual(expectedRange);
  });

  it("removes only one limit", () => {
    expect(changePitchLimits(range, { lowestPitch: null })).toEqual({
      lowestPitch: null,
      highestPitch: 72,
    });
  });
});

it("changes the valid range of several tracks, and keeps the end that is not mentioned", () => {
  const limitedSettings = changeValidRanges(settings, [0], { highestPitch: 70 });

  const changedSettings = changeValidRanges(limitedSettings, [0, 1], { lowestPitch: 48 });

  expect(changedSettings.tracks.map(({ validRange }) => validRange)).toEqual([
    { lowestPitch: 48, highestPitch: 70 },
    { lowestPitch: 48, highestPitch: null },
    NO_LIMITS,
  ]);
  // The same object: the panel relies on it to redraw only the changed rows.
  expect(changedSettings.tracks[2]).toBe(settings.tracks[2]);
});

it("keeps the valid range of a track that enters and leaves a group", () => {
  const limitedSettings = changeValidRanges(settings, [0], { lowestPitch: 48 });

  const groupedSettings = createGroup(limitedSettings, [0, 1], "#ffffff");
  const ungroupedSettings = moveTracksToGroup(groupedSettings, [0], null);

  for (const { tracks } of [groupedSettings, ungroupedSettings]) {
    expect(tracks[0].validRange).toEqual({ lowestPitch: 48, highestPitch: null });
    expect(tracks[1].validRange).toEqual(NO_LIMITS);
  }
});

it.each([
  [NO_LIMITS, { lowestPitch: 24, highestPitch: 72 }],
  [
    { lowestPitch: 48, highestPitch: null },
    { lowestPitch: 48, highestPitch: 72 },
  ],
  // Limits beyond the notes of the track.
  [
    { lowestPitch: 100, highestPitch: null },
    { lowestPitch: 100, highestPitch: 100 },
  ],
  [
    { lowestPitch: null, highestPitch: 10 },
    { lowestPitch: 10, highestPitch: 10 },
  ],
])("shows the limits %o as %o", (validRange, shownRange) => {
  expect(computeShownRange(work.tracks[0], validRange)).toEqual(shownRange);
});

it("counts the notes that the valid range leaves out, but not those at its ends", () => {
  const validRange = { lowestPitch: 60, highestPitch: 72 };

  expect(countNotesOutsideValidRange(work.tracks[0], validRange)).toBe(1);
  expect(countNotesOutsideValidRange(work.tracks[0], NO_LIMITS)).toBe(0);
});

describe("countNotesOutsideKeyboard", () => {
  it("counts the notes on both sides", () => {
    expect(countNotesOutsideKeyboard(work, settings)).toBe(1);
    expect(
      countNotesOutsideKeyboard(work, changeKeyboardRange(settings, { lowestPitch: 50 })),
    ).toBe(4);
  });

  it("ignores keyswitches and hidden tracks", () => {
    const narrowSettings = changeKeyboardRange(settings, { lowestPitch: 50 });
    const settingsWithoutKeyswitch = changeValidRanges(narrowSettings, [0], { lowestPitch: 48 });
    expect(countNotesOutsideKeyboard(work, settingsWithoutKeyswitch)).toBe(3);

    const settingsWithHiddenTrack = changeTrack(settingsWithoutKeyswitch, 2, { isHidden: true });
    expect(countNotesOutsideKeyboard(work, settingsWithHiddenTrack)).toBe(2);

    const groupedSettings = createGroup(settingsWithHiddenTrack, [1], "#ffffff");
    const settingsWithHiddenGroup = changeGroup(groupedSettings, 1, { isHidden: true });
    expect(countNotesOutsideKeyboard(work, settingsWithHiddenGroup)).toBe(0);
  });
});

describe("fitKeyboardRange", () => {
  it("chooses whole octaves with every real note, and nothing is left out", () => {
    const settingsWithoutKeyswitch = changeValidRanges(settings, [0], { lowestPitch: 48 });

    const fittedRange = fitKeyboardRange(work, settingsWithoutKeyswitch);

    expect(fittedRange).toEqual({ lowestPitch: 36, highestPitch: 119 });
    const fittedSettings = changeKeyboardRange(settingsWithoutKeyswitch, fittedRange ?? {});
    expect(countNotesOutsideKeyboard(work, fittedSettings)).toBe(0);
  });

  it("stops at the last MIDI note", () => {
    const highWork = createWork([125]);
    const highSettings = createDefaultProjectSettings(highWork, () => "#559ee7");

    expect(fitKeyboardRange(highWork, highSettings)).toEqual({
      lowestPitch: 120,
      highestPitch: 127,
    });
  });

  it("chooses nothing when there are no notes to show", () => {
    const hiddenSettings = [0, 1, 2].reduce(
      (currentSettings, trackIndex) => changeTrack(currentSettings, trackIndex, { isHidden: true }),
      settings,
    );

    expect(fitKeyboardRange(work, hiddenSettings)).toBeNull();
  });
});
```

Las dos primeras firmas de `changePitchLimits` son **sobrecargas**: le dicen a TypeScript que un rango sin `null` sigue sin `null` después del cambio. Sin ellas, `changeKeyboardRange` no compilaría.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores; pasan todas las pruebas, incluidas las de `note-ranges.test.ts`.
2. `manual (happy path)` — Deferred to step 6: aún no hay controles. Ese recorrido muestra el aviso y el ajuste del teclado; el del 7, el rango de una pista, y el del 8, el de varias.

**Suggested commit name:** `feat: add the operations on note ranges`

---

### Step 4 — Preparar el dibujo desde los ajustes completos

Hoy la preview y el Worker calculan los estilos y se los dan a la escena. Con los rangos tendrían que pasar tres cosas, y olvidar una en un solo lado haría que el video no coincidiera con la preview. Este refactor lo evita: ambos entregan los ajustes, y la escena toma lo que necesita.

**What we'll implement:**
- `createPianoRollScene` recibe los ajustes y calcula ahí los estilos.
- `PianoRollPreview` recibe `settings` en vez de `trackStyles`.
- `WorkspacePage` y `write-video-file.ts` dejan de calcular estilos.

**Modified** `src/video/piano-roll-renderer.ts`
```diff
@@
-import type { TrackStyle } from "../project-settings/compute-track-styles";
+import { computeTrackStyles } from "../project-settings/compute-track-styles";
+import type { ProjectSettings } from "../project-settings/project-settings";
 import { computeVisibleNoteRectangles, type NoteTimeline } from "./piano-roll-layout";
@@
 export function createPianoRollScene(
   timeline: NoteTimeline,
-  trackStyles: readonly TrackStyle[],
+  settings: ProjectSettings,
 ): PianoRollScene {
   return {
     timeline,
-    trackAppearances: trackStyles.map(({ color, opacityPercentage, isHidden }) => ({
-      tint: new Color(color).toNumber(),
-      alpha: opacityPercentage / 100,
-      isHidden,
-    })),
+    trackAppearances: computeTrackStyles(settings).map(
+      ({ color, opacityPercentage, isHidden }) => ({
+        tint: new Color(color).toNumber(),
+        alpha: opacityPercentage / 100,
+        isHidden,
+      }),
+    ),
   };
 }
```

**Modified** `src/video/PianoRollPreview.tsx`
```diff
@@
 import type { MusicalWork } from "../midi/musical-work";
-import type { TrackStyle } from "../project-settings/compute-track-styles";
+import type { ProjectSettings } from "../project-settings/project-settings";
 import { useAnimationFrame } from "../shared/use-animation-frame";
@@
   work: MusicalWork;
-  /** One per track of the work. A new list prepares the scene again. */
-  trackStyles: readonly TrackStyle[];
+  /** A new object prepares the scene again. */
+  settings: ProjectSettings;
   getPositionSeconds: () => number;
 }
 
-export function PianoRollPreview({ work, trackStyles, getPositionSeconds }: PianoRollPreviewProps) {
+export function PianoRollPreview({ work, settings, getPositionSeconds }: PianoRollPreviewProps) {
   const containerRef = useRef<HTMLDivElement>(null);
@@
   const timeline = useMemo(() => createNoteTimeline(work), [work]);
-  const scene = useMemo(() => createPianoRollScene(timeline, trackStyles), [timeline, trackStyles]);
+  const scene = useMemo(() => createPianoRollScene(timeline, settings), [timeline, settings]);
```

**Modified** `src/pages/workspace/WorkspacePage.tsx`
```diff
@@
-import { useMemo } from "react";
 import { FrameTimingOverlay, isFrameTimingRequested } from "../../frame-timing/FrameTimingOverlay";
 import type { OpenProject } from "../../open-project/open-project";
 import { PlaybackControls } from "../../playback/PlaybackControls";
-import { computeTrackStyles } from "../../project-settings/compute-track-styles";
 import { useProjectSettings } from "../../project-settings/use-project-settings";
@@
   const settings = useProjectSettings(settingsEditor);
-  const trackStyles = useMemo(() => computeTrackStyles(settings), [settings]);
   useUndoShortcuts(settingsEditor, areShortcutsEnabled);
@@
           work={work}
-          trackStyles={trackStyles}
+          settings={settings}
           getPositionSeconds={() => clock.getPositionSeconds()}
```

**Modified** `src/export/write-video-file.ts`
```diff
@@
 } from "mediabunny";
-import { computeTrackStyles } from "../project-settings/compute-track-styles";
 import { createNoteTimeline } from "../video/piano-roll-layout";
@@
-  const scene = createPianoRollScene(createNoteTimeline(work), computeTrackStyles(settings));
+  const scene = createPianoRollScene(createNoteTimeline(work), settings);
```

La escena se sigue preparando una vez por cambio de ajustes, igual que antes: el editor entrega un objeto nuevo solo cuando algo cambió.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores; todas las pruebas pasan.
2. `auto (command)` — `npm run test:e2e` → todos pasan. «exports the look that tracks take from their group» confirma que preview y video siguen iguales.
3. `manual (happy path)` — todo se ve igual que antes.
   - **Steps:** 1. Abre http://localhost:5173 e importa un MIDI. You should see: sus notas, con los colores de siempre. 2. Cambia un color y pulsa **Hide** en otra pista. You should see: ambos cambios en la preview.
   - **Leaves:** un proyecto en el navegador; se elimina desde **Projects**.

**Suggested commit name:** `refactor: prepare the scene from the project settings`

---

### Step 5 — Dibujar solo las notas dentro de ambos rangos

Aquí los rangos llegan a la imagen. La lista de notas deja de descartar lo que no cabe en un piano, porque ahora eso depende de un ajuste. El filtro pasa al cálculo de cada cuadro.

Lo obvio sería volver a crear la lista con cada cambio de rango. No conviene: los ajustes son un objeto nuevo también al arrastrar una opacidad, y se ordenarían todas las notas decenas de veces por segundo.

**What we'll implement:**
- `createNoteTimeline` conserva todas las notas.
- `computeVisibleNoteRectangles` recibe el rango del teclado, que fija el ancho de las teclas, y una función que dice si una nota se dibuja.
- La escena lleva el rango del teclado y el rango válido de cada pista.
- Pruebas del ancho, los extremos y el filtro.

**Modified** `src/video/piano-roll-layout.ts`
```diff
@@
+/**
+ * Works out where each note is drawn at a given time. The renderer of the video uses it, for
+ * the preview and for the export.
+ */
+
 import type { MusicalNote, MusicalWork } from "../midi/musical-work";
+import { isPitchInRange } from "../project-settings/note-ranges";
+import type { PitchRange } from "../project-settings/project-settings";
 import { countSortedItemsUpTo } from "../shared/sorted-search";
 import type { VideoTheme } from "./video-theme";
 
-const LOWEST_PIANO_PITCH = 21;
-const HIGHEST_PIANO_PITCH = 108;
-const PIANO_KEY_COUNT = HIGHEST_PIANO_PITCH - LOWEST_PIANO_PITCH + 1;
-
 interface TimelineNote extends MusicalNote {
   trackIndex: number;
 }
 
 export interface NoteTimeline {
-  /** The notes of every track within the piano's range, sorted by start time. */
+  /** The notes of every track, sorted by start time. */
   notes: TimelineNote[];
@@
   const notes = work.tracks
     .flatMap((track, trackIndex) => track.notes.map((note) => ({ ...note, trackIndex })))
-    .filter((note) => note.pitch >= LOWEST_PIANO_PITCH && note.pitch <= HIGHEST_PIANO_PITCH)
     .sort((first, second) => first.startSeconds - second.startSeconds);
@@
-/** Notes fall toward the "now" line and are cut there, as if the line consumed them. */
+/**
+ * Notes fall toward the "now" line and are cut there, as if the line consumed them. The
+ * keyboard range fills the width of the frame, and the notes outside it are left out.
+ */
 export function computeVisibleNoteRectangles(
   timeline: NoteTimeline,
   timeSeconds: number,
   theme: VideoTheme,
-  isTrackHidden: (trackIndex: number) => boolean,
+  keyboardRange: PitchRange,
+  isNoteShown: (note: TimelineNote) => boolean,
 ): NoteRectangle[] {
@@
   const minimumDrawnSeconds = noteTheme.minimumHeight / pixelsPerSecond;
-  const keyWidth = frame.width / PIANO_KEY_COUNT;
+  const keyCount = keyboardRange.highestPitch - keyboardRange.lowestPitch + 1;
+  const keyWidth = frame.width / keyCount;
@@
     const note = timeline.notes[index];
-    if (isTrackHidden(note.trackIndex)) {
+    if (!isPitchInRange(note.pitch, keyboardRange) || !isNoteShown(note)) {
       continue;
     }
@@
         trackIndex: note.trackIndex,
-        x: (note.pitch - LOWEST_PIANO_PITCH) * keyWidth + noteTheme.gap / 2,
+        x: (note.pitch - keyboardRange.lowestPitch) * keyWidth + noteTheme.gap / 2,
         y: top,
```

**Modified** `src/video/piano-roll-layout.test.ts`
```diff
@@
+/** Checks where the notes are drawn at each instant, and which ones are left out. */
+
 import { describe, expect, it } from "vitest";
 import type { MusicalNote } from "../midi/musical-work";
@@
 };
 
-function computeRectanglesOfNotes(notes: MusicalNote[], timeSeconds: number) {
+const PIANO_RANGE = { lowestPitch: 21, highestPitch: 108 };
+
+function computeRectanglesOfNotes(
+  notes: MusicalNote[],
+  timeSeconds: number,
+  keyboardRange = PIANO_RANGE,
+) {
   const timeline = createNoteTimeline({
     tracks: [{ name: "Violins", notes }],
     durationSeconds: 100,
   });
-  return computeVisibleNoteRectangles(timeline, timeSeconds, testTheme, () => false);
+  return computeVisibleNoteRectangles(timeline, timeSeconds, testTheme, keyboardRange, () => true);
 }
@@
-  it("omits pitches outside the 88 keys", () => {
-    const notes = [20, 21, 108, 109].map((pitch) => ({
+  it("fills the width with the keyboard range, and omits the notes outside it", () => {
+    const notes = [59, 60, 69, 70].map((pitch) => ({
       pitch,
       startSeconds: 0,
       durationSeconds: 1,
     }));
 
-    expect(computeRectanglesOfNotes(notes, 0)).toHaveLength(2);
+    const rectangles = computeRectanglesOfNotes(notes, 0, { lowestPitch: 60, highestPitch: 69 });
+
+    // Ten keys across 880 pixels.
+    expect(rectangles.map(({ x, width }) => ({ x, width }))).toEqual([
+      { x: 0, width: 88 },
+      { x: 792, width: 88 },
+    ]);
   });
 
-  it("omits the notes of hidden tracks", () => {
+  it("omits the notes that must not be shown", () => {
     const notes = [{ pitch: 21, startSeconds: 0, durationSeconds: 1 }];
@@
       timeline,
       0,
       testTheme,
-      (trackIndex) => trackIndex === 0,
+      PIANO_RANGE,
+      ({ trackIndex }) => trackIndex === 1,
     );
```

**Modified** `src/video/piano-roll-renderer.ts`
```diff
@@
 import { computeTrackStyles } from "../project-settings/compute-track-styles";
-import type { ProjectSettings } from "../project-settings/project-settings";
+import { isPitchInRange } from "../project-settings/note-ranges";
+import type {
+  PitchLimits,
+  PitchRange,
+  ProjectSettings,
+} from "../project-settings/project-settings";
 import { computeVisibleNoteRectangles, type NoteTimeline } from "./piano-roll-layout";
@@
-/** The style of a track, ready to draw, so frames don't parse color text. */
+/** How a track is drawn. The color is ready to use, so frames don't parse its text. */
 interface TrackAppearance {
   tint: number;
   /** From 0 to 1. */
   alpha: number;
   isHidden: boolean;
+  /** Its notes outside are not drawn. */
+  validRange: PitchLimits;
 }
@@
   /** One per track of the work, in the same order. */
   trackAppearances: TrackAppearance[];
+  keyboardRange: PitchRange;
 }
@@
     trackAppearances: computeTrackStyles(settings).map(
-      ({ color, opacityPercentage, isHidden }) => ({
+      ({ color, opacityPercentage, isHidden }, trackIndex) => ({
         tint: new Color(color).toNumber(),
         alpha: opacityPercentage / 100,
         isHidden,
+        validRange: settings.tracks[trackIndex].validRange,
       }),
     ),
+    keyboardRange: settings.keyboardRange,
   };
@@
         timeSeconds,
         theme,
-        (trackIndex) => scene.trackAppearances[trackIndex].isHidden,
+        scene.keyboardRange,
+        ({ trackIndex, pitch }) => {
+          const { isHidden, validRange } = scene.trackAppearances[trackIndex];
+          return !isHidden && isPitchInRange(pitch, validRange);
+        },
       );
```

Cada cuadro sigue dependiendo solo de la obra, los ajustes, el tema y el tiempo: no se guarda nada entre uno y otro. Con el rango inicial, el resultado es idéntico al de hoy.

**Left half-done:** los rangos se respetan, pero no hay dónde cambiarlos hasta los pasos 6 y 7.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores; pasan las pruebas de `piano-roll-layout.test.ts`. Las que ya existían no cambian de resultado.
2. `auto (command)` — `npm run test:e2e` → todos pasan.
3. `manual (happy path)` — Deferred to step 6: con el rango inicial la imagen es la de siempre. Ese recorrido muestra las notas repartidas en otro rango.

**Suggested commit name:** `feat: draw only the notes inside their ranges`

---

### Step 6 — Mostrar el rango del teclado en el proyecto

Aparece la primera parte visible: qué parte del teclado se ve, cuántas notas quedan fuera y cómo arreglarlo con un clic.

Es el paso más largo, unas 380 líneas, y casi la mitad son pruebas. No se divide porque los campos solos no se podrían probar en la app. Conviene leerlo en este orden: `PitchRangeInputs`, `KeyboardRangeControls` y, al final, los recorridos.

**What we'll implement:**
- `PitchRangeInputs`: los dos campos de un rango. Al entrar selecciona el texto, confirma al salir o con Enter, y Escape restaura. Lo usarán también las pistas.
- `KeyboardRangeControls`: los campos del teclado, «Fit to notes» y el aviso, en una sola línea.
- La barra en `WorkspacePage`, bajo los controles de reproducción.
- `note-colors.ts` ubica notas con otro rango del teclado, y los primeros recorridos de `note-ranges.spec.ts`.

**New** `src/shared/PitchRangeInputs.tsx`
```tsx
/**
 * The two text fields that choose a range of notes by their names. The track panel uses them
 * for the notes of the tracks, and the project screen for the keyboard.
 */

import { type FocusEvent, type KeyboardEvent, useState } from "react";
import { formatNoteName, parseNoteName } from "./note-names";

interface PitchRangeInputsProps {
  /** What has the range, such as "Violins". Screen readers say it. */
  ownerName: string;
  /** Null leaves the field empty. */
  lowestPitch: number | null;
  highestPitch: number | null;
  /** Whether nobody chose that end, so it looks softer. */
  isLowestAutomatic?: boolean;
  isHighestAutomatic?: boolean;
  /** Gets null when the field was left empty. */
  onLowestPitchChange: (newPitch: number | null) => void;
  onHighestPitchChange: (newPitch: number | null) => void;
}

export function PitchRangeInputs({
  ownerName,
  lowestPitch,
  highestPitch,
  isLowestAutomatic = false,
  isHighestAutomatic = false,
  onLowestPitchChange,
  onHighestPitchChange,
}: PitchRangeInputsProps) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <PitchInput
        label={`Lowest note of ${ownerName}`}
        pitch={lowestPitch}
        isAutomatic={isLowestAutomatic}
        onPitchChange={onLowestPitchChange}
      />
      <span className="text-content-muted">to</span>
      <PitchInput
        label={`Highest note of ${ownerName}`}
        pitch={highestPitch}
        isAutomatic={isHighestAutomatic}
        onPitchChange={onHighestPitchChange}
      />
    </div>
  );
}

interface PitchInputProps {
  label: string;
  pitch: number | null;
  isAutomatic: boolean;
  onPitchChange: (newPitch: number | null) => void;
}

/** Changes the pitch when the field loses the focus, so that a whole name is one change. */
function PitchInput({ label, pitch, isAutomatic, onPitchChange }: PitchInputProps) {
  /** Null unless the user is writing. */
  const [writtenText, setWrittenText] = useState<string | null>(null);
  const noteName = pitch === null ? "" : formatNoteName(pitch);

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      event.currentTarget.value = noteName;
    }
    if (event.key === "Escape" || event.key === "Enter") {
      event.currentTarget.blur();
    }
  }

  function handleBlur(event: FocusEvent<HTMLInputElement>) {
    const text = event.currentTarget.value.trim();
    // From here on the field shows the current pitch again. A text that is no note is forgotten.
    setWrittenText(null);
    const newPitch = parseNoteName(text);
    if (text === "") {
      onPitchChange(null);
    } else if (newPitch !== null && newPitch !== pitch) {
      onPitchChange(newPitch);
    }
  }

  return (
    <input
      type="text"
      aria-label={label}
      value={writtenText ?? noteName}
      spellCheck={false}
      className={`w-14 rounded border border-outline bg-surface px-1.5 py-0.5 text-center ${isAutomatic ? "text-content-muted" : ""}`}
      // A click would leave the cursor inside the old name, and mix it with the new one.
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => setWrittenText(event.target.value)}
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
    />
  );
}
```

**New** `src/pages/workspace/KeyboardRangeControls.tsx`
```tsx
/**
 * The line under the playback controls that chooses which part of the keyboard the video shows,
 * and warns about the notes left out. The project screen uses it.
 */

import { useMemo } from "react";
import type { MusicalWork } from "../../midi/musical-work";
import {
  changeKeyboardRange,
  countNotesOutsideKeyboard,
  fitKeyboardRange,
} from "../../project-settings/note-ranges";
import type { PitchRange, ProjectSettings } from "../../project-settings/project-settings";
import type { ProjectSettingsEditor } from "../../project-settings/project-settings-editor";
import { PitchRangeInputs } from "../../shared/PitchRangeInputs";

interface KeyboardRangeControlsProps {
  work: MusicalWork;
  settings: ProjectSettings;
  editor: ProjectSettingsEditor;
}

export function KeyboardRangeControls({ work, settings, editor }: KeyboardRangeControlsProps) {
  const { lowestPitch, highestPitch } = settings.keyboardRange;
  const noteCountOutside = useMemo(
    () => countNotesOutsideKeyboard(work, settings),
    [work, settings],
  );
  const fittedRange = useMemo(() => fitKeyboardRange(work, settings), [work, settings]);
  const canFit =
    fittedRange !== null &&
    (fittedRange.lowestPitch !== lowestPitch || fittedRange.highestPitch !== highestPitch);

  function changeRange(change: Partial<PitchRange>) {
    editor.apply((currentSettings) => changeKeyboardRange(currentSettings, change));
  }

  return (
    <div className="flex items-center gap-2 text-sm">
      <p className="text-content-muted">Keyboard</p>
      <PitchRangeInputs
        ownerName="the keyboard"
        lowestPitch={lowestPitch}
        highestPitch={highestPitch}
        // The keyboard always has two ends, so an empty field changes nothing.
        onLowestPitchChange={(newPitch) => {
          if (newPitch !== null) {
            changeRange({ lowestPitch: newPitch });
          }
        }}
        onHighestPitchChange={(newPitch) => {
          if (newPitch !== null) {
            changeRange({ highestPitch: newPitch });
          }
        }}
      />
      <button
        type="button"
        className="shrink-0 cursor-pointer rounded border border-outline px-2 py-0.5 disabled:cursor-not-allowed disabled:opacity-50"
        disabled={!canFit}
        onClick={() => changeRange(fittedRange ?? {})}
      >
        Fit to notes
      </button>
      {/* Always present, so that screen readers announce the warning when it appears. */}
      <p role="status" className="min-w-0 truncate text-warning-content">
        {noteCountOutside > 0 && describeNotesOutside(noteCountOutside)}
      </p>
    </div>
  );
}

function describeNotesOutside(noteCount: number): string {
  return noteCount === 1
    ? "1 note is outside the keyboard range"
    : `${noteCount} notes are outside the keyboard range`;
}
```

**Modified** `src/pages/workspace/WorkspacePage.tsx`
```diff
@@
-/** The screen of an open project: the preview, the playback controls and the track panel. */
+/**
+ * The screen of an open project: the preview, the playback controls, the keyboard range and
+ * the track panel.
+ */
@@
 import { PianoRollPreview } from "../../video/PianoRollPreview";
+import { KeyboardRangeControls } from "./KeyboardRangeControls";
@@
         <PlaybackControls clock={clock} areShortcutsEnabled={areShortcutsEnabled} />
+        <KeyboardRangeControls key={id} work={work} settings={settings} editor={settingsEditor} />
         {isFrameTimingRequested() && <FrameTimingOverlay clock={clock} />}
```

**Modified** `test-support/note-colors.ts`
```diff
@@
+/** Reads the colors of the notes in the preview, for the browser journeys that check them. */
+
 import { expect, type Page } from "@playwright/test";
 
 export type RgbColor = [red: number, green: number, blue: number];
@@
 export const BACKGROUND_COLOR: RgbColor = [11, 13, 18];
 
+/** What the video shows until the user chooses another range. */
+const PIANO_RANGE = { lowestPitch: 21, highestPitch: 108 };
+
 /**
  * Where a note that sounds during the first second is drawn while the position is
  * zero, as fractions of the frame: the center of its key, a bit above the "now" line.
  */
-export function locateNoteAtStart(pitch: number) {
-  return { horizontalFraction: (pitch - 21 + 0.5) / 88, verticalFraction: 0.75 };
+export function locateNoteAtStart(
+  pitch: number,
+  { lowestPitch, highestPitch }: typeof PIANO_RANGE = PIANO_RANGE,
+) {
+  const keyCount = highestPitch - lowestPitch + 1;
+  return { horizontalFraction: (pitch - lowestPitch + 0.5) / keyCount, verticalFraction: 0.75 };
 }
@@
-export async function readNoteColorInPreview(page: Page, pitch: number): Promise<RgbColor> {
+export async function readNoteColorInPreview(
+  page: Page,
+  pitch: number,
+  keyboardRange = PIANO_RANGE,
+): Promise<RgbColor> {
   const imageBytes = await page.getByRole("img", { name: "Piano roll preview" }).screenshot();
@@
       imageUrl: `data:image/png;base64,${imageBytes.toString("base64")}`,
-      ...locateNoteAtStart(pitch),
+      ...locateNoteAtStart(pitch, keyboardRange),
     },
@@
 /** Waits, because the preview draws each change in its next frame. */
-export async function expectNoteColorInPreview(page: Page, pitch: number, color: RgbColor) {
+export async function expectNoteColorInPreview(
+  page: Page,
+  pitch: number,
+  color: RgbColor,
+  keyboardRange = PIANO_RANGE,
+) {
   await expect
-    .poll(async () => measureColorDistance(await readNoteColorInPreview(page, pitch), color))
+    .poll(async () =>
+      measureColorDistance(await readNoteColorInPreview(page, pitch, keyboardRange), color),
+    )
     .toBeLessThan(4);
 }
```

**New** `e2e/note-ranges.spec.ts`
```ts
/** Browser journeys for choosing which notes are shown: those of each track and the keyboard's. */

import { expect, type Page, test } from "@playwright/test";
import {
  createMidiFileBytes,
  createNoteOff,
  createNoteOn,
  createTrackName,
} from "../test-support/midi-file-builder";
import { expectNoteColorInPreview } from "../test-support/note-colors";

const VIOLIN_KEYSWITCH = 24;
const VIOLIN_PITCH = 72;
const CELLO_KEYSWITCH = 36;
const CELLO_PITCH = 48;
/** Above the last key of a piano. */
const PICCOLO_PITCH = 110;

/** Every note lasts the whole work, ten seconds. */
function createHeldNotes(trackName: string, pitches: number[]) {
  return [
    createTrackName(trackName),
    ...pitches.map((pitch) => createNoteOn(0, pitch)),
    ...pitches.map((pitch, index) => createNoteOff(index === 0 ? 9600 : 0, pitch)),
  ];
}

const TRIO_BYTES = createMidiFileBytes([
  createHeldNotes("Violins", [VIOLIN_KEYSWITCH, VIOLIN_PITCH]),
  createHeldNotes("Cellos", [CELLO_KEYSWITCH, CELLO_PITCH]),
  createHeldNotes("Piccolo", [PICCOLO_PITCH]),
]);

function getLowestNoteInput(page: Page, ownerName: string) {
  return page.getByRole("textbox", { name: `Lowest note of ${ownerName}` });
}

function getHighestNoteInput(page: Page, ownerName: string) {
  return page.getByRole("textbox", { name: `Highest note of ${ownerName}` });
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

test("warns about the notes outside the keyboard, and fits it to them", async ({ page }) => {
  const lowestInput = getLowestNoteInput(page, "the keyboard");
  const highestInput = getHighestNoteInput(page, "the keyboard");
  const fitButton = page.getByRole("button", { name: "Fit to notes" });
  await page.getByLabel("Color of Piccolo").fill("#ff0000");
  await expect(lowestInput).toHaveValue("A-1");
  await expect(highestInput).toHaveValue("C7");
  await expect(page.getByText("1 note is outside the keyboard range")).toBeVisible();

  await fitButton.click();

  await expect(lowestInput).toHaveValue("C0");
  await expect(highestInput).toHaveValue("B7");
  await expect(page.getByText("outside the keyboard range")).toBeHidden();
  await expect(fitButton).toBeDisabled();
  await expectNoteColorInPreview(page, PICCOLO_PITCH, [255, 0, 0], {
    lowestPitch: 24,
    highestPitch: 119,
  });

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(lowestInput).toHaveValue("A-1");
  await expect(highestInput).toHaveValue("C7");
});

test("shows the part of the keyboard that is written", async ({ page }) => {
  const lowestInput = getLowestNoteInput(page, "the keyboard");
  const highestInput = getHighestNoteInput(page, "the keyboard");
  await page.getByLabel("Color of Cellos").fill("#ff0000");

  await lowestInput.fill("c2");
  await lowestInput.press("Enter");

  await expect(lowestInput).toHaveValue("C2");
  await expect(page.getByText("3 notes are outside the keyboard range")).toBeVisible();
  await expectNoteColorInPreview(page, CELLO_PITCH, [255, 0, 0], {
    lowestPitch: 48,
    highestPitch: 108,
  });

  for (const ignoredText of ["violin", "G#8", ""]) {
    await lowestInput.fill(ignoredText);
    await lowestInput.press("Enter");
    await expect(lowestInput).toHaveValue("C2");
  }
  await lowestInput.fill("D2");
  await lowestInput.press("Escape");
  await expect(lowestInput).toHaveValue("C2");

  // The other end follows, and keeps the focus that Tab gives it.
  await lowestInput.fill("C8");
  await lowestInput.press("Tab");
  await expect(highestInput).toHaveValue("C8");
  await expect(highestInput).toBeFocused();
});

test("doesn't count the notes of hidden tracks", async ({ page }) => {
  await expect(page.getByText("1 note is outside the keyboard range")).toBeVisible();

  await page.getByRole("button", { name: "Hide Piccolo" }).click();
  await expect(page.getByText("outside the keyboard range")).toBeHidden();
  for (const trackName of ["Violins", "Cellos"]) {
    await page.getByRole("button", { name: `Hide ${trackName}` }).click();
  }

  await expect(page.getByRole("button", { name: "Fit to notes" })).toBeDisabled();
});
```

El campo no usa el truco de `NameInput`, que se vuelve a crear cuando cambia su valor. Aquí un extremo puede mover al otro justo cuando Tab lo enfoca, y recrearlo haría perder el foco. Por eso guarda aparte solo el texto que se está escribiendo.

Al entrar, el campo selecciona su texto. Sin eso, un clic deja el cursor en medio: sobre «C0», escribir `g2` daría `Cg20`, que no es una nota y se descarta. Las pruebas con `fill` no lo notan, porque reemplaza el texto completo.

El botón va antes del aviso a propósito: si el aviso apareciera delante, el botón se movería bajo el puntero.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores; todas las pruebas pasan.
2. `auto (command)` — `npm run test:e2e` → todos pasan, incluidos los tres de `note-ranges.spec.ts`. «exports the whole work, and it looks like the preview» confirma que la barra nueva no altera la comparación.
3. `manual (happy path)` — ajustar el teclado a una obra.
   - **Steps:** 1. Abre http://localhost:5173 e importa un MIDI. You should see: bajo el botón **Play**, «Keyboard A-1 to C7». 2. Escribe `C2` en el primer campo y pulsa Enter. You should see: las notas más anchas, y cuántas quedaron fuera. 3. Pulsa **Fit to notes**. You should see: el aviso desaparece y el rango va de un Do a un Si. 4. Pulsa **Undo** dos veces. You should see: «A-1 to C7».
   - **Leaves:** un proyecto en el navegador; se elimina desde **Projects**.

**Suggested commit name:** `feat: choose which part of the keyboard is shown`

---

### Step 6b — Volver a las 88 teclas

Agregado el 2027-01-01, al probar el paso 6. «Fit to notes» lleva el teclado a la obra, pero para volver al piano había que escribir «A-1» y «C7».

**What we'll implement:**
- El botón «88 keys», entre «Fit to notes» y el aviso. Para un lector de pantalla se llama «Show the 88 keys of a piano».
- `PIANO_RANGE` se exporta, para que el botón use el mismo rango con que parte un proyecto.
- Un recorrido de navegador.

**Modified** `src/project-settings/create-default-project-settings.ts`
```diff
@@
 import type { MusicalWork } from "../midi/musical-work";
 import type { PitchRange, ProjectSettings } from "./project-settings";
 
-/** The 88 keys of a piano. */
-const PIANO_RANGE: PitchRange = { lowestPitch: 21, highestPitch: 108 };
+/** The 88 keys of a piano. The project screen also offers to come back to them. */
+export const PIANO_RANGE: PitchRange = { lowestPitch: 21, highestPitch: 108 };
 
 /** The caller chooses the colors, so that the settings don't depend on how the video looks. */
 export function createDefaultProjectSettings(
```

**Modified** `src/pages/workspace/KeyboardRangeControls.tsx`
```diff
@@
 
 import { useMemo } from "react";
 import type { MusicalWork } from "../../midi/musical-work";
+import { PIANO_RANGE } from "../../project-settings/create-default-project-settings";
 import {
   changeKeyboardRange,
   countNotesOutsideKeyboard,
@@
 import type { ProjectSettingsEditor } from "../../project-settings/project-settings-editor";
 import { PitchRangeInputs } from "../../shared/PitchRangeInputs";
 
+const BUTTON_CLASSES =
+  "shrink-0 cursor-pointer rounded border border-outline px-2 py-0.5 disabled:cursor-not-allowed disabled:opacity-50";
+
 interface KeyboardRangeControlsProps {
   work: MusicalWork;
   settings: ProjectSettings;
@@
     [work, settings],
   );
   const fittedRange = useMemo(() => fitKeyboardRange(work, settings), [work, settings]);
-  const canFit =
-    fittedRange !== null &&
-    (fittedRange.lowestPitch !== lowestPitch || fittedRange.highestPitch !== highestPitch);
+
+  function isCurrentRange(range: PitchRange): boolean {
+    return range.lowestPitch === lowestPitch && range.highestPitch === highestPitch;
+  }
 
   function changeRange(change: Partial<PitchRange>) {
     editor.apply((currentSettings) => changeKeyboardRange(currentSettings, change));
@@
       />
       <button
         type="button"
-        className="shrink-0 cursor-pointer rounded border border-outline px-2 py-0.5 disabled:cursor-not-allowed disabled:opacity-50"
-        disabled={!canFit}
+        className={BUTTON_CLASSES}
+        disabled={fittedRange === null || isCurrentRange(fittedRange)}
         onClick={() => changeRange(fittedRange ?? {})}
       >
         Fit to notes
       </button>
+      <button
+        type="button"
+        aria-label="Show the 88 keys of a piano"
+        className={BUTTON_CLASSES}
+        disabled={isCurrentRange(PIANO_RANGE)}
+        onClick={() => changeRange(PIANO_RANGE)}
+      >
+        88 keys
+      </button>
       {/* Always present, so that screen readers announce the warning when it appears. */}
       <p role="status" className="min-w-0 truncate text-warning-content">
         {noteCountOutside > 0 && describeNotesOutside(noteCountOutside)}
```

**Modified** `e2e/note-ranges.spec.ts`
```diff
@@
   await expect(highestInput).toHaveValue("C7");
 });
 
+test("brings back the 88 keys of a piano in one step", async ({ page }) => {
+  const lowestInput = getLowestNoteInput(page, "the keyboard");
+  const highestInput = getHighestNoteInput(page, "the keyboard");
+  const pianoButton = page.getByRole("button", { name: "Show the 88 keys of a piano" });
+  await page.getByLabel("Color of Cellos").fill("#ff0000");
+  await expect(pianoButton).toBeDisabled();
+  await page.getByRole("button", { name: "Fit to notes" }).click();
+  await expect(lowestInput).toHaveValue("C0");
+
+  await pianoButton.click();
+
+  await expect(lowestInput).toHaveValue("A-1");
+  await expect(highestInput).toHaveValue("C7");
+  await expect(page.getByText("1 note is outside the keyboard range")).toBeVisible();
+  await expect(pianoButton).toBeDisabled();
+  await expectNoteColorInPreview(page, CELLO_PITCH, [255, 0, 0]);
+
+  await page.getByRole("button", { name: "Undo" }).click();
+  await expect(lowestInput).toHaveValue("C0");
+  await expect(highestInput).toHaveValue("B7");
+});
+
 test("shows the part of the keyboard that is written", async ({ page }) => {
   const lowestInput = getLowestNoteInput(page, "the keyboard");
   const highestInput = getHighestNoteInput(page, "the keyboard");
```

El texto visible es corto a propósito: a 900 px de ancho, uno más largo no dejaría leer el número de notas del aviso.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores; todas las pruebas pasan.
2. `auto (command)` — `npm run test:e2e` → todos pasan, incluido «brings back the 88 keys of a piano in one step».
3. `manual (happy path)` — volver al piano completo.
   - **Steps:** 1. Abre http://localhost:5173 e importa un MIDI. You should see: «88 keys» desactivado. 2. Pulsa **Fit to notes**. You should see: «88 keys» se activa. 3. Pulsa **88 keys**. You should see: «A-1 to C7», y el botón desactivado otra vez. 4. Pulsa **Undo**. You should see: el rango ajustado.
   - **Leaves:** un proyecto en el navegador; se elimina desde **Projects**.

**Suggested commit name:** `feat: bring back the 88 keys with one click`

---

### Step 7 — Mostrar el rango de cada pista en el panel

Es lo que quita los keyswitches. Los campos muestran las notas extremas de la pista, así que unos violines que empiezan en «C0» se delatan solos.

**What we'll implement:**
- Una línea «Notes» en `TrackRow`, con los dos campos.
- Cuando la pista tiene límites, otra línea con las notas que deja fuera y «Show all notes».
- `TrackPanel` entrega las notas de la pista y decide cuándo aparece esa segunda línea.
- Recorridos de navegador.

**Modified** `src/track-panel/TrackRow.tsx`
```diff
@@
 import { memo } from "react";
+import type { MusicalTrack } from "../midi/musical-work";
 import { computeTrackStyle } from "../project-settings/compute-track-styles";
+import {
+  changeValidRanges,
+  computeShownRange,
+  countNotesOutsideValidRange,
+} from "../project-settings/note-ranges";
 import {
   changeTrack,
+  type PitchLimits,
   showOnlyTrack,
   type TrackGroup,
   type TrackSettings,
 } from "../project-settings/project-settings";
 import type { ProjectSettingsEditor } from "../project-settings/project-settings-editor";
+import { blockRepeatedClick } from "../shared/block-repeated-click";
 import { isRepeatedClick } from "../shared/is-repeated-click";
 import { NameInput } from "../shared/NameInput";
+import { PitchRangeInputs } from "../shared/PitchRangeInputs";
 import { ColorInput } from "./ColorInput";
@@
   trackIndex: number;
   track: TrackSettings;
+  /** The track as the MIDI file has it. */
+  originalTrack: MusicalTrack;
   /** Null when the track is in no group. */
   group: TrackGroup | null;
   defaultName: string;
   isOriginalNameShown: boolean;
+  /** Whether to tell how many notes the valid range leaves out. */
+  isLeftOutCountShown: boolean;
   isSelected: boolean;
@@
   trackIndex,
   track,
+  originalTrack,
   group,
   defaultName,
   isOriginalNameShown,
+  isLeftOutCountShown,
   isSelected,
   onSelectionChange,
 }: TrackRowProps) {
-  const { visibleName, isHidden } = track;
+  const { visibleName, isHidden, validRange } = track;
   const style = computeTrackStyle(track, group);
+  const shownRange = computeShownRange(originalTrack, validRange);
   const hasOwnColor = group !== null && track.color !== null;
@@
   function finishChange() {
     editor.finishContinuousChange();
   }
 
+  function changeValidRange(change: Partial<PitchLimits>) {
+    editor.apply((settings) => changeValidRanges(settings, [trackIndex], change));
+  }
+
   return (
@@
         <p className="truncate text-content-muted text-sm">{`Originally ${defaultName}`}</p>
       )}
+      <div className="flex items-center gap-2 text-sm">
+        <p className="text-content-muted">Notes</p>
+        <PitchRangeInputs
+          ownerName={visibleName}
+          lowestPitch={shownRange.lowestPitch}
+          highestPitch={shownRange.highestPitch}
+          isLowestAutomatic={validRange.lowestPitch === null}
+          isHighestAutomatic={validRange.highestPitch === null}
+          onLowestPitchChange={(newPitch) => changeValidRange({ lowestPitch: newPitch })}
+          onHighestPitchChange={(newPitch) => changeValidRange({ highestPitch: newPitch })}
+        />
+      </div>
+      {isLeftOutCountShown && (
+        <div className="flex gap-4 text-sm">
+          <p className="text-content-muted">
+            {describeLeftOutNotes(countNotesOutsideValidRange(originalTrack, validRange))}
+          </p>
+          <button
+            type="button"
+            aria-label={`Show all notes of ${visibleName}`}
+            className={RESTORE_BUTTON_CLASSES}
+            onClick={(event) => {
+              // This line disappears, and the next track would get the second click.
+              blockRepeatedClick(event);
+              changeValidRange({ lowestPitch: null, highestPitch: null });
+            }}
+          >
+            Show all notes
+          </button>
+        </div>
+      )}
       <OpacitySlider
@@
     </li>
   );
 });
+
+function describeLeftOutNotes(noteCount: number): string {
+  return noteCount === 1 ? "1 note left out" : `${noteCount} notes left out`;
+}
```

**Modified** `src/track-panel/TrackPanel.tsx`
```diff
@@
-  // A click elsewhere also confirms the name being written. These names decide which rows
-  // are shown and their height, so they wait for the click to reach its button.
-  const { trackNames, groupNames } = useValueHeldWhilePressing({
+  // A click elsewhere also confirms the name or the note being written. These values decide
+  // which rows are shown and their height, so they wait for the click to reach its button.
+  const { trackNames, groupNames, haveValidRangeLimits } = useValueHeldWhilePressing({
     trackNames: tracks.map((track, trackIndex) => ({
@@
     groupNames: groups.map(({ id, visibleName }) => ({ id, visibleName })),
+    haveValidRangeLimits: tracks.map(
+      ({ validRange }) => validRange.lowestPitch !== null || validRange.highestPitch !== null,
+    ),
   });
@@
                       trackIndex={trackIndex}
                       track={tracks[trackIndex]}
+                      originalTrack={work.tracks[trackIndex]}
                       group={group}
@@
                         trackNames[trackIndex].visibleName !== trackNames[trackIndex].defaultName
                       }
+                      isLeftOutCountShown={haveValidRangeLimits[trackIndex]}
                       isSelected={selectedTrackIndexes.has(trackIndex)}
```

**Modified** `e2e/note-ranges.spec.ts`
```diff
@@
-import { expectNoteColorInPreview } from "../test-support/note-colors";
+import { BACKGROUND_COLOR, expectNoteColorInPreview } from "../test-support/note-colors";
@@
   await expect(page.getByRole("button", { name: "Fit to notes" })).toBeDisabled();
 });
+
+test("hides the keyswitches of one track, and brings them back", async ({ page }) => {
+  const lowestInput = getLowestNoteInput(page, "Violins");
+  const highestInput = getHighestNoteInput(page, "Violins");
+  const showAllNotesButton = page.getByRole("button", { name: "Show all notes of Violins" });
+  await page.getByLabel("Color of Violins").fill("#ff0000");
+  await page.getByLabel("Color of Cellos").fill("#0000ff");
+  await expect(lowestInput).toHaveValue("C0");
+  await expect(highestInput).toHaveValue("C4");
+  await expectNoteColorInPreview(page, VIOLIN_KEYSWITCH, [255, 0, 0]);
+  await expect(showAllNotesButton).toBeHidden();
+
+  await lowestInput.fill("g2");
+  await lowestInput.press("Enter");
+
+  await expect(lowestInput).toHaveValue("G2");
+  await expect(highestInput).toHaveValue("C4");
+  await expect(page.getByText("1 note left out")).toBeVisible();
+  await expectNoteColorInPreview(page, VIOLIN_KEYSWITCH, BACKGROUND_COLOR);
+  await expectNoteColorInPreview(page, VIOLIN_PITCH, [255, 0, 0]);
+  await expectNoteColorInPreview(page, CELLO_KEYSWITCH, [0, 0, 255]);
+
+  // Leaving the field empty removes only its limit.
+  await lowestInput.fill("");
+  await lowestInput.press("Enter");
+  await expect(lowestInput).toHaveValue("C0");
+  await expect(showAllNotesButton).toBeHidden();
+
+  await page.getByRole("button", { name: "Undo" }).click();
+  await expect(lowestInput).toHaveValue("G2");
+  await showAllNotesButton.dblclick();
+  await expect(lowestInput).toHaveValue("C0");
+  await expectNoteColorInPreview(page, VIOLIN_KEYSWITCH, [255, 0, 0]);
+  await page.getByRole("button", { name: "Undo" }).click();
+  await expect(lowestInput).toHaveValue("G2");
+});
+
+test("responds to a click that also confirms a note", async ({ page }) => {
+  // Confirming adds a line to the first row, which moves the second one.
+  await getLowestNoteInput(page, "Violins").fill("G2");
+  await page.getByRole("button", { name: "Hide Cellos" }).click();
+
+  await expect(page.getByText("1 note left out")).toBeVisible();
+  await expect(page.getByRole("button", { name: "Show Cellos" })).toBeVisible();
+});
+
+test("fits the keyboard without the keyswitches", async ({ page }) => {
+  await getLowestNoteInput(page, "Violins").fill("G2");
+  await getLowestNoteInput(page, "Cellos").fill("C2");
+  await page.getByRole("button", { name: "Fit to notes" }).click();
+
+  await expect(getLowestNoteInput(page, "the keyboard")).toHaveValue("C2");
+  await expect(getHighestNoteInput(page, "the keyboard")).toHaveValue("B7");
+  await expect(page.getByText("outside the keyboard range")).toBeHidden();
+});
```

`useValueHeldWhilePressing` merece una explicación. Pulsar un botón tiene dos mitades, bajar y soltar, y el navegador solo cuenta un clic si ambas caen en el mismo elemento. Al bajar, el campo pierde el foco y confirma la nota, la fila crece y el botón se mueve. Retener ese dato hasta soltar lo evita. Se retiene en el panel, no en cada fila: con 100 pistas serían 100 escuchas del ratón.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores; todas las pruebas pasan.
2. `auto (command)` — `npm run test:e2e` → todos pasan, incluidos los siete de `note-ranges.spec.ts`. Los de `track-groups` y `track-settings` confirman que las filas más altas no rompen nada.
3. `auto (browser)` — la fila más cargada cabe en el panel, a 1280×720 y a 900×600.
   - **Needs:** un MIDI construido con `test-support/midi-file-builder.ts`, con una pista llamada «First violins, long articulations».
   - **Consequences:** crea un proyecto en IndexedDB, en el perfil temporal de Playwright.
   - **Undo:** not needed.
   - **Steps:** 1. Importa el MIDI, marca la pista y elige **Move to…** → **New group**. Expected: la pista queda dentro del grupo. 2. Cambia su color, su opacidad y su nota más grave. Expected: la fila muestra «notes left out», «Use group color» y «Use group opacity», y la lista no tiene desplazamiento horizontal.
   - **Look yourself at:** si la fila se lee bien con sus líneas nuevas, y si se distingue un extremo sin fijar.
4. `manual (happy path)` — quitar los keyswitches de una pista.
   - **Steps:** 1. Abre http://localhost:5173 e importa un MIDI con keyswitches. You should see: en cada pista, «Notes» con su nota más grave y más aguda. 2. En una cuya nota más grave sea sospechosa, escribe la nota real más grave de ese instrumento y pulsa Enter. You should see: los keyswitches desaparecen solo de esa pista, y la fila dice cuántos eran. 3. Pulsa **Show all notes**. You should see: vuelven. 4. Pulsa **Undo**. You should see: desaparecen otra vez.
   - **Leaves:** un proyecto en el navegador; se elimina desde **Projects**.

**Suggested commit name:** `feat: leave the keyswitches of a track out of the video`

---

### Step 8 — Dar un rango a las pistas marcadas

Una plantilla orquestal puede tener los mismos keyswitches en decenas de pistas. Con la selección que ya existe, se quitan en un solo cambio.

**What we'll implement:**
- `NoteRangePopover`: el botón «Notes…» abre dos campos con los límites que comparten las pistas marcadas, con «Apply» y «Show all notes».
- `findSharedLimits`: los límites comunes a varias pistas. Omite el extremo en que difieren.
- Un texto para los campos vacíos en `PitchRangeInputs`, que aquí dice «Mixed».
- El botón en `TrackSelectionToolbar`, entre «Move to…» y «Clear».
- `TrackPanel` aplica el cambio a la selección en un solo paso de deshacer.
- Recorridos de navegador.

**Modified** `src/project-settings/note-ranges.ts`
```diff
@@
   };
 }
 
+/** The limits that all these tracks have. An end where they differ is left out. */
+export function findSharedLimits(
+  settings: ProjectSettings,
+  trackIndexes: readonly number[],
+): Partial<PitchLimits> {
+  const [firstRange, ...otherRanges] = trackIndexes.map(
+    (trackIndex) => settings.tracks[trackIndex].validRange,
+  );
+  if (!firstRange) {
+    return {};
+  }
+  const { lowestPitch, highestPitch } = firstRange;
+  return {
+    ...(otherRanges.every((range) => range.lowestPitch === lowestPitch) && { lowestPitch }),
+    ...(otherRanges.every((range) => range.highestPitch === highestPitch) && { highestPitch }),
+  };
+}
+
 export function changeKeyboardRange(
   settings: ProjectSettings,
   change: Partial<PitchRange>,
```

**Modified** `src/project-settings/note-ranges.test.ts`
```diff
@@
   computeShownRange,
   countNotesOutsideKeyboard,
   countNotesOutsideValidRange,
+  findSharedLimits,
   fitKeyboardRange,
 } from "./note-ranges";
 import { changeTrack } from "./project-settings";
@@
   expect(changedSettings.tracks[1].validRange).toEqual({ lowestPitch: 48, highestPitch: null });
 });
 
+it("finds the limits that several tracks share, and leaves out the end where they differ", () => {
+  const limitedSettings = changeValidRanges(settings, [0, 1], { lowestPitch: 48 });
+  const mixedSettings = changeValidRanges(limitedSettings, [1], { highestPitch: 60 });
+
+  expect(findSharedLimits(limitedSettings, [0, 1])).toEqual({
+    lowestPitch: 48,
+    highestPitch: null,
+  });
+  expect(findSharedLimits(mixedSettings, [0, 1])).toEqual({ lowestPitch: 48 });
+  expect(findSharedLimits(mixedSettings, [0, 1, 2])).toEqual({});
+});
+
 it("keeps the valid range of a track that enters and leaves a group", () => {
   const limitedSettings = changeValidRanges(settings, [0], { lowestPitch: 48 });
 
```

**Modified** `src/shared/PitchRangeInputs.tsx`
```diff
@@
   /** Whether nobody chose that end, so it looks softer. */
   isLowestAutomatic?: boolean;
   isHighestAutomatic?: boolean;
+  /** What an empty field says. */
+  lowestPlaceholder?: string;
+  highestPlaceholder?: string;
   /** Gets null when the field was left empty. */
   onLowestPitchChange: (newPitch: number | null) => void;
   onHighestPitchChange: (newPitch: number | null) => void;
@@
   highestPitch,
   isLowestAutomatic = false,
   isHighestAutomatic = false,
+  lowestPlaceholder,
+  highestPlaceholder,
   onLowestPitchChange,
   onHighestPitchChange,
 }: PitchRangeInputsProps) {
@@
         label={`Lowest note of ${ownerName}`}
         pitch={lowestPitch}
         isAutomatic={isLowestAutomatic}
+        placeholder={lowestPlaceholder}
         onPitchChange={onLowestPitchChange}
       />
       <span className="text-content-muted">to</span>
@@
         label={`Highest note of ${ownerName}`}
         pitch={highestPitch}
         isAutomatic={isHighestAutomatic}
+        placeholder={highestPlaceholder}
         onPitchChange={onHighestPitchChange}
       />
     </div>
@@
   label: string;
   pitch: number | null;
   isAutomatic: boolean;
+  placeholder?: string;
   onPitchChange: (newPitch: number | null) => void;
 }
 
 /** Changes the pitch when the field loses the focus, so that a whole name is one change. */
-function PitchInput({ label, pitch, isAutomatic, onPitchChange }: PitchInputProps) {
+function PitchInput({ label, pitch, isAutomatic, placeholder, onPitchChange }: PitchInputProps) {
   /** Null unless the user is writing. */
   const [writtenText, setWrittenText] = useState<string | null>(null);
   const noteName = pitch === null ? "" : formatNoteName(pitch);
@@
       type="text"
       aria-label={label}
       value={writtenText ?? noteName}
+      placeholder={placeholder}
       spellCheck={false}
-      className={`w-14 rounded border border-outline bg-surface px-1.5 py-0.5 text-center ${isAutomatic ? "text-content-muted" : ""}`}
+      className={`w-14 rounded border border-outline bg-surface px-1.5 py-0.5 text-center placeholder:text-content-muted ${isAutomatic ? "text-content-muted" : ""}`}
       // A click would leave the cursor inside the old name, and mix it with the new one.
       onFocus={(event) => event.currentTarget.select()}
       onChange={(event) => setWrittenText(event.target.value)}
```

**New** `src/track-panel/NoteRangePopover.tsx`
```tsx
/** The small window that gives the selected tracks of the track panel the same range of notes. */

import { Popover } from "radix-ui";
import { type MouseEvent, useState } from "react";
import { changePitchLimits } from "../project-settings/note-ranges";
import type { PitchLimits } from "../project-settings/project-settings";
import { blockRepeatedClick } from "../shared/block-repeated-click";
import { PitchRangeInputs } from "../shared/PitchRangeInputs";

const BUTTON_CLASSES = "shrink-0 cursor-pointer rounded border border-outline px-2 py-0.5 text-sm";

interface NoteRangePopoverProps {
  /** What the selected tracks have in common. An end where they differ is missing. */
  sharedLimits: Partial<PitchLimits>;
  /** An end that the change doesn't mention stays as it is in each track. */
  onValidRangeChange: (change: Partial<PitchLimits>) => void;
}

export function NoteRangePopover({ sharedLimits, onValidRangeChange }: NoteRangePopoverProps) {
  return (
    <Popover.Root>
      <Popover.Trigger className={BUTTON_CLASSES}>Notes…</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label="Notes of the selected tracks"
          align="end"
          sideOffset={4}
          className="flex w-64 flex-col gap-3 rounded border border-outline bg-surface-raised p-3 text-content text-sm"
        >
          <NoteRangeFields sharedLimits={sharedLimits} onValidRangeChange={onValidRangeChange} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** Apart from the window, so that the fields start again each time it opens. */
function NoteRangeFields({ sharedLimits, onValidRangeChange }: NoteRangePopoverProps) {
  /** Here null means that the field is empty: there is no limit, or the tracks differ. */
  const [initialRange] = useState<PitchLimits>({
    lowestPitch: sharedLimits.lowestPitch ?? null,
    highestPitch: sharedLimits.highestPitch ?? null,
  });
  const [writtenRange, setWrittenRange] = useState(initialRange);

  function changeWrittenRange(change: Partial<PitchLimits>) {
    setWrittenRange((currentRange) => changePitchLimits(currentRange, change));
  }

  function applyWrittenRange(event: MouseEvent) {
    // The window closes with the first click, and would leave the second one to the tracks.
    blockRepeatedClick(event);
    const { lowestPitch, highestPitch } = writtenRange;
    // Only what was changed, so that the tracks that differ keep their own limits.
    onValidRangeChange({
      ...(lowestPitch !== initialRange.lowestPitch && { lowestPitch }),
      ...(highestPitch !== initialRange.highestPitch && { highestPitch }),
    });
  }

  function removeLimits(event: MouseEvent) {
    blockRepeatedClick(event);
    onValidRangeChange({ lowestPitch: null, highestPitch: null });
  }

  return (
    <>
      <PitchRangeInputs
        ownerName="the selected tracks"
        lowestPitch={writtenRange.lowestPitch}
        highestPitch={writtenRange.highestPitch}
        lowestPlaceholder={sharedLimits.lowestPitch === undefined ? "Mixed" : undefined}
        highestPlaceholder={sharedLimits.highestPitch === undefined ? "Mixed" : undefined}
        onLowestPitchChange={(newPitch) => changeWrittenRange({ lowestPitch: newPitch })}
        onHighestPitchChange={(newPitch) => changeWrittenRange({ highestPitch: newPitch })}
      />
      <p className="text-content-muted">
        Notes outside this range are not shown. Only the fields you change are applied.
      </p>
      <div className="flex justify-between">
        <Popover.Close className={BUTTON_CLASSES} onClick={removeLimits}>
          Show all notes
        </Popover.Close>
        <Popover.Close className={BUTTON_CLASSES} onClick={applyWrittenRange}>
          Apply
        </Popover.Close>
      </div>
    </>
  );
}
```

**Modified** `src/track-panel/TrackSelectionToolbar.tsx`
```diff
@@
 /** The bar above the tracks. It selects them, and offers what can be done with the selection. */
 
 import { type MouseEvent, useRef } from "react";
-import type { TrackGroup } from "../project-settings/project-settings";
+import type { PitchLimits, TrackGroup } from "../project-settings/project-settings";
 import { isRepeatedClick } from "../shared/is-repeated-click";
 import { MoveTracksMenu } from "./MoveTracksMenu";
+import { NoteRangePopover } from "./NoteRangePopover";
 import { SelectionCheckbox } from "./SelectionCheckbox";
 
 const BUTTON_CLASSES = "shrink-0 cursor-pointer rounded border border-outline px-2 py-0.5 text-sm";
@@
   onGroupCreate: () => void;
   /** Null takes the selected tracks out of their groups. */
   onMove: (groupId: number | null) => void;
+  /** The range that the selected tracks share. An end where they differ is missing. */
+  sharedLimits: Partial<PitchLimits>;
+  /** Changes the range of the selected tracks, which stay selected. */
+  onValidRangeChange: (change: Partial<PitchLimits>) => void;
 }
 
 export function TrackSelectionToolbar({
@@
   onSelectionClear,
   onGroupCreate,
   onMove,
+  sharedLimits,
+  onValidRangeChange,
 }: TrackSelectionToolbarProps) {
   const selectAllRef = useRef<HTMLInputElement>(null);
   const selectedFoundCount = foundTrackIndexes.filter((trackIndex) =>
@@
       {selectedTrackIndexes.size > 0 ? (
         <>
           <MoveTracksMenu groups={groups} onMoveToNewGroup={onGroupCreate} onMove={handleMove} />
+          <NoteRangePopover sharedLimits={sharedLimits} onValidRangeChange={onValidRangeChange} />
           <button type="button" className={BUTTON_CLASSES} onClick={onSelectionClear}>
             Clear
           </button>
```

**Modified** `src/track-panel/TrackPanel.tsx`
```diff
@@
 import type { MusicalWork } from "../midi/musical-work";
 import { findTrackGroup } from "../project-settings/compute-track-styles";
 import { getDefaultTrackName } from "../project-settings/create-default-project-settings";
-import { showAllTracks } from "../project-settings/project-settings";
+import { changeValidRanges, findSharedLimits } from "../project-settings/note-ranges";
+import { type PitchLimits, showAllTracks } from "../project-settings/project-settings";
 import type { ProjectSettingsEditor } from "../project-settings/project-settings-editor";
 import { createGroup, getNextGroupId, moveTracksToGroup } from "../project-settings/track-groups";
 import { useProjectSettings } from "../project-settings/use-project-settings";
@@
     clearSelection();
   }
 
+  function changeSelectedValidRanges(change: Partial<PitchLimits>) {
+    editor.apply((currentSettings) =>
+      changeValidRanges(currentSettings, [...selectedTrackIndexes], change),
+    );
+  }
+
   return (
     <aside
       aria-label="Tracks"
@@
         onSelectionClear={clearSelection}
         onGroupCreate={addGroup}
         onMove={moveSelectedTracks}
+        sharedLimits={findSharedLimits(settings, [...selectedTrackIndexes])}
+        onValidRangeChange={changeSelectedValidRanges}
       />
       {sections.length === 0 && <p className="px-3 pb-3 text-content-muted">No tracks match.</p>}
       <div className="min-h-0 flex-1 overflow-y-auto">
```

**Modified** `e2e/note-ranges.spec.ts`
```diff
@@
   await expect(getHighestNoteInput(page, "the keyboard")).toHaveValue("B7");
   await expect(page.getByText("outside the keyboard range")).toBeHidden();
 });
+
+test("gives the selected tracks the same range in one step", async ({ page }) => {
+  const undoButton = page.getByRole("button", { name: "Undo" });
+  const violinsCheckbox = page.getByRole("checkbox", { name: "Select Violins" });
+  await violinsCheckbox.check();
+  await page.getByRole("checkbox", { name: "Select Cellos" }).check();
+  await page.getByRole("button", { name: "Notes…" }).click();
+  await expect(getLowestNoteInput(page, "the selected tracks")).toBeFocused();
+  await page.keyboard.type("c2");
+
+  await page.getByRole("button", { name: "Apply" }).dblclick();
+
+  await expect(getLowestNoteInput(page, "the selected tracks")).toBeHidden();
+  await expect(getLowestNoteInput(page, "Violins")).toHaveValue("C2");
+  await expect(getLowestNoteInput(page, "Cellos")).toHaveValue("C2");
+  // The empty field left the highest notes alone.
+  await expect(getHighestNoteInput(page, "Violins")).toHaveValue("C4");
+  await expect(getLowestNoteInput(page, "Piccolo")).toHaveValue("D7");
+  await expect(page.getByText("1 note left out")).toHaveCount(2);
+  await expect(violinsCheckbox).toBeChecked();
+
+  await undoButton.click();
+  await expect(getLowestNoteInput(page, "Violins")).toHaveValue("C0");
+  await expect(getLowestNoteInput(page, "Cellos")).toHaveValue("C1");
+  await expect(undoButton).toBeDisabled();
+
+  await page.getByRole("button", { name: "Redo" }).click();
+  await expect(page.getByText("1 note left out")).toHaveCount(2);
+  await page.getByRole("button", { name: "Notes…" }).click();
+  await page.getByRole("button", { name: "Show all notes", exact: true }).click();
+  await expect(page.getByText("1 note left out")).toHaveCount(0);
+});
+
+test("changes nothing when the window of the notes is closed or applied empty", async ({
+  page,
+}) => {
+  await page.getByRole("checkbox", { name: "Select all" }).check();
+  const notesButton = page.getByRole("button", { name: "Notes…" });
+
+  await notesButton.click();
+  await page.keyboard.type("c2");
+  await page.keyboard.press("Escape");
+  await expect(getLowestNoteInput(page, "the selected tracks")).toBeHidden();
+  await expect(notesButton).toBeFocused();
+
+  await notesButton.click();
+  await expect(getLowestNoteInput(page, "the selected tracks")).toHaveValue("");
+  await page.getByRole("button", { name: "Apply" }).click();
+  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
+});
```

También, en `e2e/note-ranges.spec.ts`:
```diff
+test("opens the window of the notes with the limits that the selected tracks share", async ({
+  page,
+}) => {
+  const notesButton = page.getByRole("button", { name: "Notes…" });
+  const applyButton = page.getByRole("button", { name: "Apply" });
+  const lowestOfSelection = getLowestNoteInput(page, "the selected tracks");
+  const highestOfSelection = getHighestNoteInput(page, "the selected tracks");
+  for (const trackName of ["Violins", "Cellos"]) {
+    await page.getByRole("checkbox", { name: `Select ${trackName}` }).check();
+  }
+  await notesButton.click();
+  await lowestOfSelection.fill("C2");
+  await applyButton.click();
+
+  await notesButton.click();
+  await expect(lowestOfSelection).toHaveValue("C2");
+  await expect(highestOfSelection).toHaveValue("");
+
+  // Emptying a field that had a note removes its limit.
+  await lowestOfSelection.fill("");
+  await applyButton.click();
+  await expect(getLowestNoteInput(page, "Violins")).toHaveValue("C0");
+  await expect(getLowestNoteInput(page, "Cellos")).toHaveValue("C1");
+});
+
+test("keeps the limits where the selected tracks differ, unless they are written", async ({
+  page,
+}) => {
+  await getLowestNoteInput(page, "Violins").fill("G2");
+  await getLowestNoteInput(page, "Violins").press("Enter");
+  for (const trackName of ["Violins", "Cellos"]) {
+    await page.getByRole("checkbox", { name: `Select ${trackName}` }).check();
+  }
+
+  await page.getByRole("button", { name: "Notes…" }).click();
+  const lowestOfSelection = getLowestNoteInput(page, "the selected tracks");
+  await expect(lowestOfSelection).toHaveValue("");
+  await expect(lowestOfSelection).toHaveAttribute("placeholder", "Mixed");
+  await getHighestNoteInput(page, "the selected tracks").fill("C3");
+  await page.getByRole("button", { name: "Apply" }).click();
+
+  await expect(getHighestNoteInput(page, "Violins")).toHaveValue("C3");
+  await expect(getHighestNoteInput(page, "Cellos")).toHaveValue("C3");
+  await expect(getLowestNoteInput(page, "Violins")).toHaveValue("G2");
+  await expect(getLowestNoteInput(page, "Cellos")).toHaveValue("C1");
+});
```

Ojo con el significado de `null`, que aquí cambia: en una pista es «sin límite», y en esta ventana, «campo vacío». Un campo vacío puede venir de pistas sin límite o de pistas que difieren. Por eso `applyWrittenRange` compara con los valores del inicio y omite lo que no cambió: pasar un `null` sin más borraría los límites de las pistas que difieren.

«Apply» no se desactiva cuando no hay cambios. La nota recién se confirma al salir del campo, así que el botón se vería desactivado mientras se escribe, aunque ya haya una nota lista para aplicar.

**Known uncertainty.** Escape llega a la vez al campo, que pierde el foco, y a Radix, que cierra la ventana. Leyendo el código, el foco debería volver a «Notes…». La segunda prueba lo comprueba. Si no volviera, se le da el foco en `onCloseAutoFocus`, como hace `MoveTracksMenu` con su propio caso.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores; todas las pruebas pasan.
2. `auto (command)` — `npm run test:e2e` → todos pasan, incluidos los once de `note-ranges.spec.ts`.
3. `auto (browser)` — la barra de selección cabe en una línea con 100 pistas marcadas.
   - **Needs:** `stress-test.mid`, creado con `npm run generate:stress-midi`.
   - **Consequences:** crea un proyecto en IndexedDB, en el perfil temporal de Playwright.
   - **Undo:** not needed.
   - **Steps:** 1. Importa el archivo y marca **Select all**. Expected: «100 selected», «Move to…», «Notes…» y «Clear» quedan a la misma altura. 2. Pulsa **Notes…**. Expected: la ventana cabe entera en la pantalla.
   - **Look yourself at:** si el texto de la ventana explica bien qué hará.
4. `manual (happy path)` — quitar los keyswitches de varias pistas.
   - **Steps:** 1. Abre http://localhost:5173 e importa un MIDI con keyswitches. 2. Marca varias pistas de la misma librería y pulsa **Notes…**. You should see: dos campos, vacíos si las pistas no tienen límites. 3. Escribe en el primero la nota real más grave y pulsa **Apply**. You should see: las pistas marcadas pierden sus keyswitches y siguen marcadas. 4. Pulsa **Notes…** otra vez. You should see: la nota que escribiste. 5. Cierra con Escape y pulsa **Undo** una vez. You should see: los keyswitches vuelven en todas.
   - **Leaves:** un proyecto en el navegador; se elimina desde **Projects**.

**Suggested commit name:** `feat: give the selected tracks the same range of notes`

---

### Step 9 — Comprobar los rangos en el video y en los proyectos guardados

El código ya debería cumplirlo. Pero son las dos promesas que un cambio futuro podría romper sin que nadie lo note: que el video se vea como la preview, y que nada guardado se pierda.

**What we'll implement:**
- Un recorrido que exporta con ambos rangos y lee los colores del video.
- Un recorrido que guarda los rangos y los recupera tras recargar.
- El proyecto «antiguo» de las pruebas pierde también los rangos, y se comprueba que abre con las 88 teclas.

**Modified** `e2e/export-video.spec.ts`
```diff
@@
 /** Reads the first frame of the video, where the note of that pitch sounds. */
-async function readNoteColorInVideo(page: Page, pitch: number): Promise<RgbColor> {
+async function readNoteColorInVideo(
+  page: Page,
+  pitch: number,
+  keyboardRange?: Parameters<typeof locateNoteAtStart>[1],
+): Promise<RgbColor> {
   return page.evaluate(async ({ horizontalFraction, verticalFraction }): Promise<RgbColor> => {
@@
     return [red, green, blue];
-  }, locateNoteAtStart(pitch));
+  }, locateNoteAtStart(pitch, keyboardRange));
 }
@@
   const ownColor = await readNoteColorInVideo(page, 48);
   expect(measureColorDistance(ownColor, [3, 4, 184])).toBeLessThan(allowedDistance);
 });
+
+test("exports only the notes inside the ranges of the preview", async ({ page }) => {
+  await openWork(page, 6);
+  const keyboardRange = { lowestPitch: 48, highestPitch: 83 };
+  await page.getByLabel("Color of Track from 72").fill("#ff0000");
+  await page.getByRole("button", { name: "Fit to notes" }).click();
+  // The first note of this track, 48, is now treated as a keyswitch.
+  const lowestInput = page.getByRole("textbox", { name: "Lowest note of Track from 48" });
+  await lowestInput.fill("C#2");
+  await lowestInput.press("Enter");
+  await expectNoteColorInPreview(page, 72, [255, 0, 0], keyboardRange);
+  await expectNoteColorInPreview(page, 48, BACKGROUND_COLOR, keyboardRange);
+
+  await startExport(page);
+  await expect(page.getByRole("alertdialog", { name: "Video exported" })).toBeVisible({
+    timeout: 150_000,
+  });
+
+  // The same margin as in the tests above.
+  const allowedDistance = 20;
+  const shownColor = await readNoteColorInVideo(page, 72, keyboardRange);
+  expect(measureColorDistance(shownColor, [255, 0, 0])).toBeLessThan(allowedDistance);
+  const leftOutColor = await readNoteColorInVideo(page, 48, keyboardRange);
+  expect(measureColorDistance(leftOutColor, BACKGROUND_COLOR)).toBeLessThan(allowedDistance);
+});
```

**Modified** `e2e/saved-projects.spec.ts`
```diff
@@
     delete project.settings.tracks[0].groupId;
+    delete project.settings.tracks[0].validRange;
     delete project.settings.groups;
+    delete project.settings.keyboardRange;
     await waitFor(store.put(project));
@@
   await expect(page.getByRole("button", { name: "Hide Violins" })).toBeVisible();
+  await expect(page.getByRole("textbox", { name: "Lowest note of Violins" })).toHaveValue("C4");
+  await expect(page.getByRole("textbox", { name: "Lowest note of the keyboard" })).toHaveValue(
+    "A-1",
+  );
+  await expect(page.getByRole("textbox", { name: "Highest note of the keyboard" })).toHaveValue(
+    "C7",
+  );
   await expectNoteColorInPreview(page, 72, [255, 0, 0]);
@@
   await expect(page.getByRole("button", { name: "Use group color for Cellos" })).toBeVisible();
   await expect(page.getByRole("button", { name: "Use group color for Violins" })).toBeHidden();
 });
+
+test("keeps the ranges of notes of a project", async ({ page }) => {
+  await importDuet(page, "ranges");
+  const lowestOfViolins = page.getByRole("textbox", { name: "Lowest note of Violins" });
+  const highestOfKeyboard = page.getByRole("textbox", { name: "Highest note of the keyboard" });
+  await lowestOfViolins.fill("D4");
+  await lowestOfViolins.press("Enter");
+  await highestOfKeyboard.fill("C5");
+  await highestOfKeyboard.press("Enter");
+
+  await goToProjectList(page);
+  await page.reload();
+  await openProject(page, "ranges");
+
+  await expect(lowestOfViolins).toHaveValue("D4");
+  await expect(page.getByText("1 note left out")).toBeVisible();
+  await expect(highestOfKeyboard).toHaveValue("C5");
+});
```

**Verify:**
1. `auto (command)` — `npm run check` → sin errores.
2. `auto (command)` — `npm run test:e2e` → todos pasan, incluidos los dos nuevos.
3. `manual (happy path)` — el video y el proyecto conservan los rangos.
   - **Steps:** 1. Abre http://localhost:5173 en Chrome, importa un MIDI con keyswitches, define el rango de una pista y pulsa **Fit to notes**. 2. Pulsa **Export video** y guarda el archivo. You should see: en el video, las mismas notas y el mismo ancho que en la preview. 3. Recarga la página y abre el proyecto. You should see: los mismos rangos.
   - **Leaves:** un MP4 donde lo hayas guardado, y un proyecto que se elimina desde **Projects**.

**Suggested commit name:** `test: check that note ranges reach the video and the saved project`

---

## Verification

1. `auto (command)` — `npm run check` → sin errores de tipos ni de linter; todas las pruebas pasan.
2. `auto (command)` — `npm run build` → termina con código 0 y crea `dist/`.
3. `auto (command)` — `npm run test:e2e` → todos los recorridos pasan. Cubren cada requisito:
   - El rango de una pista quita sus keyswitches sin afectar a las demás: «hides the keyswitches of one track, and brings them back».
   - El aviso cuenta las notas reales que quedan fuera: «shows the part of the keyboard that is written».
   - El ajuste incluye todas las notas reales: «fits the keyboard without the keyswitches».
   - Las pistas ocultas no cuentan: «doesn't count the notes of hidden tracks».
   - Varias pistas a la vez: «gives the selected tracks the same range in one step».
   - Video, guardado y proyectos antiguos: los recorridos del paso 9.
4. `manual` — fluidez con 100 pistas. No se automatiza porque depende de la tarjeta gráfica y la pantalla del usuario.
   - **Steps:** 1. Sigue «Cómo medir» de `docs/performance.md` con `stress-test.mid`. Expected: al menos el 95 % de los cuadros a tiempo. 2. En pausa, arrastra una opacidad. Expected: el control sigue al puntero sin tirones. 3. Marca todas las pistas y dales un rango con **Notes…**. Expected: el cambio se ve al instante. 4. Anota la medida en `docs/performance.md`.
