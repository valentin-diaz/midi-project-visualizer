# Pre-merge review: rangos de notas por pista y rango del teclado

**Branch:** `feat/note-ranges` → **base:** `origin/main` · 13 commits, 34 files, ~4 270 lines (2 679 del plan y sus pruebas)
**Plan:** `docs/plans/2027-01-01-2159-rangos-de-notas.md` · **Tests file:** `docs/plans/2027-01-01-2159-rangos-de-notas-tests.md`
**Date:** 2027-01-02 · **Reviewed by:** Claude Code, Opus 5.6

## Verdict

Lista para integrar: no hay bloqueantes, y los nueve pasos del plan (con el 6b) están hechos. La ventana «Notes…», que quedaba desactualizada si se deshacía un cambio mientras estaba abierta, ya está corregida (ver «Fixes applied»). También la fluidez al arrastrar la opacidad de un grupo de 100 pistas (T10), que ahora cumple la meta.

Las tablas y los hallazgos siguientes describen la rama antes de la corrección.

## Checks

| Check | Result | Evidence |
|---|---|---|
| Tipos, linter y pruebas unitarias (Verification 1; Verify 1 de cada paso) | pass | `npm run check` → 129 archivos sin correcciones, 182 pruebas |
| Build (Verification 2) | pass | `npm run build` → código 0; solo el aviso de Vite por un archivo de más de 500 kB |
| Recorridos de Playwright (Verification 3; Verify de los pasos 2 y 4 a 9) | pass en la segunda ejecución | Primera, con ventana: 96 de 98. Segunda, sin ventana y con `--fully-parallel`: 88 + 10 = 98 de 98 |
| Merges cleanly into `origin/main` | yes | `git merge-tree` sin conflictos; `main` no tiene commits nuevos |
| Secretos, binarios, MIDI y lockfile | pass | ninguno en el rango |
| Paso 7 Verify 3 — la fila más cargada cabe | pass | lo cubren dos pruebas de la suite, a 1280 y 900 px |
| Paso 8 Verify 3 — la barra de selección cabe | pass | lo cubre una prueba de la suite, y T9 con `stress-test.mid` |
| Verification 4 — fluidez con 100 pistas | parcial | `docs/performance.md` registra 100 % al reproducir; no registra el arrastre ni el cambio de rango |

Los dos fallos de la primera ejecución fueron «stops at the end and starts over» (`e2e/playback.spec.ts:79`) y «opens a work that doesn't fit, and leaves no trace of a canceled import» (`e2e/saved-projects.spec.ts:474`). Repetidos solos pasaron 4 de 4 y 3 de 3. La rama no cambia esas pruebas ni la reproducción, pero la causa no se encontró: parecen inestables.

### Test cases

Se leyeron las pruebas de T2 a T8: hacen los pasos de su caso y comprueban su resultado esperado. Capturas en `.verify/evidence/review/note-ranges/` (carpeta local, ignorada por git).

| Case | Result | Evidence / reason |
|---|---|---|
| T1 — Suite completa y build | pass en la segunda ejecución | ver Checks |
| T2, T5 a T8 | pass | de navegador, en la suite |
| T3, T4 | pass | unitarias, en la suite |
| T9 — Ventana de 900×600 | pass | `T9.png`: una línea, sin desplazamiento, y se lee «128816 no…» |
| T10 — Fluidez con 100 pistas | manual | paso 1 registrado en `docs/performance.md`; falta confirmar los pasos 2 a 4 |

### Exploration

| Probe | Result |
|---|---|
| Ctrl+Z con «Notes…» abierta, y después «Apply» | finding: la ventana muestra un límite que ya no existe |
| Ctrl+Z después de confirmar con Enter en «Notes…» | finding: deshace el último cambio del proyecto |
| Arrastrar la opacidad de un grupo de 100 pistas, en `main` y en la rama | finding: menos cuadros a tiempo |
| Keyswitch que dura toda la obra, 240 000 notas | finding: más trabajo por cuadro |
| Clic en un campo moviendo el ratón de 1 a 8 px | nada: lo escrito reemplaza la nota |
| Escribir una nota y abrir «Notes…» con ese clic | nada: la ventana trae la nota nueva |
| Clic en el campo de otra pista con «Notes…» abierta | nada: se cierra y el campo recibe lo escrito |
| Escribir una nota y pulsar «88 keys», todavía desactivado | nada: vuelve a las 88 teclas |
| Ctrl+Z en el campo al que llevó Tab | nada |
| «Show all notes» de una fila con el teclado | nada: Tab sigue en esa fila |
| Teclado de una sola nota | nada |

Sin errores de consola ni respuestas fallidas en las sondas de la aplicación.

## Plan against implementation

| Step | Commits | Status | Notes |
|---|---|---|---|
| Plan y pruebas | `cdecafb`, `1cd39d8` | done | |
| 1 — Nombres de notas | `a084f0e` | done | |
| 2 — Rangos en los ajustes | `150f682` | done | los proyectos antiguos se completan al abrir |
| 3 — Operaciones | `7a7a338` | done | |
| 4 — Dibujo desde los ajustes | `a616196` | done | |
| 5 — Dibujar dentro de los rangos | `5109536` | done | |
| 6 — Rango del teclado | `b9582c6` | done | |
| 6b — 88 teclas | `3077a1a` | done | |
| 7 — Rango de cada pista | `5677a17` | done | |
| 8 — Pistas marcadas | `088df10` | done | la incertidumbre se cumplió: Escape devuelve el foco a «Notes…» |
| 9 — Video y guardado | `9db8b57` | done | |
| Cierre | `efd4bb4` | partial | falta anotar o confirmar el arrastre con 100 pistas |

## Findings

### Should fix

