# Test plan: ver un MIDI en movimiento

**Implementation plan:** `docs/plans/2026-12-27-1541-ver-un-midi-en-movimiento.md`
**Scope:** importar un MIDI, verlo caer, controlarlo, medir su fluidez y publicarlo. No repite lo que ya comprueban las pruebas unitarias ni los 11 recorridos de Playwright.

## Prerequisites

| # | Requirement | How to set it up / verify |
|---|---|---|
| 1 | Node 24 y dependencias | `node -v` → `v24.x`; `npm install` → código 0 |
| 2 | Chromium de Playwright | `npx playwright install chromium` |
| 3 | Servidor de desarrollo | `npm run dev`; `curl -s -o /dev/null -w '%{http_code}' http://localhost:5173` → `200` |
| 4 | Obra grande | `npm run generate:stress-midi` → «Created stress-test.mid» (git la ignora) |
| 5 | MIDI de prueba | Los de la tabla siguiente, construidos en memoria |

**MIDI de prueba.** Se crean con las funciones de `test-support/midi-file-builder.ts` y se eligen con `setInputFiles` en el campo «MIDI file». 960 ticks son 1 segundo. Nunca se guardan en el repositorio.

| Nombre | Contenido | Resumen esperado |
|---|---|---|
| `quartet.mid` | `VALID_MIDI_BYTES` de `e2e/import-midi.spec.ts` (77 bytes) | «quartet.mid · 2 tracks · 0:10» |
| `scale.mid` | `TWENTY_SECOND_WORK_BYTES` de `e2e/playback.spec.ts` | «scale.mid · 2 tracks · 0:20» |
| `bars.mid` | Pista 1: `createNoteOn(0, 60)`, `createNoteOff(19200, 60)`. Pista 2: lo mismo con la nota 72 | «bars.mid · 2 tracks · 0:20» |

**Login:** no hace falta.
**Reset between cases:** recargar la página. La app no guarda nada.
**Supuestos:** todo se ejecuta en local. Los casos no tocan producción, salvo T23, que solo lee.

**Not covered here:**
- **Meta de fluidez (Verification 6):** ya está medida en `docs/performance.md`, con 100 % a tiempo en las dos obras, y ningún commit posterior cambia el dibujo. Se vuelve a medir solo si una corrección toca `src/video/` o `src/playback/`.
- **Reglas del formato MIDI que resuelve `midi-file`** (running status, `noteOn` con velocity 0): son de la librería. La obra propia de T22 las ejercita.
- **WebGL desactivado con Canvas 2D disponible:** PixiJS cambia solo a Canvas 2D y la preview se ve. El plan no define ese caso.
- **Exportar, editar pistas, guardar, audio y teclado:** fuera del alcance del plan.

---

## Happy path

### T1 — Ejecutar la suite completa
**Covers:** Verification 1 (parte de `check`) y 2; Verify de los pasos 2 y 5; incertidumbres de los pasos 3 (Biome y `useEffectEvent`) y 7 (`keydown` y Espacio)
**Catches:** una regresión en lo que la suite ya cubre. Si falla, los demás casos no informan nada.
**Preconditions:** none
**Run:** auto (command)
**Steps:**
1. `npm run check`
2. `npm run test:e2e`
**Expected:** ambos terminan con código 0; el segundo informa `11 passed`.

### T2 — Compilar desde un clon limpio, como lo hará Cloudflare
**Covers:** Verification 1 (`build`); Verify 1 y 2 del paso 9
**Catches:** un archivo sin commit o un `package-lock.json` desincronizado: compila en este equipo y falla en Cloudflare.
**Preconditions:** los cambios que se quieren probar tienen commit
**Run:** auto (command)
**Steps:**
1. `CLONE="$(mktemp -d)/app" && git clone . "$CLONE" && cd "$CLONE"`
2. `npm ci && npm run build`
3. `npx wrangler deploy --dry-run`
**Expected:** todo termina con código 0, existe `dist/index.html` en el clon y wrangler no publica nada.
**Cleanup:** conservar el clon para T16 y borrarlo después.

