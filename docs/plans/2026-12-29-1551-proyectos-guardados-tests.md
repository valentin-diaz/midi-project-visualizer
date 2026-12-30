# Test plan: guardar proyectos y retomarlos desde una lista

**Implementation plan:** `docs/plans/2026-12-29-1551-proyectos-guardados.md`
**Scope:** guardar solo cada MIDI importado y sus ajustes, reabrirlo, administrarlo desde la lista y avisar cuando no se puede guardar. Complementa las pruebas que el plan ya trae escritas (ver «Ya cubierto»); no las repite.

## Prerequisites

| # | Requirement | How to set it up / verify |
|---|---|---|
| 1 | Node y dependencias | `node -v` → 22.19 o superior; `npm install` → código 0 |
| 2 | Chromium y Chrome real | `npx playwright install chromium`; `google-chrome --version` → una versión. Si falta Chrome, el usuario ejecuta `npx playwright install chrome` (pide sudo) |
| 3 | Servidor de desarrollo | `npm run dev`; `curl -s -o /dev/null -w '%{http_code}' http://localhost:5173` → `200` |
| 4 | Obra grande, para T20 y T21 | `npm run generate:stress-midi` → `stress-test.mid` en la raíz, ignorado por git |

**Obra de prueba.** «Dúo» es `DUET_BYTES` de `e2e/track-settings.spec.ts`: «Violins» (tono 72) y «Cellos» (tono 48), una nota de 10 s cada una. «Importar el dúo como `x`» es elegirlo con `setInputFiles` en el campo «MIDI file» con el nombre `x.mid`, y esperar «x · 2 tracks · 0:10». «Soltar» es emitir `drop` sobre `main`, como en `e2e/import-midi.spec.ts`.

**Ayudas del plan.** `goToProjectList`, `openProject`, `expectProjectNames` y `loseMidiFile` (paso 5) y `setStorageFull` (paso 6) están en `e2e/saved-projects.spec.ts`.

**Fallar solo algunas escrituras.** Con `page.evaluate`, se reemplaza `IDBObjectStore.prototype.put` por una función que lanza `new DOMException("No space left.", "QuotaExceededError")` si se cumple la condición del caso, y si no, llama a la original. `this.name` es la tabla.

**Leer la base de datos.** Con `page.evaluate`, `indexedDB.open("midi-project-visualizer")` sin número de versión, una transacción sobre la tabla y `database.close()` al final.

**Login:** no hace falta.
**Reset between cases:** cada caso `auto (browser)` usa un contexto nuevo de Playwright, con su propia base de datos, que se borra al terminar.
**Consecuencias:** los casos `auto` solo escriben en esos perfiles temporales; T2 crea además una carpeta temporal. No hay sistemas externos. Los manuales dejan proyectos y un video en el equipo del usuario, como indica cada uno.
**Supuestos:** todo se ejecuta en local y los casos pueden crear y borrar proyectos de prueba.

**Not covered here:**
- **Una versión futura que cambie la estructura de la base de datos** con una pestaña antigua abierta: todavía hay una sola versión.
- **Que el navegador conceda la protección contra el borrado:** lo decide Chrome. T9 comprueba que se pide.
- **Soltar un MIDI con «Delete this project?» abierto:** se acordó importarlo, sin eliminar nada. Es el mismo camino de T5.
- **Liberar la reserva al cerrarse la pestaña:** lo garantiza el navegador. El recorrido de recarga del plan pasa por ahí.

---

## Closing: base

### T1 — Ejecutar la suite completa
**Step:** closing
**Test:** none — es la propia suite
**Fails first:** no — protege todo lo anterior
**Covers:** Verification 1 y 2; los Verify automáticos de los pasos 1 a 6; incertidumbre de `Home` en el paso 5
**Catches:** una regresión en lo que la suite cubre. Si falla, los demás casos de cierre no informan nada.
**Preconditions:** none
**Run:** auto (command)
**Steps:**
1. `npm run check`
2. `npm run build`
3. `npm run test:e2e`
**Expected:** los tres terminan con código 0. El tercero informa `52 passed`: los 38 del plan y 14 de este documento.

