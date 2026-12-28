# Test plan: exportar un MP4 básico

**Implementation plan:** `docs/plans/2026-12-28-1254-exportar-un-mp4-basico.md`
**Scope:** exportar una obra como MP4, cancelar, fallar sin dejar restos y saber cuándo no se puede exportar. No repite lo que ya comprueban las pruebas unitarias ni los 17 recorridos de Playwright.

## Prerequisites

| # | Requirement | How to set it up / verify |
|---|---|---|
| 1 | Node 24 y dependencias | `node -v` → `v24.x`; `npm install` → código 0 |
| 2 | Chromium y Chrome real | `npx playwright install chromium`; `google-chrome --version` → una versión. Si falta Chrome, el usuario ejecuta `npx playwright install chrome` (pide sudo) |
| 3 | Servidor de desarrollo | `npm run dev`; `curl -s -o /dev/null -w '%{http_code}' http://localhost:5173` → `200` |
| 4 | Obras de prueba | Las de la tabla siguiente, construidas en memoria |

Todos los casos `auto (browser)` usan Playwright con `channel: "chrome"`: el Chromium incluido no codifica H.264.

**Obras de prueba.** Se crean con `test-support/midi-file-builder.ts` y se eligen con `setInputFiles` en el campo «MIDI file», con el nombre `steady.mid`. 960 ticks son 1 segundo. Nunca se guardan en el repositorio.

| Nombre | Contenido |
|---|---|
| Obra de N s | `createWorkBytes(N)` de `e2e/export-video.spec.ts`: dos pistas con una nota por segundo |
| Obra de 2,008 s | La obra de 2 s, con 968 ticks en el último `createNoteOff` de cada pista |
| Obra de duración cero | Una pista con `createNoteOn(0, 60)` y `createNoteOff(0, 60)` |

**Guardado simulado.** Playwright no controla la ventana «Guardar como». Antes de cargar la página se reemplaza `window.showSaveFilePicker`, como hace `openWork` en `e2e/export-video.spec.ts`. El video queda como `steady.mp4` en el almacenamiento privado del navegador (`navigator.storage.getDirectory()`). «Listar los archivos» significa recorrer ese almacenamiento.

**Fallo inyectado en el Worker.** Interceptar su código y anteponerle una línea:

```ts
await page.route(/video-export-worker/, async (route) => {
  const response = await route.fetch();
  await route.fulfill({ response, body: `${INJECTED_CODE}\n${await response.text()}` });
});
```

**Login:** no hace falta.
**Reset between cases:** cada caso usa un contexto nuevo de Playwright y lo cierra al terminar. Eso borra sus archivos. Los contextos abiertos siguen dibujando y vuelven muy lentos los casos siguientes.
**Consecuencias:** los casos `auto` solo escriben en ese almacenamiento temporal. No hay base de datos ni sistemas externos. T15 y T16 crean archivos en el disco de Windows.
**Supuestos:** todo se ejecuta en local; los casos pueden crear y borrar videos de prueba. Los avisos de consola «GPU stall due to ReadPixels» son del Chrome sin tarjeta gráfica y no cuentan como error.

**Not covered here:**
- **Memoria y tiempo con 100 pistas y 10 minutos (Verification 5):** ya medidos en `docs/performance.md` (454 MB al 10 %, 300 MB al 90 %; 10:00 y 814 MB). Se repite solo si una corrección toca `src/export/write-video-file.ts` o `src/video/`.
- **Cerrar la pestaña y confirmar la salida a mitad de una exportación:** el plan solo pide la confirmación, que la suite ya cubre. Puede quedar el archivo vacío que se creó al elegir el nombre: es un límite aceptado por el usuario (2026-12-28).
- **Audio, otros formatos, calidad y exportar un fragmento:** fuera del alcance del plan.

---

## Happy path

### T1 — Ejecutar la suite completa
**Covers:** Verification 1 y 3; Verify de los pasos 1 a 5; riesgos de PixiJS en un Worker, H.264 en Linux y desvío de color; incertidumbre de `remove()` en el almacenamiento privado
**Catches:** una regresión en lo que la suite ya cubre. Si falla, los demás casos no informan nada.
**Preconditions:** none
**Run:** auto (command)
**Steps:**
1. `npm run check`
2. `npm run test:e2e`
**Expected:** ambos terminan con código 0; el segundo informa `17 passed`.

