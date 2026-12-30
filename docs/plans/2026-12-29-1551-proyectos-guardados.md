# El compositor cierra el navegador y retoma su trabajo desde una lista de proyectos

## Context

**Cómo funciona hoy.** Al importar, `src/app/import-midi-file.ts` lee los bytes del MIDI y crea un `ImportedWork`: la obra (`MusicalWork`), un reloj, y un `ProjectSettingsEditor` con los ajustes iniciales. `App` lo guarda en un `useState` y se lo pasa a `Workspace`, que muestra la preview, los controles y el panel de pistas. Cada cambio del panel pasa por el editor, que lleva el historial.

**Qué falta.** Todo eso vive en la memoria de la pestaña: al recargar o cerrar, se pierde. Por eso importar otro MIDI hoy pide confirmar.

**La solución.** Cada MIDI importado crea un proyecto, que se guarda solo en el navegador. La app parte en una lista desde la que se abren, renombran y eliminan proyectos.

**La idea clave: se guarda el archivo MIDI original y los ajustes, nunca la obra ya leída.** Al abrir, la obra se vuelve a leer del MIDI con el mismo código que al importar. Así, cuando un paso futuro necesite otro dato del MIDI, como la velocity, los proyectos antiguos también lo tendrán. Los ajustes ya son datos simples, así que se guardan tal cual. Los que falten en un proyecto antiguo se completan con su valor inicial.

Source: `docs/roadmaps/2026-12-27-1433-midi-to-video.md`, step 4.

## Agreed decisions

- **Dexie 4.4 sobre IndexedDB.** (Roadmap)
- **El historial de deshacer parte de cero al abrir.** («Parte de cero»)
- **Un proyecto abierto en otra pestaña no se abre: se avisa.** («Avisar y no abrirlo»)
- **La app parte en la lista de proyectos**, también al recargar. («La lista de proyectos», «Vuelve a la lista»)
- **Importar crea siempre otro proyecto**, y desaparece «Replace the current work?». («Crear otro proyecto»)
- **Si no se puede guardar, se avisa y se puede seguir**, con reintento en cada cambio, un botón «Try again» y la pregunta del navegador al cerrar. («Avisar y dejar seguir»)
- **Se guardan el MIDI, el nombre y los ajustes; la posición no.** («Nada más»)
- **Se renombra solo desde la lista.** El nombre parte con el del archivo, sin «.mid». («Solo desde la lista»)
- **Detalles aceptados con el resumen** («Acepto»):
  - La lista muestra nombre, pistas, duración y fecha del último cambio, con el más reciente primero. Abrir sin cambiar nada no altera el orden. Vacía, muestra la invitación actual a importar.
  - Soltar un archivo crea un proyecto en la lista o con otro abierto. El mismo MIDI dos veces crea dos proyectos. Se permiten nombres repetidos.
  - El botón «Projects» de la cabecera vuelve a la lista.
  - Nombre: Enter o salir del campo confirma, Escape cancela y vacío conserva el anterior. No se deshace con Ctrl+Z. El video propone el nombre del proyecto.
  - Eliminar pide confirmación y es definitivo.
  - Un proyecto abierto en otra pestaña tampoco se renombra ni se elimina. Las listas de todas las pestañas se actualizan solas.
  - Se guarda medio segundo después del último cambio, y de inmediato al volver a la lista u ocultar la pestaña.
  - Con cambios que no se pudieron guardar, volver a la lista o importar pide confirmar. Si no cabe ni el MIDI, el proyecto se abre igual, con el aviso.
  - La app pide al navegador que no borre los proyectos por su cuenta.
  - Un proyecto ilegible muestra un error y no se borra ni afecta a los demás.
  - El guardado se prueba en un navegador real, sin una base de datos simulada.

**Precisiones confirmadas al revisar el plan** («Estoy de acuerdo»):

- **Renombrar no cambia la fecha ni el orden.** Si la fila saltara al primer lugar al confirmar el nombre, el clic que lo confirma caería sobre otra fila. Es el mismo defecto que se corrigió en el panel de pistas.
- **El aviso de «abierto en otra pestaña» tarda medio segundo.** Ese margen permite que renombrar y pulsar «Open» de inmediato funcione (paso 2).

**Precisiones del plan de pruebas:**

- **Un cambio hecho mientras se guarda también se guarda antes de salir.** (2026-12-29, test plan)
- **Al renombrar o eliminar, el aviso nombra el proyecto**, porque puede llegar cuando ya se abrió otro: «busy could not be renamed. It is open in another tab.» (2026-12-29, test plan)
- **Soltar un MIDI con «Delete this project?» abierto lo importa.** La pregunta desaparece y no se elimina nada. (2026-12-29, test plan)

**Precisiones de la implementación:**

- **La lista abre la base de datos de forma explícita**, para mostrar «The saved projects could not be read.» cuando el navegador no puede abrirla. (2026-12-30, while implementing step 6)

## Approach

De adentro hacia afuera. Primero, que los ajustes se puedan completar y observar (1). Luego, guardar y leer proyectos (2), y decidir cuándo se guarda (3). Con eso, la app crea proyectos al importar (4), muestra la lista (5) y maneja los fallos (6).

Dos carpetas nuevas: `src/project-storage/`, la única que conoce Dexie, y `src/project-list/`, con la pantalla de la lista. Los archivos van en una tabla aparte de los proyectos: así, cambiar un color no reescribe un video de fondo de cientos de MB, y listar no los carga.

## Out of scope

- Archivo de proyecto descargable (paso 23), plantillas (paso 25) y reemplazar el MIDI (paso 24).
- Guardar la mezcla o el fondo (pasos 7 y 11). La tabla de archivos ya los admite.
- Duplicar proyectos, buscar en la lista, direcciones por proyecto y mostrar cuánto espacio queda: no se eligieron.
- Actualizar el roadmap: se hace al integrar la rama. El paso 3 sigue marcado como «Pending» aunque ya está en `main`.

## Risks and open items

- **Risk:** el código se escribió leyendo tipos y fuentes, sin ejecutarlo → cada Verify lo comprueba. Si Biome pide otro formato u orden de imports, `npm run format` lo resuelve.
- **Risk:** cerrar la pestaña menos de medio segundo después de un cambio puede perderlo, porque el navegador no espera a que termine una escritura → se guarda también en `beforeunload` y al ocultarse la pestaña. Se mide en la Verification final.
- **Risk:** los ajustes se unen a las pistas por su posición. Si un paso futuro cambia qué pistas entrega `readMusicalWork`, o en qué orden, los proyectos guardados mostrarían ajustes en la pista equivocada → queda como convención en `AGENTS.md`.
- **Risk:** el navegador puede negar la protección contra el borrado automático → no se avisa. El respaldo real será el paso 23.
- **Risk:** una pestaña con una versión antigua de la app deja de poder guardar si otra pestaña abre una versión que cambió la estructura de la base de datos → aparece el aviso de fallo. Agregar ajustes o tipos de archivo no cambia esa estructura.

## Files

| File | New / Modified | Step | What changes |
|---|---|---|---|
| `src/project-settings/complete-project-settings.ts` y su prueba | New | 1 | Completa ajustes antiguos |
| `src/project-settings/project-settings-editor.ts` y su prueba | Modified | 1, 4 | Avisa de los cambios; pierde `hasChanges` |
| `package.json` | Modified | 2 | Dexie |
| `package-lock.json` | Generated | 2 | Lo genera `npm install` |
| `src/project-storage/project-database.ts` | New | 2 | Tablas |
| `src/project-storage/project-reservation.ts` | New | 2 | Un proyecto, una pestaña |
| `src/project-storage/project-storage.ts` | New | 2 | Guardar, leer, listar, renombrar y eliminar |
| `src/project-storage/save-failure.ts` y su prueba | New | 3 | Reconoce la falta de espacio |
| `src/project-storage/project-autosave.ts` y su prueba | New | 3 | Decide cuándo guardar |
| `src/project-storage/use-save-before-leaving.ts` | New | 3 | Guarda al ocultar o cerrar la pestaña |
| `src/project-storage/create-project-name.ts` y su prueba | New | 4 | Nombre inicial |
| `src/app/open-project.ts` | New en 4, Modified en 5 | 4, 5 | Crear, abrir y cerrar un proyecto |
| `src/app/use-open-project.ts` | New en 4, Modified en 5 y 6 | 4, 5, 6 | Qué proyecto está en pantalla |
| `src/app/import-midi-file.ts`, `src/app/ReplaceWorkDialog.tsx` | Deleted | 4 | Los reemplaza lo anterior |
| `src/app/App.tsx` | Modified | 4, 5, 6 | Proyecto, lista y fallos |
| `src/app/Workspace.tsx` | Modified | 4 | Recibe el proyecto |
| `src/export/create-video-file-name.ts` y su prueba, `use-video-export.ts` | Modified | 4 | El video toma el nombre del proyecto |
| `e2e/import-midi.spec.ts`, `track-settings.spec.ts`, `export-video.spec.ts` | Modified | 4 | Nombre sin «.mid» y sin confirmación |
| `e2e/project-autosave.spec.ts` | New | 4 | Casos T9 y T10 del plan de pruebas |
| `src/shared/NameInput.tsx` | New | 5 | Campo de nombre, antes solo de pistas |
| `src/track-panel/TrackNameInput.tsx` | Deleted | 5 | Lo reemplaza `NameInput` |
| `src/track-panel/TrackRow.tsx` | Modified | 5 | Usa `NameInput` |
| `src/shared/ConfirmationDialog.tsx` | New | 5 | Diálogo de confirmación |
| `src/shared/describe-work-size.ts` y su prueba | New | 5 | «2 tracks · 0:10» |
| `src/project-storage/use-stored-projects.ts` | New en 5, Modified en 6 | 5, 6 | La lista, siempre al día; en 6, el arreglo de la base que no abre |
| `src/project-list/ProjectList.tsx`, `ProjectRow.tsx` | New | 5 | Pantalla de la lista |
| `AGENTS.md` | Modified | 2, 5 | Carpetas y convenciones |
| `e2e/saved-projects.spec.ts` | New en 5, Modified en 6 | 5, 6 | Recorridos, con los del plan de pruebas |
| `e2e/export-video.spec.ts` | Modified | 5 | Caso T7 del plan de pruebas |
| `src/project-storage/SaveFailureNotice.tsx` | New | 6 | Aviso con «Try again» |

## How to verify

- **Run the app:** `npm run dev` → http://localhost:5173. La inicia el usuario; la implementación solo comprueba que responde.
- **Data:** las pruebas construyen sus MIDI con `test-support/midi-file-builder.ts`. Para lo manual sirve cualquier MIDI propio, o `stress-test.mid`, que crea `npm run generate:stress-midi`; git lo ignora.
- **Login:** not needed.
- **Integrations:** all off. La app no llama a ningún servidor.
- **Dónde queda lo guardado:** en la base de datos `midi-project-visualizer` de IndexedDB, visible en Chrome en DevTools → **Application** → **IndexedDB**. Las pruebas de Playwright usan un perfil temporal por prueba: no tocan los proyectos del usuario. Lo manual sí crea proyectos en su Chrome; se eliminan desde la lista, o con **Application** → **Storage** → **Clear site data**.
- **Playwright:** `npm run test:e2e`. Con `-- --headed` se ven en una ventana.

## Steps index

1. **Preparar los ajustes para guardarse.** Permite completar ajustes de una versión anterior y enterarse de cada cambio.
2. **Guardar y leer proyectos en el navegador.** Crea la base de datos y sus operaciones, y reserva cada proyecto para una sola pestaña.
3. **Decidir cuándo se guarda.** Junta los cambios seguidos en un solo guardado, evita que se crucen y detecta los fallos.
4. **Crear un proyecto al importar.** La app guarda sola cada MIDI importado y sus ajustes, y deja de pedir confirmación.
5. **Mostrar la lista de proyectos.** Permite abrir, renombrar y eliminar, y volver a la lista desde un proyecto.
6. **Avisar cuando no se puede guardar.** Muestra el problema, deja reintentar y evita perder cambios sin querer.

## Steps

### Step 1 — Preparar los ajustes para guardarse

Los pasos siguientes del roadmap agregarán ajustes. Un proyecto guardado hoy no los tendrá, y sin esta pieza la app leería `undefined` donde espera un número. Además, para guardar solo hay que enterarse de cada cambio.

**What we'll implement:**
- Crear `completeProjectSettings`, que toma los ajustes guardados y los iniciales, y agrega lo que falta en el proyecto y en cada pista.
- Agregar a `ProjectSettingsEditor` el método `subscribe`, que avisa de cada cambio.
- Exportar `haveSameContent`, que el paso 3 usa para no guardar dos veces lo mismo.

**New** `src/project-settings/complete-project-settings.ts`
```ts
/**
 * Fills in what the settings of a saved project lack. It is used when a project is
 * opened, because an older version of the app, with fewer settings, may have saved it.
 */

import type { ProjectSettings } from "./project-settings";

/** Despite their type, saved settings may lack the ones added to the app later. */
export function completeProjectSettings(
  savedSettings: ProjectSettings,
  defaultSettings: ProjectSettings,
): ProjectSettings {
  return {
    ...defaultSettings,
    ...savedSettings,
    tracks: defaultSettings.tracks.map((defaultTrack, trackIndex) => ({
      ...defaultTrack,
      ...savedSettings.tracks[trackIndex],
    })),
  };
}
```

