# Test plan: grupos de pistas con estilo común y excepciones

**Implementation plan:** `docs/plans/2026-12-31-1905-grupos-de-pistas.md`
**Scope:** crear y ajustar grupos, mover pistas entre ellos, hacer y quitar excepciones, y buscar por grupo. Complementa las pruebas que el plan ya trae escritas (ver «Ya cubierto»); no las repite.

## Prerequisites

| # | Requirement | How to set it up / verify |
|---|---|---|
| 1 | Node y dependencias | `node -v` → 22.19 o superior; `npm install` → código 0 |
| 2 | Chromium y Chrome real | `npx playwright install chromium`; `google-chrome --version` → una versión. Si falta Chrome, el usuario ejecuta `npx playwright install chrome` (pide sudo) |
| 3 | Servidor de desarrollo | `npm run dev`; `curl -s -o /dev/null -w '%{http_code}' http://localhost:5173` → `200` |
| 4 | Obra grande, para T18 | `npm run generate:stress-midi` → `stress-test.mid` en la raíz, ignorado por git |

**Datos de las pruebas unitarias.** En `track-groups.test.ts`, `settings` tiene tres pistas sueltas al 100 %: Violins `#0000ff`, Cellos `#ffff00` y Flute `#00ff00`. En `project-settings.test.ts` son Violins, Violas y Cellos, iguales entre sí. Las posiciones van de 0 a 2.

**Datos de los recorridos.** `e2e/track-groups.spec.ts` importa antes de cada prueba un trío: Violins (tono 72), Cellos (48) y Flute (60), una nota de 10 s cada una. `createRedStrings` deja Violins y Cellos en el grupo «Strings», rojo y al 100 %. En T7 y T8 los grupos se crean con «New group», escribiendo el nombre y Enter.

**Arrastrar una opacidad.** Como en «undoes a whole drag in one step» de `e2e/track-settings.spec.ts`: presionar en el centro del control, mover 100 px a la izquierda en 10 pasos y soltar.

**Login:** no hace falta.
**Reset between cases:** cada recorrido usa un perfil nuevo de Playwright, con su propia base de datos, que se borra al terminar.
**Consecuencias:** los casos `auto (browser)` crean un proyecto en la base `midi-project-visualizer` (IndexedDB) de ese perfil temporal. T16 crea una carpeta temporal. No hay sistemas externos.
**Supuestos:** todo se ejecuta en local, y los casos pueden crear y borrar proyectos de prueba.

**Not covered here:**
- **Que agrupar no cambie qué nota se dibuja delante:** el orden sale de la obra, que ningún paso toca.
- **Nombres de grupo repetidos:** todo usa el `id` numérico, y TypeScript impide pasar un nombre en su lugar.
- **Elegir en la ventana de color exactamente el color del grupo, sin pasar por otro:** el navegador no avisa cuando el valor no cambia. T3 comprueba la regla en los ajustes.
- **Fallos al guardar con grupos:** se guarda el mismo objeto por el mismo camino, ya probado con el almacenamiento lleno, borrado o inaccesible.
- **Ícono, leyenda, arrastrar y soltar, y reordenar grupos:** fuera del alcance del plan.

---

## Happy path

### T1 — Ejecutar la suite completa
**Step:** closing
**Test:** none — es la propia suite
**Fails first:** no — protege todo lo anterior
**Covers:** Verification 1 y 3; los Verify automáticos de los pasos 1 a 10; riesgos del código sin ejecutar, del foco del menú y del tamaño de la preview
**Catches:** una regresión en lo que la suite ya cubre. Si falla, los demás casos de cierre no informan nada.
**Preconditions:** none
**Run:** auto (command)
**Steps:**
1. `npm run check`
2. `npm run test:e2e`
**Expected:** ambos terminan con código 0. El segundo informa `74 passed`: los 55 actuales, 10 del plan y 9 de este documento.

## Edge cases

