# El compositor ajusta el aspecto de cada pista y puede deshacer cualquier cambio

## Context

**Cómo funciona hoy.** Al importar, `src/app/import-midi-file.ts` crea una `MusicalWork`: las pistas con sus notas, tal como vienen en el MIDI. Para dibujarla, `createPianoRollScene`, en `src/video/piano-roll-renderer.ts`, prepara una escena con dos cosas: todas las notas ordenadas por tiempo y un color por pista. Ese color sale solo del tema visual y de la posición de la pista. Luego `renderFrame` dibuja un instante de esa escena. La preview lo llama en cada repintado; la exportación, dentro de un Worker, una vez por cuadro.

**Qué falta.** No hay dónde guardar lo que el usuario elige, así que no puede cambiar nada. Además, los atajos de `src/playback/use-playback-shortcuts.ts` capturan espacio, flechas e Inicio en toda la ventana: en un campo de texto sería imposible escribir un espacio.

**La solución.** Un panel a la derecha muestra todas las pistas. Cada una tiene color, opacidad, nombre visible y un botón para ocultarla. Los ajustes viven en un objeto aparte de la obra, con historial.

**La idea clave: la obra no cambia nunca; los ajustes son otro dato, y la escena sale de ambos.** De ahí se obtiene todo lo pedido. El nombre original se conserva porque nadie lo toca. La preview y el video coinciden porque construyen la misma escena. Y deshacer consiste en volver a un objeto de ajustes anterior.

Source: `docs/roadmaps/2026-12-27-1433-midi-to-video.md`, step 3.

## Agreed decisions

- **Zustand 5.1 con historial de zundo 2.3**, que cubra también los ajustes futuros. (Roadmap)
- **Panel lateral derecho, siempre visible**, con su propio desplazamiento. («Panel lateral derecho»)
- **Los colores automáticos siguen siendo los iniciales.** («Sí, mantenerlos»)
- **Un arrastre completo es un solo paso de deshacer.** El nombre cuenta como un paso al confirmarlo. («El arrastre completo»)
- **Buscar por nombre y mostrar solo una pista** para manejar 100 pistas. («Buscar por nombre», «Mostrar solo una pista»)
- **«Solo una» oculta de verdad las demás**, también en el video, en un solo paso. («Sí, se ocultan de verdad»)
- **El color se elige con el selector del navegador.** («Selector del navegador»)
- **Con el foco en la opacidad, las flechas la cambian** en vez de saltar en la obra. («Cambian la opacidad»)
- **Importar otro MIDI pide confirmar**, solo si algo difiere de los valores iniciales. («Pide confirmar»)
- **Detalles aceptados con el resumen** («Acepto»):
  - Nombre: Enter o salir del campo confirma, Escape cancela y vacío vuelve al del MIDI. Una pista sin nombre parte como «Track 3», según su posición.
  - El nombre original se ve bajo el visible cuando son distintos. El buscador encuentra ambos.
  - Opacidad de 0 a 100 %, de uno en uno; parte en 100 %. A través de una nota transparente se ve la de atrás.
  - Las pistas ocultas siguen en la lista, atenuadas. La duración del video no cambia. Con todas ocultas, el video sale sin notas.
  - Botones para deshacer y rehacer, más Ctrl+Z, Ctrl+Shift+Z y Ctrl+Y (Cmd en Mac). Al escribir en un campo, Ctrl+Z deshace el texto. Buscar no es un paso.
  - Al escribir, espacio, flechas e Inicio son del texto. En la opacidad, espacio sigue reproduciendo.
  - El historial parte de cero con cada obra.
- **Undo y Redo miden lo mismo que los demás botones de la cabecera.** Llevan `py-1.25` en vez de `py-1.5` para compensar su borde; si no, la cabecera crece 2 px al importar y **Import MIDI** se mueve. (2026-12-28, while implementing step 6)
- **La lista no se mueve mientras se presiona el ratón.** Un clic fuera del campo confirma el nombre, y eso puede agregar «Originally …» o sacar la fila de la búsqueda. Esos cambios esperan a que el clic llegue a su botón. (2026-12-29, pre-merge review; cambia el código del paso 5)
- **Soltar una tecla no cierra un arrastre de la opacidad.** Solo lo cierra soltar el ratón, perder el foco u otro cambio. (2026-12-29, pre-merge review; cambia el código del paso 5)
- **El nombre inicial va en una sola línea.** Los saltos de línea del MIDI se cambian por espacios, porque los campos de texto los quitan. (2026-12-29, pre-merge review; cambia el código del paso 1)

## Approach

De adentro hacia afuera. Primero los datos y sus cambios (1) y el historial (2), que se prueban sin navegador. Después el dibujo y la exportación los usan (3): la app se ve igual, pero ya sale todo de los ajustes. Con eso firme se prepara el teclado (4) y se agregan el panel (5), deshacer y rehacer (6) y la confirmación al importar (7). Al final se prueba que el MP4 respeta los ajustes (8).

Dos carpetas nuevas: `src/project-settings/`, con los datos y su historial, y `src/track-panel/`, con la interfaz. El paso 4 del roadmap podrá guardar los ajustes sin tocar el panel, porque son datos simples.

## Out of scope

- Guardar entre sesiones (paso 4), grupos (paso 5), rangos (paso 6), orden de capas y mezcla de colores (paso 12).
- Editar varias pistas a la vez, reordenarlas, un botón para restablecer una pista y ocultar el panel: no se eligieron.
- Actualizar el estado del roadmap: se hace al integrar la rama. Hoy tiene cambios sin confirmar en git; no son parte de este plan y no deben mezclarse en sus commits.

## Risks and open items

- **Risk:** el código se escribió leyendo tipos y fuentes, sin ejecutarlo → cada Verify lo comprueba. Si Biome pide otro formato, `npm run format` lo resuelve.
- **Risk:** zundo 2.3 es de la época de Zustand 5.0. Declara compatibilidad con toda la versión 5 y su código solo usa funciones que siguen en la 5.1.1 → pruebas del paso 2.
- **Risk:** la ventana de color es del sistema y Playwright no la controla → revisión manual del paso 6.
- **Risk:** el panel achica la preview, y la prueba que la compara con el video tiene un umbral medido con el tamaño anterior → paso 5. Si falla por poco, se vuelve a medir y se anota el nuevo valor en el comentario; no se sube a ciegas.
- **Risk:** 100 filas podrían afectar la fluidez → cada fila se vuelve a dibujar solo si cambia su pista, y se mide en la Verification final.

## Files

| File | New / Modified | Step | What changes |
|---|---|---|---|
| `src/video/track-colors.ts` y su prueba | Modified | 1 | Devuelve colores hexadecimales |
| `src/project-settings/project-settings.ts` y su prueba | New | 1 | Los ajustes y sus cambios |
| `src/project-settings/create-default-project-settings.ts` y su prueba | New | 1 | Valores iniciales |
| `package.json` | Modified | 2 | Zustand y zundo |
| `package-lock.json` | Generated | 2 | Lo genera `npm install` |
| `src/project-settings/project-settings-editor.ts` y su prueba | New | 2 | Cambiar, deshacer y rehacer |
| `src/project-settings/use-project-settings.ts` | New | 2 | Lectura desde React |
| `src/video/piano-roll-layout.ts` y su prueba | Modified | 3 | Omite las pistas ocultas |
| `src/video/piano-roll-renderer.ts` | Modified | 3 | Dibuja con los ajustes |
| `src/video/PianoRollPreview.tsx` | Modified | 3 | Recibe los ajustes |
| `src/export/video-export-messages.ts`, `write-video-file.ts`, `use-video-export.ts` | Modified | 3 | Llevan los ajustes al Worker |
| `src/app/import-midi-file.ts` | Modified | 3, 5 | Crea los ajustes; identifica cada importación |
| `src/app/Workspace.tsx` | New en 3, Modified en 5 y 6 | 3, 5, 6 | Preview, controles y panel |
| `src/app/App.tsx` | Modified | 3, 6, 7 | Usa `Workspace`, botones y confirmación |
| `AGENTS.md` | Modified | 3, 5 | Carpetas y convenciones |
| `src/shared/focused-control.ts` | New | 4 | De quién es una tecla |
| `src/playback/use-playback-shortcuts.ts` | Modified | 4 | Respeta el control enfocado |
| `src/track-panel/find-tracks-by-name.ts` y su prueba | New | 5 | Buscador |
| `src/track-panel/TrackPanel.tsx`, `TrackRow.tsx`, `TrackNameInput.tsx`, `TrackColorInput.tsx`, `TrackOpacitySlider.tsx` | New | 5 | Panel |
| `test-support/note-colors.ts` | New | 5 | Lee colores de la preview |
| `e2e/track-settings.spec.ts` | New en 5, Modified en 6 y 7 | 5, 6, 7 | Recorridos |
| `src/project-settings/use-undo-shortcuts.ts`, `UndoRedoButtons.tsx` | New | 6 | Teclado y botones |
| `src/shared/AlertDialogWindow.tsx` | New | 7 | Ventana común de los diálogos |
| `src/export/VideoExportDialog.tsx` | Modified | 7 | Usa la ventana común |
| `src/app/ReplaceWorkDialog.tsx` | New | 7 | Confirmación |
| `e2e/export-video.spec.ts` | Modified | 8 | El MP4 respeta los ajustes |

## How to verify

- **Run the app:** `npm run dev` → http://localhost:5173. La inicia el usuario; la implementación solo comprueba que responde.
- **Data:** las pruebas construyen sus MIDI con `test-support/midi-file-builder.ts`. La obra grande se crea con `npm run generate:stress-midi`, que escribe `stress-test.mid` en la raíz; git lo ignora.
- **Login:** not needed.
- **Integrations:** all off. La app no llama a ningún servidor ni guarda nada en el navegador.
- **Playwright:** `npm run test:e2e`. Los recorridos de exportación usan Google Chrome, ya requerido por el proyecto. Con `-- --headed` se ven en una ventana.

## Steps index

1. **Definir los ajustes de una pista y sus valores iniciales.** Describe qué se puede ajustar y las operaciones para cambiarlo, sin interfaz.
2. **Guardar los ajustes con historial.** Permite cambiar, deshacer y rehacer, y junta un arrastre completo en un solo paso.
3. **Dibujar y exportar con los ajustes.** La preview y el video dejan de mirar solo el tema. A la vista no cambia nada todavía.
4. **Dejar que el control enfocado use sus teclas.** Los atajos de reproducción ya no interfieren al escribir ni al mover la opacidad.
5. **Mostrar el panel de pistas.** Agrega la lista con color, opacidad, nombre, ocultar, «solo una» y buscador.
6. **Deshacer y rehacer desde la pantalla.** Agrega los botones y los atajos de teclado.
7. **Confirmar antes de reemplazar una obra con ajustes.** Evita perder el trabajo al importar otro MIDI por error.
8. **Probar que el video respeta los ajustes.** Exporta una obra modificada y compara sus colores con la preview.

## Steps

### Step 1 — Definir los ajustes de una pista y sus valores iniciales

Todo lo demás trabaja sobre estos datos. Sin una forma única de cambiarlos, cada botón del panel tendría su propia versión de las reglas.

**What we'll implement:**
- `createTrackColor` devuelve `#559ee7` en vez de `hsl(…)`, porque el selector de color del navegador solo acepta ese formato.
- Crear `TrackSettings` con `visibleName`, `color`, `opacityPercentage` e `isHidden`, y `ProjectSettings` con la lista de pistas.
- Crear `changeTrack`, `showOnlyTrack` y `showAllTracks`, que devuelven ajustes nuevos sin modificar los recibidos.
- Crear `createDefaultProjectSettings` y `getDefaultTrackName`, que usa «Track 3» cuando el MIDI no trae nombre.
- Pruebas unitarias de todo lo anterior.