**New** `src/project-settings/complete-project-settings.test.ts`
```ts
/** Checks that projects saved by older versions of the app get the settings they lack. */

import { expect, it } from "vitest";
import { completeProjectSettings } from "./complete-project-settings";
import type { ProjectSettings, TrackSettings } from "./project-settings";

const defaultTrack: TrackSettings = {
  visibleName: "Violins",
  color: "#559ee7",
  opacityPercentage: 100,
  isHidden: false,
};

it("keeps every saved setting", () => {
  const savedSettings: ProjectSettings = {
    tracks: [{ visibleName: "Solo", color: "#ff0000", opacityPercentage: 0, isHidden: true }],
  };

  expect(completeProjectSettings(savedSettings, { tracks: [defaultTrack] })).toEqual(savedSettings);
});

it("uses the default value of a setting that did not exist when saving", () => {
  const savedSettings = {
    tracks: [{ visibleName: "Solo", color: "#ff0000" }],
  } as unknown as ProjectSettings;

  expect(completeProjectSettings(savedSettings, { tracks: [defaultTrack] })).toEqual({
    tracks: [{ visibleName: "Solo", color: "#ff0000", opacityPercentage: 100, isHidden: false }],
  });
});

it("returns one setting per track of the work", () => {
  const defaultSettings = { tracks: [defaultTrack, defaultTrack] };

  expect(completeProjectSettings({ tracks: [] }, defaultSettings)).toEqual(defaultSettings);
});
```

**Modified** `src/project-settings/project-settings-editor.ts`
```diff
@@ -1,3 +1,8 @@
+/**
+ * Holds the settings of the open project and their undo history. The track panel, the
+ * undo buttons and the shortcuts change them here, and the automatic saving watches them.
+ */
+
 import { temporal } from "zundo";
 import { createStore } from "zustand";
 import type { ProjectSettings } from "./project-settings";
@@ -26,6 +31,11 @@
     return this.store.getState();
   }
 
+  /** Calls the function after every change, undoing included. Returns how to stop. */
+  subscribe(onChange: () => void): () => void {
+    return this.store.subscribe(onChange);
+  }
+
   hasChanges(): boolean {
     return !haveSameContent(this.getSettings(), this.store.getInitialState());
   }
@@ -82,6 +92,6 @@
 }
 
 /** Settings are plain data whose keys always come in the same order, so their text is enough. */
-function haveSameContent(first: ProjectSettings, second: ProjectSettings): boolean {
+export function haveSameContent(first: ProjectSettings, second: ProjectSettings): boolean {
   return JSON.stringify(first) === JSON.stringify(second);
 }
```

**Modified** `src/project-settings/project-settings-editor.test.ts`
```diff
@@ -1,3 +1,5 @@
+/** Checks that every change of the settings can be undone, redone and watched. */
+
 import { beforeEach, describe, expect, it } from "vitest";
 import { changeTrack, type ProjectSettings } from "./project-settings";
 import { ProjectSettingsEditor } from "./project-settings-editor";
@@ -97,4 +99,16 @@
     expect(countUndoSteps()).toBe(0);
   });
 
+  it("tells about every change until asked to stop", () => {
+    const seenOpacities: number[] = [];
+    const stop = editor.subscribe(() => seenOpacities.push(getOpacity()));
+
+    editor.apply(setOpacity(80));
+    editor.undo();
+    stop();
+    editor.apply(setOpacity(30));
+
+    expect(seenOpacities).toEqual([80, 100]);
+  });
+
   it("knows whether the settings differ from the initial ones", () => {
```

`haveSameContent` compara texto, así que depende del orden de las claves. `completeProjectSettings` lo respeta: al copiar un objeto sobre otro, las claves que ya existen conservan su lugar, y ese lugar es el de los ajustes iniciales.

**La trampa:** leer directamente `project.settings` al abrir. Funciona hoy y falla recién cuando un paso futuro agregue un ajuste.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores; pasan las cuatro pruebas nuevas y las anteriores.
2. `manual (happy path)` — Deferred to step 5: aún no se guarda nada. Su recorrido reabre un proyecto con sus ajustes, que pasan por esta función.

**Suggested commit name:** `feat: complete and watch the settings of a project`

---

### Step 2 — Guardar y leer proyectos en el navegador

IndexedDB es la base de datos del navegador: guarda objetos y archivos grandes, y sobrevive al cierre. Dexie la hace más simple de usar. Este paso crea las operaciones; todavía nadie las llama.

**Left half-done:** la app no usa nada de esto hasta el paso 4.

**What we'll implement:**
- Instalar `dexie` 4.4.7.
- Crear la base de datos con dos tablas: `projects`, con nombre, fecha, resumen y ajustes; y `projectFiles`, con los archivos de cada proyecto, por ahora solo el MIDI.
- Crear `reserveProject`, que reserva un proyecto para esta pestaña o lanza `ProjectInUseError`.
- Crear las operaciones `saveProject`, `listProjects`, `readProject`, `renameProject` y `deleteProject`. Las dos últimas reservan el proyecto mientras trabajan.
- Pedir al navegador que no borre lo guardado, la primera vez que se guarda cada proyecto.
- Anotar en `AGENTS.md` la carpeta y las reglas para no romper proyectos guardados.

**Modified** `package.json`
```diff
@@ -20,5 +20,6 @@
   },
   "dependencies": {
+    "dexie": "4.4.7",
     "mediabunny": "1.66.8",
     "midi-file": "1.2.4",
     "pixi.js": "8.24.0",
```

**New** `src/project-storage/project-database.ts`
```ts
/**
 * Defines the browser database that keeps the projects: its tables and what each row
 * holds. Only the other files of this folder use it.
 */

import { Dexie, type Table } from "dexie";
import type { ProjectSettings } from "../project-settings/project-settings";

export interface StoredProject {
  id: string;
  name: string;
  /** Milliseconds since 1970. Renaming doesn't count as a change. */
  lastChangedAt: number;
  /** The track count and the duration let the list describe a project without its MIDI. */
  trackCount: number;
  durationSeconds: number;
  settings: ProjectSettings;
}

/** Files live apart from the projects, so that changing a color doesn't write them again. */
export interface StoredProjectFile {
  projectId: string;
  /** What the file is for. A project has at most one of each kind. */
  kind: "midi";
  content: Blob;
}

type ProjectDatabase = Dexie & {
  projects: Table<StoredProject, string>;
  projectFiles: Table<StoredProjectFile, [projectId: string, kind: string]>;
};

export const projectDatabase = new Dexie("midi-project-visualizer") as ProjectDatabase;

// These texts list only the keys and indexes. A new field needs no change here;
// a new index does, in a new version, without touching this one.
projectDatabase.version(1).stores({
  projects: "id, lastChangedAt",
  projectFiles: "[projectId+kind], projectId",
});
```

**New** `src/project-storage/project-reservation.ts`
```ts
/**
 * Makes sure that only one tab works with a project at a time. It is used to open,
 * rename and delete projects, so that no tab overwrites the work of another.
 */

/** Enough for a rename that is finishing, for example when "Open" is clicked right after. */
const MAXIMUM_WAIT_MILLISECONDS = 500;

export class ProjectInUseError extends Error {
  override name = "ProjectInUseError";

  constructor() {
    super("This project is open in another tab.");
  }
}

/**
 * Returns the function that frees the project. The browser also frees it when the
 * tab closes, even after a crash.
 */
export function reserveProject(projectId: string): Promise<() => void> {
  return new Promise((resolve, reject) => {
    navigator.locks
      .request(
        `project:${projectId}`,
        { signal: AbortSignal.timeout(MAXIMUM_WAIT_MILLISECONDS) },
        // The browser keeps the lock until this promise ends.
        () => new Promise<void>((release) => resolve(release)),
      )
      .catch((error: unknown) => reject(isTimeout(error) ? new ProjectInUseError() : error));
  });
}

/** The message for the user when a project could not be opened. */
export function describeProjectFailure(error: unknown, defaultMessage: string): string {
  return error instanceof ProjectInUseError ? error.message : defaultMessage;
}

function isTimeout(error: unknown): boolean {
  return error instanceof DOMException && error.name === "TimeoutError";
}
```

**New** `src/project-storage/project-storage.ts`
```ts
/**
 * Saves, reads, lists, renames and deletes the projects kept in the browser. The app
 * uses it to open projects and save them, and the project list to manage them.
 */

import { projectDatabase, type StoredProject } from "./project-database";
import { reserveProject } from "./project-reservation";

const { projects, projectFiles } = projectDatabase;

/** `newMidiFile` is null when the file is already saved. Saves everything or nothing. */
export async function saveProject(project: StoredProject, newMidiFile: Blob | null) {
  await projectDatabase.transaction("rw", projects, projectFiles, async () => {
    await projects.put(project);
    if (newMidiFile) {
      await projectFiles.put({ projectId: project.id, kind: "midi", content: newMidiFile });
    }
  });
  if (newMidiFile) {
    // Without this, the browser may delete the projects when the disk is almost full.
    void navigator.storage.persist();
  }
}

/** The last changed goes first. */
export function listProjects(): Promise<StoredProject[]> {
  return projects.orderBy("lastChangedAt").reverse().toArray();
}

export async function readProject(projectId: string) {
  const [project, midiFile] = await Promise.all([
    projects.get(projectId),
    projectFiles.get([projectId, "midi"]),
  ]);
  if (!project || !midiFile) {
    throw new Error("The project or its MIDI file is missing.");
  }
  return { project, midiFile: midiFile.content };
}

export async function renameProject(projectId: string, name: string) {
  const releaseProject = await reserveProject(projectId);
  try {
    await projects.update(projectId, { name });
  } finally {
    releaseProject();
  }
}

export async function deleteProject(projectId: string) {
  const releaseProject = await reserveProject(projectId);
  try {
    await projectDatabase.transaction("rw", projects, projectFiles, async () => {
      await projects.delete(projectId);
      await projectFiles.where("projectId").equals(projectId).delete();
    });
  } finally {
    releaseProject();
  }
}
```

**Modified** `AGENTS.md`
```diff
@@ -23,3 +23,4 @@
 | `src/video/` | What the video looks like. Only `piano-roll-renderer.ts` imports `pixi.js` |
 | `src/project-settings/` | What the user decides about a work, with undo and redo. Only this folder imports `zustand` and `zundo` |
+| `src/project-storage/` | Keeps the projects in the browser and saves them on their own. Only this folder imports `dexie` |
 | `src/track-panel/` | The list where the user changes each track |
@@ -41,3 +42,7 @@
   be undone. They are plain data, and the `MusicalWork` never changes: it keeps
   what the MIDI file says.
+- **Projects saved by older versions must keep opening.** Give each new setting a
+  default in `createDefaultProjectSettings`. Don't rename a setting or change what its
+  values mean. Don't change which tracks `readMusicalWork` returns, or their order:
+  saved settings are matched to tracks by position.
 - The interface, the code and its comments are in English.
```

**Transacción.** Dentro de `transaction`, todo se guarda o nada se guarda. Sin ella, si no cupiera el MIDI, quedaría en la lista un proyecto imposible de abrir.

**Web Locks** (`navigator.locks`) son reservas con nombre que comparten todas las pestañas del mismo sitio. El navegador las libera solo al cerrarse la pestaña ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API)). La alternativa obvia, anotar «abierto» en la base de datos, falla si el navegador se cierra de golpe: el proyecto quedaría bloqueado para siempre.

**Por qué esperar 500 ms.** Al escribir un nombre y pulsar «Open», el mismo clic confirma el nombre y abre. Sin espera, abrir chocaría con la reserva de renombrar, y la app culparía a otra pestaña que no existe.

**Verify:**
1. `auto (command)` — `npm install` → código 0. `npm ls dexie` → `dexie@4.4.7`.
2. `auto (command)` — `npm run check` y `npm run build` → sin errores.
3. `manual (happy path)` — Deferred to step 5: nada usa estas operaciones todavía. Su recorrido crea, abre, renombra y elimina proyectos, y prueba dos pestañas.

**Suggested commit name:** `feat: keep projects in the browser`

---

### Step 3 — Decidir cuándo se guarda

Guardar en cada cambio escribiría decenas de veces por segundo al arrastrar la opacidad. Y dos guardados a la vez podrían terminar en otro orden y dejar el valor antiguo. `ProjectAutosave` resuelve ambas cosas sin conocer Dexie: recibe la función que guarda, y por eso se prueba sin navegador.

**What we'll implement:**
- Crear `findSaveFailure`, que distingue la falta de espacio de cualquier otro fallo.
- Crear `ProjectAutosave`, que guarda medio segundo después del último cambio, de a un guardado por vez, y omite lo que ya está guardado. `saveNow` guarda de inmediato y dice si quedó todo guardado. Expone el último fallo.
- Crear `useSaveBeforeLeaving`, que guarda al ocultar o cerrar la pestaña, y hace que el navegador pregunte si el último guardado falló.

