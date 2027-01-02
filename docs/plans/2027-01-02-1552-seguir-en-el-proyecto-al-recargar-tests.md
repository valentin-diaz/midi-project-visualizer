# Test plan: seguir en el proyecto al recargar

**Implementation plan:** `docs/plans/2027-01-02-1552-seguir-en-el-proyecto-al-recargar.md`
**Scope:** qué muestra la app al recargar, según lo que había en pantalla, y qué pasa si el proyecto no se puede reabrir. No repite lo que la suite ya prueba sobre guardar y abrir proyectos.

## Prerequisites

| # | Requirement | How to set it up / verify |
|---|---|---|
| 1 | Node y dependencias | `node -v` → 22.19 o superior; `npm install` → código 0 |
| 2 | Chromium y Chrome real | `npx playwright install chromium`; `google-chrome --version` → una versión. Si falta Chrome, el usuario ejecuta `npx playwright install chrome` (pide sudo) |
| 3 | Servidor de desarrollo | `npm run dev`; `curl -s -o /dev/null -w '%{http_code}' http://localhost:5173` → `200` |
| 4 | Obra grande, para T12 | `npm run generate:stress-midi` → `stress-test.mid` en la raíz, ignorado por git |

**Datos de los recorridos.** «duet» es el MIDI de `e2e/saved-projects.spec.ts`: Violins y Cellos, 10 segundos. Cada prueba parte en la lista vacía, por el `beforeEach` de ese archivo. Se reutilizan sus funciones `importDuet`, `goToProjectList`, `openProject`, `expectProjectNames`, `loseMidiFile` y `setStorageFull`.

**Expresiones usadas en los casos:**
- **Se ve el proyecto «duet»:** aparece «duet · 2 tracks · 0:10», y no hay ningún elemento con rol `alert`.
- **Se ve la lista:** aparece el encabezado de nivel 2 «Projects». El botón «Projects» del proyecto abierto no cuenta.
- **Esperar a que se guarde:** esperar el texto exacto «Saved».
- **Retener la lectura:** después de importar, agregar con `page.addInitScript` un código que reemplace `Blob.prototype.arrayBuffer`. La versión nueva marca `window.isReading = true` y espera a que la prueba llame a `window.finishReading()` antes de leer de verdad. Así la reapertura dura lo que la prueba necesite. Rige desde la siguiente carga, y en cada una. Comprobado en la app actual el 2027-01-02.

**Login:** no hace falta.
**Reset between cases:** cada recorrido usa un perfil nuevo de Playwright, que se borra al terminar.
**Consecuencias:** los casos `auto (browser)` crean proyectos en la base `midi-project-visualizer` (IndexedDB) y un id en `sessionStorage`, solo en ese perfil temporal. T14 crea un proyecto en el navegador del usuario. No hay sistemas externos.
**Supuestos:** todo se ejecuta en local, y los casos pueden crear proyectos de prueba.

**Not covered here:**
- **Duplicar la pestaña con el menú del navegador:** Playwright no puede hacerlo. T4 lo imita, y T14 lo comprueba a mano.
- **Un id recordado que no corresponde a ningún proyecto:** sigue el mismo camino que T3.
- **La línea nueva del roadmap:** se revisa leyéndola.
- **Posición, historial, direcciones por proyecto y botón Atrás:** fuera del alcance. T1 solo comprueba que se parte en 0:00 y sin nada que deshacer.

---

## Happy path

### T1 — Recargar con un proyecto abierto
**Step:** 1
**Test:** browser, en `e2e/saved-projects.spec.ts`; adapta «keeps a project as it was after reloading»
**Fails first:** yes — al recargar aparece la lista
**Covers:** Behavior, primera regla; Verify 2
**Catches:** que no se vuelva al proyecto, o que vuelva con los ajustes iniciales en vez de los guardados.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Hacer los cambios que la prueba ya hace, y esperar como ya espera.
2. `page.reload()`, sin llamar después a `openProject`.
**Expected:** se ve el proyecto «duet». Las demás comprobaciones de la prueba quedan igual: color `#ff0000`, «Originally Violins», «Show Cellos», opacidad 0, «0:00 / 0:10» y «Undo» desactivado.

### T2 — Recargar después de cada cambio de pantalla
**Step:** 1
**Test:** browser, en `e2e/saved-projects.spec.ts`
**Fails first:** yes — la primera recarga muestra la lista
**Covers:** «recargar muestra el último que estaba en pantalla»; «Tras volver con Projects, recargar muestra la lista»
**Catches:** que lo recordado se actualice en unos caminos y en otros no: solo al importar, solo la primera vez, o sin olvidar al salir.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar «first» y luego «second». Esperar a que se guarde y recargar.
2. Pulsar «Projects», esperar la lista y recargar.
3. Abrir «first» con su botón «Open first» y recargar.
**Expected:** en 1, se ve el proyecto «second». En 2, la lista con «second» y «first», sin ningún `alert`. En 3, el proyecto «first».