### T2 — Crear un grupo con una pista que hereda de otro
**Step:** 3
**Test:** unit, en `src/project-settings/track-groups.test.ts`
**Fails first:** yes — `createGroup` no existe
**Covers:** decisión «Un grupo nuevo toma color y opacidad de la primera pista marcada»
**Catches:** leer el color guardado de la pista, que es `null`, en vez del que se ve: el grupo saldría con el color automático y al 100 %. Las pruebas del plan solo agrupan pistas sueltas.
**Preconditions:** none
**Run:** auto (command)
**Steps:**
1. Poner Violins al 40 % y crear un grupo con `[0, 1]`.
2. Sobre ese resultado, `createGroup(…, [1], "#ffffff")`.
**Expected:** el grupo 2 tiene `color: "#0000ff"` y `opacityPercentage: 40`. Cellos tiene `groupId: 2`, y Violins sigue en el grupo 1.

### T3 — Elegir para una pista el mismo color de su grupo
**Step:** 3
**Test:** unit, en `src/project-settings/track-groups.test.ts`
**Fails first:** yes — los grupos no existen
**Covers:** decisión «Elegir el mismo valor del grupo sigue siendo una excepción»
**Catches:** que un valor igual al del grupo se convierta en heredado, y la pista cambie después sin que nadie lo pidiera.
**Preconditions:** none
**Run:** auto (command)
**Steps:**
1. Crear un grupo con `[0, 1]`, que queda `#0000ff`.
2. `changeTrack(…, 1, { color: "#0000ff" })` y luego `changeGroup(…, 1, { color: "#ff0000" })`.
**Expected:** `listColors` devuelve `["#ff0000", "#0000ff", "#00ff00"]`.

### T4 — Sacar de un grupo una pista con una excepción
**Step:** 3
**Test:** unit, en `src/project-settings/track-groups.test.ts`
**Fails first:** yes — `moveTracksToGroup` no existe
**Covers:** decisión «Al salir, o al eliminarse el grupo, conserva el aspecto que se veía»
**Catches:** copiar el estilo del grupo en vez del que se veía. Las pruebas del plan solo sacan pistas que heredan todo.
**Preconditions:** none
**Run:** auto (command)
**Steps:**
1. Crear un grupo con `[0, 1]`, ponerlo al 30 % y dar a Cellos el color `#000088`.
2. `moveTracksToGroup(…, [1], null)`.
**Expected:** Cellos queda con `color: "#000088"`, `opacityPercentage: 30`, `isHidden: false` y `groupId: null`.

### T5 — Pasar una pista de un grupo oculto a uno visible
**Step:** 3
**Test:** unit, en `src/project-settings/track-groups.test.ts`
**Fails first:** yes — `moveTracksToGroup` no existe
**Covers:** decisión «Una pista que pasa de un grupo oculto a uno visible, o a uno nuevo, reaparece en el video»
**Catches:** que la pista arrastre el estado oculto del grupo que dejó y quede invisible sin motivo aparente.
**Preconditions:** none
**Run:** auto (command)
**Steps:**
1. Crear un grupo con `[0]` y otro con `[2]`. Ocultar el grupo 1.
2. `moveTracksToGroup(…, [0], 2)`.
**Expected:** `computeTrackStyles` da `isHidden: false` para Violins.

### T6 — Mostrar solo una pista suelta cuando hay grupos
**Step:** 3
**Test:** unit, en `src/project-settings/project-settings.test.ts`
**Fails first:** yes — `showOnlyTrack` no conoce los grupos
**Covers:** paso 3, «“Only” oculta los otros grupos, no cada una de sus pistas»; decisión «Cada una recuerda si estaba oculta»
**Catches:** confundir «sin grupo» con un grupo más, o borrar lo que cada pista tenía oculto. El plan solo prueba «Only» con pistas agrupadas.
**Preconditions:** none
**Run:** auto (command)
**Steps:**
1. Crear un grupo con `[0, 1]` y ocultar la pista 0.
2. `showOnlyTrack(…, 2)`.
3. Mostrar otra vez el grupo con `changeGroup(…, 1, { isHidden: false })`.
**Expected:** `listHiddenStates` da `[true, true, false]` tras 2 y `[true, false, false]` tras 3.