**New** `src/project-storage/save-failure.ts`
```ts
/**
 * Finds out why a project could not be saved. The automatic saving uses it, so that
 * the app can tell the user whether the problem is a lack of space.
 */

export type SaveFailure = "storage-full" | "unknown";

export function findSaveFailure(error: unknown): SaveFailure {
  return isStorageFull(error) ? "storage-full" : "unknown";
}

function isStorageFull(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  // Dexie may wrap the error of the browser in one of its own.
  return error.name === "QuotaExceededError" || ("inner" in error && isStorageFull(error.inner));
}
```

**New** `src/project-storage/save-failure.test.ts`
```ts
/** Checks that a lack of space is told apart from any other problem when saving. */

import { expect, it } from "vitest";
import { findSaveFailure } from "./save-failure";

const storageFullError = new DOMException("", "QuotaExceededError");

it.each([
  ["the error of the browser", storageFullError, "storage-full"],
  [
    "the same error inside another",
    Object.assign(new Error(), { inner: storageFullError }),
    "storage-full",
  ],
  ["another error", new Error("Closed"), "unknown"],
  ["something that is not an error", undefined, "unknown"],
])("recognizes %s", (_, error, failure) => {
  expect(findSaveFailure(error)).toBe(failure);
});
```

**New** `src/project-storage/project-autosave.ts`
```ts
/**
 * Decides when the open project is saved: shortly after its last change, or at once
 * when the user leaves it. The app creates one for each project it opens.
 */

import type { ProjectSettings } from "../project-settings/project-settings";
import {
  haveSameContent,
  type ProjectSettingsEditor,
} from "../project-settings/project-settings-editor";
import { findSaveFailure, type SaveFailure } from "./save-failure";

const SAVE_DELAY_MILLISECONDS = 500;

interface ProjectAutosaveOptions {
  editor: ProjectSettingsEditor;
  /** What the browser already keeps, or null for a project that was never saved. */
  savedSettings: ProjectSettings | null;
  saveSettings: (settings: ProjectSettings) => Promise<void>;
}

export class ProjectAutosave {
  readonly #editor: ProjectSettingsEditor;
  readonly #saveSettings: (settings: ProjectSettings) => Promise<void>;
  readonly #stopWatchingChanges: () => void;
  readonly #failureListeners = new Set<() => void>();
  #savedSettings: ProjectSettings | null;
  #saveTimer: ReturnType<typeof setTimeout> | undefined;
  #lastSave: Promise<boolean> = Promise.resolve(true);
  #failure: SaveFailure | null = null;

  constructor({ editor, savedSettings, saveSettings }: ProjectAutosaveOptions) {
    this.#editor = editor;
    this.#savedSettings = savedSettings;
    this.#saveSettings = saveSettings;
    this.#stopWatchingChanges = editor.subscribe(() => this.#saveSoon());
  }

  /** Never fails: it tells whether the current settings are saved in the end. */
  saveNow(): Promise<boolean> {
    clearTimeout(this.#saveTimer);
    // One after another: an old save must not finish after a newer one.
    this.#lastSave = this.#lastSave.then(() => this.#saveIfNeeded());
    return this.#lastSave;
  }

  /** Stops saving. What was not saved is lost. */
  stop() {
    clearTimeout(this.#saveTimer);
    this.#stopWatchingChanges();
  }

  /** Why the last save failed, or null when it didn't. */
  readonly getFailure = (): SaveFailure | null => this.#failure;

  readonly subscribeToFailure = (onFailureChange: () => void): (() => void) => {
    this.#failureListeners.add(onFailureChange);
    return () => this.#failureListeners.delete(onFailureChange);
  };

  #saveSoon() {
    clearTimeout(this.#saveTimer);
    this.#saveTimer = setTimeout(() => this.saveNow(), SAVE_DELAY_MILLISECONDS);
  }

  async #saveIfNeeded(): Promise<boolean> {
    try {
      let settings = this.#editor.getSettings();
      // Repeats, because something may change while the project is being saved.
      while (!this.#savedSettings || !haveSameContent(settings, this.#savedSettings)) {
        await this.#saveSettings(settings);
        this.#savedSettings = settings;
        settings = this.#editor.getSettings();
      }
      this.#changeFailure(null);
      return true;
    } catch (error) {
      console.error(error);
      this.#changeFailure(findSaveFailure(error));
      return false;
    }
  }

  #changeFailure(failure: SaveFailure | null) {
    this.#failure = failure;
    for (const notifyListener of this.#failureListeners) {
      notifyListener();
    }
  }
}
```

**New** `src/project-storage/project-autosave.test.ts`
```ts
/** Checks when the automatic saving saves, what it saves and how it recovers from a failure. */

import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { changeTrack, type ProjectSettings } from "../project-settings/project-settings";
import { ProjectSettingsEditor } from "../project-settings/project-settings-editor";
import { ProjectAutosave } from "./project-autosave";

const initialSettings: ProjectSettings = {
  tracks: [{ visibleName: "Violins", color: "#559ee7", opacityPercentage: 100, isHidden: false }],
};

function setOpacity(opacityPercentage: number) {
  return (settings: ProjectSettings) => changeTrack(settings, 0, { opacityPercentage });
}

/** Creates the automatic saving of a project, and notes the opacity of each save. */
function startAutosave({ isAlreadySaved }: { isAlreadySaved: boolean }) {
  const editor = new ProjectSettingsEditor(initialSettings);
  const savedOpacities: number[] = [];
  const saveSettings = vi.fn(async (settings: ProjectSettings) => {
    savedOpacities.push(settings.tracks[0].opacityPercentage);
  });
  const autosave = new ProjectAutosave({
    editor,
    savedSettings: isAlreadySaved ? initialSettings : null,
    saveSettings,
  });
  return { editor, autosave, saveSettings, savedOpacities };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("saves once, half a second after the last of several changes", async () => {
  const { editor, savedOpacities } = startAutosave({ isAlreadySaved: true });

  editor.apply(setOpacity(80));
  await vi.advanceTimersByTimeAsync(400);
  editor.apply(setOpacity(60));
  await vi.advanceTimersByTimeAsync(499);
  expect(savedOpacities).toEqual([]);

  await vi.advanceTimersByTimeAsync(1);
  expect(savedOpacities).toEqual([60]);
});

it("saves a new project without waiting for a change", async () => {
  const { autosave, savedOpacities } = startAutosave({ isAlreadySaved: false });

  expect(await autosave.saveNow()).toBe(true);

  expect(savedOpacities).toEqual([100]);
});

it("doesn't save what is already saved", async () => {
  const { editor, autosave, savedOpacities } = startAutosave({ isAlreadySaved: true });

  await autosave.saveNow();
  editor.apply(setOpacity(80));
  editor.undo();
  await vi.advanceTimersByTimeAsync(500);

  expect(savedOpacities).toEqual([]);
});

it("waits for the current save before starting the next one", async () => {
  const { editor, autosave, saveSettings, savedOpacities } = startAutosave({
    isAlreadySaved: true,
  });
  let finishFirstSave = () => {};
  saveSettings.mockImplementationOnce(async () => {
    await new Promise<void>((resolve) => {
      finishFirstSave = resolve;
    });
    savedOpacities.push(80);
  });

  editor.apply(setOpacity(80));
  const firstSave = autosave.saveNow();
  await vi.advanceTimersByTimeAsync(0);
  editor.apply(setOpacity(60));
  const secondSave = autosave.saveNow();
  await vi.advanceTimersByTimeAsync(0);
  expect(saveSettings).toHaveBeenCalledTimes(1);

  finishFirstSave();
  await Promise.all([firstSave, secondSave]);
  expect(savedOpacities).toEqual([80, 60]);
});

it("tells about a failure until a later save works", async () => {
  const { editor, autosave, saveSettings, savedOpacities } = startAutosave({
    isAlreadySaved: true,
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
  saveSettings.mockRejectedValueOnce(new DOMException("", "QuotaExceededError"));
  const handleFailureChange = vi.fn();
  autosave.subscribeToFailure(handleFailureChange);

  editor.apply(setOpacity(80));
  expect(await autosave.saveNow()).toBe(false);
  expect(autosave.getFailure()).toBe("storage-full");
  expect(handleFailureChange).toHaveBeenCalledTimes(1);

  expect(await autosave.saveNow()).toBe(true);
  expect(autosave.getFailure()).toBeNull();
  expect(savedOpacities).toEqual([80]);
});

it("saves nothing more after stopping", async () => {
  const { editor, autosave, savedOpacities } = startAutosave({ isAlreadySaved: true });

  editor.apply(setOpacity(80));
  autosave.stop();
  editor.apply(setOpacity(60));
  await vi.advanceTimersByTimeAsync(1000);

  expect(savedOpacities).toEqual([]);
});
```

**New** `src/project-storage/use-save-before-leaving.ts`
```ts
/**
 * Saves the open project when its tab is hidden or closed, without waiting for the
 * usual delay. The project screen uses it.
 */

import { useEffect } from "react";
import type { ProjectAutosave } from "./project-autosave";

export function useSaveBeforeLeaving(autosave: ProjectAutosave) {
  useEffect(() => {
    function saveWhenHidden() {
      if (document.visibilityState === "hidden") {
        void autosave.saveNow();
      }
    }

    function saveBeforeClosing(event: BeforeUnloadEvent) {
      void autosave.saveNow();
      // The browser can't wait for this save, but it can ask when the last one failed.
      if (autosave.getFailure()) {
        event.preventDefault();
      }
    }

    document.addEventListener("visibilitychange", saveWhenHidden);
    window.addEventListener("beforeunload", saveBeforeClosing);
    return () => {
      document.removeEventListener("visibilitychange", saveWhenHidden);
      window.removeEventListener("beforeunload", saveBeforeClosing);
    };
  }, [autosave]);
}
```

Cada guardado lee los ajustes **al empezar**, no al pedirlo. Por eso, aunque se pidan varios seguidos, el último siempre guarda lo más nuevo y los intermedios se omiten si ya no hay diferencia.

Al terminar, los vuelve a leer: si algo cambió mientras escribía, guarda otra vez. Sin ese `while`, `saveNow` respondería «guardado», el proyecto se cerraría y ese cambio se perdería.

`getFailure` y `subscribeToFailure` son funciones flecha porque React las recibirá sueltas en el paso 6; un método normal perdería su `this`.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores; pasan las 11 pruebas nuevas (7 de `project-autosave`, con T8 del plan de pruebas, y 4 de `save-failure`).
2. `manual (happy path)` — Deferred to step 4: su recorrido muestra en DevTools cómo un cambio se guarda solo.

**Suggested commit name:** `feat: decide when a project is saved`

---

### Step 4 — Crear un proyecto al importar

Aquí la app empieza a guardar. `OpenProject` reemplaza a `ImportedWork`: agrega el nombre, el guardado automático y la reserva de la pestaña. Como ya no se pierde nada, desaparece la confirmación al importar.

**Left half-done:** los proyectos se guardan, pero todavía no hay cómo reabrirlos (paso 5). Un fallo al guardar solo se ve en la consola (paso 6).

**What we'll implement:**
- Crear `createProjectName`: el nombre del archivo sin «.mid», o «Untitled» si no queda nada.
- Crear `createProject`, que arma un proyecto a partir de un archivo, y `closeProject`, que detiene su guardado y lo libera.
- Crear `useOpenProject`, que lleva qué proyecto está en pantalla y cambia de uno a otro, de a un cambio por vez. El anterior se guarda antes.
- `App` y `Workspace` usan el proyecto. La cabecera muestra su nombre.
- El video toma el nombre del proyecto, sin los caracteres que Windows no admite en un archivo.
- Eliminar `import-midi-file.ts`, `ReplaceWorkDialog.tsx` y `hasChanges`, que quedan sin uso.
- Ajustar los recorridos: el nombre ya no lleva «.mid», y al importar no hay confirmación.

**New** `src/project-storage/create-project-name.ts`
```ts
/** Chooses the first name of a project from its MIDI file. It is used when importing one. */

/** For example, "quartet.mid" gives "quartet". */
export function createProjectName(midiFileName: string): string {
  return midiFileName.replace(/\.midi?$/i, "").trim() || "Untitled";
}
```

**New** `src/project-storage/create-project-name.test.ts`
```ts
/** Checks the names that new projects get from their MIDI files. */

import { expect, it } from "vitest";
import { createProjectName } from "./create-project-name";

it.each([
  ["quartet.mid", "quartet"],
  ["Quartet.MIDI", "Quartet"],
  ["quartet.v2.mid", "quartet.v2"],
  ["quartet", "quartet"],
  [".mid", "Untitled"],
])("names the project of %s", (midiFileName, projectName) => {
  expect(createProjectName(midiFileName)).toBe(projectName);
});
```