**Modified** `src/video/track-colors.ts`
```diff
@@ -1,10 +1,21 @@
 import type { VideoTheme } from "./video-theme";
 
-/** Returns a CSS color whose hue is far from those of the neighboring tracks. */
+/** Returns a color such as "#559ee7", whose hue is far from those of the neighboring tracks. */
 export function createTrackColor(
   trackIndex: number,
   { firstHue, hueStep, saturation, lightness }: VideoTheme["trackColors"],
 ): string {
   const hue = (firstHue + trackIndex * hueStep) % 360;
-  return `hsl(${hue.toFixed(3)}, ${saturation}%, ${lightness}%)`;
+  return convertHslToHex(hue, saturation / 100, lightness / 100);
 }
+
+/** The browser's color picker only accepts hexadecimal colors. The formula comes from CSS Color 4. */
+function convertHslToHex(hue: number, saturation: number, lightness: number): string {
+  const amplitude = saturation * Math.min(lightness, 1 - lightness);
+  const channels = [0, 8, 4].map((offset) => {
+    const position = (offset + hue / 30) % 12;
+    const channel = lightness - amplitude * Math.max(Math.min(position - 3, 9 - position, 1), -1);
+    return Math.round(channel * 255).toString(16).padStart(2, "0");
+  });
+  return `#${channels.join("")}`;
+}
```

**Modified** `src/video/track-colors.test.ts`
```diff
@@ -5,8 +5,8 @@
 it("starts with the first hue of the theme", () => {
   const trackColors = { firstHue: 210, hueStep: 100, saturation: 75, lightness: 62 };
 
-  expect(createTrackColor(0, trackColors)).toBe("hsl(210.000, 75%, 62%)");
-  expect(createTrackColor(2, trackColors)).toBe("hsl(50.000, 75%, 62%)");
+  expect(createTrackColor(0, trackColors)).toBe("#559ee7");
+  expect(createTrackColor(2, trackColors)).toBe("#e7cf55");
 });
 
 it("gives 100 tracks different colors", () => {
```

**New** `src/project-settings/project-settings.ts`
```ts
export interface TrackSettings {
  /** The name shown to people. The original one stays in the MusicalTrack. */
  visibleName: string;
  /** Hexadecimal, such as "#559ee7". */
  color: string;
  /** From 0, invisible, to 100, solid. */
  opacityPercentage: number;
  isHidden: boolean;
}

/** What the user decides about a work. Plain data, so it can be compared, stored and sent. */
export interface ProjectSettings {
  /** One per track of the work, in the same order. */
  tracks: TrackSettings[];
}

export function changeTrack(
  settings: ProjectSettings,
  trackIndex: number,
  change: Partial<TrackSettings>,
): ProjectSettings {
  return {
    ...settings,
    tracks: settings.tracks.map((track, index) =>
      index === trackIndex ? { ...track, ...change } : track,
    ),
  };
}

export function showOnlyTrack(settings: ProjectSettings, trackIndex: number): ProjectSettings {
  return {
    ...settings,
    tracks: settings.tracks.map((track, index) => ({ ...track, isHidden: index !== trackIndex })),
  };
}

export function showAllTracks(settings: ProjectSettings): ProjectSettings {
  return {
    ...settings,
    tracks: settings.tracks.map((track) => ({ ...track, isHidden: false })),
  };
}
```

**New** `src/project-settings/project-settings.test.ts`
```ts
import { expect, it } from "vitest";
import {
  changeTrack,
  type ProjectSettings,
  showAllTracks,
  showOnlyTrack,
  type TrackSettings,
} from "./project-settings";

function createTrack(visibleName: string): TrackSettings {
  return { visibleName, color: "#559ee7", opacityPercentage: 100, isHidden: false };
}

const settings: ProjectSettings = {
  tracks: [createTrack("Violins"), createTrack("Violas"), createTrack("Cellos")],
};

function listHiddenStates({ tracks }: ProjectSettings): boolean[] {
  return tracks.map((track) => track.isHidden);
}

it("changes one track and leaves the rest untouched", () => {
  const changedSettings = changeTrack(settings, 1, { opacityPercentage: 40 });

  expect(changedSettings.tracks[1]).toEqual({ ...settings.tracks[1], opacityPercentage: 40 });
  // The same objects, not copies: the panel relies on it to redraw only the changed row.
  expect(changedSettings.tracks[0]).toBe(settings.tracks[0]);
  expect(changedSettings.tracks[2]).toBe(settings.tracks[2]);
  expect(settings.tracks[1].opacityPercentage).toBe(100);
});

it("shows only one track, even if it was hidden", () => {
  const settingsWithHiddenTrack = changeTrack(settings, 2, { isHidden: true });

  expect(listHiddenStates(showOnlyTrack(settingsWithHiddenTrack, 2))).toEqual([true, true, false]);
});

it("shows every track", () => {
  expect(listHiddenStates(showAllTracks(showOnlyTrack(settings, 0)))).toEqual([
    false,
    false,
    false,
  ]);
});
```

**New** `src/project-settings/create-default-project-settings.ts`
```ts
import type { MusicalWork } from "../midi/musical-work";
import { createTrackColor } from "../video/track-colors";
import type { VideoTheme } from "../video/video-theme";
import type { ProjectSettings } from "./project-settings";

export function createDefaultProjectSettings(
  work: MusicalWork,
  theme: VideoTheme,
): ProjectSettings {
  return {
    tracks: work.tracks.map((_, trackIndex) => ({
      visibleName: getDefaultTrackName(work, trackIndex),
      color: createTrackColor(trackIndex, theme.trackColors),
      opacityPercentage: 100,
      isHidden: false,
    })),
  };
}

/** The name in the MIDI file, or the track's position when it has none. */
export function getDefaultTrackName(work: MusicalWork, trackIndex: number): string {
  return work.tracks[trackIndex].name.trim() || `Track ${trackIndex + 1}`;
}
```

**New** `src/project-settings/create-default-project-settings.test.ts`
```ts
import { expect, it } from "vitest";
import { createTrackColor } from "../video/track-colors";
import { videoTheme } from "../video/video-theme";
import { createDefaultProjectSettings } from "./create-default-project-settings";

it("starts with the names of the file and the colors of the theme", () => {
  const work = {
    tracks: [
      { name: " Violins ", notes: [] },
      { name: "", notes: [] },
    ],
    durationSeconds: 1,
  };

  expect(createDefaultProjectSettings(work, videoTheme)).toEqual({
    tracks: [
      {
        visibleName: "Violins",
        color: createTrackColor(0, videoTheme.trackColors),
        opacityPercentage: 100,
        isHidden: false,
      },
      {
        visibleName: "Track 2",
        color: createTrackColor(1, videoTheme.trackColors),
        opacityPercentage: 100,
        isHidden: false,
      },
    ],
  });
});
```

La opacidad se guarda como un entero de 0 a 100, no como un decimal de 0 a 1. Es lo que se muestra, y evita valores como 0,30000000000000004.

La trampa está en `changeTrack`: modificar la pista recibida (`track.color = …`) parecería funcionar, pero el historial guardaría el mismo objeto ya cambiado y deshacer no haría nada. Por eso siempre se crea un objeto nuevo.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores, con las pruebas nuevas en verde. La que exige 100 colores distintos sigue pasando con el formato nuevo.
2. `auto (command)` — `npm run test:e2e -- --project=chromium` → pasan los recorridos existentes: PixiJS también lee colores hexadecimales.

**Suggested commit name:** `feat: describe the settings of each track`

---

### Step 2 — Guardar los ajustes con historial

Zustand guarda un estado y avisa cuando cambia. zundo le agrega dos listas: los estados pasados y los futuros. El problema es que zundo anota **cada** cambio: arrastrar la opacidad de 100 a 40 dejaría unos 60 pasos.

**What we'll implement:**
- Instalar Zustand 5.1.1 y zundo 2.3.0.
- Crear `ProjectSettingsEditor`, el único camino para cambiar ajustes. `apply` hace un cambio de un paso; `applyContinuously` y `finishContinuousChange` juntan un gesto entero en uno.
- El editor también ofrece `undo`, `redo`, `getSettings` y `hasChanges`.
- Crear `useProjectSettings` y `useUndoAvailability` para leerlo desde React.
- Pruebas unitarias del editor.

**Command:** `npm install --save-exact zustand@5.1.1 zundo@2.3.0`. Deja este cambio y actualiza `package-lock.json`.

**Modified** `package.json`
```diff
@@ -24,7 +24,9 @@
     "pixi.js": "8.24.0",
     "radix-ui": "1.10.1",
     "react": "19.3.1",
-    "react-dom": "19.3.1"
+    "react-dom": "19.3.1",
+    "zundo": "2.3.0",
+    "zustand": "5.1.1"
   },
   "devDependencies": {
     "@biomejs/biome": "2.6.12",
```

**New** `src/project-settings/project-settings-editor.ts`
```ts
import { temporal } from "zundo";
import { createStore } from "zustand";
import type { ProjectSettings } from "./project-settings";

type SettingsChange = (settings: ProjectSettings) => ProjectSettings;

function createStoreWithHistory(initialSettings: ProjectSettings) {
  return createStore<ProjectSettings>()(temporal(() => initialSettings));
}

/**
 * The only way to change the settings of a work, so that every change can be
 * undone. The history covers the whole object: a new setting needs nothing else.
 */
export class ProjectSettingsEditor {
  /** Only for the hooks in use-project-settings.ts. Changing it directly skips the rules below. */
  readonly store: ReturnType<typeof createStoreWithHistory>;
  /** Null unless a continuous change, such as dragging a slider, is in progress. */
  #settingsBeforeContinuousChange: ProjectSettings | null = null;

  constructor(initialSettings: ProjectSettings) {
    this.store = createStoreWithHistory(initialSettings);
  }

  getSettings(): ProjectSettings {
    return this.store.getState();
  }

  hasChanges(): boolean {
    return !haveSameContent(this.getSettings(), this.store.getInitialState());
  }

  /** Makes a change that is undone in one step. */
  apply(change: SettingsChange) {
    this.finishContinuousChange();
    this.#record(change(this.getSettings()));
  }

  /** Makes one of many quick changes. All of them, until the finish, are undone in one step. */
  applyContinuously(change: SettingsChange) {
    if (!this.#settingsBeforeContinuousChange) {
      this.#settingsBeforeContinuousChange = this.getSettings();
      this.#history.pause();
    }
    this.store.setState(change(this.getSettings()), true);
  }

  /** Does nothing when no continuous change is in progress. */
  finishContinuousChange() {
    const previousSettings = this.#settingsBeforeContinuousChange;
    if (!previousSettings) {
      return;
    }
    const finalSettings = this.getSettings();
    // Going back to the start and changing once leaves a single step in the history.
    this.store.setState(previousSettings, true);
    this.#settingsBeforeContinuousChange = null;
    this.#history.resume();
    this.#record(finalSettings);
  }

  undo() {
    this.finishContinuousChange();
    this.#history.undo();
  }

  redo() {
    this.finishContinuousChange();
    this.#history.redo();
  }

  get #history() {
    return this.store.temporal.getState();
  }

  /** Skips changes that change nothing: undoing them would look broken. */
  #record(newSettings: ProjectSettings) {
    if (!haveSameContent(newSettings, this.getSettings())) {
      this.store.setState(newSettings, true);
    }
  }
}

/** Settings are plain data whose keys always come in the same order, so their text is enough. */
function haveSameContent(first: ProjectSettings, second: ProjectSettings): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}
```

**New** `src/project-settings/project-settings-editor.test.ts`
```ts
import { beforeEach, describe, expect, it } from "vitest";
import { changeTrack, type ProjectSettings } from "./project-settings";
import { ProjectSettingsEditor } from "./project-settings-editor";

const initialSettings: ProjectSettings = {
  tracks: [{ visibleName: "Violins", color: "#559ee7", opacityPercentage: 100, isHidden: false }],
};

function setOpacity(opacityPercentage: number) {
  return (settings: ProjectSettings) => changeTrack(settings, 0, { opacityPercentage });
}