## Non-obvious paths

### T7 — Eliminar un grupo con un doble clic
**Step:** 6
**Test:** browser, en `e2e/track-groups.spec.ts`
**Fails first:** yes — no hay grupos en el panel
**Covers:** decisiones «Un doble clic actúa una sola vez» y «Eliminar un grupo no pide confirmar»
**Catches:** que el segundo clic elimine también el grupo siguiente, que sube al lugar del eliminado.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Crear los grupos «Brass» y «Winds».
2. Hacer doble clic en «Delete group Brass».
3. Pulsar «Undo» una vez.
**Expected:** tras 2, «Name of group Brass» no está y «Name of group Winds» sí. Tras 3, están los dos.
**Nota:** la primera versión del plan eliminaba ambos. Corregida el 2026-12-31.

### T8 — Buscar justo después de crear un grupo
**Step:** 6
**Test:** browser, en `e2e/track-groups.spec.ts`
**Fails first:** yes — no hay grupos en el panel
**Covers:** paso 6, «`onNameLeft` apaga `isNew`»
**Catches:** que el nombre del grupo robe el foco al reaparecer, y lo que se escribe para buscar termine renombrándolo.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Crear el grupo «Brass».
2. Llenar «Search tracks» con `flute` y esperar a que «Name of group Brass» desaparezca.
3. Borrar la búsqueda.
**Expected:** «Name of group Brass» vuelve a verse y «Search tracks» conserva el foco.

### T9 — Arrastrar la opacidad de un grupo, plegarlo y deshacer
**Step:** 7
**Test:** browser, en `e2e/track-groups.spec.ts`
**Fails first:** yes — no se pueden agrupar pistas
**Covers:** Verification 4, pasos 2 y 3; decisión «Plegar no se guarda ni se deshace»
**Catches:** que la cabecera no cierre el arrastre y este quede en varios pasos o en ninguno, o que plegar entre en el historial. Las pruebas del plan solo cambian esa opacidad con el teclado y no la deshacen.
**Preconditions:** `createRedStrings`
**Run:** auto (browser)
**Steps:**
1. Arrastrar «Opacity of group Strings» y comprobar que «Opacity of Cellos» muestra el mismo valor, menor que 80.
2. Pulsar «Tracks of group Strings».
3. Pulsar «Undo» una vez.
4. Pulsar «Tracks of group Strings».
**Expected:** tras 3, la opacidad del grupo es 100 y el botón de plegar tiene `aria-expanded="false"`. Tras 4, «Opacity of Cellos» es 100.

### T10 — Mostrar solo un grupo, ocultarlo y mostrar todo
**Step:** 7
**Test:** browser, en `e2e/track-groups.spec.ts`
**Fails first:** yes — no se pueden agrupar pistas
**Covers:** decisiones «Los grupos tienen “Only”» y «“Show all” muestra todo»; Verify 3 del paso 6
**Catches:** que «Only» del grupo tome más de un paso o no esté conectado, y que «Show all» siga desactivado cuando lo único oculto es un grupo. Las pruebas del plan no pulsan ninguno de los dos.
**Preconditions:** `createRedStrings`
**Run:** auto (browser)
**Steps:**
1. Pulsar «Show only group Strings». Leer los tonos 72, 48 y 60.
2. Pulsar «Undo» una vez.
3. Pulsar «Hide group Strings» y luego «Show all».
**Expected:**
- Tras 1: 72 y 48 son `[255, 0, 0]`; 60 es el fondo.
- Tras 2: se ve «Hide Flute» y «Show all» está desactivado.
- Tras 3: «Show all» estaba activo al pulsarlo y ahora está desactivado; se ve «Hide group Strings» y el tono 72 es `[255, 0, 0]`.