**New** `src/app/open-project.ts`
```ts
/**
 * Builds the project shown on the screen: the work, its settings, its playback position
 * and its automatic saving. The app uses it to import a MIDI file and to close a project.
 */

import { isMidiFileIncomplete } from "../midi/is-midi-file-incomplete";
import type { MusicalWork } from "../midi/musical-work";
import { readMusicalWork } from "../midi/read-musical-work";
import { PlaybackClock } from "../playback/playback-clock";
import { createDefaultProjectSettings } from "../project-settings/create-default-project-settings";
import type { ProjectSettings } from "../project-settings/project-settings";
import { ProjectSettingsEditor } from "../project-settings/project-settings-editor";
import { createProjectName } from "../project-storage/create-project-name";
import { ProjectAutosave } from "../project-storage/project-autosave";
import { reserveProject } from "../project-storage/project-reservation";
import { saveProject } from "../project-storage/project-storage";
import { videoTheme } from "../video/video-theme";

export interface OpenProject {
  id: string;
  name: string;
  work: MusicalWork;
  clock: PlaybackClock;
  settingsEditor: ProjectSettingsEditor;
  autosave: ProjectAutosave;
  /** The file was cut short, so the work may lack notes. */
  isIncomplete: boolean;
  /** Lets other tabs open the project. */
  releaseProject: () => void;
}

/** Doesn't save the project yet: the first `autosave.saveNow()` does. */
export async function createProject(file: File): Promise<OpenProject> {
  const fileBytes = new Uint8Array(await file.arrayBuffer());
  const work = readMusicalWork(fileBytes);
  const id = crypto.randomUUID();
  const name = createProjectName(file.name);
  const settingsEditor = new ProjectSettingsEditor(createDefaultProjectSettings(work, videoTheme));
  return {
    id,
    name,
    work,
    clock: new PlaybackClock(work.durationSeconds),
    settingsEditor,
    autosave: new ProjectAutosave({
      editor: settingsEditor,
      savedSettings: null,
      saveSettings: createSettingsSaver(id, name, work, new Blob([fileBytes])),
    }),
    isIncomplete: isMidiFileIncomplete(fileBytes),
    releaseProject: await reserveProject(id),
  };
}

export function closeProject(project: OpenProject) {
  project.autosave.stop();
  project.releaseProject();
}

/** `newMidiFile` is saved with the first settings, and null when it already was. */
function createSettingsSaver(
  id: string,
  name: string,
  { tracks, durationSeconds }: MusicalWork,
  newMidiFile: Blob | null,
) {
  let unsavedMidiFile = newMidiFile;
  return async (settings: ProjectSettings) => {
    const trackCount = tracks.length;
    const lastChangedAt = Date.now();
    await saveProject(
      { id, name, lastChangedAt, trackCount, durationSeconds, settings },
      unsavedMidiFile,
    );
    unsavedMidiFile = null;
  };
}
```

**New** `src/app/use-open-project.ts`
```ts
/**
 * Knows which project is on the screen and changes it for another. The app uses it for
 * everything that opens or closes a project.
 */

import { useRef, useState } from "react";
import { MidiImportError } from "../midi/read-musical-work";
import { closeProject, createProject, type OpenProject } from "./open-project";

/** While it is blocked, for example by an export, requests to change the project do nothing. */
export function useOpenProject(isBlocked: boolean) {
  const [openProject, setOpenProject] = useState<OpenProject | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const isChangingRef = useRef(false);

  function showProject(nextProject: OpenProject | null) {
    if (openProject) {
      closeProject(openProject);
    }
    setOpenProject(nextProject);
    // Saves a new project for the first time. One already saved stays as it is.
    void nextProject?.autosave.saveNow();
  }

  async function changeProject(
    loadNextProject: () => Promise<OpenProject | null>,
    describeError: (error: unknown) => string,
  ) {
    // Two changes at once, as on a double click, would leave one project open and unseen.
    if (isBlocked || isChangingRef.current) {
      return;
    }
    isChangingRef.current = true;
    try {
      const nextProject = await loadNextProject();
      setErrorMessage(null);
      await openProject?.autosave.saveNow();
      showProject(nextProject);
    } catch (error) {
      setErrorMessage(describeError(error));
    } finally {
      isChangingRef.current = false;
    }
  }

  return {
    /** Null while there is none. */
    openProject,
    errorMessage,
    importMidiFile: (file: File) => changeProject(() => createProject(file), describeImportError),
  };
}

function describeImportError(error: unknown): string {
  return error instanceof MidiImportError ? error.message : "The file could not be read.";
}
```

**Deleted** `src/app/import-midi-file.ts`

**Deleted** `src/app/ReplaceWorkDialog.tsx`

**Modified** `src/app/App.tsx`
```diff
@@ -1,66 +1,45 @@
-import { useState } from "react";
+/** The whole screen: the header, the notices, the dialogs and the open project. */
+
 import { UnsupportedBrowserNotice } from "../browser-support/UnsupportedBrowserNotice";
 import { useVideoExport } from "../export/use-video-export";
 import { VideoExportDialog } from "../export/VideoExportDialog";
 import { useVideoExportAvailability } from "../export/video-export-availability";
-import { MidiImportError } from "../midi/read-musical-work";
 import { UndoRedoButtons } from "../project-settings/UndoRedoButtons";
 import { formatPlaybackTime } from "../shared/format-playback-time";
 import { ImportMidiButton } from "./ImportMidiButton";
-import { type ImportedWork, importMidiFile } from "./import-midi-file";
-import { ReplaceWorkDialog } from "./ReplaceWorkDialog";
+import type { OpenProject } from "./open-project";
 import { useMidiFileDrop } from "./use-midi-file-drop";
+import { useOpenProject } from "./use-open-project";
 import { Workspace } from "./Workspace";
 
 export function App() {
-  const [importedWork, setImportedWork] = useState<ImportedWork | null>(null);
-  const [workToConfirm, setWorkToConfirm] = useState<ImportedWork | null>(null);
-  const [importErrorMessage, setImportErrorMessage] = useState<string | null>(null);
   const isExportAvailable = useVideoExportAvailability();
   const videoExport = useVideoExport();
-  const areShortcutsEnabled = videoExport.state === null && workToConfirm === null;
+  // A dialog covers the app, but a file can still be dropped on it.
+  const isDialogOpen = videoExport.state !== null;
+  const { openProject, errorMessage, importMidiFile } = useOpenProject(isDialogOpen);
 
-  async function handleMidiFile(file: File) {
-    // A dialog covers the app, but a file can still be dropped on it.
-    if (videoExport.state || workToConfirm) {
-      return;
-    }
-    try {
-      const newWork = await importMidiFile(file);
-      setImportErrorMessage(null);
-      if (importedWork?.settingsEditor.hasChanges()) {
-        setWorkToConfirm(newWork);
-      } else {
-        setImportedWork(newWork);
-      }
-    } catch (error) {
-      setImportErrorMessage(
-        error instanceof MidiImportError ? error.message : "The file could not be read.",
-      );
-    }
-  }
+  useMidiFileDrop(importMidiFile);
 
-  useMidiFileDrop(handleMidiFile);
-
-  function handleExportClick({ clock, work, settingsEditor, fileName }: ImportedWork) {
+  function handleExportClick({ clock, work, settingsEditor, name }: OpenProject) {
     clock.pause();
-    void videoExport.start(work, settingsEditor.getSettings(), fileName);
+    void videoExport.start(work, settingsEditor.getSettings(), name);
   }
 
   return (
     <div className="flex h-dvh flex-col bg-surface text-content">
       <header className="flex items-center gap-4 border-b border-outline px-4 py-3">
         <h1 className="shrink-0 font-semibold">MIDI Project Visualizer</h1>
-        <ImportMidiButton onFileSelected={handleMidiFile} />
-        {importedWork && <WorkSummary importedWork={importedWork} />}
-        {importedWork && (
+        <ImportMidiButton onFileSelected={importMidiFile} />
+        {openProject && <ProjectSummary project={openProject} />}
+        {openProject && (
           <div className="ml-auto flex shrink-0 items-center gap-2">
-            <UndoRedoButtons editor={importedWork.settingsEditor} />
+            <UndoRedoButtons editor={openProject.settingsEditor} />
             <button
               type="button"
               className="cursor-pointer rounded bg-accent px-3 py-1.5 font-medium text-accent-content disabled:cursor-not-allowed disabled:opacity-50"
               disabled={!isExportAvailable}
-              onClick={() => handleExportClick(importedWork)}
+              onClick={() => handleExportClick(openProject)}
             >
               Export video
             </button>
@@ -68,24 +47,24 @@
         )}
       </header>
       <UnsupportedBrowserNotice />
-      {importedWork && isExportAvailable === false && (
+      {openProject && isExportAvailable === false && (
         <p role="status" className="bg-warning-surface px-4 py-2 text-warning-content">
           This browser can't export video. Use an up-to-date Chrome or Edge on a computer.
         </p>
       )}
-      {importErrorMessage && (
+      {errorMessage && (
         <p role="alert" className="bg-danger-surface px-4 py-2 text-danger-content">
-          {importErrorMessage}
+          {errorMessage}
         </p>
       )}
-      {importedWork?.isIncomplete && (
+      {openProject?.isIncomplete && (
         <p role="status" className="bg-warning-surface px-4 py-2 text-warning-content">
           This MIDI file is incomplete. Some notes may be missing.
         </p>
       )}
       <main className="flex min-h-0 flex-1 flex-col gap-4 p-4">
-        {importedWork ? (
-          <Workspace importedWork={importedWork} areShortcutsEnabled={areShortcutsEnabled} />
+        {openProject ? (
+          <Workspace project={openProject} areShortcutsEnabled={!isDialogOpen} />
         ) : (
           <p className="m-auto text-content-muted">Import a MIDI file, or drop it here.</p>
         )}
@@ -97,24 +76,17 @@
           onDismiss={videoExport.dismiss}
         />
       )}
-      {workToConfirm && (
-        <ReplaceWorkDialog
-          fileName={workToConfirm.fileName}
-          onReplace={() => setImportedWork(workToConfirm)}
-          onClose={() => setWorkToConfirm(null)}
-        />
-      )}
     </div>
   );
 }
 
-function WorkSummary({ importedWork }: { importedWork: ImportedWork }) {
-  const { fileName, work } = importedWork;
+function ProjectSummary({ project }: { project: OpenProject }) {
+  const { name, work } = project;
   const trackCount = work.tracks.length;
   const trackCountText = trackCount === 1 ? "1 track" : `${trackCount} tracks`;
   return (
     <p className="truncate text-content-muted">
-      {`${fileName} · ${trackCountText} · ${formatPlaybackTime(work.durationSeconds)}`}
+      {`${name} · ${trackCountText} · ${formatPlaybackTime(work.durationSeconds)}`}
     </p>
   );
 }
```

**Modified** `src/app/Workspace.tsx`
```diff
@@ -1,22 +1,25 @@
+/** The screen of an open project: the preview, the playback controls and the track panel. */
+
 import { FrameTimingOverlay, isFrameTimingRequested } from "../frame-timing/FrameTimingOverlay";
 import { PlaybackControls } from "../playback/PlaybackControls";
 import { useProjectSettings } from "../project-settings/use-project-settings";
 import { useUndoShortcuts } from "../project-settings/use-undo-shortcuts";
+import { useSaveBeforeLeaving } from "../project-storage/use-save-before-leaving";
 import { TrackPanel } from "../track-panel/TrackPanel";
 import { PianoRollPreview } from "../video/PianoRollPreview";
-import type { ImportedWork } from "./import-midi-file";
+import type { OpenProject } from "./open-project";
 
 interface WorkspaceProps {
-  importedWork: ImportedWork;
+  project: OpenProject;
   /** Shortcuts listen to the whole window, so a dialog on top must turn them off. */
   areShortcutsEnabled: boolean;
 }
 
-/** Everything that can be done with an imported work: watch it, play it and change it. */
-export function Workspace({ importedWork, areShortcutsEnabled }: WorkspaceProps) {
-  const { importId, work, clock, settingsEditor } = importedWork;
+export function Workspace({ project, areShortcutsEnabled }: WorkspaceProps) {
+  const { id, work, clock, settingsEditor, autosave } = project;
   const { tracks } = useProjectSettings(settingsEditor);
   useUndoShortcuts(settingsEditor, areShortcutsEnabled);
+  useSaveBeforeLeaving(autosave);
   return (
     <div className="flex min-h-0 flex-1 gap-4">
       <div className="flex min-w-0 flex-1 flex-col gap-4">
@@ -28,7 +31,7 @@
         <PlaybackControls clock={clock} areShortcutsEnabled={areShortcutsEnabled} />
         {isFrameTimingRequested() && <FrameTimingOverlay clock={clock} />}
       </div>
-      <TrackPanel key={importId} work={work} editor={settingsEditor} />
+      <TrackPanel key={id} work={work} editor={settingsEditor} />
     </div>
   );
 }
```

**Modified** `src/project-settings/project-settings-editor.ts`
```diff
@@ -36,9 +36,5 @@
     return this.store.subscribe(onChange);
   }
 
-  hasChanges(): boolean {
-    return !haveSameContent(this.getSettings(), this.store.getInitialState());
-  }
-
   /** Makes a change that is undone in one step. */
   apply(change: SettingsChange) {
```

**Modified** `src/project-settings/project-settings-editor.test.ts`
```diff
@@ -110,14 +110,4 @@
 
     expect(seenOpacities).toEqual([80, 100]);
   });
-
-  it("knows whether the settings differ from the initial ones", () => {
-    expect(editor.hasChanges()).toBe(false);
-
-    editor.apply(setOpacity(50));
-    expect(editor.hasChanges()).toBe(true);
-
-    editor.undo();
-    expect(editor.hasChanges()).toBe(false);
-  });
 });
```