## Edge cases

### T3 — Recargar cuando el proyecto ya no se puede abrir
**Step:** 1
**Test:** browser, en `e2e/saved-projects.spec.ts`
**Fails first:** yes — la lista aparece sin aviso
**Covers:** decisión «Si el proyecto no se puede abrir…»; «Recargar después de ese fallo muestra la lista sin aviso»
**Catches:** que la pantalla quede vacía para siempre tras un fallo, que el fallo se calle, o que el aviso vuelva en cada recarga porque el proyecto no se olvidó.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar «duet» y esperar a que se guarde.
2. `loseMidiFile(page, "duet")` y recargar.
3. Recargar otra vez.
**Expected:** en 2, se ve la lista con «duet», y el `alert` dice «This project can't be opened. It was not deleted, and your other projects are not affected.». En 3, la lista con «duet», sin ningún `alert`.

### T4 — Abrir una pestaña nueva y duplicar la del proyecto
**Step:** 1
**Test:** browser, en `e2e/saved-projects.spec.ts`
**Fails first:** yes — la copia muestra la lista sin aviso
**Covers:** «Una pestaña nueva parte en la lista»; «Está en otra pestaña»
**Catches:** que lo recordado se comparta entre pestañas, como haría `localStorage`, o que la copia le quite el proyecto a la original.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar «duet» y esperar a que se guarde.
2. Abrir otra página con `context.newPage()` e ir a `/`.
3. Copiar todas las entradas del `sessionStorage` de la primera a la segunda, sin escribir la clave en la prueba, y recargar la segunda.
4. Recargar la primera.
**Expected:** en 2, la lista con «duet», sin ningún `alert`. En 3, la lista, y el `alert` dice «This project is open in another tab.». En 4, la primera página muestra el proyecto «duet».

### T5 — Recargar después de salir sin guardar
**Step:** 1
**Test:** browser, en `e2e/saved-projects.spec.ts`
**Fails first:** no — hoy siempre se vuelve a la lista. Protege esa salida, que usa otro camino que «Projects»
**Covers:** «También si se salió con Leave without saving»
**Catches:** que se olvide el proyecto solo en la salida normal. El usuario volvería al proyecto que acaba de dejar.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar «duet» y esperar a que se guarde.
2. `setStorageFull(page, true)`, pulsar «Hide Cellos» y esperar el aviso «There is no space left».
3. Pulsar «Projects» y, en la pregunta, «Leave without saving». Esperar la lista.
4. Recargar.
**Expected:** se ve la lista con «duet», sin ningún `alert`.

### T6 — Recargar después de cancelar una importación
**Step:** 1
**Test:** browser, en `e2e/saved-projects.spec.ts`
**Fails first:** yes — al recargar aparece la lista
**Covers:** «Si se cancela “Leave without saving?”, se sigue recordando el proyecto que quedó en pantalla»
**Catches:** que se recuerde el proyecto siguiente al cargarlo y no al mostrarlo. Ese nunca se guardó, así que la recarga daría un aviso.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar «duet» y esperar a que se guarde.
2. `setStorageFull(page, true)`, pulsar «Hide Cellos» y esperar el aviso «There is no space left».
3. Elegir `canceled.mid` en «MIDI file», con los bytes de «duet». En la pregunta, pulsar «Cancel».
4. `setStorageFull(page, false)`, pulsar «Try again» y esperar a que se guarde.
5. Recargar.
**Expected:** se ve el proyecto «duet», con «Show Cellos».

### T7 — Recargar después de una importación que falla
**Step:** 1
**Test:** browser, en `e2e/saved-projects.spec.ts`
**Fails first:** yes — al recargar aparece la lista
**Covers:** «Si falla una importación con un proyecto abierto, ese proyecto se sigue recordando»
**Catches:** que el proyecto se olvide con cualquier error de `changeProject`, y no solo cuando falla la reapertura.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar «duet» y esperar a que se guarde.
2. Elegir en «MIDI file» un archivo `broken.mid` cuyo contenido es el texto `not a midi file`. Esperar el `alert`.
3. Recargar.
**Expected:** en 2, sigue a la vista «duet · 2 tracks · 0:10». En 3, se ve el proyecto «duet».

## Non-obvious paths

