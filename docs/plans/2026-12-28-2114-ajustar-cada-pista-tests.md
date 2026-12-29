# Test plan: ajustar cada pista y deshacer cualquier cambio

**Implementation plan:** `docs/plans/2026-12-28-2114-ajustar-cada-pista.md`
**Scope:** cambiar color, opacidad, nombre y visibilidad de cada pista, deshacer, reemplazar una obra con cambios y exportar con los ajustes. No repite lo que ya comprueban las 88 pruebas unitarias ni los 30 recorridos de Playwright.

## Prerequisites

| # | Requirement | How to set it up / verify |
|---|---|---|
| 1 | Node 24 y dependencias | `node -v` → `v24.x`; `npm install` → código 0 |
| 2 | Chromium y Chrome real | `npx playwright install chromium`; `google-chrome --version` → una versión. Si falta Chrome, el usuario ejecuta `npx playwright install chrome` (pide sudo) |
| 3 | Servidor de desarrollo | `npm run dev`; `curl -s -o /dev/null -w '%{http_code}' http://localhost:5173` → `200` |
| 4 | Obra grande, para T6 y T23 | `npm run generate:stress-midi` → `stress-test.mid` en la raíz, ignorado por git |

Los casos `auto (browser)` usan Playwright con una ventana de 1280×720, salvo que digan otra cosa. T3, T4 y T5 necesitan `channel: "chrome"`: el Chromium incluido no codifica H.264.

**Obras de prueba.** Se crean con `test-support/midi-file-builder.ts` y se eligen con `setInputFiles` en el campo «MIDI file». 960 ticks son 1 segundo. Nunca se guardan en el repositorio.

| Nombre | Contenido |
|---|---|
| Dúo | `DUET_BYTES` de `e2e/track-settings.spec.ts`, como `duet.mid`: «Violins» (tono 72) y «Cellos» (tono 48), una nota de 10 s cada una |
| Dúo corto | El dúo con notas de 1920 ticks (2 s) |
| Unísono | Pistas «Low» y «High», ambas con el tono 60 desde el inicio y durante 1920 ticks |
| Relevo | «A»: tono 72, de 0 a 1 s. «B»: tono 48, de 5 a 6 s (`createNoteOn(4800, 48)`) |
| Obra de N pistas | Pistas «T1» a «TN»; la pista *i* tiene una nota de 10 s con el tono 29 + *i* |

**Leer un color.** En la preview, `readNoteColorInPreview(page, tono)` de `test-support/note-colors.ts`, medio segundo después del cambio. En el video, `readNoteColorInVideo` de `e2e/export-video.spec.ts`. El fondo es `[11, 13, 18]`. «Igual a» admite 4 de diferencia por canal en la preview y 20 en el video.

**Guardado simulado.** Antes de cargar la página se reemplaza `window.showSaveFilePicker`, como hace `openWork` en `e2e/export-video.spec.ts`. El video queda en el almacenamiento privado del navegador. `readNoteColorInVideo` busca `steady.mp4`, así que en T3, T4 y T5 la obra se importa como `steady.mid`.

**Login:** no hace falta.
**Reset between cases:** cada caso usa un contexto nuevo de Playwright y lo cierra al terminar.
**Consecuencias:** los casos `auto` solo cambian la memoria de la página y ese almacenamiento temporal; T2 crea además una carpeta temporal. No hay base de datos ni sistemas externos. T24 crea un archivo en el disco de Windows.
**Supuestos:** todo se ejecuta en local y los casos pueden crear y borrar videos de prueba.

**Not covered here:**
- **Escribir con un método de composición, como el japonés:** `TrackNameInput` lo contempla, pero no es un criterio del plan y probarlo de verdad exige configurar el teclado del sistema.
- **Atajos con Cmd en un Mac:** no hay un Mac disponible. El código acepta Ctrl y Cmd en la misma condición.
- **Guardar entre sesiones, grupos, orden de capas y edición de varias pistas:** fuera del alcance del plan.

---

## Happy path

### T1 — Ejecutar la suite completa
**Covers:** Verification 1 y 3; los Verify automáticos de los pasos 1 a 8; riesgos de zundo y del tamaño de la preview; incertidumbre del paso 8 (desvío del rojo)
**Catches:** una regresión en lo que la suite ya cubre. Si falla, los demás casos no informan nada.
**Preconditions:** none
**Run:** auto (command)
**Steps:**
1. `npm run check`
2. `npm run test:e2e`
**Expected:** ambos terminan con código 0; el segundo informa `30 passed`.