### T11 — Confirmar el nombre de un grupo con un clic en una de sus pistas
**Step:** 7
**Test:** browser, en `e2e/track-groups.spec.ts`
**Fails first:** yes — no se pueden agrupar pistas
**Covers:** paso 6, «Los nombres se retienen, los grupos no»; decisión «El buscador también encuentra por nombre de grupo»
**Catches:** un clic perdido. Al confirmar, el grupo deja de coincidir con la búsqueda y el botón desaparece entre presionar y soltar.
**Preconditions:** `createRedStrings`
**Run:** auto (browser)
**Steps:**
1. Escribir `strings` en «Search tracks».
2. Llenar «Name of group Strings» con `Brass` y, sin presionar Enter, pulsar «Hide Cellos».
3. Borrar la búsqueda.
**Expected:** tras 2 se lee «No tracks match.». Tras 3 se ven «Name of group Brass» y «Show Cellos».

### T12 — Dar a una pista su propia opacidad con un arrastre, y deshacerlo
**Step:** 9
**Test:** browser, en `e2e/track-groups.spec.ts`
**Fails first:** yes — no existe «Use group opacity»
**Covers:** Verify 3 del paso 9; comentario «so that it doesn't move when this appears during a drag»
**Catches:** que el botón, al aparecer a mitad del arrastre, lo interrumpa o lo parta en dos; o que deshacer deje la pista con un 100 % propio en vez de heredado.
**Preconditions:** `createRedStrings`
**Run:** auto (browser)
**Steps:**
1. Arrastrar «Opacity of Cellos».
2. Pulsar «Undo» una vez.
3. Enfocar «Opacity of group Strings» y presionar `PageDown`.
**Expected:** tras 1, la opacidad es menor que 80 y se ve «Use group opacity for Cellos». Tras 2, es 100 y el botón no está. Tras 3, «Opacity of Cellos» es 90.

## Breaking it

### T13 — Limpiar la selección con un doble clic
**Step:** 7
**Test:** browser, en `e2e/track-groups.spec.ts`
**Fails first:** yes — no existe la selección
**Covers:** decisión «Un doble clic actúa una sola vez»
**Catches:** que el segundo clic caiga en «New group», que ocupa el lugar de «Clear», y cree un grupo que nadie pidió.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Marcar «Select Violins».
2. Hacer doble clic en «Clear».
**Expected:** «Select Violins» queda sin marcar, no hay ningún campo «Name of group …» y «Undo» sigue desactivado.
**Nota:** la primera versión del plan creaba «Group 1». Corregida el 2026-12-31.

### T14 — Devolver el color con un doble clic
**Step:** 9
**Test:** browser, en `e2e/track-groups.spec.ts`
**Fails first:** yes — no existe «Use group color»
**Covers:** decisiones «Un doble clic actúa una sola vez» y «Color y opacidad se restablecen por separado»
**Catches:** que el segundo clic caiga en «Use group opacity», que se corre al lugar del anterior, y borre también la opacidad propia.
**Preconditions:** `createRedStrings`
**Run:** auto (browser)
**Steps:**
1. Llenar «Color of Cellos» con `#00ff00`. Enfocar «Opacity of Cellos» y presionar `PageDown`.
2. Hacer doble clic en «Use group color for Cellos».
**Expected:** «Color of Cellos» es `#ff0000`, «Opacity of Cellos» sigue en 90 y se ve «Use group opacity for Cellos».
**Nota:** la primera versión del plan devolvía también la opacidad a 100. Corregida el 2026-12-31.