### T8 — No mostrar la lista mientras se reabre
**Step:** 1
**Test:** browser, en `e2e/saved-projects.spec.ts`
**Fails first:** yes — la lista aparece
**Covers:** decisión «Mientras se reabre, la zona central queda vacía»; la trampa de `StrictMode`
**Catches:** que la segunda ejecución del efecto apague `isReopeningProject` antes de tiempo.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar «duet» y esperar a que se guarde.
2. Retener la lectura. En el mismo `addInitScript`, observar el documento con un `MutationObserver` que anote si alguna vez aparece el `h2` «Projects» o el texto «Import a MIDI file, or drop it here.».
3. Recargar, esperar `window.isReading` y dejar pasar 500 ms.
4. Llamar a `window.finishReading()`.
**Expected:** tras 3, `<main>` no tiene elementos. Tras 4, se ve el proyecto «duet», y el observador no anotó nada.
**Nota:** retener la lectura es necesario. La lista no dibuja nada mientras carga, así que con una reapertura rápida el error podría no verse y la prueba pasaría igual.

### T9 — Recargar otra vez mientras se reabre
**Step:** 1
**Test:** browser, en `e2e/saved-projects.spec.ts`
**Fails first:** yes — al recargar aparece la lista
**Covers:** «Recargar otra vez mientras se está reabriendo vuelve a intentarlo»; la trampa de olvidar demasiado pronto
**Catches:** que el id se borre al partir, cuando todavía no hay proyecto en pantalla. Con una sola recarga no se nota.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar «duet» y esperar a que se guarde. Retener la lectura.
2. Recargar y esperar `window.isReading`.
3. Recargar de nuevo, sin liberar la lectura, y esperar `window.isReading`.
4. Llamar a `window.finishReading()`.
**Expected:** se ve el proyecto «duet».

### T10 — Importar mientras se reabre
**Step:** 1
**Test:** browser, en `e2e/saved-projects.spec.ts`
**Fails first:** yes — no hay reapertura que esperar
**Covers:** «Mientras se reabre, el encabezado es el de la lista […]. Importar o soltar un archivo no hace nada»
**Catches:** que la reapertura no pase por `changeProject`: se abrirían dos proyectos a la vez, y uno quedaría reservado sin que nadie lo vea.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar «duet» y esperar a que se guarde. Retener la lectura.
2. Recargar y esperar `window.isReading`.
3. Elegir `ignored.mid` en «MIDI file», con los bytes de «duet».
4. Llamar a `window.finishReading()` y esperar el proyecto «duet».
5. Pulsar «Projects».
**Expected:** en 2, se ve «Import MIDI», y no existen los botones «Projects» ni «Export video». En 5, la lista solo tiene «duet».

## Breaking it

### T11 — Usar la app con `sessionStorage` bloqueado
**Step:** 1
**Test:** browser, en `e2e/saved-projects.spec.ts`
**Fails first:** no — hoy la app no usa `sessionStorage`. Protege que se pueda trabajar sin él
**Covers:** decisión «Si el navegador bloquea `sessionStorage`, la app funciona como hoy»
**Catches:** que un error sin atrapar deje la app en blanco al partir, o que una importación correcta termine en «The file could not be read.».
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Con `page.addInitScript`, definir `window.sessionStorage` como una propiedad que al leerse lanza `new DOMException("Blocked.", "SecurityError")`. Recargar.
2. Importar «duet» y esperar a que se guarde.
3. Recargar.
**Expected:** en 1, aparece «Import a MIDI file, or drop it here.». En 2, el proyecto «duet». En 3, la lista con «duet», sin ningún `alert`. La página no lanza ningún error (`pageerror`).

### T12 — Recargar muchas veces justo después de un cambio
**Step:** 1
**Test:** none — mide tiempos que dependen del equipo; en la suite fallaría a veces sin que nada esté mal
**Fails first:** yes — al recargar aparece la lista
**Covers:** Verify 3; la Known uncertainty; los riesgos del guardado que no termina y de la reserva que no se libera
**Catches:** que la página nueva encuentre su propio proyecto reservado por la anterior, y avise «This project is open in another tab.» sin que haya otra pestaña.
**Preconditions:** `stress-test.mid`; Chrome real (`channel: "chrome"`), perfil temporal
**Run:** auto (browser)
**Steps:**
1. Importar «duet» y esperar a que se guarde. Pulsar «Play», luego «Hide Cellos» o «Show Cellos», el que esté, y recargar de inmediato. Repetir 10 veces.
2. En otro perfil, lo mismo con `stress-test.mid` y el botón «Hide» o «Show» de «Track 1», con la CPU 6 veces más lenta (`Emulation.setCPUThrottlingRate`, `rate: 6`). Se puede ejecutar a la vez que 1.
**Expected:** las 20 veces vuelve el proyecto, sin ningún `alert`. Anotar en cuántas se conservó el último cambio: perder alguno no hace fallar el caso, pero se informa al usuario.
**Nota:** medido el 2027-01-02 en la app sin la función, pidiendo la reserva apenas se dibuja la página. En 80 recargas, con Chromium y Chrome, llegó siempre: en 22 ms o menos a velocidad normal, y en 275 ms o menos con la CPU 6 veces más lenta. El límite es de 500 ms. El último cambio se conservó 20 de 20 veces con «duet» a velocidad normal, 9 de 20 con `stress-test.mid`, y ninguna de 40 con la CPU lenta.

