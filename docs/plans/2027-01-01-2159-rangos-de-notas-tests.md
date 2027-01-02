# Test plan: rangos de notas por pista y rango del teclado

**Implementation plan:** `docs/plans/2027-01-01-2159-rangos-de-notas.md`
**Scope:** definir el rango de una o varias pistas y el del teclado, con su aviso y su ajuste. Complementa las pruebas que el plan ya trae escritas (ver «Ya cubierto»); no las repite.

## Prerequisites

| # | Requirement | How to set it up / verify |
|---|---|---|
| 1 | Node y dependencias | `node -v` → 22.19 o superior; `npm install` → código 0 |
| 2 | Chromium y Chrome real | `npx playwright install chromium`; `google-chrome --version` → una versión. Si falta Chrome, el usuario ejecuta `npx playwright install chrome` (pide sudo) |
| 3 | Servidor de desarrollo | `npm run dev`; `curl -s -o /dev/null -w '%{http_code}' http://localhost:5173` → `200` |
| 4 | Obra grande, para T9 y T10 | `npm run generate:stress-midi` → `stress-test.mid` en la raíz, ignorado por git |

**Datos de las pruebas unitarias.** En `note-ranges.test.ts`, `settings` tiene tres pistas sin límites, con las notas `[24, 60, 72]`, `[36, 48]` y `[110]`. `createWork` construye otras obras.

**Datos de los recorridos.** `e2e/note-ranges.spec.ts` importa antes de cada prueba un trío con notas de 10 s: Violins (24, que es C0, y 72, C4), Cellos (36, C1, y 48, C2) y Piccolo (110, D7).

**Login:** no hace falta.
**Reset between cases:** cada recorrido usa un perfil nuevo de Playwright, con su propia base de datos, que se borra al terminar.
**Consecuencias:** los casos `auto (browser)` crean un proyecto en la base `midi-project-visualizer` (IndexedDB) de ese perfil temporal. T10 crea uno en el navegador del usuario. No hay sistemas externos.
**Supuestos:** todo se ejecuta en local, y los casos pueden crear proyectos de prueba.

**Not covered here:**
- **Comparar los nombres con los de cada programa de música:** «el Do central es C3» es una decisión del usuario, y las pruebas del plan la fijan.
- **Una pista con opacidad 0:** sigue contando en el aviso. La decisión solo excluye las pistas ocultas.
- **Fallos al guardar con rangos:** se guarda el mismo objeto por el mismo camino, ya probado con el almacenamiento lleno, borrado o inaccesible.
- **Keyswitches entre notas reales, rango por grupo y detección automática:** fuera del alcance del plan.

---

## Happy path

### T1 — Ejecutar la suite completa y compilar
**Step:** closing
**Test:** none — es la propia suite
**Fails first:** no — protege todo lo anterior
**Covers:** Verification 1, 2 y 3; los Verify automáticos de los pasos 1 a 9; los riesgos del código sin ejecutar y de la fila que crece; la uncertainty del paso 8
**Catches:** una regresión en lo que la suite ya cubre. Si falla, los demás casos de cierre no informan nada.
**Preconditions:** none
**Run:** auto (command)
**Steps:**
1. `npm run check`
2. `npm run build`
3. `npm run test:e2e`
**Expected:** los tres terminan con código 0, y el segundo crea `dist/`. El tercero informa `98 passed`: los 77 actuales, 13 del plan, 5 de este documento, 2 de la fila más cargada (paso 7, Verify 3) y 1 de la barra de selección (paso 8, Verify 3).

### T2 — Escribir una nota con un clic y el teclado
**Step:** 6
**Test:** browser, en `e2e/note-ranges.spec.ts`
**Fails first:** yes — los campos no existen
**Covers:** decisiones «Dos campos con nombre de nota» y «Al entrar a un campo de nota se selecciona todo su texto»; paso 6, Verify 3; paso 7, Verify 4
**Catches:** que lo escrito se mezcle con la nota que ya estaba, no sea una nota y se descarte sin aviso. Los recorridos del plan usan `fill`, que reemplaza el texto, y no lo ven.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Hacer clic en el centro de «Lowest note of the keyboard», que muestra `A-1`.
2. Con `page.keyboard`, escribir `c2` y presionar Enter.
**Expected:** el campo muestra `C2`, y aparece «3 notes are outside the keyboard range».
**Nota:** en la primera versión del plan, el clic dejaba el cursor dentro de `A-1` y lo escrito se descartaba. Corregida el 2027-01-01.