### T15 — Recorrer el menú y cerrarlo sin elegir
**Step:** 8
**Test:** browser, en `e2e/track-groups.spec.ts`
**Fails first:** yes — no existe «Move to…»
**Covers:** paso 8, «`data-uses-arrow-keys` en el menú» y «Un menú solo actúa al elegir»
**Catches:** que Inicio y las flechas muevan la reproducción mientras se recorre el menú, o que cerrarlo sin elegir mueva pistas o pierda la selección.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Marcar «Select Violins» y presionar la flecha derecha: «0:05 / 0:10».
2. Pulsar «Move to…». Presionar la flecha derecha y luego Inicio.
3. Presionar Escape.
**Expected:** tras 2, la posición sigue en «0:05 / 0:10». Tras 3, el menú se cierra, «Move to…» tiene el foco, se lee «1 selected» y «Undo» está desactivado.
**Nota:** el orden de las teclas importa. Al revés, un menú que las dejara pasar iría a 0:00 y volvería a 0:05, y el caso pasaría igual. Corregido el 2027-01-01, al implementar el paso 8.

## Closing

### T16 — Compilar desde un clon limpio
**Step:** closing
**Test:** none — comprueba el repositorio, no el código
**Fails first:** no — protege la publicación en Cloudflare
**Covers:** Verification 2
**Catches:** un archivo nuevo o renombrado sin commit: compila en este equipo y falla en Cloudflare.
**Preconditions:** los cambios tienen commit
**Run:** auto (command)
**Steps:**
1. `CLONE="$(mktemp -d)/app" && git clone . "$CLONE" && cd "$CLONE"`
2. `npm ci && npm run check && npm run build`
3. `ls dist/assets/video-export-worker-*.js`
**Expected:** todo termina con código 0 y el paso 3 muestra un archivo.
**Cleanup:** borrar la carpeta creada en 1.

### T17 — Usar 20 grupos con nombres largos en una ventana angosta
**Step:** closing
**Test:** none — revisa el tamaño de varias partes a la vez; mantenerlo en la suite costaría más de lo que protege
**Fails first:** no — protege el ancho del panel y la preview
**Covers:** riesgo «el panel pasa de 320 a 384 px»; «Look yourself at» de los pasos 6, 7 y 8
**Catches:** botones cortados, o un menú más alto que la ventana cuyo final no se puede alcanzar.
**Preconditions:** ventana de 900×600
**Run:** auto (browser)
**Steps:**
1. Importar el trío y pulsar «New group» 20 veces, esperando cada grupo. Renombrar el primero con 200 letras «W».
2. Marcar «Select Violins», abrir «Move to…» y elegir el grupo de las 200 letras.
3. Cambiar el color y la opacidad de Violins.
4. Marcar «Select Violins», abrir «Move to…» y presionar Fin.
**Expected:**
- Tras 3: la página mide 900 px de ancho (`scrollWidth`) y la lista del panel tiene `scrollWidth` igual a `clientWidth`. Los botones de la primera cabecera y de la fila de Violins quedan enteros dentro del panel.
- Tras 4: «Ungrouped» está resaltado y entero dentro de la ventana.

### T18 — Medir la fluidez con 100 pistas agrupadas
**Step:** closing
**Test:** none — depende del equipo y la pantalla
**Fails first:** no — protege la meta de `docs/performance.md`
**Covers:** Verification 4, «Look yourself at», y Verification 5; riesgo «más controles podrían afectar la fluidez con 100 pistas»
**Catches:** que cambiar un grupo, que redibuja todas sus filas a la vez, detenga la preview.
**Preconditions:** `npm run build` y `npx vite preview` activo; `stress-test.mid`
**Run:** manual — necesita la tarjeta gráfica real
**Steps:**
1. Importar el archivo en http://localhost:4173/?stats. Buscar `track 1`, marcar «Select all» y elegir «Move to…» → «New group». Repetir con `track 2` y `track 3`.
2. Seguir los pasos 4 y 5 de «Cómo medir» en `docs/performance.md`.
3. Borrar la búsqueda. Marcar «Select all» y elegir «Move to…» → «New group».
4. Con la obra en reproducción, arrastrar la opacidad de ese grupo durante 10 segundos con el grupo abierto, y otros 10 con el grupo plegado.
**Expected:** tras 2, al menos 95 % de los cuadros a tiempo. En 4, el control sigue al cursor y la preview no se detiene.
**Cleanup:** anotar la medida en `docs/performance.md` y eliminar el proyecto desde «Projects».