### T2 — Compilar desde un clon limpio
**Covers:** Verification 2; Verify 2 de los pasos 2 y 3
**Catches:** un archivo sin commit o un `package-lock.json` que no incluye bien Zustand y zundo: compila en este equipo y falla en Cloudflare.
**Preconditions:** los cambios que se quieren probar tienen commit
**Run:** auto (command)
**Steps:**
1. `CLONE="$(mktemp -d)/app" && git clone . "$CLONE" && cd "$CLONE"`
2. `npm ci && npm run build`
3. `ls dist/assets/video-export-worker-*.js`
4. `npm ls zustand zundo`
**Expected:** todo termina con código 0. El paso 3 muestra un archivo; el 4, `zustand@5.1.1` y `zundo@2.3.0`, sin avisos `invalid` ni `UNMET`.
**Cleanup:** conservar el clon para T3 y borrarlo después.

### T3 — Ajustar y exportar en la versión compilada
**Covers:** Verification 5, en su parte automatizable; «no file leaves the user's computer»
**Catches:** ajustes que llegan al Worker con `npm run dev`, pero no al compilar. La suite no usa nunca la versión compilada.
**Preconditions:** en el clon de T2, `npx vite preview --port 4174 --strictPort`; guardado simulado
**Run:** auto (browser)
**Steps:**
1. Registrar las peticiones y los errores de consola. Abrir http://localhost:4174 e importar el dúo corto.
2. Llenar «Color of Violins» con `#ff0000` y pulsar «Hide Cellos».
3. Pulsar «Export video» y esperar «Video exported».
4. Leer en el video los tonos 72 y 48.
**Expected:** el tono 72 es igual a `[255, 0, 0]` y el 48, igual al fondo. Todas las peticiones son `GET` a `localhost:4174`, `data:` o `blob:`. No hay errores en la consola.
**Cleanup:** detener ese servidor y borrar el clon.

## Edge cases

### T4 — Exportar con todas las pistas ocultas
**Covers:** decisión «La duración del video no cambia. Con todas ocultas, el video sale sin notas»
**Catches:** que un cuadro sin notas falle, o que la duración se calcule solo con las pistas visibles.
**Preconditions:** guardado simulado
**Run:** auto (browser)
**Steps:**
1. Importar el dúo corto y pulsar «Hide Violins» y «Hide Cellos».
2. Pulsar «Export video» y esperar «Video exported».
3. Leer la duración del video y los tonos 72 y 48.
**Expected:** duración de 2 s (±0,05) y ambos tonos iguales al fondo.

### T5 — Ver una nota a través de otra
**Covers:** decisión «A través de una nota transparente se ve la de atrás»; opacidad de 0 a 100 %
**Catches:** que la opacidad mezcle con el fondo y tape la nota de atrás, o que en 0 % quede un rastro. La suite solo prueba una nota sobre el fondo.
**Preconditions:** guardado simulado
**Run:** auto (browser)
**Steps:**
1. Importar el unísono. Llenar «Color of Low» con `#ff0000` y «Color of High» con `#0000ff`.
2. Enfocar el control «Opacity of High» y presionar `PageDown` 5 veces. Leer el tono 60.
3. Pulsar «Export video», esperar «Video exported», leer el tono 60 en el video y pulsar «Close».
4. Enfocar otra vez «Opacity of High» y presionar Inicio. Leer el tono 60 en la preview.
**Expected:**
- Tras 2: `[128, 0, 128]`.
- Tras 3: el mismo color en el video.
- Tras 4: el control marca 0 % y el color es `[255, 0, 0]`.

### T6 — Encontrar y aislar una pista entre 100
**Covers:** Verify 3 del paso 5; decisiones «Buscar por nombre» y «Mostrar solo una pista»
**Catches:** que con la lista filtrada los botones actúen sobre la posición en la lista y no sobre la pista, o que una lista larga desplace toda la página.
**Preconditions:** `stress-test.mid`
**Run:** auto (browser)
**Steps:**
1. Importar `stress-test.mid` y desplazar la lista hasta «Name of Track 100».
2. Escribir `track 57` en «Search tracks».
3. Pulsar «Show only Track 57» y borrar la búsqueda.
**Expected:**
- Tras 1: el campo se ve y `document.documentElement.scrollHeight` es igual a `innerHeight`.
- Tras 2: queda una sola fila.
- Tras 3: un solo botón empieza con «Hide», el de «Track 57»; los otros 99 empiezan con «Show Track».