## Edge cases

### T3 — Ajustar el teclado a una sola nota, que es un Do
**Step:** 3
**Test:** unit, en `src/project-settings/note-ranges.test.ts`
**Fails first:** yes — `fitKeyboardRange` no existe
**Covers:** decisión «El ajuste elige octavas completas, de un Do a un Si»
**Catches:** redondear el agudo hacia arriba, que da el Si anterior y deja fuera la propia nota. En las pruebas del plan, la nota más aguda nunca es un Do.
**Preconditions:** none
**Run:** auto (command)
**Steps:**
1. Crear una obra con `createWork([60])` y sus ajustes iniciales.
2. `fitKeyboardRange(obra, ajustes)`.
**Expected:** `{ lowestPitch: 60, highestPitch: 71 }`.

### T4 — Dar a varias pistas un límite que se cruza con el de una
**Step:** 3
**Test:** unit, en `src/project-settings/note-ranges.test.ts`
**Fails first:** yes — `changeValidRanges` no existe
**Covers:** reglas 2 y 4: el extremo vacío no cambia, y el que se cruza se mueve a la misma nota
**Catches:** copiar el límite nuevo sin mirar el de cada pista. Una quedaría con el grave sobre el agudo y perdería todas sus notas. El plan prueba el cruce en un rango suelto, no al cambiar pistas.
**Preconditions:** none
**Run:** auto (command)
**Steps:**
1. `changeValidRanges(settings, [0], { highestPitch: 47 })`.
2. Sobre ese resultado, `changeValidRanges(…, [0, 1], { lowestPitch: 48 })`.
**Expected:** la pista 0 queda con `{ lowestPitch: 48, highestPitch: 48 }`, y la 1, con `{ lowestPitch: 48, highestPitch: null }`.

### T5 — Distinguir un extremo fijado de uno automático
**Step:** 7
**Test:** browser, en `e2e/note-ranges.spec.ts`
**Fails first:** yes — las filas no tienen campos
**Covers:** decisión «Un extremo que nadie fijó se ve en un color más suave»
**Catches:** que ambos extremos se vean iguales, o que se suavice el que sí se fijó.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Leer el color de texto calculado (`getComputedStyle`) de «Lowest note of Violins» y «Highest note of Violins».
2. Escribir `G2` en el primero y presionar Enter. Leer ambos otra vez.
**Expected:** en 1, los dos colores son iguales. En 2, el del agudo no cambió y el del grave sí.

## Non-obvious paths

### T6 — Ajustar el teclado con el mismo clic que confirma una nota
**Step:** 7
**Test:** browser, en `e2e/note-ranges.spec.ts`
**Fails first:** yes — las filas no tienen campos
**Covers:** la solución del Context, «La app cuenta las notas reales que quedan fuera y ofrece ajustarlo», cruzada con la confirmación al salir del campo
**Catches:** que se pierda el clic porque «Fit to notes» está desactivado al bajar el botón del ratón y se activa a mitad del clic, o que se ajuste con el rango anterior. En la prueba del plan, el botón ya está activo.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Pulsar «Fit to notes». El teclado queda de `C0` a `B7`, y el botón, desactivado.
2. Escribir `G2` en «Lowest note of Violins», sin salir del campo.
3. Hacer clic en el centro de «Fit to notes» con `page.mouse`. `locator.click()` no sirve: espera a que el botón se active.
**Expected:** «Lowest note of Violins» muestra `G2`. El teclado va de `C1` a `B7`, y «Fit to notes» queda desactivado.
**Nota:** un botón suelto, probado en Chromium y en Chrome 159, recibió ese clic. Falta comprobarlo en la app.

