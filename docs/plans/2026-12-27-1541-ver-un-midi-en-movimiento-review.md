# Pre-merge review: ver un MIDI en movimiento

**Branch:** `feat/midi-preview` → **base:** `origin/main` · 13 commits, 59 files, ~11 170 lines (5 745 de `package-lock.json` y ~3 270 del plan y sus pruebas)
**Plan:** `docs/plans/2026-12-27-1541-ver-un-midi-en-movimiento.md` · **Tests file:** `docs/plans/2026-12-27-1541-ver-un-midi-en-movimiento-tests.md`
**Date:** 2026-12-27 · **Reviewed by:** Claude Code, Opus 5.6

## Verdict

Integrada en `main` el 2026-12-27 (pull request #1) y publicada. No hubo bloqueantes y el código hace lo que pide el plan. El defecto principal que encontró la revisión, ciertos MIDI cortados con duración «NaN:NaN», ya está corregido (ver «Fixes applied»).

## Checks

| Check | Result | Evidence |
|---|---|---|
| Tipos, linter y pruebas unitarias | pass | `npm run check` → 47 archivos sin correcciones, 51 pruebas, código 0 |
| Recorridos de Playwright | pass | `npm run test:e2e` → `11 passed`, dos veces |
| Build | pass | `npm run build` → código 0 |
| Merges cleanly into `origin/main` | yes | `git merge-tree` sin conflictos; `main` no tiene commits nuevos |
| Secretos, binarios y archivos MIDI en el rango | pass | ninguno |
| Pasos 1 a 8, Verify con comandos | pass | cubiertos por `check`, `build`, `test:e2e` y la generación de `stress-test.mid`, que git ignora |
| Pasos 1, 3, 6, 7 y 8, Verify en navegador | pass | recorridos y casos T3, T4, T14 y T17 |
| Paso 9 Verify 2 — simulación del deploy | pass | `wrangler deploy --dry-run` → lee 15 archivos, código 0 |
| Verification 3 — colores en un solo lugar | pass | solo los dos temas y `track-colors.ts` |
| Verification 4 — cambiar cada tema | pass | T16 |
| Verification 6 — fluidez anotada | pass | `docs/performance.md` tiene ambas filas, con 100 %. Son mediciones del usuario; no se repitieron |
| Paso 4 Verify 3 — navegadores reales | pass, sin Firefox | confirmado por el usuario (T21) |
| Verification 5 — tempo frente al DAW | pass | confirmado por el usuario (T22) |
| Paso 9 Verify 3 y 4, Verification 7 — app publicada | pass | confirmado por el usuario (T23), después de integrar |

### Test cases

Capturas en `.verify/evidence/review/` (carpeta local, ignorada por git).

| Case | Result | Evidence / reason |
|---|---|---|
| T1 — Suite completa | pass | 51 pruebas y 11 recorridos |
| T2 — Clon limpio | pass | `npm ci`, build y simulación del deploy, código 0 |
| T3 — Versión compilada | pass | 10 peticiones, todas `GET` locales y sin cuerpo; sin errores de consola. La suavidad «a la vista» no la evaluó una persona |
| T4 — Posición, color y proporción | pass | los 4 colores exactos en ambos tamaños; `T4.png` |
| T5 — SMPTE | pass | 16:40 |
| T6 — Latin-1 | pass | |
| T7 — Duración cero | pass | |
| T8 — Nombre largo | pass | |
| T9 — Reemplazar mientras se reproduce | pass | capturas idénticas |
| T10 — Mismo instante, mismo cuadro | pass, pero no prueba nada | ver «Problems». Repetido con una obra que no se repite: pass |
| T11 — Arrastrar durante la reproducción | fail 1 vez, pass después | primer intento: 8,45 en lugar de ~10. Después, 39 repeticiones correctas, con y sin ventana y con la misma carga. Causa sin determinar |
| T12 — Espacio mantenido | pass | |
| T13 — Modificadores | pass | |
| T14 — Medidor con 100 pistas | pass | importa en 307 ms |
| T15 — Aislamiento | pass | |
| T16 — Cambiar cada tema | pass | |
| T17 — MIDI cortado | pass | |
| T18 — Archivo ilegible | pass | |
| T19 — Arrastrar algo que no es un archivo | pass | |
| T20 — No se puede dibujar | pass | |
| T21 — Navegadores reales | pass, sin Firefox | Chrome y Edge, confirmados por el usuario. No tiene Firefox instalado |
| T22 — Comparar con el DAW | pass | confirmado por el usuario |
| T23 — App publicada | pass | confirmado por el usuario; la dirección responde 200 con los mismos archivos que el build local |

## Plan against implementation

| Step | Commits | Status | Notes |
|---|---|---|---|
| 1 — Proyecto y convenciones | `4163e19` | done | |
| 2 — MIDI a segundos | `481bc9d` | done | |
| 3 — Importar | `699d9ff`, `c0a540c` | done | `c0a540c` agrega el aviso de archivo incompleto, decisión anotada en el plan, y corrige el botón |
| 4 — Aviso de navegador | `7120b2f` | done | comprobado en Chrome y Edge reales; en Firefox, solo simulado |
| 5 — Notas visibles | `bb1fbec` | done | |
| 6 — Dibujo | `002b89d` | done | la incertidumbre de `StrictMode` se resolvió bien: un solo `canvas`, sin errores |
| 7 — Reproducción | `ad0ac8f` | done | la incertidumbre de `keydown` y Espacio se resolvió bien |
| 8 — Medición | `68a6f14` | done | |
| 9 — Publicación | `3fc3dfa` | done | publicada después de integrar (T23) |

## Findings

### Should fix

- [src/midi/read-musical-work.ts:42](../../src/midi/read-musical-work.ts#L42) — El lector acepta eventos a medio leer. `midi-file` no falla al quedarse sin bytes: entrega `undefined` o `NaN`, y nadie lo filtra. Un MIDI cortado dentro de un cambio de tempo, con una nota sonando, muestra «cut-tempo.mid · 1 track · NaN:NaN», y al pulsar Play no avanza (`X1.png`). Si el corte cae dentro de un `noteOn`, se crea una nota con altura `undefined` o `NaN` que no se ve, pero cuenta: un archivo sin notas completas se importa como «1 track · 0:00» en lugar de avisar que no tiene notas. El aviso de archivo incompleto sí aparece en ambos casos. Contradice la decisión de importar «con lo que se pueda leer».

### Consider

- [src/playback/playback-clock.ts:47](../../src/playback/playback-clock.ts#L47) — Arrastrar la barra hasta el final y volver, sin soltar, detiene la reproducción. Al tocar el final, `isPlaying()` pasa a ser falso y el siguiente `seekTo` lo toma como pausa. Comprobado: al volver al 50 % queda en 0:10 con el botón «Play». Se puede defender como «llegó al final y se detuvo», pero sorprende al buscar un punto.
- [src/video/PianoRollPreview.tsx:78](../../src/video/PianoRollPreview.tsx#L78) — La preview redibuja en cada cuadro aunque esté en pausa y nada cambie: 40 llamadas de dibujo en 1 segundo de pausa, en una máquina cargada. En una pantalla de 165 Hz es trabajo constante de la tarjeta gráfica con la pestaña abierta. Evitarlo exige recordar el último instante, obra y tamaño dibujados; puede esperar.
- [src/midi/read-musical-work.ts:44](../../src/midi/read-musical-work.ts#L44) — Un bloque desconocido entre la cabecera y las pistas hace que la app rechace el archivo como «not a valid MIDI file». El estándar pide ignorar esos bloques, pero `midi-file` lanza un error. No sé con qué frecuencia aparecen en archivos de un DAW; la obra del usuario (T22) se importó bien.

- [src/midi/read-musical-work.ts:46](../../src/midi/read-musical-work.ts#L46) — Si el corte cae justo antes del largo de un evento de tempo, compás o tonalidad, `midi-file` lanza un error y el archivo se rechaza como inválido, en lugar de importarse incompleto. Es un solo byte posible por evento, y el mensaje es claro. Encontrado al corregir el «NaN:NaN».

### Nits

- [src/frame-timing/FrameTimingOverlay.tsx:16](../../src/frame-timing/FrameTimingOverlay.tsx#L16) — Con `?stats`, al importar otra obra sigue visible la medición de la anterior hasta pulsar Play. Se podría anotar en `docs/performance.md` como si fuera de la nueva.

## Problems in the plan and the tests file

- Tests file, T10: no puede detectar un salto que no redibuje. `scale.mid` repite su patrón cada 5 segundos, lo mismo que salta cada flecha, así que los cuadros de 0:00, 0:05 y 0:15 son idénticos. Necesita una obra sin repetición.
- Tests file, T17, y `is-midi-file-incomplete.test.ts`: comprueban que el corte se detecta, pero no que la obra leída tenga valores válidos. Por eso no vieron el «NaN:NaN».
- Plan, Verification 2: espera 9 recorridos y hoy son 11.

## Not run

- T21 en Firefox: el usuario no lo tiene instalado.
- Medición de fluidez: es del equipo del usuario y ningún commit posterior cambia el dibujo.

## Fixes applied

- **«NaN:NaN» en MIDI cortados** (Should fix). `src/midi/read-musical-work.ts` ignora los cambios de tempo y los inicios de nota que `midi-file` no alcanzó a leer, y conserva el tiempo transcurrido. Pruebas nuevas en `read-musical-work.test.ts`.
  - Sin el arreglo fallan 3 de las 4 pruebas nuevas; con él pasan todas. La cuarta (corte al final de una nota) protege un comportamiento que ya era correcto.
  - `npm run check` (55 pruebas), `npm run build` y los 11 recorridos: código 0.
  - T5, T6, T7 y T17: pass. El archivo de `X1` muestra 0:00 en lugar de «NaN:NaN» y se reproduce.
  - Al cortar dos MIDI de prueba en cada byte posible, ninguno produce valores inválidos.

## Pull request

Comparado con `origin/main`.

```text
feat: import a MIDI file and watch it play as a piano roll
```

```markdown
First working version of the app: import a multitrack MIDI file in the browser and watch its notes fall toward a "now" line, with play, pause and seek. Everything runs locally; the file never leaves the computer.

- **MIDI reading:** notes are timed in seconds and follow tempo changes. Tracks stay whole, and are split by channel only when a single track holds every note.
- **Incomplete files:** a file cut short is imported with whatever can be read, and a warning is shown. An invalid file shows an error and keeps the current work.
- **Preview:** each frame depends only on the work, the theme and the time, so seeking needs nothing special and a future export can request the same frames.
- **Playback:** button, seek bar and shortcuts (Space, arrows, Home). With a work open, focused buttons respond to Enter, not Space.
- **Themes:** interface colors and video styles each live in a single file.
- **Smoothness meter:** hidden behind `?stats`; the method and results are in `docs/performance.md`.

## How it was tested

- `npm run check` (55 unit tests), `npm run build` and `npm run test:e2e` (11 journeys) pass.
- A clean clone installs, builds and passes `wrangler deploy --dry-run`.
- 18 more browser and command checks pass, including the compiled build, high-density screens, SMPTE timing and a 100-track file. Dragging the seek bar during playback failed once and then passed 39 times; the cause is unknown.
- Checked by hand: no browser warning in real Chrome and Edge on Windows, and a work with tempo changes matches the DAW.
- Pending: the warning in a real Firefox (only simulated so far), and the published app, which can only be checked after merging.

## Before merging

- Merging publishes the app: Cloudflare must be connected to this repository, with a Worker named `midi-project-visualizer`, build command `npm run build` and deploy command `npx wrangler deploy`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```