### T7 — Usar nombres de 200 letras en una ventana angosta
**Covers:** decisión «Panel lateral derecho, siempre visible»
**Catches:** que un nombre largo ensanche el panel, saque sus botones de la pantalla o deje sin espacio la preview.
**Preconditions:** ventana de 900×600
**Run:** auto (browser)
**Steps:**
1. Importar el dúo con el primer nombre cambiado por 200 letras «V».
2. Escribir en ese campo 200 letras «W» y presionar Enter.
**Expected:** aparece «Originally VVV…». La página mide 900 px de ancho (`scrollWidth`), la lista tiene `scrollWidth` igual a `clientWidth`, y los botones «Hide», «Only», «Undo», «Redo» y «Export video» quedan enteros dentro de la ventana. La preview mide más de 500 px de ancho.

### T8 — Entrar y salir de un nombre con salto de línea
**Covers:** paso 1, nombre inicial; paso 5, confirmar el nombre al salir del campo
**Catches:** un cambio que nadie hizo. Los campos de texto quitan los saltos de línea, así que el nombre leído al salir difiere del guardado.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar el dúo con el primer nombre `"Violins\nI"`.
2. Hacer clic en el primer campo de nombre y presionar Tab, sin escribir.
**Expected:** «Undo» sigue desactivado y no aparece ningún texto «Originally …».
**Nota:** al planificarlo fallaba: «Undo» se activaba y aparecía «Originally Violins I». Corregido el 2026-12-29.

## Non-obvious paths

### T9 — Renombrar y pulsar enseguida un botón de la fila de abajo
**Covers:** paso 5, «salir del campo confirma» y nombre original bajo el visible
**Catches:** un clic perdido. Al confirmar el nombre aparece «Originally …», las filas de abajo bajan 24 px entre presionar y soltar, y el botón ya no está bajo el cursor.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar el dúo y llenar «Name of Violins» con `First violins`, sin presionar Enter.
2. Hacer un solo clic en el centro de «Hide Cellos».
3. Escribir `first` en «Search tracks». Llenar «Name of First violins» con `Solo` y, sin presionar Enter, hacer un solo clic en «Hide First violins».
4. Borrar la búsqueda.
**Expected:** tras 2, la primera pista se llama «First violins» y los chelos quedan ocultos: su botón dice «Show». Tras 3, se lee «No tracks match.». Tras 4, se ve «Show Solo».
**Nota:** al planificarlo fallaba: el nombre cambiaba, pero el botón de los chelos seguía en «Hide». Corregido el 2026-12-29.

### T10 — Reproducir con Espacio a mitad de un arrastre
**Covers:** decisiones «Un arrastre completo es un solo paso de deshacer» y «En la opacidad, espacio sigue reproduciendo»
**Catches:** que soltar cualquier tecla cierre el gesto del ratón y lo parta en dos pasos.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar el dúo. Presionar el botón del ratón sobre el control «Opacity of Violins» y moverlo 50 px a la izquierda.
2. Sin soltar, presionar Espacio. Mover otros 50 px a la izquierda y soltar.
3. Pulsar «Undo» una vez.
**Expected:** tras 2 la obra se reproduce (el botón dice «Pause») y la opacidad es menor que 80. Tras 3 vuelve a 100 y «Undo» queda desactivado.
**Nota:** al planificarlo fallaba: tras 3 la opacidad quedaba en 76 y «Undo» seguía activo. Corregido el 2026-12-29.

### T11 — Deshacer a mitad de un arrastre
**Covers:** nota del paso 6, «Si se presiona Ctrl+Z a mitad del arrastre, `undo` lo cierra primero»
**Catches:** que el historial quede en pausa y los cambios siguientes no se puedan deshacer. La prueba unitaria no pasa por el control ni por el teclado.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar el dúo, presionar sobre «Opacity of Violins» y mover 50 px a la izquierda. Sin soltar, presionar Ctrl+Z y después soltar.
2. Pulsar «Hide Cellos» y luego «Undo».
**Expected:** tras 1, opacidad 100, «Undo» desactivado y «Redo» activo. Tras 2, el botón vuelve a «Hide Cellos» y «Undo» queda desactivado.