### T3 — Importar, reproducir, saltar y pausar en la versión compilada, sin que el archivo salga del equipo
**Covers:** Verify 3 del paso 7; Verify 4 del paso 9 en local; «no file leaves the user's computer»
**Catches:** un fallo que solo aparece al compilar (estilos que faltan, partes de PixiJS que no cargan) o una petición que envía el archivo.
**Preconditions:** `npm run build && npx vite preview` activo en http://localhost:4173
**Run:** auto (browser)
**Steps:**
1. Registrar todas las peticiones y los errores de consola. Abrir http://localhost:4173.
2. Importar `scale.mid`.
3. Pulsar «Play» y esperar 3 segundos.
4. Hacer clic en el centro de la barra.
5. Presionar Espacio, esperar 1 segundo y leer el tiempo dos veces.
**Expected:**
- Tras 2: «0:00 / 0:20» y la imagen «Piano roll preview».
- Tras 3: el botón dice «Pause» y el tiempo es «0:02» o más.
- Tras 4: el tiempo salta a «0:10» y sigue avanzando.
- Tras 5: el botón dice «Play» y las dos lecturas coinciden.
- Todas las peticiones son `GET` a `localhost:4173`, `data:` o `blob:`, sin cuerpo. No hay errores en la consola.
- A la vista: las notas caen sin saltos y desaparecen en la línea blanca.
**Cleanup:** detener `vite preview`. `dist/` queda regenerada; git la ignora.

## Edge cases

### T4 — Comprobar posición, color y proporción en una pantalla de alta densidad
**Covers:** Verify 3 del paso 6; incertidumbre del paso 6 (doble montaje de `StrictMode`); línea al 15 %, 88 teclas y un color por pista
**Catches:** un error de escala entre el cálculo y los píxeles reales. Las pruebas unitarias no pasan por PixiJS.
**Preconditions:** servidor de desarrollo; ventana de 1280×720 con `deviceScaleFactor: 2`
**Run:** auto (browser)
**Steps:**
1. Abrir http://localhost:5173 registrando los errores de consola e importar `bars.mid`.
2. Capturar «Piano roll preview» y leer el color en estos puntos, como fracción del ancho y del alto.
3. Cambiar la ventana a 900×600, esperar medio segundo y repetir la lectura.
**Expected:** los mismos colores en ambos tamaños (±10 por canal):

| Punto (x, y) | Qué hay | RGB |
|---|---|---|
| 0,4489, 0,40 | Nota 60, primera pista | 85, 158, 231 |
| 0,5852, 0,40 | Nota 72, segunda pista | 231, 85, 116 |
| 0,4489, 0,90 | Debajo de la línea: sin nota | 11, 13, 18 |
| 0,1000, 0,8514 | Línea de «ahora» | 255, 255, 255 |

Además, ancho dividido por alto es 1,78 (±0,01), hay un solo `canvas` y la consola no tiene errores.

### T5 — Importar un MIDI medido en cuadros de video (SMPTE)
**Covers:** paso 2, «Some files count video frames instead of beats»
**Catches:** usar 29 o 30 en lugar de 29,97 cuadros por segundo, o aplicar el tempo a un archivo que no lo usa. Ninguna prueba cubre esta rama.
**Preconditions:** servidor de desarrollo
**Run:** auto (browser)
**Steps:**
1. Construir una pista con `{ type: "setTempo", deltaTime: 0, microsecondsPerBeat: 1_000_000, meta: true }`, `createNoteOn(0, 60)` y `createNoteOff(2_998_500, 60)`.
2. En los bytes resultantes, cambiar el byte 12 por `0xE3` (29 cuadros) y el 13 por `100` (ticks por cuadro).
3. Importarlo como `smpte.mid`.
**Expected:** «smpte.mid · 1 track · 16:40». Con 30 cuadros saldría 16:39, y con 29, 17:13.

### T6 — Importar un MIDI con un nombre de pista en Latin-1
**Covers:** paso 2, `decodeMidiText`
**Catches:** que un nombre con tilde guardado por un DAW antiguo impida importar la obra. La suite solo prueba UTF-8.
**Preconditions:** servidor de desarrollo
**Run:** auto (browser)
**Steps:**
1. Construir una pista con `createTrackName("Viol\u00EDn")`, `createNoteOn(0, 60)` y `createNoteOff(9600, 60)`. El byte `0xED` suelto no es UTF-8 válido.
2. Importarla como `latin1.mid`.
**Expected:** «latin1.mid · 1 track · 0:10», sin aviso de error.