describe("ProjectSettingsEditor", () => {
  let editor: ProjectSettingsEditor;

  beforeEach(() => {
    editor = new ProjectSettingsEditor(initialSettings);
  });

  function getOpacity(): number {
    return editor.getSettings().tracks[0].opacityPercentage;
  }

  function countUndoSteps(): number {
    return editor.store.temporal.getState().pastStates.length;
  }

  it("undoes and redoes one change at a time", () => {
    editor.apply(setOpacity(80));
    editor.apply(setOpacity(60));

    editor.undo();
    expect(getOpacity()).toBe(80);
    editor.undo();
    expect(getOpacity()).toBe(100);
    editor.redo();
    editor.redo();
    expect(getOpacity()).toBe(60);
  });

  it("does nothing when there is nothing to undo or redo", () => {
    editor.undo();
    editor.redo();

    expect(editor.getSettings()).toEqual(initialSettings);
  });

  it("forgets the undone changes after a new one", () => {
    editor.apply(setOpacity(80));
    editor.undo();
    editor.apply(setOpacity(30));

    editor.redo();

    expect(getOpacity()).toBe(30);
  });

  it("undoes a continuous change in one step", () => {
    editor.apply(setOpacity(90));
    for (const opacityPercentage of [80, 70, 60]) {
      editor.applyContinuously(setOpacity(opacityPercentage));
      expect(getOpacity()).toBe(opacityPercentage);
    }
    editor.finishContinuousChange();

    expect(getOpacity()).toBe(60);
    editor.undo();
    expect(getOpacity()).toBe(90);
    editor.redo();
    expect(getOpacity()).toBe(60);
  });

  it("keeps an unfinished continuous change apart from the next change", () => {
    editor.applyContinuously(setOpacity(50));
    editor.apply(setOpacity(20));

    editor.undo();
    expect(getOpacity()).toBe(50);
    editor.undo();
    expect(getOpacity()).toBe(100);
  });

  it("can undo a continuous change that has not finished", () => {
    editor.applyContinuously(setOpacity(50));

    editor.undo();

    expect(getOpacity()).toBe(100);
  });

  it("adds no step when nothing changed in the end", () => {
    editor.apply(setOpacity(100));
    editor.applyContinuously(setOpacity(50));
    editor.applyContinuously(setOpacity(100));
    editor.finishContinuousChange();

    expect(countUndoSteps()).toBe(0);
  });

  it("knows whether the settings differ from the initial ones", () => {
    expect(editor.hasChanges()).toBe(false);

    editor.apply(setOpacity(50));
    expect(editor.hasChanges()).toBe(true);

    editor.undo();
    expect(editor.hasChanges()).toBe(false);
  });
});
```

**New** `src/project-settings/use-project-settings.ts`
```ts
import { useStore } from "zustand";
import type { ProjectSettings } from "./project-settings";
import type { ProjectSettingsEditor } from "./project-settings-editor";

export function useProjectSettings(editor: ProjectSettingsEditor): ProjectSettings {
  return useStore(editor.store);
}

export function useUndoAvailability(editor: ProjectSettingsEditor) {
  // zundo reuses its lists when it undoes, so React would not notice a change in the list itself.
  const canUndo = useStore(editor.store.temporal, (history) => history.pastStates.length > 0);
  const canRedo = useStore(editor.store.temporal, (history) => history.futureStates.length > 0);
  return { canUndo, canRedo };
}
```

El truco de `finishContinuousChange`: durante el gesto zundo está en pausa, así que los cambios se ven pero no se anotan. Al terminar se vuelve por un instante al punto de partida, se reactiva zundo y se salta directo al resultado. zundo ve un solo cambio. React no llega a dibujar el instante intermedio, porque todo ocurre en la misma llamada.

El camino descartado era agrupar por tiempo. zundo lo permite con un retardo, pero partiría en dos un arrastre con pausa. `apply`, `undo` y `redo` cierran cualquier gesto pendiente: si un aviso de «terminé» se perdiera, el historial no quedaría en pausa para siempre.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores, con las 8 pruebas del editor en verde.
2. `auto (command)` — `npm ls zustand zundo` → `zustand@5.1.1` y `zundo@2.3.0`, sin avisos de versiones incompatibles.

**Suggested commit name:** `feat: keep the settings of a work with undo and redo`

---

### Step 3 — Dibujar y exportar con los ajustes

La preview y la exportación deben recibir los mismos ajustes. Si solo cambiara la preview, el video saldría con los colores de antes y nadie lo notaría hasta abrirlo.

**Left half-done:** todavía no hay forma de cambiar los ajustes desde la pantalla. La app se ve igual que antes; el paso 5 agrega el panel.

**What we'll implement:**
- `computeVisibleNoteRectangles` recibe una función que dice si una pista está oculta y omite sus notas.
- `createPianoRollScene` recibe las notas ya ordenadas y los ajustes de las pistas; `renderFrame` aplica color y opacidad.
- `PianoRollPreview` recibe `tracks`. Ordena las notas una vez por obra y rehace solo la parte liviana cuando cambia un ajuste.
- El pedido de exportación lleva `settings`, y el Worker los usa.
- `importMidiFile` crea el `ProjectSettingsEditor` de cada obra.
- Crear `Workspace`, que reúne lo que se ve con una obra importada, y usarlo en `App`.
- Documentar la carpeta y las convenciones en `AGENTS.md`.

**Modified** `src/video/piano-roll-layout.ts`
```diff
@@ -41,6 +41,7 @@ export function computeVisibleNoteRectangles(
   timeline: NoteTimeline,
   timeSeconds: number,
   theme: VideoTheme,
+  isTrackHidden: (trackIndex: number) => boolean,
 ): NoteRectangle[] {
   const { frame, nowLine, notes: noteTheme } = theme;
   const nowLineY = frame.height - nowLine.distanceFromBottom;
@@ -65,6 +66,9 @@ export function computeVisibleNoteRectangles(
   const rectangles: NoteRectangle[] = [];
   for (let index = firstIndex; index < endIndex; index += 1) {
     const note = timeline.notes[index];
+    if (isTrackHidden(note.trackIndex)) {
+      continue;
+    }
     const drawnSeconds = Math.max(note.durationSeconds, minimumDrawnSeconds);
     const secondsUntilStart = note.startSeconds - timeSeconds;
     const secondsUntilEnd = secondsUntilStart + drawnSeconds;
```

**Modified** `src/video/piano-roll-layout.test.ts`
```diff
@@ -16,7 +16,7 @@ function computeRectanglesOfNotes(notes: MusicalNote[], timeSeconds: number) {
     tracks: [{ name: "Violins", notes }],
     durationSeconds: 100,
   });
-  return computeVisibleNoteRectangles(timeline, timeSeconds, testTheme);
+  return computeVisibleNoteRectangles(timeline, timeSeconds, testTheme, () => false);
 }
 
 describe("computeVisibleNoteRectangles", () => {
@@ -87,4 +87,24 @@ describe("computeVisibleNoteRectangles", () => {
 
     expect(computeRectanglesOfNotes(notes, 0)).toHaveLength(2);
   });
+
+  it("omits the notes of hidden tracks", () => {
+    const notes = [{ pitch: 21, startSeconds: 0, durationSeconds: 1 }];
+    const timeline = createNoteTimeline({
+      tracks: [
+        { name: "Violins", notes },
+        { name: "Cellos", notes },
+      ],
+      durationSeconds: 1,
+    });
+
+    const rectangles = computeVisibleNoteRectangles(
+      timeline,
+      0,
+      testTheme,
+      (trackIndex) => trackIndex === 0,
+    );
+
+    expect(rectangles.map((rectangle) => rectangle.trackIndex)).toEqual([1]);
+  });
 });
```

**Modified** `src/video/piano-roll-renderer.ts`
```diff
@@ -7,36 +7,44 @@
   Texture,
   WebWorkerAdapter,
 } from "pixi.js";
-import type { MusicalWork } from "../midi/musical-work";
-import {
-  computeVisibleNoteRectangles,
-  createNoteTimeline,
-  type NoteTimeline,
-} from "./piano-roll-layout";
-import { createTrackColor } from "./track-colors";
+import type { TrackSettings } from "../project-settings/project-settings";
+import { computeVisibleNoteRectangles, type NoteTimeline } from "./piano-roll-layout";
 import type { VideoTheme } from "./video-theme";
 
-/** Everything a frame needs besides the time. Prepared once per work. */
+/** The settings of a track, ready to draw, so frames don't parse color text. */
+interface TrackAppearance {
+  tint: number;
+  /** From 0 to 1. */
+  alpha: number;
+  isHidden: boolean;
+}
+
+/** Everything a frame needs besides the time. Prepared again when a setting changes. */
 export interface PianoRollScene {
   timeline: NoteTimeline;
-  /** One RGB number per track, so frames don't parse color text. */
-  trackColors: number[];
+  /** One per track of the work, in the same order. */
+  trackAppearances: TrackAppearance[];
 }
 
 export interface PianoRollRenderer {
   renderFrame: (scene: PianoRollScene, timeSeconds: number) => void;
   /** Sets the size of the drawing, in real pixels. */
   resize: (widthInPixels: number, heightInPixels: number) => void;
   destroy: () => void;
 }
 