**Modified** `src/export/create-video-file-name.ts`
```diff
@@ -1,4 +1,6 @@
-/** Suggests a video name from the MIDI's, for example "quartet.mid" as "quartet.mp4". */
-export function createVideoFileName(midiFileName: string): string {
-  return `${midiFileName.replace(/\.midi?$/i, "")}.mp4`;
+/** Suggests the name of the exported video, so the user doesn't have to type one. */
+
+export function createVideoFileName(projectName: string): string {
+  // Windows doesn't allow these characters in file names.
+  return `${projectName.replace(/[\\/:*?"<>|]/g, "-")}.mp4`;
 }
```

**Modified** `src/export/create-video-file-name.test.ts`
```diff
@@ -1,11 +1,12 @@
+/** Checks the names suggested for exported videos. */
+
 import { expect, it } from "vitest";
 import { createVideoFileName } from "./create-video-file-name";
 
 it.each([
-  ["quartet.mid", "quartet.mp4"],
-  ["Quartet.MIDI", "Quartet.mp4"],
-  ["quartet.v2.mid", "quartet.v2.mp4"],
   ["quartet", "quartet.mp4"],
-])("suggests a video name for %s", (midiFileName, videoFileName) => {
-  expect(createVideoFileName(midiFileName)).toBe(videoFileName);
+  ["quartet.v2", "quartet.v2.mp4"],
+  ["Quartet: I/II?", "Quartet- I-II-.mp4"],
+])("suggests a video name for %s", (projectName, videoFileName) => {
+  expect(createVideoFileName(projectName)).toBe(videoFileName);
 });
```

**Modified** `src/export/use-video-export.ts`
```diff
@@ -1,3 +1,5 @@
+/** Runs a video export and tells its progress and result. The export button and dialog use it. */
+
 import { useEffect, useRef, useState } from "react";
 import type { MusicalWork } from "../midi/musical-work";
 import type { ProjectSettings } from "../project-settings/project-settings";
@@ -35,14 +37,14 @@
     return () => window.removeEventListener("beforeunload", askBeforeLeaving);
   }, [isExporting]);
 