### T12 — Mantener presionada una flecha en la opacidad
**Covers:** trampa del paso 5 sobre `onValueCommit`
**Catches:** un paso de deshacer por cada repetición de la tecla. La suite solo da pulsaciones sueltas.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar el dúo y enfocar «Opacity of Violins».
2. Llamar 20 veces a `page.keyboard.down("ArrowLeft")` y una a `page.keyboard.up("ArrowLeft")`.
3. Pulsar «Undo» una vez.
**Expected:** tras 2, opacidad 80. Tras 3, opacidad 100 y «Undo» desactivado.

### T13 — Cerrar el gesto de color con el evento del navegador
**Covers:** trampa del paso 5 sobre `onChange`; incertidumbre del paso 6, en su parte automatizable
**Catches:** que se deje de escuchar `change`. La suite no lo nota, porque el siguiente cambio cierra el gesto de todas formas.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar el dúo y anotar el valor de «Color of Violins».
2. En ese campo, asignar `#111111`, `#222222` y `#ff0000` con el `set` original de `HTMLInputElement.prototype.value`, emitiendo un evento `input` con `bubbles: true` tras cada uno.
3. Emitir un evento `change`, sin quitar el foco ni tocar nada más.
4. Pulsar «Undo» una vez.
**Expected:** tras 2, «Undo» sigue desactivado. Tras 3, se activa. Tras 4, vuelve el color anotado y «Undo» se desactiva.

### T14 — Pulsar «Undo» con un nombre a medio escribir
**Covers:** decisión «Enter o salir del campo confirma»; «El nombre cuenta como un paso»
**Catches:** que se deshaga el cambio anterior en vez del nombre, o que el texto se pierda sin poder rehacerlo.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar el dúo y pulsar «Hide Cellos».
2. Llenar «Name of Violins» con `Solo` y, sin presionar Enter, pulsar «Undo».
3. Pulsar «Redo».
**Expected:** tras 2, la pista se llama «Violins» y los chelos siguen ocultos. Tras 3, se llama «Solo».

### T15 — Usar el teclado cuando el botón pulsado se desactiva
**Covers:** paso 6, botones desactivados y atajos
**Catches:** que el foco quede atrapado en un botón desactivado y los atajos dejen de responder.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar el dúo, pulsar «Hide Violins» y luego «Show all», que se desactiva. Presionar Ctrl+Z.
2. Pulsar «Undo», que se desactiva. Presionar Ctrl+Y.
3. Pulsar «Undo» y presionar Espacio.
**Expected:** tras 1 y tras 2 se ve «Show Violins». Tras 3, la obra se reproduce: el botón dice «Pause».

### T16 — Pasar de una pista transparente a otra sólida, y volver
**Covers:** trampa del paso 3 sobre `alpha`; «Every video frame depends only on the work, its settings, the theme and the time»
**Catches:** notas con la opacidad de otra pista, porque los rectángulos se reutilizan entre cuadros. La suite solo mira el primer instante.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar el relevo. Llenar «Color of A» con `#ff0000` y «Color of B» con `#00ff00`.
2. Enfocar «Opacity of A» y presionar `PageDown` 7 veces. Leer el tono 72.
3. Enfocar «Play» y presionar la flecha derecha. Leer el tono 48.
4. Presionar Inicio y leer el tono 72.
**Expected:** `[84, 9, 13]`, luego `[0, 255, 0]` y otra vez `[84, 9, 13]`.

### T17 — Mover el cursor dentro del buscador
**Covers:** paso 4; decisión «Al escribir, espacio, flechas e Inicio son del texto»
**Catches:** que el campo de búsqueda, de otro tipo que el del nombre, pierda sus teclas. La suite solo prueba el espacio en el nombre.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar el dúo, enfocar «Play» y presionar la flecha derecha: «0:05 / 0:10».
2. Enfocar «Search tracks» y escribir `ello`. Presionar Inicio, escribir `C`, presionar la flecha derecha y Espacio.
**Expected:** el campo dice `Ce llo`, la posición sigue en «0:05 / 0:10» y el botón dice «Play».

### T18 — Cambiar a una obra con otra cantidad de pistas durante la reproducción
**Covers:** pasos 3 y 5, escena hecha de la obra y sus ajustes; «El historial parte de cero con cada obra»
**Catches:** que por un instante se dibuje la obra nueva con los ajustes de la anterior, lo que lanza un error si tiene más pistas. La suite siempre reemplaza dos pistas por dos.
**Preconditions:** registrar los errores de la página
**Run:** auto (browser)
**Steps:**
1. Importar la obra de 2 pistas y presionar Espacio.
2. Importar la obra de 40 pistas como `more.mid` y leer el tono 69.
3. Presionar Espacio e importar la obra de 1 pista como `one.mid`. Leer el tono 69.
**Expected:** tras 2, «more.mid · 40 tracks · 0:10», la posición en 0:00 y un color distinto del fondo. Tras 3, «one.mid · 1 track · 0:10», una sola fila y el color del fondo. Ningún error en la página.