### T7 — Importar una obra de duración cero
**Covers:** paso 7, límites del reloj y de la barra
**Catches:** una división por cero en la barra (`max` igual a 0) o un reloj que nunca se detiene.
**Preconditions:** servidor de desarrollo; errores de consola registrados
**Run:** auto (browser)
**Steps:**
1. Importar `zero.mid`: una pista con `createNoteOn(0, 60)` y `createNoteOff(0, 60)`.
2. Pulsar «Play» y presionar la flecha derecha.
**Expected:** «0:00 / 0:00» antes y después, el botón sigue en «Play» y no hay errores en la consola.

### T8 — Importar un archivo de nombre muy largo en una ventana angosta
**Covers:** paso 3, resumen de la obra en el encabezado
**Catches:** que el nombre deforme el encabezado o provoque desplazamiento horizontal.
**Preconditions:** ventana de 900×600
**Run:** auto (browser)
**Steps:**
1. Abrir http://localhost:5173 y medir el alto del botón «Import MIDI».
2. Importar `bars.mid` con un nombre de 200 letras «x» más `.mid`.
3. Medir otra vez.
**Expected:** el alto del botón no cambia, el nombre termina en puntos suspensivos y `document.documentElement.scrollWidth` es 900.
**Nota:** al planificarlo, el botón pasaba a dos líneas. Corregido; ahora también lo cubre `e2e/import-midi.spec.ts`.

## Non-obvious paths

### T9 — Importar otra obra mientras una se reproduce
**Covers:** decisión «importar reemplaza la obra y parte en pausa»
**Catches:** que sobreviva algo de la obra anterior: su reloj, sus notas o su lienzo.
**Preconditions:** servidor de desarrollo; ventana de 1280×720
**Run:** auto (browser)
**Steps:**
1. En una página nueva, importar `quartet.mid`, esperar 1 segundo y guardar una captura de «Piano roll preview».
2. En otra página, importar `scale.mid`, pulsar «Play» y esperar 2 segundos.
3. Sin pausar, importar `quartet.mid`, esperar 1 segundo y capturar la preview.
**Expected:** «0:00 / 0:10», botón «Play», un solo `canvas` y ambas capturas idénticas.

### T10 — Volver a un instante muestra el mismo cuadro
**Covers:** «cada cuadro depende solo de la obra, el tema y el instante», base de la futura exportación
**Catches:** que el dibujo conserve algo de los cuadros anteriores.
**Preconditions:** `scale.mid` importado y en pausa
**Run:** auto (browser)
**Steps:**
1. Presionar la flecha derecha una vez («0:05») y capturar la preview.
2. Presionarla dos veces más («0:15») y luego la izquierda dos veces («0:05»). Capturar de nuevo.
**Expected:** las dos capturas son idénticas.

### T11 — Arrastrar la barra durante la reproducción
**Covers:** paso 7, saltar sin dejar de reproducir
**Catches:** que el avance del reloj y el arrastre se disputen la posición. La suite solo prueba un clic en pausa.
**Preconditions:** `scale.mid` importado
**Run:** auto (browser)
**Steps:**
1. Pulsar «Play».
2. Presionar el mouse al 25 % de la barra, moverlo hasta el 50 % en 10 pasos y leer la posición.
3. Soltar y esperar 1 segundo.
**Expected:** al llegar al 50 %, `aria-valuenow` del control «Position» está entre 9,5 y 10,5. Un segundo después está entre 10,5 y 12, y el botón dice «Pause».

### T12 — Mantener presionado Espacio con «Import MIDI» enfocado
**Covers:** paso 7, «Holding the key down must not toggle playback over and over»
**Catches:** que la repetición de la tecla alterne play y pausa, o que Espacio abra el selector de archivos justo después de importar.
**Preconditions:** `scale.mid` importado y en pausa
**Run:** auto (browser)
**Steps:**
1. Enfocar «Import MIDI» y registrar el evento `filechooser`.
2. Enviar `keyboard.down("Space")` tres veces seguidas y después `keyboard.up("Space")`. Desde la segunda, Playwright las marca como repetición.
**Expected:** el botón dice «Pause» y no se abrió ningún selector.