-  async function start(work: MusicalWork, settings: ProjectSettings, midiFileName: string) {
+  async function start(work: MusicalWork, settings: ProjectSettings, projectName: string) {
     // The button stays clickable while "Save as" is open, for example on a double click.
     if (hasStartedRef.current) {
       return;
     }
     hasStartedRef.current = true;
     try {
-      const outputFile = await chooseVideoFile(createVideoFileName(midiFileName));
+      const outputFile = await chooseVideoFile(createVideoFileName(projectName));
       if (!outputFile) {
         return;
       }
```

**Modified** `e2e/import-midi.spec.ts`
```diff
@@ -1,3 +1,5 @@
+/** Browser journeys for importing MIDI files, valid or not. */
+
 import { expect, type Page, test } from "@playwright/test";
 import {
   createMidiFileBytes,
@@ -23,17 +25,19 @@
 
   await importFile(page, "quartet.mid", VALID_MIDI_BYTES);
 
-  await expect(page.getByText("quartet.mid · 2 tracks · 0:10")).toBeVisible();
+  await expect(page.getByText("quartet · 2 tracks · 0:10")).toBeVisible();
 });
 
 test("explains an invalid file and keeps the current work", async ({ page }) => {
   await page.goto("/");
   await importFile(page, "quartet.mid", VALID_MIDI_BYTES);
+  // While a file is being read, another one is ignored.
+  await expect(page.getByText("quartet · 2 tracks · 0:10")).toBeVisible();
 
   await importFile(page, "notes.mid", new TextEncoder().encode("This is plain text."));
 
   await expect(page.getByRole("alert")).toHaveText("This file is not a valid MIDI file.");
-  await expect(page.getByText("quartet.mid · 2 tracks · 0:10")).toBeVisible();
+  await expect(page.getByText("quartet · 2 tracks · 0:10")).toBeVisible();
 
   await importFile(page, "quartet.mid", VALID_MIDI_BYTES);
   await expect(page.getByRole("alert")).toBeHidden();
@@ -49,7 +53,7 @@
 
   await page.dispatchEvent("main", "drop", { dataTransfer });
 
-  await expect(page.getByText("dropped.mid · 2 tracks · 0:10")).toBeVisible();
+  await expect(page.getByText("dropped · 2 tracks · 0:10")).toBeVisible();
 });
 
 test("imports an incomplete file with a warning, until a complete one replaces it", async ({
@@ -59,28 +63,28 @@
   await page.goto("/");
 
   await importFile(page, "cut-track.mid", VALID_MIDI_BYTES.slice(0, 45));
-  await expect(page.getByText("cut-track.mid · 1 track · 0:10")).toBeVisible();
+  await expect(page.getByText("cut-track · 1 track · 0:10")).toBeVisible();
   await expect(warning).toBeVisible();
 
   await importFile(page, "quartet.mid", VALID_MIDI_BYTES);
-  await expect(page.getByText("quartet.mid · 2 tracks · 0:10")).toBeVisible();
+  await expect(page.getByText("quartet · 2 tracks · 0:10")).toBeVisible();
   await expect(warning).toBeHidden();
 
   await importFile(page, "cut-end.mid", VALID_MIDI_BYTES.slice(0, 71));
-  await expect(page.getByText("cut-end.mid · 2 tracks · 0:10")).toBeVisible();
+  await expect(page.getByText("cut-end · 2 tracks · 0:10")).toBeVisible();
   await expect(warning).toBeVisible();
 });
 
-test("keeps the import button on one line next to a long file name", async ({ page }) => {
+test("keeps the import button on one line next to a long project name", async ({ page }) => {
   await page.setViewportSize({ width: 900, height: 600 });
   await page.goto("/");
   const importButton = page.getByRole("button", { name: "Import MIDI" });
   const initialSize = await importButton.boundingBox();
 
-  const longFileName = `${"x".repeat(200)}.mid`;
-  await importFile(page, longFileName, VALID_MIDI_BYTES);
+  const longName = "x".repeat(200);
+  await importFile(page, `${longName}.mid`, VALID_MIDI_BYTES);
 
-  await expect(page.getByText(longFileName)).toBeVisible();
+  await expect(page.getByText(longName)).toBeVisible();
   expect(await importButton.boundingBox()).toEqual(initialSize);
   expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(900);
 });
```

**Modified** `e2e/track-settings.spec.ts`
```diff
@@ -1,3 +1,5 @@
+/** Browser journeys for changing the look of each track, with undo and redo. */
+
 import { expect, type Page, test } from "@playwright/test";
 import {
   createMidiFileBytes,
@@ -34,7 +36,7 @@
 test.beforeEach(async ({ page }) => {
   await page.goto("/");
   await importDuet(page, "duet.mid");
-  await expect(page.getByText("duet.mid · 2 tracks · 0:10")).toBeVisible();
+  await expect(page.getByText("duet · 2 tracks · 0:10")).toBeVisible();
 });
 
 test("shows a new color and opacity in the preview", async ({ page }) => {
@@ -219,27 +221,12 @@
   await expect(page.getByRole("button", { name: "Show Cellos" })).toBeVisible();
 });
 
-test("asks before replacing a work with changes", async ({ page }) => {
-  const dialog = page.getByRole("alertdialog", { name: "Replace the current work?" });
+test("starts another work with its own settings and history", async ({ page }) => {
   await page.getByRole("button", { name: "Hide Violins" }).click();
 
   await importDuet(page, "other.mid");
-  await expect(dialog).toBeVisible();
-  await page.keyboard.press("ControlOrMeta+z");
-  await dialog.getByRole("button", { name: "Cancel" }).click();
-  await expect(dialog).toBeHidden();
-  await expect(page.getByText("duet.mid · 2 tracks · 0:10")).toBeVisible();
-  await expect(page.getByRole("button", { name: "Show Violins" })).toBeVisible();
-
-  await importDuet(page, "other.mid");
-  await dialog.getByRole("button", { name: "Replace" }).click();
-  await expect(dialog).toBeHidden();
-  await expect(page.getByText("other.mid · 2 tracks · 0:10")).toBeVisible();
+
+  await expect(page.getByText("other · 2 tracks · 0:10")).toBeVisible();
   await expect(page.getByRole("button", { name: "Hide Violins" })).toBeVisible();
   await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
-
-  // Nothing has changed in the new work, so there is nothing to lose.
-  await importDuet(page, "third.mid");
-  await expect(page.getByText("third.mid · 2 tracks · 0:10")).toBeVisible();
-  await expect(dialog).toBeHidden();
 });
```

**Modified** `e2e/export-video.spec.ts`
```diff
@@ -1,3 +1,5 @@
+/** Browser journeys for exporting a video. They need real Chrome, which can encode it. */
+
 import { expect, type Page, test } from "@playwright/test";
 import {
   createMidiFileBytes,
@@ -235,7 +237,7 @@
 
   await expect(page.getByRole("alertdialog", { name: "Exporting video" })).toBeVisible();
   await expect(page.getByText("0:00 / 2:00")).toBeVisible();
-  await expect(page.getByText("steady.mid · 2 tracks · 2:00")).toBeVisible();
+  await expect(page.getByText("steady · 2 tracks · 2:00")).toBeVisible();
 
   const leaveQuestion = page.waitForEvent("dialog");
   await page.evaluate(() => {
```

**Por qué `createProject` no guarda.** Guarda `showProject`, cuando el proyecto ya está en pantalla. Así, si en el paso 6 el usuario cancela el cambio, no queda en la lista un proyecto que nunca abrió. También permite abrir la obra aunque no quepa.

**La trampa:** un doble clic. Sin `isChangingRef`, se crearían dos proyectos, y uno quedaría reservado por esta pestaña sin estar en pantalla: nadie podría abrirlo.

**Verify:**
1. `auto (command)` — `npm run check` y `npm run build` → sin errores.
2. `auto (browser)` — `npm run test:e2e`: importa archivos válidos, inválidos e incompletos, cambia pistas y exporta.
   - **Needs:** Chromium y Chrome de Playwright.
   - **Consequences:** base de datos y videos en los perfiles temporales de Playwright, que se borran al terminar.
   - **Undo:** not needed.
   - **Steps:** 1. Ejecutar el comando. Expected: pasan 32 recorridos: los 30 que ya existen, y T9 y T10 del plan de pruebas.
3. `manual (happy path)` — ver que un proyecto se guarda solo.
   - **Steps:**
     1. Abrir http://localhost:5173 e importar un MIDI. You should see: la obra, y en la cabecera su nombre sin «.mid».
     2. Abrir DevTools → **Application** → **IndexedDB** → **midi-project-visualizer** → **projects**. You should see: una fila con el nombre, las pistas y los ajustes. En **projectFiles**, una fila de tipo `midi`.
     3. Ocultar una pista con **Hide**, esperar un segundo y actualizar la tabla con el botón ⟳ de DevTools. You should see: `isHidden: true` en esa pista.
     4. Importar otro MIDI. You should see: se abre sin preguntar, y hay dos filas en **projects**.
   - **Leaves:** dos proyectos en tu Chrome. Se pueden eliminar desde la lista en el paso 5.

**Suggested commit name:** `feat: save each imported work as a project`

---

### Step 5 — Mostrar la lista de proyectos

Los proyectos ya se guardan; falta llegar a ellos. La lista reemplaza a la pantalla vacía inicial.

**Left half-done:** si no se puede guardar, volver a la lista pierde los cambios sin preguntar (paso 6).

**What we'll implement:**
- Mover el campo de nombre de las pistas a `NameInput`, en `src/shared/`, para usarlo también en los proyectos.
- Crear `ConfirmationDialog`, el diálogo de «cancelar o confirmar», y `describeWorkSize`, el texto «2 tracks · 0:10».
- Crear `useStoredProjects`, que entrega la lista y la actualiza sola, también si cambia otra pestaña.
- Crear `ProjectList` y `ProjectRow`: abrir, renombrar y eliminar con confirmación.
- Agregar `openStoredProject`, que lee un proyecto guardado y completa sus ajustes.
- Agregar a `useOpenProject` las acciones `openStoredProject` y `goToProjectList`.
- Mostrar en `App` la lista cuando no hay proyecto abierto, y el botón «Projects» cuando lo hay.

**New** `src/shared/NameInput.tsx`
```tsx
/** The text field that renames something. The track panel and the project list use it. */

import type { FocusEvent, KeyboardEvent } from "react";

interface NameInputProps {
  name: string;
  /** Used when the field is left empty. */
  nameWhenEmpty: string;
  onRename: (newName: string) => void;
}

/** Renames when the field loses the focus, so that a whole name is one change. */
export function NameInput({ name, nameWhenEmpty, onRename }: NameInputProps) {
  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // While composing a character, as in Japanese, these keys belong to the composition.
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === "Escape") {
      event.currentTarget.value = name;
    }
    if (event.key === "Escape" || event.key === "Enter") {
      event.currentTarget.blur();
    }
  }

  function handleBlur(event: FocusEvent<HTMLInputElement>) {
    const newName = event.currentTarget.value.trim() || nameWhenEmpty;
    event.currentTarget.value = newName;
    onRename(newName);
  }

  return (
    <input
      // The field keeps its own text while typing. A new key replaces it, as after undoing.
      key={name}
      type="text"
      aria-label={`Name of ${name}`}
      defaultValue={name}
      className="min-w-0 flex-1 truncate rounded border border-transparent bg-transparent px-1.5 py-0.5 hover:border-outline focus:border-outline"
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
    />
  );
}
```

**Deleted** `src/track-panel/TrackNameInput.tsx`

**Modified** `src/track-panel/TrackRow.tsx`
```diff
@@ -1,10 +1,12 @@
+/** One track of the track panel, with the controls that change its look. */
+
 import { memo } from "react";
 import {
   changeTrack,
   showOnlyTrack,
   type TrackSettings,
 } from "../project-settings/project-settings";
 import type { ProjectSettingsEditor } from "../project-settings/project-settings-editor";
+import { NameInput } from "../shared/NameInput";
 import { TrackColorInput } from "./TrackColorInput";
-import { TrackNameInput } from "./TrackNameInput";
 import { TrackOpacitySlider } from "./TrackOpacitySlider";
@@ -52,8 +54,8 @@
           onColorChange={(newColor) => changeContinuously({ color: newColor })}
           onColorChangeEnd={finishChange}
         />
-        <TrackNameInput
-          visibleName={visibleName}
-          defaultName={defaultName}
+        <NameInput
+          name={visibleName}
+          nameWhenEmpty={defaultName}
           onRename={(newName) => changeInOneStep({ visibleName: newName })}
         />
```

**New** `src/shared/ConfirmationDialog.tsx`
```tsx
/** The dialog that asks before something that can't be undone, such as deleting a project. */

import { AlertDialog } from "radix-ui";
import { AlertDialogWindow } from "./AlertDialogWindow";

interface ConfirmationDialogProps {
  title: string;
  description: string;
  /** The text of the button that goes ahead. */
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** It is open while it is on the screen: whoever shows it takes it away after either answer. */
export function ConfirmationDialog({
  title,
  description,
  confirmLabel,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  return (
    <AlertDialog.Root open onOpenChange={onCancel}>
      <AlertDialogWindow>
        <AlertDialog.Title className="font-semibold">{title}</AlertDialog.Title>
        <AlertDialog.Description className="break-words text-content-muted">
          {description}
        </AlertDialog.Description>
        <div className="flex justify-end gap-2">
          <AlertDialog.Cancel className="cursor-pointer rounded border border-outline px-3 py-1.5">
            Cancel
          </AlertDialog.Cancel>
          {/* Not an AlertDialog.Action, which would also call onCancel. */}
          <button
            type="button"
            className="cursor-pointer rounded bg-accent px-3 py-1.5 font-medium text-accent-content"
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </AlertDialogWindow>
    </AlertDialog.Root>
  );
}
```

**New** `src/shared/describe-work-size.ts`
```ts
/** Writes how big a work is. The header and the project list show it next to its name. */

import { formatPlaybackTime } from "./format-playback-time";

/** For example, "2 tracks · 0:10". */
export function describeWorkSize(trackCount: number, durationSeconds: number): string {
  const trackCountText = trackCount === 1 ? "1 track" : `${trackCount} tracks`;
  return `${trackCountText} · ${formatPlaybackTime(durationSeconds)}`;
}
```

**New** `src/shared/describe-work-size.test.ts`
```ts
/** Checks the text that tells how big a work is. */

import { expect, it } from "vitest";
import { describeWorkSize } from "./describe-work-size";

it.each([
  [1, 10, "1 track · 0:10"],
  [100, 600, "100 tracks · 10:00"],
])("describes a work with %i tracks", (trackCount, durationSeconds, description) => {
  expect(describeWorkSize(trackCount, durationSeconds)).toBe(description);
});
```

**New** `src/project-storage/use-stored-projects.ts`
```ts
/** Gives the project list the saved projects, and keeps them up to date. */

import { liveQuery } from "dexie";
import { useEffect, useState } from "react";
import { projectDatabase, type StoredProject } from "./project-database";
import { listProjects } from "./project-storage";

export type StoredProjectsState =
  | { status: "loading" }
  | { status: "ready"; projects: StoredProject[] }
  | { status: "failed" };

export function useStoredProjects(): StoredProjectsState {
  const [state, setState] = useState<StoredProjectsState>({ status: "loading" });

  useEffect(() => {
    function handleError(error: unknown) {
      console.error(error);
      setState({ status: "failed" });
    }

    // The query below stays silent when the database can't be opened.
    projectDatabase.open().catch(handleError);
    // Dexie repeats the query when its result changes, even from another tab.
    const subscription = liveQuery(listProjects).subscribe({
      next: (projects) => setState({ status: "ready", projects }),
      error: handleError,
    });
    return () => subscription.unsubscribe();
  }, []);

  return state;
}
```

**New** `src/project-list/ProjectRow.tsx`
```tsx
/** One project of the project list, with what can be done with it. */

import { useState } from "react";
import type { StoredProject } from "../project-storage/project-database";
import { describeWorkSize } from "../shared/describe-work-size";
import { NameInput } from "../shared/NameInput";

const BUTTON_CLASSES = "shrink-0 cursor-pointer rounded border border-outline px-3 py-1";

const changeDateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

interface ProjectRowProps {
  project: StoredProject;
  onOpen: () => void;
  /** Tells whether the project was renamed. */
  onRename: (newName: string) => Promise<boolean>;
  onDelete: () => void;
}

export function ProjectRow({ project, onOpen, onRename, onDelete }: ProjectRowProps) {
  const { name, trackCount, durationSeconds, lastChangedAt } = project;
  const [failedRenameCount, setFailedRenameCount] = useState(0);

  async function handleRename(newName: string) {
    if (newName !== name && !(await onRename(newName))) {
      setFailedRenameCount((count) => count + 1);
    }
  }

  return (
    <li className="flex items-center gap-2 border-t border-outline px-3 py-2">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex">
          <NameInput
            // A new key brings back the real name after a failure.
            key={failedRenameCount}
            name={name}
            nameWhenEmpty={name}
            onRename={handleRename}
          />
        </div>
        <p className="truncate px-1.5 text-content-muted text-sm">
          {`${describeWorkSize(trackCount, durationSeconds)} · Changed ${changeDateFormat.format(lastChangedAt)}`}
        </p>
      </div>
      <button
        type="button"
        aria-label={`Open ${name}`}
        className={BUTTON_CLASSES}
        onClick={onOpen}
      >
        Open
      </button>
      <button
        type="button"
        aria-label={`Delete ${name}`}
        className={BUTTON_CLASSES}
        onClick={onDelete}
      >
        Delete
      </button>
    </li>
  );
}
```

**New** `src/project-list/ProjectList.tsx`
```tsx
/** The screen shown while no project is open: the saved projects, or how to start one. */

import { useState } from "react";
import type { StoredProject } from "../project-storage/project-database";
import { ProjectInUseError } from "../project-storage/project-reservation";
import { deleteProject, renameProject } from "../project-storage/project-storage";
import { useStoredProjects } from "../project-storage/use-stored-projects";
import { ConfirmationDialog } from "../shared/ConfirmationDialog";
import { ProjectRow } from "./ProjectRow";

interface ProjectListProps {
  onOpen: (projectId: string) => void;
  /** Receives the message for the user, or null when the last problem is over. */
  onErrorChange: (errorMessage: string | null) => void;
}

export function ProjectList({ onOpen, onErrorChange }: ProjectListProps) {
  const storedProjects = useStoredProjects();
  const [projectToDelete, setProjectToDelete] = useState<StoredProject | null>(null);

  /** Tells whether the change was made. */
  async function tryChange(makeChange: () => Promise<void>, failureMessage: string) {
    try {
      await makeChange();
      onErrorChange(null);
      return true;
    } catch (error) {
      console.error(error);
      // The message names the project: it may arrive when another one is already open.
      onErrorChange(
        error instanceof ProjectInUseError
          ? `${failureMessage} It is open in another tab.`
          : failureMessage,
      );
      return false;
    }
  }

  function handleDeleteConfirmed({ id, name }: StoredProject) {
    setProjectToDelete(null);
    void tryChange(() => deleteProject(id), `${name} could not be deleted.`);
  }

  if (storedProjects.status === "loading") {
    return null;
  }
  if (storedProjects.status === "failed") {
    return (
      <p role="alert" className="m-auto text-content-muted">
        The saved projects could not be read.
      </p>
    );
  }
  if (storedProjects.projects.length === 0) {
    return <p className="m-auto text-content-muted">Import a MIDI file, or drop it here.</p>;
  }
  return (
    <section
      aria-labelledby="project-list-title"
      className="mx-auto flex min-h-0 w-full max-w-3xl flex-col rounded border border-outline bg-surface-raised"
    >
      <h2 id="project-list-title" className="p-3 font-semibold">
        Projects
      </h2>
      <ul className="min-h-0 overflow-y-auto">
        {storedProjects.projects.map((project) => (
          <ProjectRow
            key={project.id}
            project={project}
            onOpen={() => onOpen(project.id)}
            onRename={(newName) =>
              tryChange(
                () => renameProject(project.id, newName),
                `${project.name} could not be renamed.`,
              )
            }
            onDelete={() => setProjectToDelete(project)}
          />
        ))}
      </ul>
      {projectToDelete && (
        <ConfirmationDialog
          title="Delete this project?"
          description={`${projectToDelete.name} will be deleted forever, with its MIDI file and settings.`}
          confirmLabel="Delete"
          onConfirm={() => handleDeleteConfirmed(projectToDelete)}
          onCancel={() => setProjectToDelete(null)}
        />
      )}
    </section>
  );
}
```

**Modified** `src/app/open-project.ts`
```diff
@@ -1,17 +1,19 @@
 /**
  * Builds the project shown on the screen: the work, its settings, its playback position
- * and its automatic saving. The app uses it to import a MIDI file and to close a project.
+ * and its automatic saving. The app uses it to import a MIDI file, and to open and close
+ * projects.
  */
 
 import { isMidiFileIncomplete } from "../midi/is-midi-file-incomplete";
 import type { MusicalWork } from "../midi/musical-work";
 import { readMusicalWork } from "../midi/read-musical-work";
 import { PlaybackClock } from "../playback/playback-clock";
+import { completeProjectSettings } from "../project-settings/complete-project-settings";
 import { createDefaultProjectSettings } from "../project-settings/create-default-project-settings";
 import type { ProjectSettings } from "../project-settings/project-settings";
 import { ProjectSettingsEditor } from "../project-settings/project-settings-editor";
 import { createProjectName } from "../project-storage/create-project-name";
 import { ProjectAutosave } from "../project-storage/project-autosave";
 import { reserveProject } from "../project-storage/project-reservation";
-import { saveProject } from "../project-storage/project-storage";
+import { readProject, saveProject } from "../project-storage/project-storage";
 import { videoTheme } from "../video/video-theme";
@@ -51,7 +53,39 @@
     releaseProject: await reserveProject(id),
   };
 }
 
+/** Fails with a ProjectInUseError when another tab has the project open. */
+export async function openStoredProject(id: string): Promise<OpenProject> {
+  const releaseProject = await reserveProject(id);
+  try {
+    const { project, midiFile } = await readProject(id);
+    const fileBytes = new Uint8Array(await midiFile.arrayBuffer());
+    const work = readMusicalWork(fileBytes);
+    const settings = completeProjectSettings(
+      project.settings,
+      createDefaultProjectSettings(work, videoTheme),
+    );
+    const settingsEditor = new ProjectSettingsEditor(settings);
+    return {
+      id,
+      name: project.name,
+      work,
+      clock: new PlaybackClock(work.durationSeconds),
+      settingsEditor,
+      autosave: new ProjectAutosave({
+        editor: settingsEditor,
+        savedSettings: settings,
+        saveSettings: createSettingsSaver(id, project.name, work, null),
+      }),
+      isIncomplete: isMidiFileIncomplete(fileBytes),
+      releaseProject,
+    };
+  } catch (error) {
+    releaseProject();
+    throw error;
+  }
+}
+
 export function closeProject(project: OpenProject) {
   project.autosave.stop();
   project.releaseProject();
```

**Modified** `src/app/use-open-project.ts`
```diff
@@ -5,4 +5,5 @@
 
 import { useRef, useState } from "react";
 import { MidiImportError } from "../midi/read-musical-work";
-import { closeProject, createProject, type OpenProject } from "./open-project";
+import { describeProjectFailure } from "../project-storage/project-reservation";
+import { closeProject, createProject, type OpenProject, openStoredProject } from "./open-project";
@@ -46,11 +47,23 @@
   return {
-    /** Null while there is none. */
+    /** Null while the project list is shown. */
     openProject,
     errorMessage,
+    setErrorMessage,
     importMidiFile: (file: File) => changeProject(() => createProject(file), describeImportError),
+    openStoredProject: (projectId: string) =>
+      changeProject(() => openStoredProject(projectId), describeOpenError),
+    goToProjectList: () => changeProject(async () => null, describeOpenError),
   };
 }
 
 function describeImportError(error: unknown): string {
   return error instanceof MidiImportError ? error.message : "The file could not be read.";
 }
+
+function describeOpenError(error: unknown): string {
+  console.error(error);
+  return describeProjectFailure(
+    error,
+    "This project can't be opened. It was not deleted, and your other projects are not affected.",
+  );
+}
```

**Modified** `src/app/App.tsx`
```diff
@@ -1,9 +1,10 @@
-/** The whole screen: the header, the notices, the dialogs and the open project. */
+/** The whole screen: the header, the notices, the dialogs, and the open project or the list. */
 
 import { UnsupportedBrowserNotice } from "../browser-support/UnsupportedBrowserNotice";
 import { useVideoExport } from "../export/use-video-export";
 import { VideoExportDialog } from "../export/VideoExportDialog";
 import { useVideoExportAvailability } from "../export/video-export-availability";
+import { ProjectList } from "../project-list/ProjectList";
 import { UndoRedoButtons } from "../project-settings/UndoRedoButtons";
-import { formatPlaybackTime } from "../shared/format-playback-time";
+import { describeWorkSize } from "../shared/describe-work-size";
 import { ImportMidiButton } from "./ImportMidiButton";
@@ -19,2 +20,9 @@
   const isDialogOpen = videoExport.state !== null;
-  const { openProject, errorMessage, importMidiFile } = useOpenProject(isDialogOpen);
+  const {
+    openProject,
+    errorMessage,
+    setErrorMessage,
+    importMidiFile,
+    openStoredProject,
+    goToProjectList,
+  } = useOpenProject(isDialogOpen);
@@ -32,3 +40,13 @@
         <h1 className="shrink-0 font-semibold">MIDI Project Visualizer</h1>
         <ImportMidiButton onFileSelected={importMidiFile} />
+        {openProject && (
+          <button
+            type="button"
+            // As in UndoRedoButtons, less padding makes up for the border.
+            className="shrink-0 cursor-pointer rounded border border-outline px-3 py-1.25"
+            onClick={goToProjectList}
+          >
+            Projects
+          </button>
+        )}
         {openProject && <ProjectSummary project={openProject} />}
@@ -67,4 +85,4 @@
           <Workspace project={openProject} areShortcutsEnabled={!isDialogOpen} />
         ) : (
-          <p className="m-auto text-content-muted">Import a MIDI file, or drop it here.</p>
+          <ProjectList onOpen={openStoredProject} onErrorChange={setErrorMessage} />
         )}
@@ -83,10 +101,8 @@
 function ProjectSummary({ project }: { project: OpenProject }) {
   const { name, work } = project;
-  const trackCount = work.tracks.length;
-  const trackCountText = trackCount === 1 ? "1 track" : `${trackCount} tracks`;
   return (
     <p className="truncate text-content-muted">
-      {`${name} · ${trackCountText} · ${formatPlaybackTime(work.durationSeconds)}`}
+      {`${name} · ${describeWorkSize(work.tracks.length, work.durationSeconds)}`}
     </p>
   );
 }
```

**Modified** `AGENTS.md`
```diff
@@ -25,2 +25,3 @@
 | `src/project-storage/` | Keeps the projects in the browser and saves them on their own. Only this folder imports `dexie` |
+| `src/project-list/` | The first screen, where the user opens, renames and deletes projects |
 | `src/track-panel/` | The list where the user changes each track |
```

**New** `e2e/saved-projects.spec.ts`
```ts
/** Browser journeys for the projects that the app saves on its own, and for their list. */

import { expect, type Page, test } from "@playwright/test";
import {
  createMidiFileBytes,
  createNoteOff,
  createNoteOn,
  createTrackName,
} from "../test-support/midi-file-builder";

const EMPTY_LIST_TEXT = "Import a MIDI file, or drop it here.";

const DUET_BYTES = createMidiFileBytes([
  [createTrackName("Violins"), createNoteOn(0, 72), createNoteOff(9600, 72)],
  [createTrackName("Cellos"), createNoteOn(0, 48), createNoteOff(9600, 48)],
]);

async function importDuet(page: Page, projectName: string) {
  await page.getByLabel("MIDI file").setInputFiles({
    name: `${projectName}.mid`,
    mimeType: "audio/midi",
    buffer: Buffer.from(DUET_BYTES),
  });
  await expect(page.getByText(`${projectName} · 2 tracks · 0:10`)).toBeVisible();
}

async function goToProjectList(page: Page) {
  await page.getByRole("button", { name: "Projects" }).click();
  await expect(page.getByRole("heading", { name: "Projects" })).toBeVisible();
}

async function openProject(page: Page, projectName: string) {
  await page.getByRole("button", { name: `Open ${projectName}` }).click();
  await expect(page.getByText(`${projectName} · 2 tracks · 0:10`)).toBeVisible();
}

async function expectProjectNames(page: Page, projectNames: string[]) {
  const nameInputs = page.getByRole("textbox", { name: /^Name of / });
  await expect(nameInputs).toHaveCount(projectNames.length);
  for (const [index, projectName] of projectNames.entries()) {
    await expect(nameInputs.nth(index)).toHaveValue(projectName);
  }
}

/** Removes the MIDI file of a project, as if the browser had lost it. */
async function loseMidiFile(page: Page, projectName: string) {
  await page.evaluate(async (nameToFind) => {
    function waitFor<Result>(request: IDBRequest<Result>): Promise<Result> {
      return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    }
    const database = await waitFor(indexedDB.open("midi-project-visualizer"));
    const transaction = database.transaction(["projects", "projectFiles"], "readwrite");
    const projects = await waitFor(transaction.objectStore("projects").getAll());
    const project = projects.find(({ name }) => name === nameToFind);
    await waitFor(transaction.objectStore("projectFiles").delete([project.id, "midi"]));
    database.close();
  }, projectName);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText(EMPTY_LIST_TEXT)).toBeVisible();
});

test("keeps a project as it was after reloading", async ({ page }) => {
  await importDuet(page, "duet");
  await page.getByLabel("Color of Violins").fill("#ff0000");
  await page.getByRole("textbox", { name: "Name of Violins" }).fill("Solo");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Hide Cellos" }).click();
  await page.getByRole("slider", { name: "Opacity of Solo" }).focus();
  await page.keyboard.press("PageDown");
  await page.keyboard.press("Home");
  // Longer than the delay of the automatic saving.
  await page.waitForTimeout(1000);

  await page.reload();
  await openProject(page, "duet");

  await expect(page.getByLabel("Color of Solo")).toHaveValue("#ff0000");
  await expect(page.getByText("Originally Violins")).toBeVisible();
  await expect(page.getByRole("button", { name: "Show Cellos" })).toBeVisible();
  await expect(page.getByRole("slider", { name: "Opacity of Solo" })).toHaveAttribute(
    "aria-valuenow",
    "0",
  );
  await expect(page.getByText("0:00 / 0:10")).toBeVisible();
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
});

test("saves at once when going back to the list, and puts the last changed first", async ({
  page,
}) => {
  await importDuet(page, "first");
  await importDuet(page, "second");
  await goToProjectList(page);
  await expectProjectNames(page, ["second", "first"]);

  // Opening changes nothing, so the order stays.
  await openProject(page, "first");
  await goToProjectList(page);
  await expectProjectNames(page, ["second", "first"]);

  await openProject(page, "first");
  await page.getByRole("button", { name: "Hide Cellos" }).click();
  await goToProjectList(page);
  await expectProjectNames(page, ["first", "second"]);

  await openProject(page, "first");
  await expect(page.getByRole("button", { name: "Show Cellos" })).toBeVisible();
});

test("renames a project from the list", async ({ page }) => {
  await importDuet(page, "duet");
  await goToProjectList(page);

  await page.getByRole("textbox", { name: "Name of duet" }).fill("Discarded");
  await page.keyboard.press("Escape");
  await expectProjectNames(page, ["duet"]);
  await page.getByRole("textbox", { name: "Name of duet" }).fill(" ");
  await page.keyboard.press("Enter");
  await expectProjectNames(page, ["duet"]);

  // The same click confirms the name and opens the project.
  await page.getByRole("textbox", { name: "Name of duet" }).fill("Sonata");
  await page.getByRole("button", { name: "Open duet" }).click();
  await expect(page.getByText("Sonata · 2 tracks · 0:10")).toBeVisible();

  await page.getByRole("button", { name: "Hide Cellos" }).click();
  await goToProjectList(page);
  await page.reload();
  await expectProjectNames(page, ["Sonata"]);
});

test("asks before deleting a project", async ({ page }) => {
  const dialog = page.getByRole("alertdialog", { name: "Delete this project?" });
  await importDuet(page, "duet");
  await goToProjectList(page);

  await page.getByRole("button", { name: "Delete duet" }).click();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expectProjectNames(page, ["duet"]);

  await page.getByRole("button", { name: "Delete duet" }).click();
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(EMPTY_LIST_TEXT)).toBeVisible();
  await page.reload();
  await expect(page.getByText(EMPTY_LIST_TEXT)).toBeVisible();
});

test("lets only one tab work with a project", async ({ page, context }) => {
  const otherPage = await context.newPage();
  await otherPage.goto("/");
  await importDuet(page, "duet");
  // The list of the other tab learns about it without reloading.
  await expectProjectNames(otherPage, ["duet"]);
  const alert = otherPage.getByRole("alert");

  await otherPage.getByRole("button", { name: "Open duet" }).click();
  await expect(alert).toHaveText("This project is open in another tab.");

  await otherPage.getByRole("textbox", { name: "Name of duet" }).fill("Stolen");
  await otherPage.keyboard.press("Enter");
  await expect(alert).toHaveText("duet could not be renamed. It is open in another tab.");
  await expectProjectNames(otherPage, ["duet"]);

  await otherPage.getByRole("button", { name: "Delete duet" }).click();
  await otherPage.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(alert).toHaveText("duet could not be deleted. It is open in another tab.");
  await expectProjectNames(otherPage, ["duet"]);

  await goToProjectList(page);
  await openProject(otherPage, "duet");
  await expect(alert).toBeHidden();
});

test("explains that a project can't be opened, and opens the others", async ({ page }) => {
  await importDuet(page, "broken");
  await importDuet(page, "healthy");
  await goToProjectList(page);
  await loseMidiFile(page, "broken");

  await page.getByRole("button", { name: "Open broken" }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "This project can't be opened. It was not deleted, and your other projects are not affected.",
  );
  await expectProjectNames(page, ["healthy", "broken"]);

  await openProject(page, "healthy");
  await expect(page.getByRole("alert")).toBeHidden();
});
```

**Por qué el botón «Projects» va después de «Import MIDI».** Aparece solo con un proyecto abierto. Delante, movería el botón de importar al abrir, algo que un recorrido existente prohíbe.

**`liveQuery`** repite la consulta cuando cambian los datos que leyó, aunque los cambie otra pestaña. Está en el propio Dexie, así que no hace falta su paquete para React.

**La trampa:** si la base de datos no se puede abrir, la consulta falla con `DatabaseClosedError`, y `liveQuery` ignora ese error. La lista quedaría vacía y sin explicación. Por eso se llama antes a `projectDatabase.open()`, que sí informa del fallo y vuelve a intentarlo cada vez que se muestra la lista. (Corregido el 2026-12-30: se detectó en el paso 6, con T18, y el arreglo va en su commit.)

**La trampa:** en `ConfirmationDialog`, `AlertDialog.Action` cierra el diálogo y dispara `onOpenChange`, igual que «Cancel». Confirmar llamaría a las dos funciones. Un botón normal evita eso.

**Known uncertainty.** `Home` en el deslizador de opacidad debe llevarlo a 0, según el comportamiento de Radix y la regla de `focused-control.ts`. Si no fuera así, el primer recorrido lo muestra; se reemplaza `Home` por varios `PageDown` y se ajusta el valor esperado.

**Verify:**
1. `auto (command)` — `npm run check` y `npm run build` → sin errores.
2. `auto (browser)` — `npm run test:e2e -- saved-projects`, y luego `npm run test:e2e` completo.
   - **Consequences:** proyectos en los perfiles temporales de Playwright, que se borran al terminar.
   - **Undo:** not needed.
   - **Steps:** 1. Ejecutar el primer comando. Expected: pasan 13 recorridos: los 6 de este paso y 7 del plan de pruebas. 2. Ejecutar el segundo. Expected: pasan 46.
   - **Look yourself at:** que la lista se lea bien y que el nombre no salte al pasar de texto a campo.
3. `manual (happy path)` — retomar un trabajo de verdad.
   - **Steps:**
     1. Abrir http://localhost:5173. You should see: la lista «Projects» con los proyectos del paso 4, o la invitación a importar.
     2. Importar un MIDI, cambiar el color de una pista, ocultar otra y pulsar **Projects**. You should see: el proyecto en el primer lugar, con sus pistas, duración y fecha.
     3. Hacer clic en su nombre, escribir «My sonata» y pulsar Enter. You should see: el nombre nuevo.
     4. Cerrar Chrome por completo, volver a abrirlo y entrar a la app. You should see: la lista, con «My sonata».
     5. Pulsar **Open**. You should see: la obra en 0:00, con el color y la pista oculta, y **Undo** desactivado.
     6. Abrir la app en otra pestaña y pulsar **Open** en «My sonata». You should see: «This project is open in another tab.»
     7. En la primera pestaña, pulsar **Projects**, luego **Delete**, y confirmar. You should see: desaparece de ambas pestañas.
   - **Leaves:** los proyectos que no elimines, en tu Chrome.

**Suggested commit name:** `feat: open, rename and delete saved projects`

---

### Step 6 — Avisar cuando no se puede guardar

Hasta aquí, un disco lleno haría perder el trabajo en silencio: justo lo que el guardado automático debe evitar.

**What we'll implement:**
- Crear `SaveFailureNotice`, un aviso fijo con el motivo y el botón «Try again».
- `useOpenProject` deja en espera el cambio de proyecto si no se pudo guardar, hasta que el usuario acepte o cancele. Cancelar libera el proyecto que esperaba, que nunca se guardó.
- `App` muestra el aviso y el diálogo «Leave without saving?». Con el diálogo abierto no hay atajos.
- Recorridos con el espacio agotado.

**New** `src/project-storage/SaveFailureNotice.tsx`
```tsx
/** Tells that the open project could not be saved, and lets the user try again. */

import { useSyncExternalStore } from "react";
import type { ProjectAutosave } from "./project-autosave";
import type { SaveFailure } from "./save-failure";

const MESSAGES: Record<SaveFailure, string> = {
  "storage-full":
    "There is no space left, so your last changes are not saved. Free up disk space, or delete projects from another tab.",
  unknown: "Something went wrong, so your last changes are not saved.",
};

/** Shows nothing while the project is being saved well. */
export function SaveFailureNotice({ autosave }: { autosave: ProjectAutosave }) {
  const failure = useSyncExternalStore(autosave.subscribeToFailure, autosave.getFailure);

  if (!failure) {
    return null;
  }
  return (
    <div
      role="alert"
      className="flex items-center justify-between gap-4 bg-danger-surface px-4 py-2 text-danger-content"
    >
      <p>{MESSAGES[failure]}</p>
      <button
        type="button"
        className="shrink-0 cursor-pointer font-medium underline"
        onClick={() => autosave.saveNow()}
      >
        Try again
      </button>
    </div>
  );
}
```

**Modified** `src/app/use-open-project.ts`
```diff
@@ -13,3 +13,7 @@
   const [openProject, setOpenProject] = useState<OpenProject | null>(null);
   const [errorMessage, setErrorMessage] = useState<string | null>(null);
+  /** What to show if the user accepts losing changes. Its project is null for the list. */
+  const [leaveRequest, setLeaveRequest] = useState<{ nextProject: OpenProject | null } | null>(
+    null,
+  );
   const isChangingRef = useRef(false);
@@ -30,23 +34,44 @@
     // Two changes at once, as on a double click, would leave one project open and unseen.
-    if (isBlocked || isChangingRef.current) {
+    if (isBlocked || leaveRequest || isChangingRef.current) {
       return;
     }
     isChangingRef.current = true;
     try {
       const nextProject = await loadNextProject();
       setErrorMessage(null);
-      await openProject?.autosave.saveNow();
-      showProject(nextProject);
+      if (openProject && !(await openProject.autosave.saveNow())) {
+        setLeaveRequest({ nextProject });
+      } else {
+        showProject(nextProject);
+      }
     } catch (error) {
       setErrorMessage(describeError(error));
     } finally {
       isChangingRef.current = false;
     }
   }
 
+  function leaveWithoutSaving() {
+    if (leaveRequest) {
+      setLeaveRequest(null);
+      showProject(leaveRequest.nextProject);
+    }
+  }
+
+  function stayInProject() {
+    if (leaveRequest?.nextProject) {
+      closeProject(leaveRequest.nextProject);
+    }
+    setLeaveRequest(null);
+  }
+
   return {
     /** Null while the project list is shown. */
     openProject,
     errorMessage,
     setErrorMessage,
+    /** Whether to ask the user, because leaving the project would lose changes. */
+    isLeaveQuestionOpen: leaveRequest !== null,
+    leaveWithoutSaving,
+    stayInProject,
     importMidiFile: (file: File) => changeProject(() => createProject(file), describeImportError),
```

**Modified** `src/app/App.tsx`
```diff
@@ -7,3 +7,5 @@
 import { ProjectList } from "../project-list/ProjectList";
 import { UndoRedoButtons } from "../project-settings/UndoRedoButtons";
+import { SaveFailureNotice } from "../project-storage/SaveFailureNotice";
+import { ConfirmationDialog } from "../shared/ConfirmationDialog";
 import { describeWorkSize } from "../shared/describe-work-size";
@@ -19,10 +21,13 @@
   // A dialog covers the app, but a file can still be dropped on it.
-  const isDialogOpen = videoExport.state !== null;
+  const isExportDialogOpen = videoExport.state !== null;
   const {
     openProject,
     errorMessage,
     setErrorMessage,
+    isLeaveQuestionOpen,
+    leaveWithoutSaving,
+    stayInProject,
     importMidiFile,
     openStoredProject,
     goToProjectList,
-  } = useOpenProject(isDialogOpen);
+  } = useOpenProject(isExportDialogOpen);
@@ -75,4 +80,5 @@
           {errorMessage}
         </p>
       )}
+      {openProject && <SaveFailureNotice autosave={openProject.autosave} />}
       {openProject?.isIncomplete && (
@@ -84,3 +90,6 @@
         {openProject ? (
-          <Workspace project={openProject} areShortcutsEnabled={!isDialogOpen} />
+          <Workspace
+            project={openProject}
+            areShortcutsEnabled={!isExportDialogOpen && !isLeaveQuestionOpen}
+          />
         ) : (
@@ -94,6 +103,15 @@
           onDismiss={videoExport.dismiss}
         />
       )}
+      {openProject && isLeaveQuestionOpen && (
+        <ConfirmationDialog
+          title="Leave without saving?"
+          description={`The last changes to ${openProject.name} could not be saved, and will be lost.`}
+          confirmLabel="Leave without saving"
+          onConfirm={leaveWithoutSaving}
+          onCancel={stayInProject}
+        />
+      )}
     </div>
   );
 }
```

**Modified** `e2e/saved-projects.spec.ts`
```diff
@@ -59,5 +59,20 @@
     database.close();
   }, projectName);
 }
 