-export function createPianoRollScene(work: MusicalWork, theme: VideoTheme): PianoRollScene {
-  return {
-    timeline: createNoteTimeline(work),
-    trackColors: work.tracks.map((_, trackIndex) =>
-      new Color(createTrackColor(trackIndex, theme.trackColors)).toNumber(),
-    ),
-  };
+export function createPianoRollScene(
+  timeline: NoteTimeline,
+  tracks: readonly TrackSettings[],
+): PianoRollScene {
+  return {
+    timeline,
+    trackAppearances: tracks.map(({ color, opacityPercentage, isHidden }) => ({
+      tint: new Color(color).toNumber(),
+      alpha: opacityPercentage / 100,
+      isHidden,
+    })),
+  };
 }
 
 export async function createPianoRollRenderer(
@@ -74,11 +82,18 @@ export async function createPianoRollRenderer(
 
   return {
     renderFrame(scene, timeSeconds) {
-      const rectangles = computeVisibleNoteRectangles(scene.timeline, timeSeconds, theme);
+      const rectangles = computeVisibleNoteRectangles(
+        scene.timeline,
+        timeSeconds,
+        theme,
+        (trackIndex) => scene.trackAppearances[trackIndex].isHidden,
+      );
       for (const [spriteIndex, rectangle] of rectangles.entries()) {
         const noteSprite = getNoteSprite(spriteIndex);
         noteSprite.visible = true;
-        noteSprite.tint = scene.trackColors[rectangle.trackIndex];
+        const { tint, alpha } = scene.trackAppearances[rectangle.trackIndex];
+        noteSprite.tint = tint;
+        noteSprite.alpha = alpha;
         noteSprite.position.set(rectangle.x, rectangle.y);
         noteSprite.setSize(rectangle.width, rectangle.height);
       }
```

**Modified** `src/video/PianoRollPreview.tsx`
```diff
@@ -1,23 +1,27 @@
 import { useEffect, useMemo, useRef, useState } from "react";
 import type { MusicalWork } from "../midi/musical-work";
+import type { TrackSettings } from "../project-settings/project-settings";
 import { useAnimationFrame } from "../shared/use-animation-frame";
+import { createNoteTimeline } from "./piano-roll-layout";
 import {
   createPianoRollRenderer,
   createPianoRollScene,
   type PianoRollRenderer,
 } from "./piano-roll-renderer";
 import { videoTheme } from "./video-theme";
 
 interface PianoRollPreviewProps {
   work: MusicalWork;
+  tracks: readonly TrackSettings[];
   getPositionSeconds: () => number;
 }
 
-export function PianoRollPreview({ work, getPositionSeconds }: PianoRollPreviewProps) {
+export function PianoRollPreview({ work, tracks, getPositionSeconds }: PianoRollPreviewProps) {
   const containerRef = useRef<HTMLDivElement>(null);
   const [renderer, setRenderer] = useState<PianoRollRenderer | null>(null);
   const [hasDrawingFailed, setHasDrawingFailed] = useState(false);
-  const scene = useMemo(() => createPianoRollScene(work, videoTheme), [work]);
+  const timeline = useMemo(() => createNoteTimeline(work), [work]);
+  const scene = useMemo(() => createPianoRollScene(timeline, tracks), [timeline, tracks]);
 
   useEffect(() => {
     const container = containerRef.current;
```

**Modified** `src/export/video-export-messages.ts`
```diff
@@ -1,9 +1,11 @@
 import type { MusicalWork } from "../midi/musical-work";
+import type { ProjectSettings } from "../project-settings/project-settings";
 import type { VideoTheme } from "../video/video-theme";
 
 /** Everything the worker needs. It must be data that the browser can copy between threads. */
 export interface VideoExportRequest {
   work: MusicalWork;
+  settings: ProjectSettings;
   theme: VideoTheme;
   outputFile: FileSystemFileHandle;
 }
```

**Modified** `src/export/write-video-file.ts`
```diff
@@ -6,6 +6,7 @@
   StreamTarget,
   type StreamTargetChunk,
 } from "mediabunny";
+import { createNoteTimeline } from "../video/piano-roll-layout";
 import { createPianoRollRenderer, createPianoRollScene } from "../video/piano-roll-renderer";
 import type { VideoExportRequest } from "./video-export-messages";
 import { countVideoFrames } from "./video-export-schedule";
@@ -36,13 +37,13 @@ export async function writeVideoFile(request: VideoExportRequest, options: Write
 }
 
 async function encodeVideo(
-  { work, theme }: VideoExportRequest,
+  { work, settings, theme }: VideoExportRequest,
   fileStream: FileSystemWritableFileStream,
   { onProgress, cancelSignal }: WriteVideoFileOptions,
 ) {
   const { codec, width, height, framesPerSecond, bitsPerSecond } = videoExportSettings;
   const totalFrameCount = countVideoFrames(work.durationSeconds, framesPerSecond);
-  const scene = createPianoRollScene(work, theme);
+  const scene = createPianoRollScene(createNoteTimeline(work), settings.tracks);
 
   const canvas = new OffscreenCanvas(width, height);
   let hasLostGraphicsCard = false;
```

**Modified** `src/export/use-video-export.ts`
```diff
@@ -1,5 +1,6 @@
 import { useEffect, useRef, useState } from "react";
 import type { MusicalWork } from "../midi/musical-work";
+import type { ProjectSettings } from "../project-settings/project-settings";
 import { videoTheme } from "../video/video-theme";
 import { chooseVideoFile } from "./choose-video-file";
 import { createVideoFileName } from "./create-video-file-name";
@@ -34,7 +35,7 @@ export function useVideoExport() {
     return () => window.removeEventListener("beforeunload", askBeforeLeaving);
   }, [isExporting]);
 
-  async function start(work: MusicalWork, midiFileName: string) {
+  async function start(work: MusicalWork, settings: ProjectSettings, midiFileName: string) {
     // The button stays clickable while "Save as" is open, for example on a double click.
     if (hasStartedRef.current) {
       return;
@@ -58,7 +59,10 @@ export function useVideoExport() {
         });
       };
       showProgress(0);
-      const runningExport = startVideoExport({ work, theme: videoTheme, outputFile }, showProgress);
+      const runningExport = startVideoExport(
+        { work, settings, theme: videoTheme, outputFile },
+        showProgress,
+      );
       runningExportRef.current = runningExport;
       setState(describeResult(await runningExport.result, outputFile.name));
     } catch (error) {
```

**Modified** `src/app/import-midi-file.ts`
```diff
@@ -1,23 +1,28 @@
 import { isMidiFileIncomplete } from "../midi/is-midi-file-incomplete";
 import type { MusicalWork } from "../midi/musical-work";
 import { readMusicalWork } from "../midi/read-musical-work";
 import { PlaybackClock } from "../playback/playback-clock";
+import { createDefaultProjectSettings } from "../project-settings/create-default-project-settings";
+import { ProjectSettingsEditor } from "../project-settings/project-settings-editor";
+import { videoTheme } from "../video/video-theme";
 
 export interface ImportedWork {
   fileName: string;
   work: MusicalWork;
   clock: PlaybackClock;
+  settingsEditor: ProjectSettingsEditor;
   /** The file was cut short, so the work may lack notes. */
   isIncomplete: boolean;
 }
 
 export async function importMidiFile(file: File): Promise<ImportedWork> {
   const fileBytes = new Uint8Array(await file.arrayBuffer());
   const work = readMusicalWork(fileBytes);
   return {
     fileName: file.name,
     work,
     clock: new PlaybackClock(work.durationSeconds),
+    settingsEditor: new ProjectSettingsEditor(createDefaultProjectSettings(work, videoTheme)),
     isIncomplete: isMidiFileIncomplete(fileBytes),
   };
 }
```

**New** `src/app/Workspace.tsx`
```tsx
import { FrameTimingOverlay, isFrameTimingRequested } from "../frame-timing/FrameTimingOverlay";
import { PlaybackControls } from "../playback/PlaybackControls";
import { useProjectSettings } from "../project-settings/use-project-settings";
import { PianoRollPreview } from "../video/PianoRollPreview";
import type { ImportedWork } from "./import-midi-file";

interface WorkspaceProps {
  importedWork: ImportedWork;
  /** Shortcuts listen to the whole window, so a dialog on top must turn them off. */
  areShortcutsEnabled: boolean;
}

/** Everything that can be done with an imported work: watch it, play it and change it. */
export function Workspace({ importedWork, areShortcutsEnabled }: WorkspaceProps) {
  const { work, clock, settingsEditor } = importedWork;
  const { tracks } = useProjectSettings(settingsEditor);
  return (
    <>
      <PianoRollPreview
        work={work}
        tracks={tracks}
        getPositionSeconds={() => clock.getPositionSeconds()}
      />
      <PlaybackControls clock={clock} areShortcutsEnabled={areShortcutsEnabled} />
      {isFrameTimingRequested() && <FrameTimingOverlay clock={clock} />}
    </>
  );
}
```

**Modified** `src/app/App.tsx`
```diff
@@ -3,20 +3,19 @@
 import { useVideoExport } from "../export/use-video-export";
 import { VideoExportDialog } from "../export/VideoExportDialog";
 import { useVideoExportAvailability } from "../export/video-export-availability";
-import { FrameTimingOverlay, isFrameTimingRequested } from "../frame-timing/FrameTimingOverlay";
 import { MidiImportError } from "../midi/read-musical-work";
-import { PlaybackControls } from "../playback/PlaybackControls";
 import { formatPlaybackTime } from "../shared/format-playback-time";
-import { PianoRollPreview } from "../video/PianoRollPreview";
 import { ImportMidiButton } from "./ImportMidiButton";
 import { type ImportedWork, importMidiFile } from "./import-midi-file";
 import { useMidiFileDrop } from "./use-midi-file-drop";
+import { Workspace } from "./Workspace";
 
 export function App() {
   const [importedWork, setImportedWork] = useState<ImportedWork | null>(null);
   const [importErrorMessage, setImportErrorMessage] = useState<string | null>(null);
   const isExportAvailable = useVideoExportAvailability();
   const videoExport = useVideoExport();
+  const areShortcutsEnabled = videoExport.state === null;
 
   async function handleMidiFile(file: File) {
     // The export dialog covers the app, but a file can still be dropped on it.
@@ -35,9 +34,9 @@ export function App() {
 
   useMidiFileDrop(handleMidiFile);
 
-  function handleExportClick({ clock, work, fileName }: ImportedWork) {
+  function handleExportClick({ clock, work, settingsEditor, fileName }: ImportedWork) {
     clock.pause();
-    void videoExport.start(work, fileName);
+    void videoExport.start(work, settingsEditor.getSettings(), fileName);
   }
 
   return (
@@ -75,17 +74,7 @@ export function App() {
       )}
       <main className="flex min-h-0 flex-1 flex-col gap-4 p-4">
         {importedWork ? (
-          <>
-            <PianoRollPreview
-              work={importedWork.work}
-              getPositionSeconds={() => importedWork.clock.getPositionSeconds()}
-            />
-            <PlaybackControls
-              clock={importedWork.clock}
-              areShortcutsEnabled={videoExport.state === null}
-            />
-            {isFrameTimingRequested() && <FrameTimingOverlay clock={importedWork.clock} />}
-          </>
+          <Workspace importedWork={importedWork} areShortcutsEnabled={areShortcutsEnabled} />
         ) : (
           <p className="m-auto text-content-muted">Import a MIDI file, or drop it here.</p>
         )}
```

**Modified** `AGENTS.md`
```diff
@@ -21,6 +21,7 @@
 | `src/app/` | The screen, and how the other modules connect |
 | `src/midi/` | Turns MIDI bytes into a `MusicalWork`. In the app, only this folder imports `midi-file` |
 | `src/video/` | What the video looks like. Only `piano-roll-renderer.ts` imports `pixi.js` |
+| `src/project-settings/` | What the user decides about a work, with undo and redo. Only this folder imports `zustand` and `zundo` |
 | `src/export/` | Turns a work into an MP4 file, in a worker. Only this folder imports `mediabunny` |
 | `src/playback/` | The current position, and its controls |
 | `src/frame-timing/` | The smoothness meter, shown with `?stats` in the address |
@@ -33,8 +34,11 @@
 - **Styles stay out of the logic.** Interface colors live only in
   `src/styles/interface-theme.css`. The video's colors and sizes live only in
   `src/video/video-theme.ts`. Don't write colors anywhere else.
-- **Every video frame depends only on the work, the theme and the time.** Never
-  keep state between frames: seeking and exporting rely on it.
+- **Every video frame depends only on the work, its settings, the theme and the
+  time.** Never keep state between frames: seeking and exporting rely on it.
+- **Settings change only through `ProjectSettingsEditor`**, so that every change can
+  be undone. They are plain data, and the `MusicalWork` never changes: it keeps
+  what the MIDI file says.
 - The interface, the code and its comments are in English.
 - Names are descriptive. Don't abbreviate.
 - Unit tests live next to the code as `*.test.ts`; browser journeys, in `e2e/*.spec.ts`.
```

Las notas están separadas de los ajustes por velocidad. Una obra de 100 pistas tiene decenas de miles de notas; reordenarlas en cada punto de un arrastre trabaría la preview. Preparar 100 colores es inmediato.

La trampa del dibujo: los rectángulos (`noteSprites`) se reutilizan de un cuadro a otro y uno que era de los violines puede pasar a los chelos. Por eso `alpha` se escribe siempre, aunque valga 1. Escribirlo solo cuando hay transparencia dejaría notas con la opacidad de otra pista.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores, incluida la prueba de pistas ocultas.
2. `auto (command)` — `npm run build` → termina bien y `dist/assets/` contiene un archivo `video-export-worker-*.js`.
3. `auto (command)` — `npm run test:e2e` → pasan todos los recorridos. El que compara el video con la preview confirma que el Worker recibe los ajustes.

**Suggested commit name:** `feat: draw and export the work with its settings`

---

### Step 4 — Dejar que el control enfocado use sus teclas

Los atajos de reproducción escuchan toda la ventana y se adelantan a cualquier control. Sin este paso, escribir «First violins» en el panel pondría la obra a reproducir en vez de escribir el espacio.

**Left half-done:** todavía no existe ningún campo de texto ni control de opacidad. El paso 5 los agrega y prueba este comportamiento.

**What we'll implement:**
- Crear `isTypingText`, que reconoce los campos de texto y de búsqueda.
- Crear `usesArrowKeys`, que reconoce los controles marcados con el atributo `data-uses-arrow-keys`.
- Los atajos de reproducción ignoran todas las teclas al escribir, y las flechas e Inicio en un control marcado.

**New** `src/shared/focused-control.ts`
```ts
const TEXT_INPUT_TYPES = ["text", "search"];

/** Whether keys pressed there write text. */
export function isTypingText(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement && TEXT_INPUT_TYPES.includes(target.type);
}

/** Whether the control, marked with data-uses-arrow-keys, needs the arrows and Home for itself. */
export function usesArrowKeys(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest("[data-uses-arrow-keys]") !== null;
}
```

**Modified** `src/playback/use-playback-shortcuts.ts`
```diff
@@ -1,4 +1,5 @@
 import { useEffect } from "react";
+import { isTypingText, usesArrowKeys } from "../shared/focused-control";
 import type { PlaybackClock } from "./playback-clock";
 import { togglePlayback } from "./toggle-playback";
 
@@ -33,8 +34,11 @@ export function usePlaybackShortcuts(clock: PlaybackClock, isEnabled: boolean) {
     }
 
     function handleKeyDown(event: KeyboardEvent) {
+      // The space bar plays the work even from a control that uses the arrows.
+      const isKeyForFocusedControl =
+        isTypingText(event.target) || (event.key !== " " && usesArrowKeys(event.target));
       const hasModifier = event.ctrlKey || event.metaKey || event.altKey || event.shiftKey;
-      if (!hasModifier && runShortcut(event)) {
+      if (!isKeyForFocusedControl && !hasModifier && runShortcut(event)) {
         // Keeps the focused button or slider from also reacting to the key.
         event.preventDefault();
         event.stopPropagation();
```

El atributo es explícito a propósito. Detectar «cualquier control deslizante» incluiría la barra de posición, donde las flechas deben seguir saltando 5 segundos. No hay prueba unitaria porque Vitest corre aquí sin navegador; lo cubren los recorridos del paso 5.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores.
2. `auto (command)` — `npm run test:e2e -- --project=chromium` → pasan los recorridos de reproducción, incluido «responds to the keyboard, whatever has the focus».

**Suggested commit name:** `fix: let the focused control use its own keys`

---

### Step 5 — Mostrar el panel de pistas

Aquí los ajustes llegan a la pantalla. El panel no decide nada: lee los ajustes y pide cambios al editor.

**Left half-done:** los cambios ya entran al historial, pero los botones y atajos para deshacer llegan en el paso 6.

**What we'll implement:**
- Crear `findTracksByName`, que busca en el nombre visible y en el del MIDI, sin distinguir mayúsculas ni tildes.
- Crear `TrackPanel` con el buscador, el botón **Show all** y la lista.
- Crear `TrackRow` con color, nombre, **Hide**/**Show**, **Only**, opacidad y el nombre original cuando es distinto.
- Crear `TrackNameInput`, `TrackColorInput` y `TrackOpacitySlider`. Los dos últimos avisan cuándo termina el gesto.
- Dar un `importId` a cada importación, para que el buscador parta vacío con cada obra.
- Mostrar el panel en `Workspace` y documentar la carpeta.
- Pruebas unitarias del buscador y recorridos en el navegador, con una utilidad que lee el color de una nota en la preview.

**New** `src/track-panel/find-tracks-by-name.ts`
```ts
/** Every name a track can be found by. */
export interface TrackNames {
  visibleName: string;
  defaultName: string;
}

/** Returns the positions of the tracks whose names contain the text. An empty text finds all. */
export function findTracksByName(tracks: readonly TrackNames[], searchText: string): number[] {
  const simplifiedSearchText = simplifyText(searchText.trim());
  return tracks.flatMap(({ visibleName, defaultName }, trackIndex) =>
    [visibleName, defaultName].some((name) => simplifyText(name).includes(simplifiedSearchText))
      ? [trackIndex]
      : [],
  );
}

/** Ignores case and accents, so that "violin" finds "Violín". */
function simplifyText(text: string): string {
  return text.normalize("NFD").replace(/\p{Mark}/gu, "").toLowerCase();
}
```

**New** `src/track-panel/find-tracks-by-name.test.ts`
```ts
import { expect, it } from "vitest";
import { findTracksByName } from "./find-tracks-by-name";

const tracks = [
  { visibleName: "Violín I", defaultName: "Violín I" },
  { visibleName: "Low strings", defaultName: "Cellos" },
  { visibleName: "Flute", defaultName: "Track 3" },
];

it.each([
  { searchText: "", expectedIndexes: [0, 1, 2] },
  { searchText: "  ", expectedIndexes: [0, 1, 2] },
  { searchText: "VIOLIN", expectedIndexes: [0] },
  { searchText: "low", expectedIndexes: [1] },
  { searchText: "cello", expectedIndexes: [1] },
  { searchText: "timpani", expectedIndexes: [] },
])('finds $expectedIndexes with "$searchText"', ({ searchText, expectedIndexes }) => {
  expect(findTracksByName(tracks, searchText)).toEqual(expectedIndexes);
});
```

**New** `src/track-panel/TrackNameInput.tsx`
```tsx
import type { FocusEvent, KeyboardEvent } from "react";

interface TrackNameInputProps {
  visibleName: string;
  /** Used when the field is left empty. */
  defaultName: string;
  onRename: (newName: string) => void;
}

/** Renames when the field loses the focus, so that a whole name is one change. */
export function TrackNameInput({ visibleName, defaultName, onRename }: TrackNameInputProps) {
  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // While composing a character, as in Japanese, these keys belong to the composition.
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === "Escape") {
      event.currentTarget.value = visibleName;
    }
    if (event.key === "Escape" || event.key === "Enter") {
      event.currentTarget.blur();
    }
  }

  function handleBlur(event: FocusEvent<HTMLInputElement>) {
    const newName = event.currentTarget.value.trim() || defaultName;
    event.currentTarget.value = newName;
    onRename(newName);
  }

  return (
    <input
      // The field keeps its own text while typing. A new key replaces it, as after undoing.
      key={visibleName}
      type="text"
      aria-label={`Name of ${visibleName}`}
      defaultValue={visibleName}
      className="min-w-0 flex-1 truncate rounded border border-transparent bg-transparent px-1.5 py-0.5 hover:border-outline focus:border-outline"
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
    />
  );
}
```

**New** `src/track-panel/TrackColorInput.tsx`
```tsx
import { useEffect, useEffectEvent, useRef } from "react";

interface TrackColorInputProps {
  trackName: string;
  color: string;
  /** Called many times while the user moves around the color picker. */
  onColorChange: (newColor: string) => void;
  onColorChangeEnd: () => void;
}

export function TrackColorInput({
  trackName,
  color,
  onColorChange,
  onColorChangeEnd,
}: TrackColorInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const notifyColorChangeEnd = useEffectEvent(onColorChangeEnd);

  // React's onChange is the browser's "input" event. The browser's own "change" event, which
  // means that the picker was closed, can only be heard this way.
  useEffect(() => {
    const input = inputRef.current;
    function handlePickerClosed() {
      notifyColorChangeEnd();
    }
    input?.addEventListener("change", handlePickerClosed);
    return () => input?.removeEventListener("change", handlePickerClosed);
  }, []);

  return (
    <input
      ref={inputRef}
      type="color"
      aria-label={`Color of ${trackName}`}
      value={color}
      className="h-7 w-9 shrink-0 cursor-pointer rounded border border-outline bg-transparent p-0.5"
      onChange={(event) => onColorChange(event.target.value)}
      onBlur={onColorChangeEnd}
    />
  );
}
```

**New** `src/track-panel/TrackOpacitySlider.tsx`
```tsx
import { Slider } from "radix-ui";

interface TrackOpacitySliderProps {
  trackName: string;
  opacityPercentage: number;
  /** Called many times during a drag, or while a key is held down. */
  onOpacityChange: (newOpacityPercentage: number) => void;
  onOpacityChangeEnd: () => void;
}

export function TrackOpacitySlider({
  trackName,
  opacityPercentage,
  onOpacityChange,
  onOpacityChangeEnd,
}: TrackOpacitySliderProps) {
  const opacityText = `${opacityPercentage}%`;
  return (
    <div className="flex items-center gap-2">
      <Slider.Root
        data-uses-arrow-keys
        className="relative flex h-5 flex-1 cursor-pointer touch-none items-center"
        max={100}
        value={[opacityPercentage]}
        onValueChange={([newOpacityPercentage]) => onOpacityChange(newOpacityPercentage)}
        // Not onValueCommit: it fires on every repetition of a key that is held down.
        onLostPointerCapture={onOpacityChangeEnd}
        onKeyUp={onOpacityChangeEnd}
        onBlur={onOpacityChangeEnd}
      >
        <Slider.Track className="relative h-1 flex-1 rounded-full bg-outline">
          <Slider.Range className="absolute h-full rounded-full bg-accent" />
        </Slider.Track>
        <Slider.Thumb
          aria-label={`Opacity of ${trackName}`}
          aria-valuetext={opacityText}
          className="block size-3.5 rounded-full bg-content"
        />
      </Slider.Root>
      <p className="w-11 text-right text-content-muted tabular-nums">{opacityText}</p>
    </div>
  );
}
```

**New** `src/track-panel/TrackRow.tsx`
```tsx
import { memo } from "react";
import {
  changeTrack,
  showOnlyTrack,
  type TrackSettings,
} from "../project-settings/project-settings";
import type { ProjectSettingsEditor } from "../project-settings/project-settings-editor";
import { TrackColorInput } from "./TrackColorInput";
import { TrackNameInput } from "./TrackNameInput";
import { TrackOpacitySlider } from "./TrackOpacitySlider";

const BUTTON_CLASSES = "shrink-0 cursor-pointer rounded border border-outline px-2 py-0.5 text-sm";

interface TrackRowProps {
  editor: ProjectSettingsEditor;
  trackIndex: number;
  track: TrackSettings;
  defaultName: string;
}

/** Memoized: dragging a control of one track must not redraw the other 99. */
export const TrackRow = memo(function TrackRow({
  editor,
  trackIndex,
  track,
  defaultName,
}: TrackRowProps) {
  const { visibleName, color, opacityPercentage, isHidden } = track;

  function changeInOneStep(change: Partial<TrackSettings>) {
    editor.apply((settings) => changeTrack(settings, trackIndex, change));
  }

  function changeContinuously(change: Partial<TrackSettings>) {
    editor.applyContinuously((settings) => changeTrack(settings, trackIndex, change));
  }

  function finishChange() {
    editor.finishContinuousChange();
  }

  return (
    <li
      className={`flex flex-col gap-1 border-t border-outline px-3 py-2 ${isHidden ? "opacity-60" : ""}`}
    >
      <div className="flex items-center gap-2">
        <TrackColorInput
          trackName={visibleName}
          color={color}
          onColorChange={(newColor) => changeContinuously({ color: newColor })}
          onColorChangeEnd={finishChange}
        />
        <TrackNameInput
          visibleName={visibleName}
          defaultName={defaultName}
          onRename={(newName) => changeInOneStep({ visibleName: newName })}
        />
        <button
          type="button"
          aria-label={`${isHidden ? "Show" : "Hide"} ${visibleName}`}
          className={BUTTON_CLASSES}
          onClick={() => changeInOneStep({ isHidden: !isHidden })}
        >
          {isHidden ? "Show" : "Hide"}
        </button>
        <button
          type="button"
          aria-label={`Show only ${visibleName}`}
          className={BUTTON_CLASSES}
          onClick={() => editor.apply((settings) => showOnlyTrack(settings, trackIndex))}
        >
          Only
        </button>
      </div>
      {visibleName !== defaultName && (
        <p className="truncate text-content-muted text-sm">{`Originally ${defaultName}`}</p>
      )}
      <TrackOpacitySlider
        trackName={visibleName}
        opacityPercentage={opacityPercentage}
        onOpacityChange={(newOpacityPercentage) =>
          changeContinuously({ opacityPercentage: newOpacityPercentage })
        }
        onOpacityChangeEnd={finishChange}
      />
    </li>
  );
});
```

**New** `src/track-panel/TrackPanel.tsx`
```tsx
import { useMemo, useState } from "react";
import type { MusicalWork } from "../midi/musical-work";
import { getDefaultTrackName } from "../project-settings/create-default-project-settings";
import { showAllTracks } from "../project-settings/project-settings";
import type { ProjectSettingsEditor } from "../project-settings/project-settings-editor";
import { useProjectSettings } from "../project-settings/use-project-settings";
import { findTracksByName } from "./find-tracks-by-name";
import { TrackRow } from "./TrackRow";

interface TrackPanelProps {
  work: MusicalWork;
  editor: ProjectSettingsEditor;
}

export function TrackPanel({ work, editor }: TrackPanelProps) {
  const { tracks } = useProjectSettings(editor);
  const [searchText, setSearchText] = useState("");
  const defaultNames = useMemo(
    () => work.tracks.map((_, trackIndex) => getDefaultTrackName(work, trackIndex)),
    [work],
  );
  const foundTrackIndexes = findTracksByName(
    tracks.map(({ visibleName }, trackIndex) => ({
      visibleName,
      defaultName: defaultNames[trackIndex],
    })),
    searchText,
  );

  return (
    <aside
      aria-label="Tracks"
      className="flex w-80 shrink-0 flex-col rounded border border-outline bg-surface-raised"
    >
      <div className="flex items-center gap-2 p-3">
        <input
          type="search"
          aria-label="Search tracks"
          placeholder="Search tracks"
          value={searchText}
          className="min-w-0 flex-1 rounded border border-outline bg-surface px-2 py-1"
          onChange={(event) => setSearchText(event.target.value)}
        />
        <button
          type="button"
          className="shrink-0 cursor-pointer rounded border border-outline px-2 py-1 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={!tracks.some((track) => track.isHidden)}
          onClick={() => editor.apply(showAllTracks)}
        >
          Show all
        </button>
      </div>
      {foundTrackIndexes.length === 0 && (
        <p className="px-3 pb-3 text-content-muted">No tracks match.</p>
      )}
      <ul className="min-h-0 flex-1 overflow-y-auto">
        {foundTrackIndexes.map((trackIndex) => (
          <TrackRow
            key={trackIndex}
            editor={editor}
            trackIndex={trackIndex}
            track={tracks[trackIndex]}
            defaultName={defaultNames[trackIndex]}
          />
        ))}
      </ul>
    </aside>
  );
}
```

**Modified** `src/app/import-midi-file.ts`
```diff
@@ -7,6 +7,8 @@
 import { videoTheme } from "../video/video-theme";
 
 export interface ImportedWork {
+  /** Different on each import, even of the same file. */
+  importId: string;
   fileName: string;
   work: MusicalWork;
   clock: PlaybackClock;
@@ -19,6 +21,7 @@ export async function importMidiFile(file: File): Promise<ImportedWork> {
   const fileBytes = new Uint8Array(await file.arrayBuffer());
   const work = readMusicalWork(fileBytes);
   return {
+    importId: crypto.randomUUID(),
     fileName: file.name,
     work,
     clock: new PlaybackClock(work.durationSeconds),
```

**Modified** `src/app/Workspace.tsx`
```diff
@@ -1,6 +1,7 @@
 import { FrameTimingOverlay, isFrameTimingRequested } from "../frame-timing/FrameTimingOverlay";
 import { PlaybackControls } from "../playback/PlaybackControls";
 import { useProjectSettings } from "../project-settings/use-project-settings";
+import { TrackPanel } from "../track-panel/TrackPanel";
 import { PianoRollPreview } from "../video/PianoRollPreview";
 import type { ImportedWork } from "./import-midi-file";
 
@@ -12,17 +13,20 @@ interface WorkspaceProps {
 
 /** Everything that can be done with an imported work: watch it, play it and change it. */
 export function Workspace({ importedWork, areShortcutsEnabled }: WorkspaceProps) {
-  const { work, clock, settingsEditor } = importedWork;
+  const { importId, work, clock, settingsEditor } = importedWork;
   const { tracks } = useProjectSettings(settingsEditor);
   return (
-    <>
-      <PianoRollPreview
-        work={work}
-        tracks={tracks}
-        getPositionSeconds={() => clock.getPositionSeconds()}
-      />
-      <PlaybackControls clock={clock} areShortcutsEnabled={areShortcutsEnabled} />
-      {isFrameTimingRequested() && <FrameTimingOverlay clock={clock} />}
-    </>
+    <div className="flex min-h-0 flex-1 gap-4">
+      <div className="flex min-w-0 flex-1 flex-col gap-4">
+        <PianoRollPreview
+          work={work}
+          tracks={tracks}
+          getPositionSeconds={() => clock.getPositionSeconds()}
+        />
+        <PlaybackControls clock={clock} areShortcutsEnabled={areShortcutsEnabled} />
+        {isFrameTimingRequested() && <FrameTimingOverlay clock={clock} />}
+      </div>
+      <TrackPanel key={importId} work={work} editor={settingsEditor} />
+    </div>
   );
 }
```

**Modified** `AGENTS.md`
```diff
@@ -22,6 +22,7 @@
 | `src/midi/` | Turns MIDI bytes into a `MusicalWork`. In the app, only this folder imports `midi-file` |
 | `src/video/` | What the video looks like. Only `piano-roll-renderer.ts` imports `pixi.js` |
 | `src/project-settings/` | What the user decides about a work, with undo and redo. Only this folder imports `zustand` and `zundo` |
+| `src/track-panel/` | The list where the user changes each track |
 | `src/export/` | Turns a work into an MP4 file, in a worker. Only this folder imports `mediabunny` |
 | `src/playback/` | The current position, and its controls |
 | `src/frame-timing/` | The smoothness meter, shown with `?stats` in the address |
```

**New** `test-support/note-colors.ts`
```ts
import { expect, type Page } from "@playwright/test";

export type RgbColor = [red: number, green: number, blue: number];

/** The background in src/video/video-theme.ts. */
export const BACKGROUND_COLOR: RgbColor = [11, 13, 18];

/**
 * Where a note that sounds during the first second is drawn while the position is
 * zero, as fractions of the frame: the center of its key, a bit above the "now" line.
 */
export function locateNoteAtStart(pitch: number) {
  return { horizontalFraction: (pitch - 21 + 0.5) / 88, verticalFraction: 0.75 };
}

/** The largest difference in a color channel, from 0 to 255. */
export function measureColorDistance(first: RgbColor, second: RgbColor): number {
  return Math.max(...first.map((channel, index) => Math.abs(channel - second[index])));
}

export async function readNoteColorInPreview(page: Page, pitch: number): Promise<RgbColor> {
  const imageBytes = await page.getByRole("img", { name: "Piano roll preview" }).screenshot();
  return page.evaluate(
    async ({ imageUrl, horizontalFraction, verticalFraction }): Promise<RgbColor> => {
      const image = new Image();
      image.src = imageUrl;
      await image.decode();
      const context = new OffscreenCanvas(image.width, image.height).getContext("2d");
      if (!context) {
        throw new Error("The browser could not create a canvas.");
      }
      context.drawImage(image, 0, 0);
      const x = Math.floor(image.width * horizontalFraction);
      const y = Math.floor(image.height * verticalFraction);
      const [red, green, blue] = context.getImageData(x, y, 1, 1).data;
      return [red, green, blue];
    },
    {
      imageUrl: `data:image/png;base64,${imageBytes.toString("base64")}`,
      ...locateNoteAtStart(pitch),
    },
  );
}

/** Waits, because the preview draws each change in its next frame. */
export async function expectNoteColorInPreview(page: Page, pitch: number, color: RgbColor) {
  await expect
    .poll(async () => measureColorDistance(await readNoteColorInPreview(page, pitch), color))
    .toBeLessThan(4);
}
```

**New** `e2e/track-settings.spec.ts`
```ts
import { expect, type Page, test } from "@playwright/test";
import {
  createMidiFileBytes,
  createNoteOff,
  createNoteOn,
  createTrackName,
} from "../test-support/midi-file-builder";
import { BACKGROUND_COLOR, expectNoteColorInPreview } from "../test-support/note-colors";

const VIOLIN_PITCH = 72;
const CELLO_PITCH = 48;

const DUET_BYTES = createMidiFileBytes([
  [createTrackName("Violins"), createNoteOn(0, VIOLIN_PITCH), createNoteOff(9600, VIOLIN_PITCH)],
  [createTrackName("Cellos"), createNoteOn(0, CELLO_PITCH), createNoteOff(9600, CELLO_PITCH)],
]);

async function importDuet(page: Page, fileName: string) {
  await page.getByLabel("MIDI file").setInputFiles({
    name: fileName,
    mimeType: "audio/midi",
    buffer: Buffer.from(DUET_BYTES),
  });
}

function getNameInput(page: Page, trackName: string) {
  return page.getByRole("textbox", { name: `Name of ${trackName}` });
}

function getOpacitySlider(page: Page, trackName: string) {
  return page.getByRole("slider", { name: `Opacity of ${trackName}` });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await importDuet(page, "duet.mid");
  await expect(page.getByText("duet.mid · 2 tracks · 0:10")).toBeVisible();
});

test("shows a new color and opacity in the preview", async ({ page }) => {
  await page.getByLabel("Color of Violins").fill("#ff0000");
  await expectNoteColorInPreview(page, VIOLIN_PITCH, [255, 0, 0]);

  const opacitySlider = getOpacitySlider(page, "Violins");
  await opacitySlider.focus();
  for (let pressCount = 0; pressCount < 5; pressCount += 1) {
    await page.keyboard.press("PageDown");
  }

  await expect(opacitySlider).toHaveAttribute("aria-valuenow", "50");
  // Halfway between red and the background.
  await expectNoteColorInPreview(page, VIOLIN_PITCH, [133, 7, 9]);
});

test("uses the arrows for the opacity while its slider has the focus", async ({ page }) => {
  const opacitySlider = getOpacitySlider(page, "Violins");
  await opacitySlider.focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowRight");

  await expect(opacitySlider).toHaveAttribute("aria-valuenow", "99");
  await expect(page.getByText("0:00 / 0:10")).toBeVisible();

  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
});

test("hides a track, shows only one and shows all", async ({ page }) => {
  const showAllButton = page.getByRole("button", { name: "Show all" });
  await expect(showAllButton).toBeDisabled();

  await page.getByRole("button", { name: "Hide Violins" }).click();
  await expectNoteColorInPreview(page, VIOLIN_PITCH, BACKGROUND_COLOR);

  await page.getByRole("button", { name: "Show only Violins" }).click();
  await expectNoteColorInPreview(page, CELLO_PITCH, BACKGROUND_COLOR);
  await expect(page.getByRole("button", { name: "Hide Violins" })).toBeVisible();

  await showAllButton.click();
  await expect(page.getByRole("button", { name: "Hide Cellos" })).toBeVisible();
  await expect(showAllButton).toBeDisabled();
});

test("renames a track and keeps its original name", async ({ page }) => {
  await getNameInput(page, "Violins").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("First violins");
  await page.keyboard.press("Enter");

  await expect(getNameInput(page, "First violins")).toHaveValue("First violins");
  await expect(page.getByText("Originally Violins")).toBeVisible();
  // The space was written, not used to play the work.
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();

  await getNameInput(page, "First violins").fill("Discarded");
  await page.keyboard.press("Escape");
  await expect(getNameInput(page, "First violins")).toHaveValue("First violins");

  await getNameInput(page, "First violins").fill("");
  await page.keyboard.press("Enter");
  await expect(getNameInput(page, "Violins")).toHaveValue("Violins");
  await expect(page.getByText("Originally Violins")).toBeHidden();
});

test("finds tracks by name, and starts over with another work", async ({ page }) => {
  const searchInput = page.getByRole("searchbox", { name: "Search tracks" });

  await searchInput.fill("cell");
  await expect(getNameInput(page, "Cellos")).toBeVisible();
  await expect(getNameInput(page, "Violins")).toBeHidden();

  await searchInput.fill("timpani");
  await expect(page.getByText("No tracks match.")).toBeVisible();

  await importDuet(page, "other.mid");
  await expect(searchInput).toHaveValue("");
  await expect(getNameInput(page, "Violins")).toBeVisible();
});
```

Tres trampas en estos controles:

- **`onChange` engaña con el color.** En React equivale al evento `input` del navegador, que ocurre muchas veces mientras se mueve el cursor. El evento `change` original, que ocurre al cerrar el selector, hay que escucharlo aparte.
- **`onValueCommit` parece lo indicado para la opacidad, pero no lo es.** En Radix también se dispara en cada tecla (`updateValues(…, { commit: true })` en `@radix-ui/react-slider`). Mantener una flecha presionada dejaría decenas de pasos.
- **La fila está memorizada y depende del paso 1.** Solo se salta el redibujado si la pista es el mismo objeto; por eso `changeTrack` no copia las demás.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores, con las pruebas del buscador en verde.
2. `auto (command)` — `npm run test:e2e` → pasan los 5 recorridos nuevos y los existentes.
3. `auto (browser)` — recorrer el panel en http://localhost:5173 con el archivo de `npm run generate:stress-midi`.
   - **Needs:** la app iniciada y `stress-test.mid` en la raíz.
   - **Consequences:** none: solo cambia la memoria de la página. El archivo generado queda en la raíz, ignorado por git.
   - **Undo:** not needed.
   - **Steps:** 1. Importar `stress-test.mid`. Expected: el panel muestra «Track 1» y se puede desplazar hasta «Track 100»; la página no se desplaza. 2. Escribir `track 57` en **Search tracks**. Expected: queda solo «Track 57». 3. Presionar **Only** en esa pista y borrar la búsqueda. Expected: solo «Track 57» muestra **Hide**; las otras 99, **Show**.
   - **Look yourself at:** si la fila se lee bien, si las pistas atenuadas se distinguen y si la preview sigue teniendo un buen tamaño.

**Suggested commit name:** `feat: change the look of each track from a panel`

---

### Step 6 — Deshacer y rehacer desde la pantalla

El historial ya existe desde el paso 2; falta poder usarlo. Va en la cabecera y no en el panel, porque cubrirá también los ajustes que no son de pistas.

**What we'll implement:**
- Crear `useUndoShortcuts` con Ctrl+Z, Ctrl+Shift+Z y Ctrl+Y (Cmd en Mac), que no actúa al escribir texto ni con un diálogo abierto.
- Crear `UndoRedoButtons`, desactivados cuando no hay nada que deshacer o rehacer.
- Poner los botones junto a **Export video** y activar los atajos en `Workspace`.
- Recorridos para el arrastre, el teclado y el texto.

**New** `src/project-settings/use-undo-shortcuts.ts`
```ts
import { useEffect } from "react";
import { isTypingText } from "../shared/focused-control";
import type { ProjectSettingsEditor } from "./project-settings-editor";

/** Ctrl+Z undoes; Ctrl+Shift+Z and Ctrl+Y redo. On a Mac, with Command. */
export function useUndoShortcuts(editor: ProjectSettingsEditor, isEnabled: boolean) {
  useEffect(() => {
    if (!isEnabled) {
      return;
    }

    function runShortcut(event: KeyboardEvent): boolean {
      switch (event.key.toLowerCase()) {
        case "z":
          if (event.shiftKey) {
            editor.redo();
          } else {
            editor.undo();
          }
          return true;
        case "y":
          editor.redo();
          return true;
        default:
          return false;
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      const hasCommandKey = (event.ctrlKey || event.metaKey) && !event.altKey;
      // In a text field, the browser undoes the text.
      if (hasCommandKey && !isTypingText(event.target) && runShortcut(event)) {
        event.preventDefault();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [editor, isEnabled]);
}
```

**New** `src/project-settings/UndoRedoButtons.tsx`
```tsx
import type { ProjectSettingsEditor } from "./project-settings-editor";
import { useUndoAvailability } from "./use-project-settings";

// The border adds 2 px: with less padding, they are as tall as the other buttons of the header.
const BUTTON_CLASSES =
  "cursor-pointer rounded border border-outline px-3 py-1.25 disabled:cursor-not-allowed disabled:opacity-50";

export function UndoRedoButtons({ editor }: { editor: ProjectSettingsEditor }) {
  const { canUndo, canRedo } = useUndoAvailability(editor);
  return (
    <>
      <button
        type="button"
        className={BUTTON_CLASSES}
        disabled={!canUndo}
        onClick={() => editor.undo()}
      >
        Undo
      </button>
      <button
        type="button"
        className={BUTTON_CLASSES}
        disabled={!canRedo}
        onClick={() => editor.redo()}
      >
        Redo
      </button>
    </>
  );
}
```

**Modified** `src/app/Workspace.tsx`
```diff
@@ -1,6 +1,7 @@
 import { FrameTimingOverlay, isFrameTimingRequested } from "../frame-timing/FrameTimingOverlay";
 import { PlaybackControls } from "../playback/PlaybackControls";
 import { useProjectSettings } from "../project-settings/use-project-settings";
+import { useUndoShortcuts } from "../project-settings/use-undo-shortcuts";
 import { TrackPanel } from "../track-panel/TrackPanel";
 import { PianoRollPreview } from "../video/PianoRollPreview";
 import type { ImportedWork } from "./import-midi-file";
@@ -15,6 +16,7 @@ interface WorkspaceProps {
 export function Workspace({ importedWork, areShortcutsEnabled }: WorkspaceProps) {
   const { importId, work, clock, settingsEditor } = importedWork;
   const { tracks } = useProjectSettings(settingsEditor);
+  useUndoShortcuts(settingsEditor, areShortcutsEnabled);
   return (
     <div className="flex min-h-0 flex-1 gap-4">
       <div className="flex min-w-0 flex-1 flex-col gap-4">
```

**Modified** `src/app/App.tsx`
```diff
@@ -4,6 +4,7 @@
 import { VideoExportDialog } from "../export/VideoExportDialog";
 import { useVideoExportAvailability } from "../export/video-export-availability";
 import { MidiImportError } from "../midi/read-musical-work";
+import { UndoRedoButtons } from "../project-settings/UndoRedoButtons";
 import { formatPlaybackTime } from "../shared/format-playback-time";
 import { ImportMidiButton } from "./ImportMidiButton";
 import { type ImportedWork, importMidiFile } from "./import-midi-file";
@@ -45,15 +46,18 @@ export function App() {
         <h1 className="shrink-0 font-semibold">MIDI Project Visualizer</h1>
         <ImportMidiButton onFileSelected={handleMidiFile} />
         {importedWork && <WorkSummary importedWork={importedWork} />}
         {importedWork && (
-          <button
-            type="button"
-            className="ml-auto shrink-0 cursor-pointer rounded bg-accent px-3 py-1.5 font-medium text-accent-content disabled:cursor-not-allowed disabled:opacity-50"
-            disabled={!isExportAvailable}
-            onClick={() => handleExportClick(importedWork)}
-          >
-            Export video
-          </button>
+          <div className="ml-auto flex shrink-0 items-center gap-2">
+            <UndoRedoButtons editor={importedWork.settingsEditor} />
+            <button
+              type="button"
+              className="cursor-pointer rounded bg-accent px-3 py-1.5 font-medium text-accent-content disabled:cursor-not-allowed disabled:opacity-50"
+              disabled={!isExportAvailable}
+              onClick={() => handleExportClick(importedWork)}
+            >
+              Export video
+            </button>
+          </div>
         )}
       </header>
       <UnsupportedBrowserNotice />
```

**Modified** `e2e/track-settings.spec.ts`
```diff
@@ -117,3 +117,64 @@
   await expect(searchInput).toHaveValue("");
   await expect(getNameInput(page, "Violins")).toBeVisible();
 });
+
+test("undoes a whole drag in one step", async ({ page }) => {
+  const undoButton = page.getByRole("button", { name: "Undo" });
+  const redoButton = page.getByRole("button", { name: "Redo" });
+  const opacitySlider = getOpacitySlider(page, "Violins");
+  await expect(undoButton).toBeDisabled();
+  await expect(redoButton).toBeDisabled();
+
+  const thumbBox = await opacitySlider.boundingBox();
+  if (!thumbBox) {
+    throw new Error("The opacity slider is not visible.");
+  }
+  const startX = thumbBox.x + thumbBox.width / 2;
+  const startY = thumbBox.y + thumbBox.height / 2;
+  await page.mouse.move(startX, startY);
+  await page.mouse.down();
+  await page.mouse.move(startX - 100, startY, { steps: 10 });
+  await page.mouse.up();
+  const draggedOpacity = await opacitySlider.getAttribute("aria-valuenow");
+  expect(Number(draggedOpacity)).toBeLessThan(80);
+
+  await undoButton.click();
+  await expect(opacitySlider).toHaveAttribute("aria-valuenow", "100");
+  await expect(undoButton).toBeDisabled();
+
+  await redoButton.click();
+  await expect(opacitySlider).toHaveAttribute("aria-valuenow", String(draggedOpacity));
+  await expect(redoButton).toBeDisabled();
+});
+
+test("undoes and redoes every kind of change with the keyboard", async ({ page }) => {
+  await page.getByLabel("Color of Violins").fill("#ff0000");
+  await getNameInput(page, "Violins").fill("Solo");
+  await page.keyboard.press("Enter");
+  await page.getByRole("button", { name: "Show only Cellos" }).click();
+  await expectNoteColorInPreview(page, VIOLIN_PITCH, BACKGROUND_COLOR);
+
+  await page.keyboard.press("ControlOrMeta+z");
+  await expectNoteColorInPreview(page, VIOLIN_PITCH, [255, 0, 0]);
+  await page.keyboard.press("ControlOrMeta+z");
+  await expect(getNameInput(page, "Violins")).toHaveValue("Violins");
+  await page.keyboard.press("ControlOrMeta+z");
+  await expect(page.getByLabel("Color of Violins")).not.toHaveValue("#ff0000");
+  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
+
+  await page.keyboard.press("ControlOrMeta+Shift+z");
+  await expect(page.getByLabel("Color of Violins")).toHaveValue("#ff0000");
+  await page.keyboard.press("ControlOrMeta+y");
+  await expect(getNameInput(page, "Solo")).toHaveValue("Solo");
+});
+
+test("undoes the text, not the settings, while writing a name", async ({ page }) => {
+  await page.getByRole("button", { name: "Hide Cellos" }).click();
+  await getNameInput(page, "Violins").click();
+  await page.keyboard.type("x");
+
+  await page.keyboard.press("ControlOrMeta+z");
+
+  await expect(getNameInput(page, "Violins")).toHaveValue("Violins");
+  await expect(page.getByRole("button", { name: "Show Cellos" })).toBeVisible();
+});
```

Durante un arrastre, **Undo** sigue como estaba y se activa al soltar: el paso entra al historial al terminar el gesto. Si se presiona Ctrl+Z a mitad del arrastre, `undo` lo cierra primero y vuelve al valor inicial.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores.
2. `auto (command)` — `npm run test:e2e` → pasan los 3 recorridos nuevos y todos los anteriores, incluido el que mide el botón **Import MIDI** con una ventana de 900 px.
3. `manual` — el selector de color en Chrome de Windows, porque es una ventana del sistema que Playwright no abre. 1. Abrir http://localhost:5173 e importar un MIDI. 2. Hacer clic en el color de una pista y mover el cursor por el área de colores durante unos segundos. Expected: la preview cambia mientras se mueve. 3. Cerrar el selector con un clic fuera. Expected: **Undo** se activa. 4. Presionar Ctrl+Z una vez. Expected: vuelve el color original, no uno intermedio, y **Undo** se desactiva.

**Known uncertainty.** El momento en que Chrome emite `change` al cerrar el selector se conoce por la especificación de HTML, no por una prueba. Si al cerrarlo **Undo** no se activa, el gesto se cierra igual al quitar el foco del color o al hacer el siguiente cambio, así que el historial queda correcto. Bastaría con anotarlo o revisar `TrackColorInput`.

**Suggested commit name:** `feat: undo and redo from the screen and the keyboard`

---

### Step 7 — Confirmar antes de reemplazar una obra con ajustes

Los ajustes todavía no se guardan. Soltar un archivo por error sobre la ventana los borraría, y no se pueden recuperar con deshacer porque el historial es de cada obra.

**What we'll implement:**
- Extraer a `AlertDialogWindow` el velo y el recuadro que ya usa el diálogo de exportación, y usarlo allí.
- Crear `ReplaceWorkDialog`, con **Cancel** y **Replace**.
- `App` lee primero el archivo nuevo. Si es válido y hay ajustes, pregunta; si no, reemplaza como hoy.
- Con el diálogo abierto se desactivan los atajos y se ignoran otros archivos soltados.
- Un recorrido que cubre cancelar, reemplazar y no preguntar cuando no hace falta.

**New** `src/shared/AlertDialogWindow.tsx`
```tsx
import { AlertDialog } from "radix-ui";
import type { ComponentProps } from "react";

type AlertDialogWindowProps = Pick<
  ComponentProps<typeof AlertDialog.Content>,
  "children" | "onEscapeKeyDown"
>;

/** The look shared by every dialog that covers the app. Goes inside an AlertDialog.Root. */
export function AlertDialogWindow({ children, onEscapeKeyDown }: AlertDialogWindowProps) {
  return (
    <AlertDialog.Portal>
      <AlertDialog.Overlay className="fixed inset-0 bg-overlay" />
      <AlertDialog.Content
        className="fixed top-1/2 left-1/2 flex w-md max-w-[90vw] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded border border-outline bg-surface-raised p-6 text-content"
        onEscapeKeyDown={onEscapeKeyDown}
      >
        {children}
      </AlertDialog.Content>
    </AlertDialog.Portal>
  );
}
```

**Modified** `src/export/VideoExportDialog.tsx`
```diff
@@ -1,4 +1,5 @@
 import { AlertDialog, Progress } from "radix-ui";
+import { AlertDialogWindow } from "../shared/AlertDialogWindow";
 import type { VideoExportState } from "./use-video-export";
 import { describeRemainingTime, type ExportProgress } from "./video-export-schedule";
 
@@ -17,28 +18,24 @@ const TITLES: Record<VideoExportState["status"], string> = {
 export function VideoExportDialog({ state, onCancel, onDismiss }: VideoExportDialogProps) {
   const isExporting = state.status === "exporting";
   return (
     <AlertDialog.Root open onOpenChange={isExporting ? onCancel : onDismiss}>
-      <AlertDialog.Portal>
-        <AlertDialog.Overlay className="fixed inset-0 bg-overlay" />
-        <AlertDialog.Content
-          className="fixed top-1/2 left-1/2 flex w-md max-w-[90vw] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded border border-outline bg-surface-raised p-6 text-content"
-          onEscapeKeyDown={(event) => {
-            // A stray key must not throw away a long export.
-            if (isExporting) {
-              event.preventDefault();
-            }
-          }}
-        >
-          <AlertDialog.Title className="font-semibold">{TITLES[state.status]}</AlertDialog.Title>
-          {state.status === "exporting" && <ExportProgressBar progress={state.progress} />}
-          <AlertDialog.Description className="break-words text-content-muted">
-            {describeState(state)}
-          </AlertDialog.Description>
-          <AlertDialog.Cancel className="cursor-pointer self-end rounded border border-outline px-3 py-1.5">
-            {isExporting ? "Cancel" : "Close"}
-          </AlertDialog.Cancel>
-        </AlertDialog.Content>
-      </AlertDialog.Portal>
+      <AlertDialogWindow
+        onEscapeKeyDown={(event) => {
+          // A stray key must not throw away a long export.
+          if (isExporting) {
+            event.preventDefault();
+          }
+        }}
+      >
+        <AlertDialog.Title className="font-semibold">{TITLES[state.status]}</AlertDialog.Title>
+        {state.status === "exporting" && <ExportProgressBar progress={state.progress} />}
+        <AlertDialog.Description className="break-words text-content-muted">
+          {describeState(state)}
+        </AlertDialog.Description>
+        <AlertDialog.Cancel className="cursor-pointer self-end rounded border border-outline px-3 py-1.5">
+          {isExporting ? "Cancel" : "Close"}
+        </AlertDialog.Cancel>
+      </AlertDialogWindow>
     </AlertDialog.Root>
   );
 }
```

**New** `src/app/ReplaceWorkDialog.tsx`
```tsx
import { AlertDialog } from "radix-ui";
import { AlertDialogWindow } from "../shared/AlertDialogWindow";

interface ReplaceWorkDialogProps {
  /** The file that would replace the current work. */
  fileName: string;
  onReplace: () => void;
  /** Called after either answer. */
  onClose: () => void;
}

export function ReplaceWorkDialog({ fileName, onReplace, onClose }: ReplaceWorkDialogProps) {
  return (
    <AlertDialog.Root open onOpenChange={onClose}>
      <AlertDialogWindow>
        <AlertDialog.Title className="font-semibold">Replace the current work?</AlertDialog.Title>
        <AlertDialog.Description className="break-words text-content-muted">
          {`Importing ${fileName} discards the changes you made to the current tracks.`}
        </AlertDialog.Description>
        <div className="flex justify-end gap-2">
          <AlertDialog.Cancel className="cursor-pointer rounded border border-outline px-3 py-1.5">
            Cancel
          </AlertDialog.Cancel>
          <AlertDialog.Action
            className="cursor-pointer rounded bg-accent px-3 py-1.5 font-medium text-accent-content"
            onClick={onReplace}
          >
            Replace
          </AlertDialog.Action>
        </div>
      </AlertDialogWindow>
    </AlertDialog.Root>
  );
}
```

**Modified** `src/app/App.tsx`
```diff
@@ -8,24 +8,31 @@
 import { formatPlaybackTime } from "../shared/format-playback-time";
 import { ImportMidiButton } from "./ImportMidiButton";
 import { type ImportedWork, importMidiFile } from "./import-midi-file";
+import { ReplaceWorkDialog } from "./ReplaceWorkDialog";
 import { useMidiFileDrop } from "./use-midi-file-drop";
 import { Workspace } from "./Workspace";
 
 export function App() {
   const [importedWork, setImportedWork] = useState<ImportedWork | null>(null);
+  const [workToConfirm, setWorkToConfirm] = useState<ImportedWork | null>(null);
   const [importErrorMessage, setImportErrorMessage] = useState<string | null>(null);
   const isExportAvailable = useVideoExportAvailability();
   const videoExport = useVideoExport();
-  const areShortcutsEnabled = videoExport.state === null;
+  const areShortcutsEnabled = videoExport.state === null && workToConfirm === null;
 
   async function handleMidiFile(file: File) {
-    // The export dialog covers the app, but a file can still be dropped on it.
-    if (videoExport.state) {
+    // A dialog covers the app, but a file can still be dropped on it.
+    if (videoExport.state || workToConfirm) {
       return;
     }
     try {
-      setImportedWork(await importMidiFile(file));
+      const newWork = await importMidiFile(file);
       setImportErrorMessage(null);
+      if (importedWork?.settingsEditor.hasChanges()) {
+        setWorkToConfirm(newWork);
+      } else {
+        setImportedWork(newWork);
+      }
     } catch (error) {
       setImportErrorMessage(
         error instanceof MidiImportError ? error.message : "The file could not be read.",
@@ -90,6 +97,13 @@ export function App() {
           onDismiss={videoExport.dismiss}
         />
       )}
+      {workToConfirm && (
+        <ReplaceWorkDialog
+          fileName={workToConfirm.fileName}
+          onReplace={() => setImportedWork(workToConfirm)}
+          onClose={() => setWorkToConfirm(null)}
+        />
+      )}
     </div>
   );
 }
```

**Modified** `e2e/track-settings.spec.ts`
```diff
@@ -178,3 +178,28 @@
   await expect(getNameInput(page, "Violins")).toHaveValue("Violins");
   await expect(page.getByRole("button", { name: "Show Cellos" })).toBeVisible();
 });
+
+test("asks before replacing a work with changes", async ({ page }) => {
+  const dialog = page.getByRole("alertdialog", { name: "Replace the current work?" });
+  await page.getByRole("button", { name: "Hide Violins" }).click();
+
+  await importDuet(page, "other.mid");
+  await expect(dialog).toBeVisible();
+  await page.keyboard.press("ControlOrMeta+z");
+  await dialog.getByRole("button", { name: "Cancel" }).click();
+  await expect(dialog).toBeHidden();
+  await expect(page.getByText("duet.mid · 2 tracks · 0:10")).toBeVisible();
+  await expect(page.getByRole("button", { name: "Show Violins" })).toBeVisible();
+
+  await importDuet(page, "other.mid");
+  await dialog.getByRole("button", { name: "Replace" }).click();
+  await expect(dialog).toBeHidden();
+  await expect(page.getByText("other.mid · 2 tracks · 0:10")).toBeVisible();
+  await expect(page.getByRole("button", { name: "Hide Violins" })).toBeVisible();
+  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
+
+  // Nothing has changed in the new work, so there is nothing to lose.
+  await importDuet(page, "third.mid");
+  await expect(page.getByText("third.mid · 2 tracks · 0:10")).toBeVisible();
+  await expect(dialog).toBeHidden();
+});
```

El archivo se lee antes de preguntar. Al revés, el usuario podría aceptar perder sus ajustes por un archivo que ni siquiera es un MIDI. Al presionar **Replace**, Radix llama primero a `onReplace` y después cierra, lo que ejecuta `onClose`.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores.
2. `auto (command)` — `npm run test:e2e` → pasa el recorrido nuevo y todos los anteriores. Los de exportación confirman que su diálogo sigue igual tras extraer la ventana común.

**Suggested commit name:** `feat: ask before replacing a work with changes`

---

### Step 8 — Probar que el video respeta los ajustes

El recorrido que compara la preview con el video usa los ajustes iniciales. Si alguien rompiera el envío de los ajustes al Worker, por ejemplo mandando siempre los iniciales, seguiría pasando.

**What we'll implement:**
- Una función que lee, en el primer cuadro del MP4, el color de una nota.
- Un recorrido que cambia color y opacidad de una pista, oculta la otra, exporta y compara el video con la preview.

**Modified** `e2e/export-video.spec.ts`
```diff
@@ -5,6 +5,14 @@
   createNoteOn,
   createTrackName,
 } from "../test-support/midi-file-builder";
+import {
+  BACKGROUND_COLOR,
+  expectNoteColorInPreview,
+  locateNoteAtStart,
+  measureColorDistance,
+  type RgbColor,
+  readNoteColorInPreview,
+} from "../test-support/note-colors";
 
 const TICKS_PER_SECOND = 960;
 const PREVIOUS_VIDEO_TEXT = "previous video";
@@ -73,6 +81,30 @@ async function readVideoProperties(page: Page) {
     return { width: video.videoWidth, height: video.videoHeight, duration: video.duration };
   });
 }
+
+/** Reads the first frame of the video, where the note of that pitch sounds. */
+async function readNoteColorInVideo(page: Page, pitch: number): Promise<RgbColor> {
+  return page.evaluate(async ({ horizontalFraction, verticalFraction }): Promise<RgbColor> => {
+    const storageFolder = await navigator.storage.getDirectory();
+    const file = await (await storageFolder.getFileHandle("steady.mp4")).getFile();
+    const video = document.createElement("video");
+    video.src = URL.createObjectURL(file);
+    await new Promise((resolve, reject) => {
+      video.onseeked = resolve;
+      video.onerror = reject;
+      video.currentTime = 0.5 / 60;
+    });
+    const context = new OffscreenCanvas(video.videoWidth, video.videoHeight).getContext("2d");
+    if (!context) {
+      throw new Error("The browser could not create a canvas.");
+    }
+    context.drawImage(video, 0, 0);
+    const x = Math.floor(video.videoWidth * horizontalFraction);
+    const y = Math.floor(video.videoHeight * verticalFraction);
+    const [red, green, blue] = context.getImageData(x, y, 1, 1).data;
+    return [red, green, blue];
+  }, locateNoteAtStart(pitch));
+}
 
 /** Average difference per color channel, from 0 to 255, between an image and a video frame. */
 async function measureDifferenceFromVideo(page: Page, imageBytes: Buffer, timeSeconds: number) {
@@ -259,3 +291,29 @@ test("ignores a second click while the file is being chosen", async ({ page }) =
     .poll(() => page.evaluate(() => (window as unknown as { choiceCount: number }).choiceCount))
     .toBe(2);
 });
+
+test("exports the colors, opacities and hidden tracks of the preview", async ({ page }) => {
+  await openWork(page, 6);
+  await page.getByLabel("Color of Track from 72").fill("#ff0000");
+  await page.getByRole("slider", { name: "Opacity of Track from 72" }).focus();
+  for (let pressCount = 0; pressCount < 3; pressCount += 1) {
+    await page.keyboard.press("PageDown");
+  }
+  await page.getByRole("button", { name: "Hide Track from 48" }).click();
+  // Red at 70% over the background.
+  await expectNoteColorInPreview(page, 72, [182, 4, 5]);
+  await expectNoteColorInPreview(page, 48, BACKGROUND_COLOR);
+  const previewColor = await readNoteColorInPreview(page, 72);
+
+  await startExport(page);
+  await expect(page.getByRole("alertdialog", { name: "Video exported" })).toBeVisible({
+    timeout: 150_000,
+  });
+
+  // Encoding shifts the colors a little. Ignoring a setting would shift them by 70 or more.
+  const allowedDistance = 20;
+  const videoColor = await readNoteColorInVideo(page, 72);
+  expect(measureColorDistance(videoColor, previewColor)).toBeLessThan(allowedDistance);
+  const hiddenTrackColor = await readNoteColorInVideo(page, 48);
+  expect(measureColorDistance(hiddenTrackColor, BACKGROUND_COLOR)).toBeLessThan(allowedDistance);
+});
```

**Verify:**
1. `auto (command)` — `npm run check` → sin errores.
2. `auto (command)` — `npm run test:e2e -- --project=chrome` → pasan los recorridos de exportación, incluido el nuevo.

**Known uncertainty.** No se sabe cuánto desvía la codificación un rojo intenso. Si la distancia supera 20, primero hay que mirar el valor real: cerca de 25 es codificación, y basta ajustar el límite y anotar la medida; cerca de 70, los ajustes no llegaron al Worker.

**Suggested commit name:** `test: cover the track settings in the exported video`

## Verification

1. `auto (command)` — `npm run check` → tipos, linter y pruebas unitarias sin errores.
2. `auto (command)` — `npm run build` → termina bien, con el Worker en `dist/assets/`.
3. `auto (command)` — `npm run test:e2e` → pasan todos los recorridos. Cubren los requisitos así:
   - Color y opacidad inmediatos en la preview: «shows a new color and opacity in the preview».
   - Pista oculta en la preview: «hides a track, shows only one and shows all».
   - El MP4 coincide con la preview: «exports the colors, opacities and hidden tracks of the preview».
   - Nombre visible y original: «renames a track and keeps its original name».
   - Deshacer y rehacer con botones y teclado: los tres recorridos del paso 6.
   - No perder ajustes al importar: «asks before replacing a work with changes».
4. `manual` — fluidez con 100 pistas en Chrome de Windows, porque necesita la tarjeta gráfica real. 1. Seguir «Cómo medir» de `docs/performance.md` con `stress-test.mid` y el panel a la vista. Expected: al menos 95 % de los cuadros a tiempo. 2. Con la obra en reproducción, arrastrar la opacidad de una pista durante 10 segundos. Expected: el control sigue al cursor y la preview no se detiene. Si baja de 95 %, anotar ambos valores antes de seguir: la lista tendría que dibujar solo las filas visibles.
5. `manual` — sobre la versión compilada (`npm run build` y `npx vite preview`), ajustar una obra propia, exportarla y abrir el MP4 en un reproductor común. La ventana «Guardar como» no se puede automatizar. Expected: se ven los mismos colores, opacidades y pistas ocultas que en la preview.