### T13 — Los atajos ignoran las combinaciones con modificadores
**Covers:** paso 7, `hasModifier`
**Catches:** que la app se quede con atajos del navegador, como Alt + flecha izquierda para volver atrás.
**Preconditions:** `scale.mid` importado y en pausa, sin nada enfocado
**Run:** auto (browser)
**Steps:**
1. Presionar la flecha derecha: «0:05 / 0:20».
2. Presionar Ctrl + flecha derecha, Shift + Inicio y Ctrl + Espacio.
**Expected:** sigue en «0:05 / 0:20» y el botón dice «Play».

### T14 — Usar el medidor con la obra de 100 pistas
**Covers:** Verify 2 y 3 del paso 8; riesgo «leer un MIDI bloquea la pantalla»
**Catches:** un medidor visible sin pedirlo, que no se reinicia con cada play, o una importación que supera los 2 segundos.
**Preconditions:** `stress-test.mid` generado
**Run:** auto (browser)
**Steps:**
1. Ejecutar `git status --short`.
2. Abrir http://localhost:5173/?stats, importar `stress-test.mid` y medir hasta que aparezca el resumen.
3. Pulsar «Play», esperar 3 segundos y pulsar «Pause». Anotar los cuadros.
4. Esperar 1 segundo y volver a leer. Pulsar «Play» y leer antes de 1 segundo.
5. Abrir http://localhost:5173 sin `?stats` e importar el mismo archivo.
**Expected:**
- Tras 1: no aparece `stress-test.mid`.
- Tras 2: «stress-test.mid · 100 tracks · 10:00» y «Press Play to measure» en menos de 2 segundos.
- Tras 3: un texto con la forma «N fps · N% on time · N frames». Los valores no cuentan como medición.
- Tras 4: en pausa, los cuadros no cambian; con el nuevo play, son menos que los anotados.
- Tras 5: no aparece ningún texto con «fps» ni «Press Play to measure».

### T15 — Comprobar que colores y librerías siguen aislados
**Covers:** Verification 3; convenciones de `AGENTS.md`
**Catches:** un color fuera de los temas, o PixiJS y `midi-file` usados fuera de su módulo. Ni TypeScript ni Biome lo detectan.
**Preconditions:** none
**Run:** auto (command)
**Steps:**
1. `grep -rnE "#[0-9a-fA-F]{6}|hsl\(" src --include=*.ts --include=*.tsx --include=*.css | grep -v "\.test\.ts" | cut -d: -f1 | sort -u`
2. `grep -rlE "from \"pixi\.js\"" src`
3. `grep -rlE "from \"midi-file\"" src`
**Expected:**
- 1: solo `src/styles/interface-theme.css`, `src/video/track-colors.ts` y `src/video/video-theme.ts`.
- 2: solo `src/video/piano-roll-renderer.ts`.
- 3: solo archivos de `src/midi/`.

### T16 — Cambiar cada tema en un solo lugar
**Covers:** Verification 4
**Catches:** un elemento que no obedece al tema aunque no tenga un color escrito, o un tema que afecta al otro.
**Preconditions:** el clon de T2, con `npm run dev -- --port 5174 --strictPort`
**Run:** auto (browser) — modifica dos archivos, solo dentro del clon
**Steps:**
1. Abrir http://localhost:5174 e importar `scale.mid`. Presionar la flecha derecha para que la barra tenga avance.
2. En el clon, cambiar `--color-accent` a `#7dffb0` en `src/styles/interface-theme.css`.
3. En el clon, cambiar `backgroundColor` a `#301020` en `src/video/video-theme.ts`. Recargar e importar otra vez.
**Expected:**
- Tras 2: el fondo del botón «Import MIDI» y el avance de la barra son `rgb(125, 255, 176)`.
- Tras 3: el fondo de la preview es 48, 16, 32 (±10) y el de la página sigue en `rgb(20, 22, 27)`.
**Cleanup:** detener ese servidor y borrar el clon. El repositorio no cambia.

## Breaking it