### T2 — Compilar desde un clon limpio
**Step:** closing
**Test:** none — comprueba el repositorio, no el código
**Fails first:** no — protege la publicación en Cloudflare
**Covers:** Verify 1 y 2 del paso 2
**Catches:** un archivo sin commit, o un `package-lock.json` sin Dexie: compila aquí y falla en Cloudflare.
**Preconditions:** los cambios tienen commit
**Run:** auto (command)
**Steps:**
1. `CLONE="$(mktemp -d)/app" && git clone . "$CLONE" && cd "$CLONE"`
2. `npm ci && npm run build`
3. `npm ls dexie`
**Expected:** todo termina con código 0, y el paso 3 muestra `dexie@4.4.7` sin avisos `invalid` ni `UNMET`.
**Cleanup:** conservar el clon para T3 y borrarlo después.

### T3 — Recargar justo después de un cambio, en la versión compilada
**Step:** closing
**Test:** none — mide un riesgo aceptado; en la suite sería inestable
**Fails first:** no — es una medición
**Covers:** Verification 3; Risk «cerrar la pestaña menos de medio segundo después»; «no file leaves the user's computer»
**Catches:** que se pierda el último cambio al recargar, o que guardar funcione con `npm run dev` y no al compilar.
**Preconditions:** en el clon de T2, `npx vite preview --port 4174 --strictPort`
**Run:** auto (browser)
**Steps:**
1. Registrar las peticiones y abrir http://localhost:4174. Importar el dúo como `duet` y esperar un segundo.
2. Pulsar «Hide Cellos» (o «Show Cellos») y recargar de inmediato, sin esperar.
3. Pulsar «Open duet» y anotar si el botón de los chelos conservó el cambio.
4. Repetir 2 y 3 hasta completar 10 veces.
**Expected:** el cambio se conserva las 10 veces. Si falla alguna, informar al usuario cuántas: es el riesgo descrito en el plan. Todas las peticiones son `GET` a `localhost:4174`, `data:` o `blob:`.
**Cleanup:** detener ese servidor y borrar el clon.

## Edge cases

### T4 — Abrir un proyecto guardado por una versión con menos ajustes
**Step:** 5
**Test:** browser, in `e2e/saved-projects.spec.ts`
**Fails first:** yes — no existe la lista ni cómo abrir un proyecto
**Covers:** paso 1, trampa «leer directamente `project.settings`»; convención «Projects saved by older versions must keep opening»
**Catches:** que al abrir no se completen los ajustes. La prueba del paso 1 comprueba la función, no que alguien la llame.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar el dúo como `duet`, llenar «Color of Violins» con `#ff0000` y pulsar «Projects».
2. En la fila de `projects`, borrar `opacityPercentage` e `isHidden` de `settings.tracks[0]` y guardarla.
3. Pulsar «Open duet» y leer el tono 72 con `expectNoteColorInPreview`.
4. Enfocar «Opacity of Violins» y presionar `PageDown`.
**Expected:** tras 3, el color sigue en `#ff0000`, «Opacity of Violins» marca 100, se ve «Hide Violins» y el tono 72 es `[255, 0, 0]`. Tras 4, marca 90.

### T5 — Soltar dos veces el mismo MIDI, en la lista y sobre un proyecto
**Step:** 5
**Test:** browser, in `e2e/saved-projects.spec.ts`
**Fails first:** yes — no existe la lista donde ver los dos proyectos
**Covers:** decisiones «Soltar un archivo crea un proyecto en la lista o con otro abierto», «El mismo MIDI dos veces crea dos proyectos» y «Se permiten nombres repetidos»
**Catches:** proyectos que comparten datos por tener el mismo nombre o contenido, o que eliminar uno borre el MIDI del otro.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Con la lista vacía, soltar el dúo como `duet.mid`. Pulsar «Hide Cellos».
2. Soltar otra vez `duet.mid`, ahora sobre el proyecto abierto, y esperar «Hide Cellos».
3. Pulsar «Projects». Pulsar el primer «Delete duet» y confirmar con «Delete».
4. Pulsar «Open duet».
**Expected:** tras 3, antes de eliminar, hay dos filas «duet»; después, una. Tras 4 se abre el primer proyecto: se ve «Show Cellos».