- [src/track-panel/NoteRangePopover.tsx:40](../../src/track-panel/NoteRangePopover.tsx#L40) — La ventana «Notes…» guarda los límites del momento en que se abrió, pero Ctrl+Z sigue activo detrás. Con Violins en C2, abrir la ventana, pasar a «Apply» con Tab y pulsar Ctrl+Z deja la pista en C0 y la ventana en C2. «Apply» no hace nada, porque compara con el valor inicial. Además, Enter en un campo deja el foco en la página: un Ctrl+Z para corregir la nota recién escrita deshace el último cambio del proyecto. Viene del plan, paso 8.

### Consider

- [src/pages/workspace/KeyboardRangeControls.tsx:29](../../src/pages/workspace/KeyboardRangeControls.tsx#L29) — El aviso y el ajuste recorren todas las notas con cada cambio de ajustes, aunque la opacidad y el color no los afectan. Con 160 000 notas son unos 7,6 ms por cambio. Al arrastrar la opacidad de un grupo de 100 pistas, los cuadros a tiempo bajaron de 89 % en `main` a 78 % en la rama (tres rondas de cada una). Se midió sin tarjeta gráfica, así que en el equipo real puede no notarse: T10 lo decide. El plan aceptó este riesgo.
- [src/video/piano-roll-layout.ts:34](../../src/video/piano-roll-layout.ts#L34) — Las notas que nunca se ven ahora cuentan para la nota más larga, que decide cuántas se revisan por cuadro. Un keyswitch bajo A-1 sostenido toda la obra sube el cálculo de 0,2 a 2,8 ms por cuadro al final de una obra de 240 000 notas; `main` lo descartaba antes. Una nota larga dentro del piano ya tenía ese costo. Viene del plan, paso 5.

## Problems in the plan and the tests file

- Plan, Verification 4: solo arrastra la opacidad de una pista, en pausa. El caso costoso es el grupo completo durante la reproducción, que sí pide T10.

## Not run

- T10, pasos 2 a 4, y los recorridos `manual (happy path)`: son del usuario. La suite cubre los mismos recorridos, salvo la fluidez.

## Fixes applied

- **La ventana «Notes…» y Ctrl+Z** (Should fix). Mientras la ventana está abierta, Ctrl+Z, Ctrl+Mayús+Z y Ctrl+Y no cambian el proyecto. Dentro de un campo siguen deshaciendo el texto.
  - Apagar el atajo no bastaba: Chrome deshacía entonces el último campo escrito, aunque no tuviera el foco. Por eso `useUndoShortcuts` retiene esas teclas también cuando está apagado. Lo mismo vale ahora para los diálogos que ya lo apagaban.
  - **Prueba:** «doesn't undo the project while the window of the notes is open», en `e2e/note-ranges.spec.ts`. Falló antes del cambio (la pista volvía a C0) y pasa después.
  - **Repetido:** `npm run check` → 182 pruebas; recorridos → 89 en Chromium y 10 en Chrome. Una ejecución intermedia, con cuatro exportaciones a la vez, falló en «blocks the app while exporting, and asks before leaving»: «Cancel» tardó más de 5 s. Con dos a la vez pasa, y sola, 4 de 4.
- **El recuento de notas con cada cambio** (Consider, el primero). Medido por el usuario en su equipo, arrastrar la opacidad de un grupo de 100 pistas daba 82,6 % de cuadros a tiempo (101,8 fps, 1 467 cuadros), bajo la meta del 95 %. Ahora `note-ranges.ts` cuenta una sola vez cuántas notas tiene cada pista en cada altura.
  - **Resultado:** 99,5 % a tiempo (103,5 fps, 2 221 cuadros), anotado en `docs/performance.md`. En un perfil de ese arrastre, recorrer las notas bajó de unos 7,4 ms por movimiento a menos de 0,1 ms.
  - **Prueba:** «counts every note of a repeated pitch, in one track or in several», que protege el resumen nuevo. La fluidez no tiene prueba automática, porque depende del equipo.
  - **Repetido:** `npm run check` → 183 pruebas; recorridos → 89 en Chromium y 10 en Chrome.
- **Las notas que nunca se ven y la más larga** (Consider, el segundo). No se corrige, por decisión del usuario: el peor caso medido es de 2,8 ms por cuadro, y una nota larga dentro del piano ya tenía ese costo en `main`.

## Pull request

Comparado con `origin/main`.

```text
feat: choose which notes are shown
```

```markdown
The user can now leave the keyswitches of a track out of the video, and choose which part of the keyboard fills its width. Keyswitches are notes that change how an instrument plays and don't sound, but they were drawn as music.

- **Each track has a range of notes**, written with note names such as `G2`. The notes outside are not drawn, and the row says how many were left out. **Notes…** gives the same range to all the selected tracks.
- **The keyboard has a range too.** The app warns about the real notes outside it, **Fit to notes** chooses the octaves that hold them all, and **88 keys** goes back to the piano. Hidden tracks and keyswitches don't count.
- **Middle C is C3**, as in Cubase, Logic and Kontakt.
- **Ranges are applied while drawing each frame**, so changing one doesn't sort the notes again. The preview and the export now receive the whole settings, so both apply the same ranges.
- **While an open window turns the undo shortcuts off, their keys do nothing.** Left to Chrome, they would undo the last field written, even without the focus.
- Projects saved by earlier versions open as before, with the 88 keys and no limits.

## How it was tested

- `npm run check`: types, linter and 183 unit tests pass.
- `npm run test:e2e`: 99 browser journeys pass, including exporting and reopening a project with ranges. In earlier runs, three journeys that this branch doesn't change failed once each, and passed when repeated.
- Smoothness with 100 tracks: 100% of the frames on time during playback, and 99.5% while dragging the opacity of a group with all of them.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```