### T7 — Dar un rango a varias pistas usando solo el teclado
**Step:** 8
**Test:** browser, en `e2e/note-ranges.spec.ts`
**Fails first:** yes — no existe «Notes…»
**Covers:** decisiones «El rango se define […] también para varias pistas marcadas a la vez» y «Aplicar “Notes…” conserva la selección»; decisión «En “Notes…”, Enter solo confirma la nota del campo»
**Catches:** que se pierda la nota más aguda, que el plan nunca escribe en esa ventana; que Enter aplique antes de tiempo o haga perder el lugar al teclado; o que el foco no vuelva al panel después de aplicar.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Enfocar «Select Violins» y presionar Enter. Repetir con «Select Cellos».
2. Enfocar «Notes…» y presionar Enter. Esperar a que «Lowest note of the selected tracks» tenga el foco.
3. Escribir `c1` y presionar Enter.
4. Presionar Tab y escribir `c3`.
5. Presionar Tab hasta que «Apply» tenga el foco, y luego Enter.
**Expected:** tras 3, la ventana sigue abierta, el campo muestra `C1` y «Lowest note of Violins» sigue en `C0`. En 4, Tab lleva a «Highest note of the selected tracks». Tras 5, la ventana se cierra y «Notes…» tiene el foco. Violins y Cellos muestran de `C1` a `C3`, con «2 notes left out» y «0 notes left out». Las dos siguen marcadas.

### T8 — Cerrar «Notes…» con un clic en otro control
**Step:** 8
**Test:** browser, en `e2e/note-ranges.spec.ts`
**Fails first:** yes — no existe «Notes…»
**Covers:** paso 8, «“Notes…” abre dos campos […], con “Apply”»: solo ese botón aplica lo escrito
**Catches:** que salir del campo cambie las pistas sin pulsar «Apply», o que la ventana se quede con el clic. Con Escape, que es lo que prueba el plan, el cierre sigue otro camino.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Marcar «Select Violins», pulsar «Notes…» y escribir `c2`.
2. Pulsar «Hide Piccolo».
**Expected:** la ventana se cierra, aparece «Show Piccolo» y «Lowest note of Violins» sigue en `C0`. Un solo «Undo» vuelve a mostrar «Hide Piccolo» y queda desactivado.

## Breaking it

### T9 — Usar los controles nuevos en una ventana pequeña
**Step:** closing
**Test:** none — es una revisión visual, y el paso 7 (Verify 3) y el 8 (Verify 3) ya revisan la fila y la barra de selección
**Fails first:** no — protege la pantalla del proyecto a 900×600
**Covers:** risk «la barra nueva le quita unos 45 px de alto a la preview»
**Catches:** que la línea del teclado se parta o empuje el panel fuera de la pantalla, o que la ventana «Notes…» quede cortada. El plan no revisa esa línea en ningún tamaño.
**Preconditions:** `stress-test.mid`; ventana de 900×600
**Run:** auto (browser)
**Steps:**
1. Importar `stress-test.mid`, escribir `C5` en «Lowest note of the keyboard» y presionar Enter.
2. Marcar «Select all» y pulsar «Notes…».
3. Tomar una captura.
**Expected:** la página no tiene desplazamiento horizontal (`scrollWidth` es 900). «Keyboard», los dos campos, «Fit to notes», «88 keys» y el aviso están en una sola línea, y del aviso se lee al menos el número de notas. La preview se ve completa, y la ventana «Notes…» cabe entera en la pantalla.
**Nota:** según el cálculo, quedan unos 80 px para un aviso de unos 280 (eran unos 140 antes de agregar «88 keys» en el paso 6b), así que se corta con puntos suspensivos. Con una ventana de 1280 px cabe entero.