### T2 — Compilar desde un clon limpio
**Covers:** Verification 2; Verify 2 de los pasos 3 y 4
**Catches:** un archivo sin commit o un `package-lock.json` que no incluye bien `mediabunny`: compila en este equipo y falla en Cloudflare.
**Preconditions:** los cambios que se quieren probar tienen commit
**Run:** auto (command)
**Steps:**
1. `CLONE="$(mktemp -d)/app" && git clone . "$CLONE" && cd "$CLONE"`
2. `npm ci && npm run build`
3. `ls dist/assets/video-export-worker-*.js`
**Expected:** todo termina con código 0 y el paso 3 muestra un archivo.
**Cleanup:** conservar el clon para T3 y borrarlo después.

### T3 — Exportar en la versión compilada, sin que nada salga del equipo
**Covers:** Verification 4, en su parte automatizable; «no file leaves the user's computer»
**Catches:** un Worker o una parte de PixiJS que no carga al compilar. La suite solo usa `npm run dev`, que los empaqueta de otra forma.
**Preconditions:** en el clon de T2, `npx vite preview --port 4174 --strictPort`
**Run:** auto (browser)
**Steps:**
1. Con el guardado simulado, registrar las peticiones y los errores de consola. Abrir http://localhost:4174.
2. Importar la obra de 3 s y pulsar «Export video».
**Expected:** aparece el diálogo «Video exported» con «Saved as steady.mp4.». Todas las peticiones son `GET` a `localhost:4174`, `data:` o `blob:`, sin cuerpo. No hay errores en la consola.
**Cleanup:** detener ese servidor y borrar el clon.

## Edge cases

### T4 — Contar los cuadros de una obra que termina entre dos cuadros
**Covers:** decisiones «60 fps», «sin audio» y «la duración se redondea hacia arriba»
**Catches:** cuadros de menos, de más o a otra velocidad. La suite tolera 3 cuadros de diferencia y no mira los fps.
**Preconditions:** servidor de desarrollo; guardado simulado
**Run:** auto (browser)
**Steps:**
1. Importar la obra de 2,008 s, exportarla y esperar «Video exported».
2. Sacar los bytes de `steady.mp4` a Node y abrirlos con `new Input({ formats: ALL_FORMATS, source: new BufferSource(bytes) })` de `mediabunny`.
3. Leer `getTracks()`, `getPrimaryVideoTrack()`, su `computePacketStats()` y `computeDuration()`.
**Expected:** una sola pista, códec `avc`, `packetCount` 121, `averagePacketRate` 60 y duración 2,0167 s (±0,001).

### T5 — Exportar una obra de duración cero
**Covers:** paso 1, «al menos un cuadro»
**Catches:** que el codificador o el porcentaje fallen con un solo cuadro. La prueba unitaria solo comprueba la cuenta.
**Preconditions:** servidor de desarrollo; guardado simulado
**Run:** auto (browser)
**Steps:**
1. Importar la obra de duración cero y pulsar «Export video».
2. Leer `steady.mp4` como en T4.
**Expected:** «Video exported», `packetCount` 1 y ningún error en la consola.

### T6 — Exportar una obra de nombre muy largo en una ventana angosta
**Covers:** paso 4, botón en el encabezado y texto del diálogo
**Catches:** que el nombre empuje «Export video» fuera de la pantalla o desborde el diálogo. La suite solo mira el botón «Import MIDI».
**Preconditions:** ventana de 900×600; guardado simulado
**Run:** auto (browser)
**Steps:**
1. Importar la obra de 1 s con un nombre de 200 letras «x» más `.mid`.
2. Medir el botón «Export video», pulsarlo y esperar «Video exported».
3. Medir el diálogo.
**Expected:** el botón y el diálogo quedan enteros dentro de la ventana. En el diálogo, `scrollWidth` es igual a `clientWidth`.

### T7 — Abrir la app en un navegador que solo cumple una parte
**Covers:** paso 4, `canExportVideo`; decisión «sin soporte, el botón aparece desactivado y con la explicación»
**Catches:** que se ofrezca exportar cuando falta una de las dos condiciones. La suite solo prueba la ausencia total de `VideoEncoder`.
**Preconditions:** servidor de desarrollo
**Run:** auto (browser)
**Steps:**
1. Antes de cargar la página, reemplazar `VideoEncoder.isConfigSupported` por `async (config) => ({ supported: false, config })` y definir un `showSaveFilePicker` cualquiera. Abrir la app e importar la obra de 3 s.
2. En otro contexto sin cambios en `VideoEncoder`, eliminar `showSaveFilePicker` de `window` y de `Window.prototype`. Abrir la app e importar la misma obra.
**Expected:** en ambos, «Export video» está desactivado y se lee «This browser can't export video. Use an up-to-date Chrome or Edge on a computer.»