## Breaking it

### T19 — Importar un archivo inválido sobre una obra con cambios
**Covers:** paso 7, «Si es válido y hay ajustes, pregunta»
**Catches:** que se pida perder los ajustes por un archivo que no se puede abrir, o que el error los borre.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar el dúo y pulsar «Hide Violins».
2. Importar `bad.mid` con el texto `This is plain text.`
3. Pulsar «Undo».
**Expected:** tras 2, se lee «This file is not a valid MIDI file.», no hay ningún diálogo y sigue «Show Violins». Tras 3, vuelve «Hide Violins».

### T20 — Soltar otro archivo sobre la confirmación y cancelar con Escape
**Covers:** paso 7, «se ignoran otros archivos soltados»; decisión «Importar otro MIDI pide confirmar»
**Catches:** que el segundo archivo cambie lo que se está confirmando, o que cancelar deje rastros del archivo rechazado. La suite solo cancela con el botón.
**Preconditions:** none
**Run:** auto (browser)
**Steps:**
1. Importar el dúo y pulsar «Hide Violins».
2. Importar los primeros 71 bytes del dúo, un archivo incompleto, como `cut.mid`.
3. Con el diálogo abierto, soltar el dúo como `third.mid` sobre la ventana, como hace `e2e/import-midi.spec.ts`. Esperar medio segundo.
4. Presionar Escape.
**Expected:** tras 3, el diálogo «Replace the current work?» sigue nombrando `cut.mid`. Tras 4, se cierra; se lee «duet.mid · 2 tracks · 0:10», sigue «Show Violins», «Undo» está activo y no aparece «This MIDI file is incomplete. Some notes may be missing.»

## Invariants

### T21 — Comprobar que librerías, colores y cambios siguen en su lugar
**Covers:** convenciones de `AGENTS.md`: colores solo en los temas, Zustand y zundo en una carpeta, ajustes solo mediante `ProjectSettingsEditor`
**Catches:** un cambio que se salta el historial o un color fuera de los temas. Ni TypeScript ni Biome lo detectan.
**Preconditions:** none
**Run:** auto (command)
**Steps:**
1. `grep -rlE 'from "(zustand|zundo)"' src`
2. `grep -rnE '\.store\.setState|\.temporal\.getState' src | grep -v '\.test\.ts' | cut -d: -f1 | sort -u`
3. `grep -rnE '#[0-9a-fA-F]{6}|hsl\(' src --include=*.ts --include=*.tsx --include=*.css | grep -v '\.test\.ts'`
**Expected:**
- 1: solo archivos de `src/project-settings/`.
- 2: solo `src/project-settings/project-settings-editor.ts`.
- 3: colores solo en `src/styles/interface-theme.css` y `src/video/video-theme.ts`. En `track-colors.ts` y `project-settings.ts` aparecen únicamente en comentarios.

## En Windows, con la app real

### T22 — Elegir un color con la ventana del sistema
**Covers:** Verify 3 e incertidumbre del paso 6; riesgo de la ventana de color
**Catches:** que Chrome no emita los eventos que T13 simula.
**Preconditions:** http://localhost:5173 abierto en Chrome de Windows, con un MIDI importado
**Run:** manual — la ventana de color es del sistema y Playwright no la controla
**Steps:**
1. Hacer clic en el color de una pista y mover el cursor por el área de colores unos segundos.
2. Cerrar la ventana con un clic en una zona vacía de la página.
3. Presionar Ctrl+Z una vez.
**Expected:** tras 1, la preview cambia mientras se mueve el cursor. Tras 2, «Undo» se activa. Tras 3, vuelve el color original, no uno intermedio, y «Undo» se desactiva.
**Nota:** si «Undo» no se activa hasta hacer clic en otro control, el historial sigue correcto: anotarlo y revisar `TrackColorInput`, como dice el plan.