---

## Cases by step

| Step | Cases with a test | Cases without one |
|---|---|---|
| 1 — Dibujar desde el aspecto calculado | — (no agrega comportamiento; la protege la suite actual) | — |
| 2 — Admitir grupos en los ajustes | — (bastan las pruebas del plan) | — |
| 3 — Definir las operaciones | T2, T3, T4, T5, T6 | — |
| 4 — Generalizar los controles | — (solo cambia nombres) | — |
| 5 — Repartir en secciones | — (bastan las pruebas del plan) | — |
| 6 — Mostrar los grupos | T7, T8 | — |
| 7 — Seleccionar y agrupar | T9, T10, T11, T13 | — |
| 8 — Mover con un menú | T15 | — |
| 9 — Volver al estilo del grupo | T12, T14 | — |
| 10 — Video y guardado | — (el paso son pruebas) | — |
| closing | — | T1, T16, T17, T18 |

## Coverage map

| Acceptance criterion / risk / uncertainty | Cases |
|---|---|
| Pasos 1, 2, 4 y 5 — sus Verify | T1 |
| Paso 3 — cada regla acordada | T1, T2, T3, T4, T5, T6 |
| Paso 6 — crear, ajustar, plegar, ocultar y eliminar | T1, T7, T8, T9, T10 |
| Paso 7 — agrupar, seleccionar y buscar | T1, T11, T13 |
| Paso 8 — mover pistas | T1, T15 |
| Paso 9 — excepciones | T1, T12, T14 |
| Paso 10 — video y guardado | T1 |
| Verification 1 y 3 — `check` y recorridos | T1 |
| Verification 2 — `build` con el Worker | T16 |
| Verification 4 — la función con 100 pistas | T9, T18 |
| Verification 5 — fluidez | T18 |
| Risk: código escrito sin ejecutarlo | T1 |
| Risk: el panel más ancho achica la preview | T1, T17 |
| Risk y uncertainty: el foco después de cerrar el menú | T1, por `createRedStrings` y «groups tracks using only the keyboard» |
| Risk: fluidez con 100 pistas | T18 |

## Already covered by the existing suite

**Pruebas que trae el plan:**
- Herencia, opacidad propia de 0 y las cuatro combinaciones de visibilidad — `compute-track-styles.test.ts`
- Grupos vacíos, números que no se repiten, no cambiar una pista que ya está en el grupo, y eliminar un grupo oculto — `track-groups.test.ts`
- «Only» con un grupo oculto, y «Show all» — `project-settings.test.ts`
- Buscar por nombre de grupo, y el orden de las secciones — `find-tracks-by-name.test.ts`, `arrange-track-sections.test.ts`
- Crear, renombrar, seleccionar entre búsquedas, plegar, mover, usar solo el teclado y restablecer por separado — `e2e/track-groups.spec.ts`
- Color heredado, opacidad y excepción en el MP4 — `e2e/export-video.spec.ts`
- Grupos después de recargar, y proyectos sin `groups` ni `groupId` — `e2e/saved-projects.spec.ts`

**Pruebas actuales:**
- Deshacer, rehacer y gestos sin terminar — `project-settings-editor.test.ts`
- La barra espaciadora reproduce, sea cual sea el foco — `e2e/playback.spec.ts`
- Almacenamiento lleno, borrado o inaccesible — `e2e/saved-projects.spec.ts`
- Worker que falla y exportación cancelada — `e2e/export-video.spec.ts`