### T17 — Importar un MIDI cortado
**Covers:** decisión del usuario (2026-12-27): un MIDI incompleto se importa con lo que se pueda leer y muestra un aviso. El plan de implementación no lo mencionaba.
**Catches:** que una descarga incompleta se importe con música de menos sin que el usuario lo sepa.
**Preconditions:** `scale.mid` importado
**Run:** auto (browser)
**Steps:**
1. Importar como `cut-track.mid` los primeros 45 bytes de `quartet.mid`: falta la segunda pista entera.
2. Importar `quartet.mid` completo.
3. Importar como `cut-end.mid` los primeros 71 bytes de `quartet.mid`: están las dos pistas, pero la segunda termina antes del largo que declara.
**Expected:**
- Tras 1: «cut-track.mid · 1 track · 0:10» y el aviso «This MIDI file is incomplete. Some notes may be missing.»
- Tras 2: «quartet.mid · 2 tracks · 0:10», sin aviso.
- Tras 3: «cut-end.mid · 2 tracks · 0:10» y el mismo aviso.
**Nota:** al planificarlo, el aviso no existía. Implementado; ahora también lo cubre `e2e/import-midi.spec.ts`.

### T18 — Elegir un archivo que no se puede leer
**Covers:** paso 3, mensaje «The file could not be read.»
**Catches:** que un fallo de lectura quede en silencio o se atribuya al formato MIDI. Pasa si el archivo se mueve o se borra tras elegirlo.
**Preconditions:** `quartet.mid` importado
**Run:** auto (browser)
**Steps:**
1. En la página, reemplazar `Blob.prototype.arrayBuffer` por una función que devuelva `Promise.reject(new DOMException("gone", "NotReadableError"))`.
2. Importar `scale.mid`.
**Expected:** aviso «The file could not be read.» y sigue visible «quartet.mid · 2 tracks · 0:10».

### T19 — Arrastrar sobre la ventana algo que no es un archivo
**Covers:** paso 3, trampa de `preventDefault` en `dragover` y `drop`
**Catches:** que el navegador abandone la app. La suite solo simula `drop` con un archivo; si faltara cancelar `dragover`, seguiría en verde.
**Preconditions:** `quartet.mid` importado
**Run:** auto (browser)
**Steps:**
1. Enviar a `document.body` un `DragEvent("dragover", { bubbles: true, cancelable: true })` y guardar lo que devuelve `dispatchEvent`.
2. Enviar igual un `drop` cuyo `dataTransfer` solo contenga el texto `hola`.
**Expected:** ambos devuelven `false` (cancelados), no hay aviso de error y sigue visible «quartet.mid · 2 tracks · 0:10».

### T20 — Abrir la app donde no se puede dibujar
**Covers:** paso 6, «explains when drawing isn't possible»
**Catches:** una preview vacía sin explicación.
**Preconditions:** antes de cargar la página, `HTMLCanvasElement.prototype.getContext` reemplazado por una función que devuelve `null`
**Run:** auto (browser)
**Steps:**
1. Abrir http://localhost:5173 e importar `quartet.mid`.
**Expected:** aviso «Your browser could not draw the preview. Check that hardware acceleration is on.» y siguen visibles el resumen y «0:00 / 0:10».

### T21 — Comprobar el aviso en navegadores reales
**Covers:** Verify 3 del paso 4
**Catches:** que la marca real de cada navegador no sea la que supone el código. La suite la simula.
**Preconditions:** servidor de desarrollo, accesible desde Windows
**Run:** manual — usa los navegadores instalados en Windows
**Steps:**
1. Abrir http://localhost:5173 en Chrome.
2. Abrirla en Edge.
3. Abrirla en Firefox, si está instalado, y pulsar «Dismiss».
**Expected:** sin aviso en Chrome ni en Edge. En Firefox aparece «This app might not work in your browser. Use Chrome or Edge on a computer.» y desaparece con «Dismiss».

### T22 — Comparar con el DAW una obra con cambios de tempo
**Covers:** Verification 5
**Catches:** diferencias con un archivo exportado por un DAW real, que los MIDI de prueba no reproducen.
**Preconditions:** una obra propia con cambios de tempo
**Run:** manual — requiere el DAW
**Steps:**
1. Elegir un momento reconocible posterior a un cambio de tempo y anotar su tiempo en el DAW.
2. Importar la obra en la app y pausar cuando ese momento toque la línea.
**Expected:** menos de 1 segundo de diferencia. La cantidad de pistas coincide con las que tienen notas en el DAW.