### T6 — Reabrir un MIDI incompleto
**Step:** 5
**Test:** browser, in `e2e/saved-projects.spec.ts`
**Fails first:** yes — no existe cómo reabrir
**Covers:** idea clave del plan: la obra se vuelve a leer del MIDI «con el mismo código que al importar»
**Catches:** que el aviso de notas faltantes aparezca al importar y se pierda al reabrir.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar los primeros 45 bytes del dúo como `cut.mid` y esperar «cut · 1 track · 0:10».
2. Pulsar «Projects» y luego «Open cut».
**Expected:** en la lista no aparece el aviso. Al reabrir se lee «cut · 1 track · 0:10» y «This MIDI file is incomplete. Some notes may be missing.»

### T7 — Proponer el nombre nuevo al exportar
**Step:** 5
**Test:** browser, in `e2e/export-video.spec.ts` (Chrome real: en Chromium el botón está desactivado)
**Fails first:** yes — no se puede renombrar un proyecto
**Covers:** decisión «El video propone el nombre del proyecto»; paso 4, caracteres que Windows no admite
**Catches:** que se proponga el nombre del archivo importado en vez del nombre cambiado. La prueba unitaria solo ve la función.
**Preconditions:** antes de cargar la página, un `showSaveFilePicker` que anota `suggestedName` y lanza `new DOMException("", "AbortError")`, para no exportar
**Run:** auto (browser)
**Steps:**
1. Importar el dúo como `duet` y pulsar «Projects».
2. Llenar «Name of duet» con `Quartet: I/II?` y presionar Enter.
3. Pulsar «Open Quartet: I/II?» y luego «Export video».
**Expected:** la cabecera dice «Quartet: I/II? · 2 tracks · 0:10» y el nombre propuesto es `Quartet- I-II-.mp4`.

## Non-obvious paths

### T8 — Cambiar algo mientras se guarda para salir
**Step:** 3
**Test:** unit, in `src/project-storage/project-autosave.test.ts`
**Fails first:** yes — no existe `ProjectAutosave`
**Covers:** `saveNow` «tells whether the current settings are saved in the end»; decisión «de inmediato al volver a la lista»
**Catches:** que `saveNow` responda «guardado» con un cambio posterior sin guardar. Quien sale confía en esa respuesta, llama a `stop` y el cambio se pierde sin aviso.
**Preconditions:** `startAutosave({ isAlreadySaved: true })` y relojes simulados, como las demás pruebas del archivo
**Run:** auto (command) — `npx vitest run src/project-storage/project-autosave.test.ts`
**Steps:**
1. Hacer que el primer `saveSettings` espere hasta que la prueba lo termine, y entonces anote 80.
2. Aplicar opacidad 80, llamar a `saveNow()` sin esperarlo y avanzar 0 ms.
3. Aplicar opacidad 60 y terminar el primer guardado.
4. Esperar el resultado de `saveNow()` y llamar a `stop()`.
**Expected:** el resultado es `true` y las opacidades guardadas son `[80, 60]`.
**Nota:** el código inicial del plan devolvía `true` con `[80]`. Plan corregido el 2026-12-29.

### T9 — Escribir el MIDI una sola vez y pedir que no se borre
**Step:** 4
**Test:** browser, in `e2e/project-autosave.spec.ts` (nuevo)
**Fails first:** yes — importar todavía no guarda nada
**Covers:** Approach, «cambiar un color no reescribe» los archivos; decisión «La app pide al navegador que no borre los proyectos»
**Catches:** que cada cambio reescriba el MIDI, algo invisible hoy y muy lento con videos de fondo, o que falte la petición de protección.
**Preconditions:** antes de cargar la página, `IDBObjectStore.prototype.put` y `StorageManager.prototype.persist` cuentan sus llamadas (`put`, por tabla) y luego llaman a la original
**Run:** auto (browser)
**Steps:**
1. Importar el dúo como `duet` y esperar que `projects` cuente 1.
2. Pulsar «Hide Cellos» y esperar que `projects` cuente 2.
**Expected:** tras 1 y tras 2, `projectFiles` cuenta 1 y `persist` cuenta 1. Al final, la fila guardada tiene `isHidden: true` en la segunda pista.