## Non-obvious paths

### T8 — Arrepentirse en «Guardar como» mientras la obra se reproduce
**Covers:** paso 4, `chooseVideoFile` devuelve `null`; exportar pausa la preview
**Catches:** que cerrar esa ventana se muestre como un fallo, o que la obra siga sonando detrás de ella.
**Preconditions:** `showSaveFilePicker` reemplazado por una función que lanza `new DOMException("closed", "AbortError")`
**Run:** auto (browser)
**Steps:**
1. Importar la obra de 20 s, pulsar «Play» y esperar 1 segundo.
2. Pulsar «Export video» y esperar medio segundo.
**Expected:** no hay ningún diálogo, el botón dice «Play» y la consola no tiene errores.

### T9 — Cancelar con el teclado y volver a exportar sobre un video más grande
**Covers:** paso 4, atajos desactivables; decisión de reemplazar un video existente
**Catches:** que la app quede bloqueada tras una exportación, que la segunda no funcione o que el archivo nuevo conserve bytes del anterior.
**Preconditions:** guardado simulado; `steady.mp4` creado antes con 30 000 000 bytes en cero
**Run:** auto (browser)
**Steps:**
1. Importar la obra de 20 s, pulsar «Export video» y esperar al menos 1 %.
2. Presionar Espacio: el foco está en «Cancel». Esperar a que se cierre el diálogo y leer el tamaño de `steady.mp4`.
3. Presionar Inicio y la flecha derecha.
4. Exportar otra vez y esperar «Video exported». Leer el archivo como en T4.
5. Pulsar «Close» e importar la obra de 3 s como `other.mid`.
6. Recargar la página.
**Expected:**
- Tras 2: sigue pesando 30 000 000 bytes.
- Tras 3: «0:05 / 0:20».
- Tras 4: pesa menos de 30 000 000 bytes, con `packetCount` 1200 y duración 20 s.
- Tras 5: «other.mid · 2 tracks · 0:03».
- Tras 6: recarga sin pedir confirmación.

### T10 — Cancelar antes del primer avance
**Covers:** decisión «al cancelar no queda nada»
**Catches:** que se pierda una cancelación enviada mientras el Worker aún carga. La suite cancela cuando ya hay avance.
**Preconditions:** guardado simulado
**Run:** auto (browser)
**Steps:**
1. Importar la obra de 120 s y pulsar «Export video».
2. Pulsar «Cancel» de inmediato, con el diálogo en 0 %.
3. Cuando se cierre el diálogo, listar los archivos.
**Expected:** el diálogo se cierra en menos de 30 segundos y no queda ningún archivo.

### T11 — Cancelar en «finishing»
**Covers:** paso 3, la trampa de «cancelar no descarta»
**Catches:** que una cancelación en el último momento guarde el video de todas formas.
**Preconditions:** guardado simulado; fallo inyectado que demora cada escritura:
`const write = FileSystemWritableFileStream.prototype.write; FileSystemWritableFileStream.prototype.write = async function (chunk) { await new Promise((resolve) => setTimeout(resolve, 5000)); return write.call(this, chunk); };`
**Run:** auto (browser)
**Steps:**
1. Importar la obra de 3 s y pulsar «Export video».
2. Cuando se lea «100% · finishing», pulsar «Cancel».
3. Cuando se cierre el diálogo, listar los archivos.
**Expected:** el diálogo se cierra sin pasar por «Video exported» y no queda ningún archivo.

### T12 — Hacer doble clic en «Export video»
**Covers:** paso 4, inicio de la exportación
**Catches:** que el segundo clic muestre un fallo o inicie otra exportación mientras se elige el archivo.
**Preconditions:** `showSaveFilePicker` reemplazado por una versión que imita a Chrome: tarda 1,5 segundos en devolver el archivo simulado y, si se llama mientras tanto, lanza `new DOMException("File picker already active.", "NotAllowedError")`
**Run:** auto (browser)
**Steps:**
1. Importar la obra de 3 s y hacer doble clic en «Export video».
2. Leer la pantalla medio segundo después, con la elección aún pendiente.
3. Esperar el final.
**Expected:** tras 2 no hay ningún diálogo de error. Al final aparece «Video exported» una sola vez.
**Nota:** al planificarlo, este caso falla: tras 2 aparece «Export failed · Something went wrong and no video was saved. Try again.», y luego la exportación empieza igual. T15 comprueba si también ocurre con la ventana real.

## Breaking it