+/** Makes every save fail as if the disk were full, or work again. */
+async function setStorageFull(page: Page, isStorageFull: boolean) {
+  await page.evaluate((isFull) => {
+    const storePrototype = IDBObjectStore.prototype as IDBObjectStore & {
+      originalPut?: IDBObjectStore["put"];
+    };
+    storePrototype.originalPut ??= storePrototype.put;
+    storePrototype.put = isFull
+      ? () => {
+          throw new DOMException("No space left.", "QuotaExceededError");
+        }
+      : storePrototype.originalPut;
+  }, isStorageFull);
+}
+
 test.beforeEach(async ({ page }) => {
@@ -194,3 +209,58 @@
   await openProject(page, "healthy");
   await expect(page.getByRole("alert")).toBeHidden();
 });
+
+test("warns when there is no space, and asks before losing changes", async ({ page }) => {
+  const dialog = page.getByRole("alertdialog", { name: "Leave without saving?" });
+  const notice = page.getByRole("alert").filter({ hasText: "There is no space left" });
+  await importDuet(page, "duet");
+  // The first save must finish before the disk is full.
+  await page.waitForTimeout(500);
+  await setStorageFull(page, true);
+
+  await page.getByRole("button", { name: "Hide Cellos" }).click();
+  await expect(notice).toBeVisible();
+  await page.getByRole("button", { name: "Hide Violins" }).click();
+  await expect(page.getByRole("button", { name: "Show Violins" })).toBeVisible();
+
+  await page.getByRole("button", { name: "Projects" }).click();
+  await dialog.getByRole("button", { name: "Cancel" }).click();
+  await expect(dialog).toBeHidden();
+  await expect(page.getByRole("button", { name: "Show Cellos" })).toBeVisible();
+
+  const leaveQuestion = page.waitForEvent("dialog");
+  await page.evaluate(() => {
+    setTimeout(() => window.location.reload(), 0);
+  });
+  const browserDialog = await leaveQuestion;
+  expect(browserDialog.type()).toBe("beforeunload");
+  await browserDialog.dismiss();
+
+  await setStorageFull(page, false);
+  await page.getByRole("button", { name: "Try again" }).click();
+  await expect(notice).toBeHidden();
+  await goToProjectList(page);
+  await openProject(page, "duet");
+  await expect(page.getByRole("button", { name: "Show Cellos" })).toBeVisible();
+});
+
+test("opens a work that doesn't fit, and leaves no trace of a canceled import", async ({
+  page,
+}) => {
+  const dialog = page.getByRole("alertdialog", { name: "Leave without saving?" });
+  await setStorageFull(page, true);
+  await importDuet(page, "unsaved");
+  await expect(page.getByRole("alert")).toContainText("There is no space left");
+
+  await page.getByLabel("MIDI file").setInputFiles({
+    name: "canceled.mid",
+    mimeType: "audio/midi",
+    buffer: Buffer.from(DUET_BYTES),
+  });
+  await dialog.getByRole("button", { name: "Cancel" }).click();
+  await expect(page.getByText("unsaved · 2 tracks · 0:10")).toBeVisible();
+
+  await page.getByRole("button", { name: "Projects" }).click();
+  await dialog.getByRole("button", { name: "Leave without saving" }).click();
+  await expect(page.getByText(EMPTY_LIST_TEXT)).toBeVisible();
+});
```

El recorrido simula el fallo en vez de llenar el disco, porque Chrome recuerda por un rato el espacio que calculó y la prueba sería inestable. El caso real se comprueba a mano.

**Known uncertainty.** Dexie debería entregar el error simulado con su nombre, solo o dentro de otro, y `findSaveFailure` cubre ambas formas. Falta confirmar qué entrega con el espacio realmente agotado: lo muestra el `manual` de este paso. Si apareciera el mensaje «Something went wrong», se mira el error en la consola y se amplía `isStorageFull`.

**Verify:**
1. `auto (command)` — `npm run check` y `npm run build` → sin errores.
2. `auto (browser)` — `npm run test:e2e`.
   - **Consequences:** proyectos en los perfiles temporales de Playwright, que se borran al terminar.
   - **Undo:** not needed.
   - **Steps:** 1. Ejecutar el comando. Expected: pasan 52 recorridos.
3. `manual` — el espacio realmente agotado. No se automatiza porque depende de cómo Chrome calcula el espacio.
   1. `npm run generate:stress-midi`.
   2. Abrir la app en una ventana de incógnito. En DevTools → **Application** → **Storage**, marcar **Simulate custom storage quota**, escribir `0.1` y recargar.
   3. Importar `stress-test.mid`, que pesa 1,4 MB. Expected: la obra se abre, con el aviso «There is no space left…».
   4. Desmarcar la casilla y pulsar **Try again**. Expected: el aviso desaparece y, al pulsar **Projects**, `stress-test` está en la lista. Si el aviso sigue, esperar dos minutos y repetir: Chrome puede tardar en recalcular.
4. `manual (happy path)` — con un proyecto abierto, sin fallos simulados:
   - **Steps:** 1. Importar un MIDI, cambiar una opacidad y esperar un segundo. You should see: ningún aviso. 2. Pulsar **Projects**. You should see: la lista, sin preguntas. 3. Abrir el proyecto y recargar con F5. You should see: la lista, sin que el navegador pregunte.
   - **Leaves:** un proyecto en tu Chrome; se elimina con **Delete**.

**Suggested commit name:** `feat: warn when a project can't be saved`