### T10 — Ocultar la pestaña justo después de un cambio
**Step:** 4
**Test:** browser, in `e2e/project-autosave.spec.ts` (nuevo)
**Fails first:** yes — nada se guarda al ocultar la pestaña
**Covers:** decisión «de inmediato al volver a la lista u ocultar la pestaña»
**Catches:** que `useSaveBeforeLeaving` no esté conectado. Nada más lo nota, porque el guardado normal llega medio segundo después.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar el dúo como `duet` y esperar a que haya una fila en `projects`.
2. En un solo `page.evaluate`: llamar a `click()` en el botón «Hide Cellos», definir `document.visibilityState` como `"hidden"`, emitir `visibilitychange` en `document`, esperar 400 ms y leer la fila.
**Expected:** la segunda pista de la fila tiene `isHidden: true`. El guardado normal no actúa antes de 500 ms.

### T11 — Volver a la lista durante la reproducción y reabrir dos veces
**Step:** 5
**Test:** browser, in `e2e/saved-projects.spec.ts`
**Fails first:** yes — no existe la lista
**Covers:** decisión «la posición no» se guarda; paso 5, ir y volver entre lista y proyecto
**Catches:** una preview vacía o con errores al reabrir. Hasta ahora nunca se desmontaba dentro de una sesión, y ningún recorrido del plan mira el dibujo de un proyecto reabierto.
**Preconditions:** registrar los eventos `pageerror`
**Run:** auto (browser)
**Steps:**
1. Importar el dúo como `duet`, llenar «Color of Violins» con `#ff0000`, pulsar «Play» y esperar que la posición pase de 1 s.
2. Pulsar «Projects» y luego «Open duet». Leer el tono 72 con `expectNoteColorInPreview`.
3. Repetir el paso 2.
**Expected:** cada vez se lee «0:00 / 0:10», el botón dice «Play» y el tono 72 es `[255, 0, 0]`. No hay errores en la página.

### T12 — Pulsar «Open» dos veces seguidas
**Step:** 5
**Test:** browser, in `e2e/saved-projects.spec.ts`
**Fails first:** yes — no existe «Open»
**Covers:** paso 4, trampa del doble clic
**Catches:** que falte `isChangingRef`: el segundo clic culparía a otra pestaña que no existe, o dejaría el proyecto reservado sin estar en pantalla.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar el dúo como `duet` y pulsar «Projects».
2. En un solo `page.evaluate`, llamar dos veces a `click()` en el botón «Open duet».
3. Esperar un segundo, más que la espera de la reserva.
4. Pulsar «Projects» y luego «Open duet».
**Expected:** tras 3, el proyecto está abierto y no hay ninguna alerta. Tras 4, vuelve a abrirse.

## Breaking it

### T13 — Renombrar un proyecto ocupado y abrir otro enseguida
**Step:** 5
**Test:** browser, in `e2e/saved-projects.spec.ts`
**Fails first:** yes — no existe la lista
**Covers:** decisiones «Un proyecto abierto en otra pestaña tampoco se renombra» y «El aviso tarda medio segundo», a la vez
**Catches:** un aviso tardío que aparece sobre otro proyecto y parece hablar de él.
**Preconditions:** dos pestañas del mismo contexto
**Run:** auto (browser)
**Steps:**
1. En la pestaña A, importar el dúo como `free`, y después como `busy`, que queda abierto.
2. En la pestaña B, abrir la app, llenar «Name of busy» con `Stolen` y, sin presionar Enter, pulsar «Open free».
3. Esperar un segundo.
**Expected:** B muestra «free · 2 tracks · 0:10» y la alerta «busy could not be renamed. It is open in another tab.» Al pulsar «Projects» en B, «busy» conserva su nombre.
**Nota:** con el código inicial del plan, sobre «free», abierto en B, aparecía «This project is open in another tab.» Plan corregido el 2026-12-29.

### T14 — Eliminar un proyecto que no se pudo abrir
**Step:** 5
**Test:** browser, in `e2e/saved-projects.spec.ts`
**Fails first:** yes — no existe la lista
**Covers:** decisión «Un proyecto ilegible muestra un error y no se borra ni afecta a los demás»
**Catches:** que abrir con error no libere la reserva: el proyecto quedaría «abierto en otra pestaña» y no se podría eliminar.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar el dúo como `broken`, pulsar «Projects» y llamar a `loseMidiFile(page, "broken")`.
2. Pulsar «Open broken» y esperar la alerta «This project can't be opened…».
3. Pulsar «Delete broken» y confirmar con «Delete».
**Expected:** aparece «Import a MIDI file, or drop it here.» y no queda ninguna alerta.