### T23 — Recorrer la app publicada
**Covers:** Verification 7; Verify 3 y 4 del paso 9; incertidumbre del paso 9 (panel de Cloudflare)
**Catches:** una configuración de Cloudflare incorrecta: otro nombre, otro comando o un deploy que no se inicia.
**Preconditions:** la rama integrada en `main` y el deploy terminado. El 2026-12-27, antes de integrar, la dirección respondía 404.
**Run:** manual — es producción y requiere las cuentas del usuario
**Steps:**
1. En Cloudflare, comprobar que el push a `main` inició un deploy y que terminó bien.
2. Abrir https://midi-project-visualizer.valentin-diaz.workers.dev en Chrome de Windows, con la pestaña Network abierta.
3. Importar la obra propia, reproducir, saltar y pausar.
**Expected:** funciona igual que en local, sin aviso de navegador, y ninguna petición contiene el archivo.

---

## Coverage map

| Acceptance criterion / risk / uncertainty | Cases |
|---|---|
| Paso 1 — instala, revisa, compila y abre | T1, T2, T3 |
| Paso 2 — lectura y tiempos | T1, T5, T6, T22 |
| Paso 3 — importar y explicar errores | T1, T8, T17, T18, T19 |
| Paso 4 — aviso de navegador | T1, T21 |
| Paso 5 — notas visibles | T1, T4 |
| Paso 6 — preview completa, 16:9 y sin errores | T4, T20 |
| Paso 7 — reproducir, saltar y pausar | T1, T3, T7, T9, T11, T12, T13 |
| Paso 8 — medidor y obra generada | T14 |
| Paso 9 — publicación | T2, T23 |
| Verification 1 — `check` y `build` | T1, T2 |
| Verification 2 — recorridos | T1 |
| Verification 3 — colores en un solo lugar | T15 |
| Verification 4 — cambiar cada tema | T16 |
| Verification 5 — tempo frente al DAW | T22 |
| Verification 6 — fluidez anotada | Ya medida en `docs/performance.md` |
| Verification 7 — app pública | T23 |
| Idea clave: el cuadro depende solo de obra, tema e instante | T9, T10 |
| Privacidad: el archivo no sale del equipo | T3, T23 |
| Risk: 100 pistas no alcanzan los 60 fps | Ya medido en `docs/performance.md` |
| Risk: leer un MIDI bloquea la pantalla | T14 |
| Risk: cambiar el nombre del Worker cambia la dirección | T23 |
| Risk: código escrito sin ejecutarlo | T1, T3 |
| Uncertainty: Biome y `useEffectEvent` (paso 3) | T1 |
| Uncertainty: dos renderers con `StrictMode` (paso 6) | T4 |
| Uncertainty: `keydown` y Espacio (paso 7) | T1, T12 |
| Uncertainty: panel de Cloudflare (paso 9) | T23 |

## Already covered by the existing suite

- Tempo por defecto, cambios de tempo y su orden — `src/midi/tick-to-seconds.test.ts`
- Nombres UTF-8, pistas sin notas, separación por canal, notas repetidas o sin final, archivo sin notas — `src/midi/read-musical-work.test.ts`
- Detección de archivos cortados — `src/midi/is-midi-file-incomplete.test.ts`
- Cortes en la línea y arriba, notas largas, altura mínima, límites de las 88 teclas — `src/video/piano-roll-layout.test.ts`
- 100 colores distintos — `src/video/track-colors.test.ts`
- Reloj: pausa, saltos, límites y final — `src/playback/playback-clock.test.ts`
- Cálculo del porcentaje a tiempo — `src/frame-timing/frame-timing-recorder.test.ts`
- Marcas aceptadas y rechazadas, y celulares — `src/browser-support/supported-browser.test.ts`
- Importar, archivo de texto, soltar un archivo, archivo cortado (T17) y nombre largo (T8) — `e2e/import-midi.spec.ts`
- Aviso simulado y «Dismiss» — `e2e/browser-support.spec.ts`
- Play, clic en la barra, teclado y volver a empezar — `e2e/playback.spec.ts`