### T13 — Quedarse sin espacio al reemplazar un video
**Covers:** paso 3, resultado `disk-full`; decisión «si falla, el video anterior se conserva»
**Catches:** que Mediabunny envuelva o esconda el error del disco y el usuario lea un mensaje genérico, o que el fallo dañe el video anterior.
**Preconditions:** guardado simulado; `steady.mp4` creado antes con el texto `previous video`; fallo inyectado:
`FileSystemWritableFileStream.prototype.write = () => Promise.reject(new DOMException("full", "QuotaExceededError"));`
**Run:** auto (browser)
**Steps:**
1. Importar la obra de 6 s y pulsar «Export video».
2. Esperar el diálogo final y listar los archivos.
**Expected:** «Export failed» con «There is not enough disk space, so no video was saved.». Solo queda `steady.mp4`, con el texto `previous video`.

### T14 — Perder la tarjeta gráfica a mitad de la exportación
**Covers:** paso 3, `webglcontextlost`
**Catches:** un video «exitoso» lleno de cuadros negros: sin contexto, dibujar no lanza ningún error.
**Preconditions:** guardado simulado; fallo inyectado:
`const getContext = OffscreenCanvas.prototype.getContext; let isArmed = false; OffscreenCanvas.prototype.getContext = function (...parameters) { const context = getContext.apply(this, parameters); if (context && this.width === 1920 && String(parameters[0]).startsWith("webgl") && !isArmed) { isArmed = true; setTimeout(() => context.getExtension("WEBGL_lose_context").loseContext(), 1500); } return context; };`
**Run:** auto (browser)
**Steps:**
1. Importar la obra de 120 s y pulsar «Export video».
2. Esperar el diálogo final y listar los archivos.
**Expected:** «Export failed» con «Something went wrong and no video was saved. Try again.» y ningún archivo.

## En Windows, con archivos reales

### T15 — Exportar una obra propia y verla en un reproductor
**Covers:** Verification 4; Verify 4 del paso 4 (puntos 1 a 4); decisión «sigue al cambiar de pestaña»; Verify 2 del paso 6
**Catches:** lo que el guardado simulado y el Chrome sin tarjeta gráfica no muestran: la ventana real, el codificador por hardware, el freno de las pestañas ocultas y un reproductor ajeno al navegador.
**Preconditions:** `npm run build && npx vite preview` activo en http://localhost:4173; una obra propia de 2 minutos o más
**Run:** manual — la ventana «Guardar como», el reproductor y la tarjeta gráfica son de Windows
**Steps:**
1. Abrir http://localhost:4173 en Chrome de Windows, importar la obra y hacer doble clic en «Export video».
2. Cerrar «Guardar como» sin guardar.
3. Pulsar «Export video» una vez y guardar presionando Enter.
4. Anotar el porcentaje, cambiar a otra pestaña durante 30 segundos y volver.
5. Al terminar, abrir el video en el reproductor de Windows.
6. Comparar tres instantes del video con los mismos en la preview: cerca del comienzo, en el pasaje más denso y cerca del final. Si se conserva el video de `stress-test.mid`, repetirlo con él, sin volver a exportarlo.
**Expected:**
- Tras 1: solo se ve «Guardar como», con el nombre del MIDI y extensión `.mp4`. No hay ningún diálogo de error detrás.
- Tras 2: la app sigue igual, sin diálogo.
- Tras 3: el Enter no cancela la exportación. La barra avanza y aparece el tiempo restante.
- Tras 4: el porcentaje avanzó mientras la pestaña estaba oculta.
- Tras 5: 1920×1080, la misma duración que la obra y sin cuadros negros.
- Tras 6: las mismas notas, en el mismo lugar y con el mismo color.
**Cleanup:** conservar el video para T16.

### T16 — Cancelar y reemplazar archivos reales
**Covers:** Verify 4 del paso 4 (puntos 5 y 6); incertidumbre de `remove()` con un archivo real
**Catches:** restos en el disco o un video anterior dañado. El almacenamiento privado no tiene los permisos ni los bloqueos de una carpeta de Windows.
**Preconditions:** el video de T15, en una carpeta abierta en el Explorador
**Run:** manual — requiere el disco y un reproductor de Windows
**Steps:**
1. Exportar con el nombre nuevo `cancelado.mp4` y pulsar «Cancel» a mitad de camino.
2. Exportar con el nombre del video de T15, aceptar el reemplazo y pulsar «Cancel» a mitad de camino. Abrir el video.
3. Dejar ese video abierto en el reproductor, exportar otra vez con su nombre y esperar el final.
**Expected:**
- Tras 1: no queda `cancelado.mp4` ni ningún archivo `.crswap`.
- Tras 2: el video anterior se reproduce completo y no hay `.crswap`.
- Tras 3: o se lee «Video exported» y el archivo es el nuevo, o se lee «Export failed» y el anterior sigue intacto. En ningún caso queda un `.crswap`.
**Cleanup:** borrar los videos de prueba.