### T15 — Quedarse sin espacio solo para el MIDI
**Step:** 6
**Test:** browser, in `e2e/saved-projects.spec.ts`
**Fails first:** yes — no existe el aviso ni «Try again»
**Covers:** paso 2, «Saves everything or nothing»; decisión «Si no cabe ni el MIDI, el proyecto se abre igual, con el aviso»
**Catches:** un proyecto sin MIDI en la lista, imposible de abrir, o un reintento que ya no guarda el MIDI. `setStorageFull` falla en la primera tabla y nunca llega a la segunda.
**Preconditions:** la escritura falla cuando `this.name === "projectFiles"`
**Run:** auto (browser)
**Steps:**
1. Importar el dúo como `duet` y esperar «There is no space left».
2. Abrir la app en otra pestaña del mismo contexto.
3. En la primera, restaurar `put` y pulsar «Try again».
4. Pulsar «Projects» y luego «Open duet».
**Expected:** tras 2, la otra pestaña muestra «Import a MIDI file, or drop it here.» Tras 3, el aviso desaparece y la otra pestaña muestra «duet». Tras 4, el proyecto se abre.

### T16 — Usar el teclado y soltar un archivo sobre «Leave without saving?»
**Step:** 6
**Test:** browser, in `e2e/saved-projects.spec.ts`
**Fails first:** yes — no existe el diálogo
**Covers:** paso 6, «Con el diálogo abierto no hay atajos»; decisión «volver a la lista o importar pide confirmar»
**Catches:** cambios hechos detrás del diálogo, un archivo que reemplaza lo que se está confirmando, o que salir sin guardar dañe lo que ya estaba guardado.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar el dúo como `duet`, pulsar «Hide Cellos» y esperar un segundo.
2. Llamar a `setStorageFull(page, true)`, pulsar «Hide Violins», esperar el aviso y pulsar «Projects».
3. Con el diálogo abierto, presionar Ctrl+Z y la flecha derecha, y soltar el dúo como `dropped.mid`. Esperar medio segundo.
4. Presionar Escape.
5. Pulsar «Projects» y «Leave without saving». Pulsar «Open duet».
**Expected:** tras 3, el diálogo sigue abierto y nombra a `duet`. Tras 4, se ve «duet · 2 tracks · 0:10», «0:00 / 0:10», «Show Violins» y «Show Cellos». Tras 5, se ve «Show Cellos» y «Hide Violins»: solo se perdió el último cambio.

### T17 — Cancelar una importación que sí cabía
**Step:** 6
**Test:** browser, in `e2e/saved-projects.spec.ts`
**Fails first:** yes — no existe el diálogo
**Covers:** «Por qué `createProject` no guarda»: cancelar no deja en la lista un proyecto que nunca se abrió
**Catches:** que el proyecto cancelado se guarde. El recorrido del plan no puede notarlo: allí falla todo guardado, también el del cancelado.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar el dúo como `duet` y esperar medio segundo. Hacer que falle solo la escritura en `projects` de una fila con `name` igual a `duet`.
2. Pulsar «Hide Cellos» y esperar el aviso. Elegir el dúo como `canceled.mid`.
3. En el diálogo, pulsar «Cancel».
4. Restaurar `put`, pulsar «Try again», esperar que el aviso desaparezca y pulsar «Projects».
**Expected:** la lista tiene una sola fila, «duet».

### T18 — Trabajar cuando la base de datos no se puede abrir
**Step:** 6
**Test:** browser, in `e2e/saved-projects.spec.ts`, fuera del `beforeEach` que espera la lista vacía
**Fails first:** yes — no existe el aviso
**Covers:** decisión «Si no se puede guardar, se avisa y se puede seguir», cuando la causa no es el espacio
**Catches:** una pantalla vacía o una importación que nunca termina cuando IndexedDB no funciona. Todos los demás fallos se simulan con la base ya abierta.
**Preconditions:** antes de cargar la página, `IDBFactory.prototype.open` lanza `new DOMException("Blocked.", "InvalidStateError")`
**Run:** auto (browser)
**Steps:**
1. Abrir la app.
2. Importar el dúo como `duet` y pulsar «Hide Cellos».
**Expected:** tras 1, se lee «The saved projects could not be read.» Tras 2, el proyecto está abierto, se ve «Show Cellos» y la alerta «Something went wrong, so your last changes are not saved.», con «Try again».
**Nota:** con el código inicial del plan, tras 1 la pantalla quedaba vacía. Plan corregido el 2026-12-30.