### T10 — Medir la fluidez con 100 pistas
**Step:** closing
**Test:** none — depende del equipo y la pantalla
**Fails first:** no — protege la meta de `docs/performance.md`
**Covers:** Verification 4; risk «contar notas recorre toda la obra con cada cambio»
**Catches:** que arrastrar la opacidad de un grupo detenga la preview: ese gesto vuelve a contar toda la obra y además redibuja las 100 filas, que ahora buscan sus notas extremas. La Verification 4 solo arrastra la de una pista.
**Preconditions:** `npm run build` y `npx vite preview` activo; `stress-test.mid`
**Run:** manual — necesita la tarjeta gráfica real
**Steps:**
1. Seguir «Cómo medir» de `docs/performance.md`.
2. Marcar «Select all», pulsar «Notes…», escribir `C2` en el primer campo y pulsar «Apply».
3. Elegir «Move to…» → «New group».
4. Con la obra en reproducción, arrastrar la opacidad del grupo durante 10 segundos.
**Expected:** en 1, al menos el 95 % de los cuadros a tiempo. En 2, el cambio se ve al instante. En 4, el control sigue al cursor y la preview no se detiene.
**Cleanup:** anotar la medida en `docs/performance.md` y eliminar el proyecto desde «Projects».

---

## Cases by step

| Step | Cases with a test | Cases without one |
|---|---|---|
| 1 — Nombres de notas | — (bastan las pruebas del plan) | — |
| 2 — Rangos en los ajustes | — (bastan las pruebas del plan) | — |
| 3 — Operaciones de los rangos | T3, T4 | — |
| 4 — Dibujo desde los ajustes | — (no agrega comportamiento; lo protege la suite actual) | — |
| 5 — Dibujar dentro de los rangos | — (bastan las pruebas del plan) | — |
| 6 — Rango del teclado | T2 | — |
| 6b — Volver a las 88 teclas | — (basta la prueba del plan) | — |
| 7 — Rango de cada pista | T5, T6 | — |
| 8 — Rango de las pistas marcadas | T7, T8 | — |
| 9 — Video y guardado | — (el paso son pruebas) | — |
| closing | — | T1, T9, T10 |

## Coverage map

| Acceptance criterion / risk / uncertainty | Cases |
|---|---|
| Pasos 1, 2, 4, 5 y 9 — sus Verify | T1 |
| Paso 3 — las reglas acordadas | T1, T3, T4 |
| Paso 6 — campos, aviso y ajuste del teclado | T1, T2 |
| Paso 7 — rango de una pista | T1, T5, T6 |
| Paso 8 — rango de varias pistas | T1, T7, T8 |
| Verification 1, 2 y 3 — `check`, `build` y recorridos | T1 |
| Verification 4 — fluidez con 100 pistas | T10 |
| Risk: código escrito sin ejecutarlo | T1 |
| Risk: confirmar un campo hace crecer la fila durante un clic | T1, por «responds to a click that also confirms a note» |
| Risk: contar notas con cada cambio | T10 |
| Risk: la barra nueva achica la preview | T9 |
| Uncertainty: el foco después de Escape en «Notes…» | T1, por «changes nothing when the window of the notes is closed or applied empty» |

## Already covered by the existing suite

**Pruebas que trae el plan:**
- Nombres en los extremos de MIDI, bemoles, mayúsculas y textos que no son notas — `note-names.test.ts`
- Cruce de extremos, quitar un solo límite, entrar y salir de un grupo, notas en los bordes, pistas y grupos ocultos, última octava de MIDI y obra sin notas a la vista — `note-ranges.test.ts`
- Ancho de las teclas y notas en los bordes del rango — `piano-roll-layout.test.ts`
- Textos ignorados, Escape, Tab con el otro extremo movido, doble clic en «Show all notes» y «Apply», y deshacer — `e2e/note-ranges.spec.ts`
- Ambos rangos en el MP4 — `e2e/export-video.spec.ts`
- Rangos después de recargar, y proyectos sin `validRange` ni `keyboardRange` — `e2e/saved-projects.spec.ts`

**Pruebas actuales:**
- Cambios que no cambian nada, deshacer y gestos sin terminar — `project-settings-editor.test.ts`
- Almacenamiento lleno, borrado o inaccesible — `e2e/saved-projects.spec.ts`
- Selección que se conserva entre búsquedas — `e2e/track-groups.spec.ts`
- Exportación cancelada o que falla — `e2e/export-video.spec.ts`