### T23 — Medir la fluidez con 100 pistas y el panel a la vista
**Covers:** Verification 4; riesgo «100 filas podrían afectar la fluidez»; Verify 3 del paso 5, «Look yourself at»
**Catches:** que el panel o los ajustes hagan perder cuadros. Las medidas anteriores no los incluyen.
**Preconditions:** `npm run build` y `npx vite preview` activo; `stress-test.mid`
**Run:** manual — necesita la tarjeta gráfica real
**Steps:**
1. Seguir «Cómo medir» de `docs/performance.md`, en http://localhost:4173/?stats.
2. Con la obra en reproducción, arrastrar la opacidad de una pista durante 10 segundos.
3. Pulsar «Only» en una pista y mirar el panel y la preview.
**Expected:** tras 1, al menos 95 % de los cuadros a tiempo. En 2, el control sigue al cursor y la preview no se detiene. En 3, las filas se leen bien, las atenuadas se distinguen y la preview conserva un buen tamaño.
**Cleanup:** anotar la medida en la tabla de `docs/performance.md`. Si baja de 95 %, anotar los valores antes de cambiar nada.

### T24 — Ajustar una obra propia y ver el video en un reproductor
**Covers:** Verification 5
**Catches:** lo que Chrome sin tarjeta gráfica y las obras de dos pistas no muestran: colores alterados por el codificador del equipo o por un reproductor ajeno al navegador.
**Preconditions:** el servidor de T23; una obra propia con varias pistas
**Run:** manual — «Guardar como», el reproductor y la tarjeta gráfica son de Windows
**Steps:**
1. Importar la obra. Cambiar el color de una pista, dejar otra al 40 % y ocultar una tercera.
2. Pulsar «Export video», guardar y esperar «Video exported».
3. Abrir el video en el reproductor de Windows y comparar tres instantes con la preview: cerca del inicio, en el pasaje más denso y cerca del final.
**Expected:** se ven los mismos colores, opacidades y pistas ocultas que en la preview.
**Cleanup:** borrar el video.

---

## Coverage map

| Acceptance criterion / risk / uncertainty | Cases |
|---|---|
| Paso 1 — datos, nombres y colores iniciales | T1, T8 |
| Paso 2 — historial y versiones instaladas | T1, T2, T11 |
| Paso 3 — preview y Worker usan los ajustes | T1, T2, T3, T16, T18 |
| Paso 4 — el control enfocado usa sus teclas | T1, T10, T17 |
| Paso 5 — recorridos del panel | T1, T7, T9, T12 |
| Paso 5 — recorrido con 100 pistas | T6, T23 |
| Paso 6 — botones, atajos y selector real | T1, T11, T14, T15, T22 |
| Paso 7 — confirmar antes de reemplazar | T1, T19, T20 |
| Paso 8 — el video respeta los ajustes | T1, T3, T5 |
| Verification 1 y 3 — `check` y recorridos | T1 |
| Verification 2 — `build` con el Worker | T2 |
| Verification 4 — fluidez con 100 pistas | T23 |
| Verification 5 — versión compilada y reproductor común | T3, T24 |
| Decisión: un gesto es un solo paso | T1, T10, T11, T12, T13 |
| Decisión: transparencia, y video sin notas si todo está oculto | T4, T5 |
| Risk: código escrito sin ejecutarlo | T1, T3 |
| Risk: zundo 2.3 con Zustand 5.1 | T1, T2 |
| Risk: la ventana de color no se automatiza | T13, T22 |
| Risk: el panel achica la preview y cambia el umbral | T1, T7 |
| Risk: 100 filas afectan la fluidez | T23 |
| Uncertainty: cuándo emite Chrome `change` | T13, T22 |
| Uncertainty: desvío del rojo al codificar | T1 |

## Already covered by the existing suite

- Cambiar una pista sin copiar las demás, «solo una» y «mostrar todas» — `src/project-settings/project-settings.test.ts`
- Deshacer, rehacer, gestos sin terminar, cambios que no cambian nada y `hasChanges` — `src/project-settings/project-settings-editor.test.ts`
- Nombre y color iniciales, y «Track 2» sin nombre — `src/project-settings/create-default-project-settings.test.ts`
- Búsqueda sin mayúsculas ni tildes, por nombre visible u original — `src/track-panel/find-tracks-by-name.test.ts`
- Omitir las notas de pistas ocultas — `src/video/piano-roll-layout.test.ts`
- Color, opacidad, ocultar, renombrar con Enter, Escape o vacío, arrastre en un paso, atajos, y confirmar o cancelar el reemplazo — `e2e/track-settings.spec.ts`
- Color, opacidad y pista oculta en el MP4; Worker que falla — `e2e/export-video.spec.ts`
- Botón «Import MIDI» estable con un nombre de archivo largo — `e2e/import-midi.spec.ts`