## Verification

1. `auto (command)` — `npm run check` y `npm run build` → sin errores.
2. `auto (browser)` — `npm run test:e2e` → pasan 52 recorridos. Cubren los tres criterios del roadmap: el proyecto vuelve igual, la lista crea, abre, renombra y elimina con confirmación, y la falta de espacio se avisa. También importar, reproducir, ajustar y exportar.
   - **Consequences:** solo perfiles temporales de Playwright. **Undo:** not needed.
3. `auto (browser)` — recargar justo después de un cambio, 10 veces, en `npx vite preview`.
   - **Consequences:** un proyecto en un perfil temporal. **Undo:** not needed.
   - **Steps:** 1. Importar un MIDI y esperar un segundo. 2. Pulsar **Hide** o **Show** en una pista y recargar de inmediato, sin esperar. 3. Abrir el proyecto. Expected: el cambio está. Anotar cuántas de las 10 veces se conservó. Si falla alguna, se informa al usuario: es el riesgo descrito arriba, no un error por corregir a ciegas.
4. `manual` — fluidez con 100 pistas, como explica `docs/performance.md` → al menos 95 % a tiempo. Además, abrir `stress-test` desde la lista. Expected: tarda lo mismo que importarlo, cerca de 1 s. Es manual porque depende de la tarjeta gráfica y la pantalla del equipo.
5. `manual` — repetir en Edge los puntos 2, 4 y 5 del happy path del paso 5. Playwright solo usa Chromium y Chrome en este proyecto.