## Invariants

### T19 — Comprobar que las librerías y lo eliminado siguen en su lugar
**Step:** closing
**Test:** none — revisa convenciones; ni TypeScript ni Biome las detectan
**Fails first:** no — protege las convenciones de `AGENTS.md`
**Covers:** «Only this folder imports `dexie`»; colores solo en los temas; archivos y funciones que el plan elimina
**Catches:** código que accede a la base de datos sin reservar el proyecto, un color fuera de los temas o restos de la confirmación anterior.
**Preconditions:** none
**Run:** auto (command)
**Steps:**
1. `grep -rlE 'from "dexie"|project-database"' src`
2. `grep -rnE 'hasChanges|ImportedWork|ReplaceWorkDialog|TrackNameInput' src e2e`
3. `grep -rnE '#[0-9a-fA-F]{6}|hsl\(' src/app src/shared src/project-list src/project-storage --include=*.ts --include=*.tsx | grep -v '\.test\.ts'`
**Expected:**
- 1: archivos de `src/project-storage/`, y `ProjectRow.tsx` y `ProjectList.tsx`, que importan solo el tipo `StoredProject`.
- 2 y 3: ningún resultado.

## En Windows, con la app real

### T20 — Agotar el espacio de verdad
**Step:** 6
**Test:** none — depende de cómo Chrome calcula el espacio
**Fails first:** yes — no existe el aviso
**Covers:** Verify 3 e incertidumbre del paso 6
**Catches:** que el error real de Chrome llegue con una forma que `findSaveFailure` no reconoce. T15 y T16 lo simulan.
**Preconditions:** `stress-test.mid`; una ventana de incógnito en http://localhost:5173
**Run:** manual — la cuota simulada se activa en DevTools y Chrome tarda en recalcularla
**Steps:**
1. En DevTools → **Application** → **Storage**, marcar **Simulate custom storage quota**, escribir `0.1` y recargar.
2. Importar `stress-test.mid`.
3. Desmarcar la casilla y pulsar «Try again». Si el aviso sigue, esperar dos minutos y repetir.
4. Pulsar «Projects».
**Expected:** tras 2, la obra se abre con «There is no space left…», no con «Something went wrong…». Tras 3, el aviso desaparece. Tras 4, `stress-test` está en la lista.
**Cleanup:** cerrar la ventana de incógnito, que borra sus proyectos.

### T21 — Medir la fluidez y la apertura con 100 pistas
**Step:** closing
**Test:** none — necesita la tarjeta gráfica y la pantalla reales
**Fails first:** no — protege la meta de `docs/performance.md`
**Covers:** Verification 4
**Catches:** que el guardado automático haga perder cuadros, o que abrir desde la lista sea más lento que importar.
**Preconditions:** `npm run build` y `npx vite preview` activo; `stress-test.mid`
**Run:** manual — depende del equipo
**Steps:**
1. Seguir «Cómo medir» de `docs/performance.md`, en http://localhost:4173/?stats.
2. Con la obra en reproducción, arrastrar la opacidad de una pista 10 segundos, con pausas de un segundo.
3. Pulsar «Projects» y luego «Open stress-test».
**Expected:** tras 1, al menos 95 % de los cuadros a tiempo. En 2, la preview no se detiene al guardar. En 3, abre en cerca de 1 s.
**Cleanup:** anotar la medida en `docs/performance.md` y eliminar `stress-test` desde la lista.

### T22 — Cerrar el navegador y exportar con un nombre difícil, en Chrome y Edge
**Step:** closing
**Test:** none — Playwright no cierra el navegador del usuario ni controla «Guardar como»
**Fails first:** no — comprueba en los navegadores reales lo que la suite simula
**Covers:** Verify 3 del paso 5; Verification 5; criterio del roadmap «cierra el navegador y retoma su trabajo»
**Catches:** datos que sobreviven a una recarga pero no al cierre, o un nombre que la ventana de Windows rechaza.
**Preconditions:** http://localhost:5173 abierto en Chrome de Windows; una obra propia
**Run:** manual — usa ventanas del sistema
**Steps:**
1. Importar la obra, cambiar el color de una pista, ocultar otra y pulsar «Projects».
2. Renombrar el proyecto como `My sonata: I/II?` y presionar Enter.
3. Cerrar el navegador por completo, volver a abrirlo y entrar a la app.
4. Pulsar «Open» y luego «Export video». Cancelar la ventana «Guardar como».
5. Repetir todo en Edge.
**Expected:** tras 3, la lista muestra el proyecto con sus pistas, duración y fecha. Tras 4, vuelven el color y la pista oculta, la posición es 0:00, «Undo» está desactivado y la ventana propone `My sonata- I-II-.mp4`.
**Cleanup:** eliminar el proyecto desde la lista, en ambos navegadores.