## Closing

### T13 — Ejecutar la suite completa y compilar
**Step:** closing
**Test:** none — es la propia suite
**Fails first:** no — protege todo lo anterior
**Covers:** Verify 1 y 2; Verification 1, 2 y 3
**Catches:** una regresión en lo que la suite ya cubre, como las preguntas del navegador al recargar o el uso en una sola pestaña.
**Preconditions:** none
**Run:** auto (command)
**Steps:**
1. `npm run check`
2. `npm run build`
3. `npm run test:e2e`
**Expected:** los tres terminan con código 0, y el segundo crea `dist/`. El tercero informa `109 passed`: los 99 actuales, con uno adaptado (T1), y 10 nuevos (T2 a T11).

### T14 — Seguir en el proyecto al recargar, a mano
**Step:** closing
**Test:** none — duplicar una pestaña es una acción del navegador que Playwright no ofrece
**Fails first:** yes — al recargar aparece la lista
**Covers:** Verify 4; «Look yourself at» de Verify 3
**Catches:** que la pestaña duplicada de verdad no se comporte como la imitación de T4, o que el momento vacío al recargar moleste a la vista.
**Preconditions:** el navegador habitual del usuario
**Run:** manual — requiere el menú del navegador y un juicio visual
**Steps:**
1. Seguir los cinco pasos del Verify 4 del plan.
**Expected:** lo que indica cada paso del Verify 4. Al recargar, el momento vacío se siente natural.
**Cleanup:** cerrar las demás pestañas y eliminar el proyecto desde «Projects».

---

## Cases by step

| Step | Cases with a test | Cases without one |
|---|---|---|
| 1 — Volver al proyecto abierto al recargar | T1 a T11 | T12 |
| closing | — | T13, T14 |

## Coverage map

| Acceptance criterion / risk / uncertainty | Cases |
|---|---|
| Recargar muestra el proyecto con sus ajustes, en 0:00 y sin deshacer | T1 |
| Se recuerda el último proyecto en pantalla; «Projects» lo olvida | T2 |
| «Leave without saving» lo olvida; cancelar lo conserva | T5, T6 |
| Una importación que falla no cambia lo recordado | T7 |
| No se puede abrir: lista con aviso, y después sin aviso | T3, T4 |
| Recargar mientras se reabre | T9 |
| Zona central vacía, encabezado de la lista e importación ignorada | T8, T10 |
| Una pestaña nueva parte en la lista | T4, T14 |
| `sessionStorage` bloqueado | T11 |
| Verify 1 y 2; Verification 1, 2 y 3 | T13 |
| Verify 3 | T12 |
| Verify 4 | T14 |
| Uncertainty: la reserva se libera en menos de 500 ms | T12 |
| Risk: el guardado no alcanza a terminar | T12 (se mide, no se exige) |
| Risk: un proyecto que nunca se guardó | Mismo camino que T3 |
| Risk: un proyecto que rompe la app vuelve en cada recarga | T4, por la pestaña nueva que parte en la lista |
| Notes: `StrictMode` ejecuta dos veces el efecto | T8 |
| Notes: olvidar demasiado pronto | T9 |

## Already covered by the existing suite

- Un proyecto solo se usa en una pestaña, y se libera al salir — `e2e/saved-projects.spec.ts`, «lets only one tab work with a project»
- Doble clic en «Open» — `e2e/saved-projects.spec.ts`, «opens a project once when it is clicked twice»
- Proyectos de versiones anteriores — `e2e/saved-projects.spec.ts`, «completes the settings of a project saved by an older version»
- Base de datos inaccesible — `e2e/saved-projects.spec.ts`, «lets the user work when the browser can't open the database»
- El navegador pregunta al recargar si el último guardado falló — `e2e/saved-projects.spec.ts`, «warns when there is no space, and asks before losing changes»
- El navegador pregunta al recargar durante una exportación — `e2e/export-video.spec.ts`, «blocks the app while exporting, and asks before leaving»
- Guardar al ocultar la pestaña — `e2e/project-autosave.spec.ts`