### T17 — Comprobar la disponibilidad en Edge y Firefox
**Covers:** paso 4, aviso «Use an up-to-date Chrome or Edge»
**Catches:** que la app recomiende Edge y Edge no acepte la configuración exacta del video, o que Firefox real no se comporte como lo simula T7.
**Preconditions:** el servidor de T15
**Run:** manual — usa los navegadores instalados en Windows
**Steps:**
1. Abrir http://localhost:4173 en Edge, importar una obra corta y exportarla.
2. Abrirla en Firefox, si está instalado, e importar la misma obra.
**Expected:** en Edge termina en «Video exported» y el archivo se abre. En Firefox, el botón está desactivado y se lee la explicación.
**Cleanup:** borrar el video.

## Invariants

### T18 — Comprobar que librerías y colores siguen aislados
**Covers:** convenciones de `AGENTS.md`; «Solo esta carpeta importa `mediabunny`»
**Catches:** un color fuera de los temas o una librería usada fuera de su módulo. Ni TypeScript ni Biome lo detectan.
**Preconditions:** none
**Run:** auto (command)
**Steps:**
1. `grep -rlE "from \"mediabunny\"" src`
2. `grep -rlE "from \"pixi\.js\"" src`
3. `grep -rnE "#[0-9a-fA-F]{6}|hsl\(" src --include=*.ts --include=*.tsx --include=*.css | grep -v "\.test\.ts" | cut -d: -f1 | sort -u`
**Expected:**
- 1: solo archivos de `src/export/`.
- 2: solo `src/video/piano-roll-renderer.ts`.
- 3: solo `src/styles/interface-theme.css`, `src/video/track-colors.ts` y `src/video/video-theme.ts`.

---

## Coverage map

| Acceptance criterion / risk / uncertainty | Cases |
|---|---|
| Paso 1 — cuadros, tiempo restante y nombre | T1, T4, T5 |
| Paso 2 — el dibujo funciona sin pantalla | T1, T3 |
| Paso 3 — codificar, escribir y cancelar | T1, T10, T11, T13, T14 |
| Paso 4 — `check`, `build` y recorridos | T1, T2 |
| Paso 4 — recorrido manual en Windows | T15, T16 |
| Paso 4 — botón, diálogo, atajos y aviso | T6, T7, T8, T9, T12, T17 |
| Paso 5 — recorridos en Chrome real | T1 |
| Paso 6 — obra grande | Ya medida en `docs/performance.md`; comparación visual en T15 |
| Verification 1 — `check` | T1 |
| Verification 2 — `build` con el Worker | T2 |
| Verification 3 — recorridos | T1 |
| Verification 4 — versión compilada y reproductor común | T3, T15 |
| Verification 5 — medición anotada | Ya hecha en `docs/performance.md` |
| Decisión: no queda nada al cancelar o fallar | T1, T10, T11, T13, T14, T16 |
| Decisión: la exportación sigue al cambiar de pestaña | T15 |
| Privacidad: nada sale del equipo | T3 |
| Risk: PixiJS dentro de un Worker | T1, T3, T15 |
| Risk: H.264 en el Chrome de Linux | T1 |
| Risk: los colores se desvían al convertirlos | T1, T15 |
| Risk: 100 pistas tardan mucho | Ya medido en `docs/performance.md` |
| Risk: código escrito sin ejecutarlo | T1, T3 |
| Uncertainty: `remove()` no figura en los tipos | T1, T10, T16 |

## Already covered by the existing suite

- Redondeo de cuadros y textos del tiempo restante — `src/export/video-export-schedule.test.ts`
- Nombre sugerido — `src/export/create-video-file-name.test.ts`
- Video de 1920×1080, duración aproximada e imagen igual a la preview — `e2e/export-video.spec.ts`
- Cancelar con avance, sin dejar archivo o conservando el anterior — `e2e/export-video.spec.ts`
- Escape, flecha derecha y soltar un archivo durante la exportación; confirmación al salir — `e2e/export-video.spec.ts`
- Worker que no carga — `e2e/export-video.spec.ts`
- Navegador sin `VideoEncoder` — `e2e/export-unavailable.spec.ts`