---

## Cases by step

| Step | Cases with a test | Cases without one |
|---|---|---|
| 1 — Preparar los ajustes para guardarse | — | — |
| 2 — Guardar y leer proyectos en el navegador | — | — |
| 3 — Decidir cuándo se guarda | T8 | — |
| 4 — Crear un proyecto al importar | T9, T10 | — |
| 5 — Mostrar la lista de proyectos | T4, T5, T6, T7, T11, T12, T13, T14 | — |
| 6 — Avisar cuando no se puede guardar | T15, T16, T17, T18 | T20 |
| closing | — | T1, T2, T3, T19, T21, T22 |

- **Paso 1:** las cuatro pruebas del plan bastan; T4 comprueba en el paso 5 que la función se usa.
- **Paso 2:** nadie llama todavía a esas operaciones, y se acordó probarlas en un navegador real, sin una base simulada. Las cubren los recorridos de los pasos 4 a 6.
- **Recorridos esperados** al sumar los del plan y los de este documento: 32 tras el paso 4, 46 tras el 5 y 52 tras el 6.

## Coverage map

| Acceptance criterion / risk / uncertainty | Cases |
|---|---|
| Paso 1 — ajustes completos y cambios observables | T1, T4 |
| Paso 2 — Dexie instalado y compila | T1, T2 |
| Paso 3 — cuándo se guarda | T1, T8 |
| Paso 4 — cada importación se guarda sola | T1, T9, T10 |
| Paso 5 — abrir, renombrar, eliminar y dos pestañas | T1, T5, T11, T12, T13, T14, T22 |
| Paso 6 — aviso, reintento y confirmación | T1, T15, T16, T17, T18, T20 |
| Verification 1 y 2 — `check`, `build` y recorridos | T1 |
| Verification 3 — recargar justo después de un cambio | T3 |
| Verification 4 — 100 pistas | T21 |
| Verification 5 — Edge | T22 |
| Decisión: el video propone el nombre del proyecto | T7, T22 |
| Decisión: pedir que el navegador no borre | T9 |
| Risk: código escrito sin ejecutarlo | T1, T3 |
| Risk: cerrar antes de medio segundo | T3, T10 |
| Risk: ajustes unidos a las pistas por posición | `src/midi/read-musical-work.test.ts` (ver abajo) |
| Risk: el navegador niega la protección | sin caso: el plan acepta no avisar |
| Risk: pestaña con una versión antigua | sin caso: aún no hay otra versión |
| Uncertainty: `Home` en el deslizador | T1 |
| Uncertainty: forma del error sin espacio | T20 |

## Ya cubierto

**Por la suite existente**
- Qué pistas entrega `readMusicalWork` y en qué orden — `src/midi/read-musical-work.test.ts`
- Historial, gestos continuos y cambios que no cambian nada — `src/project-settings/project-settings-editor.test.ts`
- Nombre de pista con Enter, Escape, vacío y clic que confirma, tras mover el campo a `NameInput` — `e2e/track-settings.spec.ts`
- Soltar un archivo y teclas bloqueadas durante una exportación — `e2e/export-video.spec.ts`

**Por las pruebas escritas en el plan**
- Completar ajustes y `subscribe` — paso 1
- Espera de medio segundo, orden de los guardados, omitir lo ya guardado, fallo y recuperación con `saveNow`, `stop` — paso 3
- Reintento en cada cambio: sale de la espera y la recuperación del paso 3, juntas
- Nombre inicial del proyecto y nombre del video — paso 4
- Conservar todo tras recargar, orden de la lista, renombrar, eliminar, dos pestañas y proyecto ilegible — `e2e/saved-projects.spec.ts`, paso 5
- Aviso sin espacio, «Try again», pregunta al cerrar y salir sin guardar — `e2e/saved-projects.spec.ts`, paso 6
