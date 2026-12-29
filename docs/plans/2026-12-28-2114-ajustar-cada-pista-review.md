# Pre-merge review: ajustar cada pista y deshacer cualquier cambio

**Branch:** `feat/track-settings` → **base:** `origin/main` · 13 commits, 42 files, ~4 230 lines (~2 660 del plan y sus pruebas)
**Plan:** `docs/plans/2026-12-28-2114-ajustar-cada-pista.md` · **Tests file:** `docs/plans/2026-12-28-2114-ajustar-cada-pista-tests.md`
**Date:** 2026-12-29 · **Reviewed by:** Claude Code, Opus 5.6

## Verdict

Lista para integrar. No hubo bloqueantes. Los tres defectos del panel y el comentario desactualizado ya están corregidos (ver «Fixes applied»). El usuario completó las comprobaciones manuales en Windows (T22 a T24) el 2026-12-29, sin problemas.

Las tablas y los hallazgos siguientes describen la rama antes de las correcciones.

## Checks

| Check | Result | Evidence |
|---|---|---|
| Tipos, linter y pruebas unitarias (Verification 1; Verify de los pasos 1 a 8) | pass | `npm run check` → 84 archivos sin correcciones, 87 pruebas |
| Build con el Worker (Verification 2; paso 3) | pass | `npm run build` → `video-export-worker-BdYHl0SE.js` |
| Recorridos de Playwright (Verification 3; pasos 1, 3 a 8) | pass | `npm run test:e2e -- --headed` → `28 passed` |
| Versiones instaladas (paso 2) | pass | `npm ls` → `zustand@5.1.1`, `zundo@2.3.0`, sin avisos |
| Merges cleanly into `origin/main` | yes | `git merge-tree` sin conflictos; `main` no tiene commits nuevos |
| Secretos, binarios, MIDI y lockfile | pass | ninguno en el rango; el lockfile solo suma `zustand` y `zundo` |
| Paso 5 Verify 3 — panel con 100 pistas | pass | T6 |
| Paso 6 Verify 3 — selector de color real | pass | confirmado por el usuario (T22) |
| Verification 4 — fluidez con 100 pistas | pass | medido por el usuario: 165,0 fps, 100,0 % a tiempo, 12 255 cuadros (T23) |
| Verification 5 — versión compilada y reproductor común | pass | T3, y el reproductor de Windows confirmado por el usuario (T24) |

### Test cases

Capturas de T4 a T20 en `.verify/evidence/review/track-settings/` (carpeta local, ignorada por git).

| Case | Result | Evidence / reason |
|---|---|---|
| T1 — Suite completa | pass | 87 pruebas y 28 recorridos |
| T2 — Clon limpio | pass | `npm ci` y `npm run build`, código 0, sobre `8e41dcf` |
| T3 — Versión compilada | pass | video `[253, 0, 0]` y `[10, 14, 17]`; 19 peticiones, todas `GET` locales; sin errores de consola |
| T4 — Todas las pistas ocultas | pass | 2 s; ambos tonos `[10, 14, 17]` |
| T5 — Una nota a través de otra | pass | video `[126, 0, 123]`; en 0 % se ve la de atrás |
| T6 — Una pista entre 100 | pass | la página no se desplaza; 1 «Hide» y 99 «Show» |
| T7 — Nombres de 200 letras a 900×600 | pass | preview de 532 px de ancho |
| T8 — Nombre con salto de línea | **fail** | «Undo» se activa sin haber escrito nada |
| T9 — Renombrar y pulsar la fila de abajo | **fail** | los chelos siguen visibles. El mismo clic sin renombrar funciona |
| T10 — Espacio a mitad de un arrastre | **fail** | 3 de 3: «Undo» vuelve a 76 y sigue activo. Sin Espacio, vuelve a 100 |
| T11 — Deshacer a mitad de un arrastre | pass | |
| T12 — Mantener una flecha | pass | |
| T13 — Evento `change` del color | pass | |
| T14 — «Undo» con un nombre a medias | pass | |
| T15 — Botón pulsado que se desactiva | pass | |
| T16 — Opacidad entre cuadros | pass | |
| T17 — Cursor en el buscador | pass | |
| T18 — Otra cantidad de pistas | pass | sin errores en la página |
| T19 — Archivo inválido | pass | |
| T20 — Soltar sobre la confirmación | pass | |
| T21 — Librerías, colores y cambios en su lugar | pass | solo los archivos esperados |
| T22 — Selector de color de Windows | pass | confirmado por el usuario |
| T23 — Fluidez con 100 pistas | pass | confirmado por el usuario: 165,0 fps, 100,0 % a tiempo, 12 255 cuadros |
| T24 — Obra propia en un reproductor | pass | confirmado por el usuario |

## Plan against implementation

El código coincide con el del plan, salvo el formato que aplica Biome.

| Step | Commits | Status | Notes |
|---|---|---|---|
| 1 — Ajustes y valores iniciales | `168aeca` | done | con el defecto de T8, que viene del plan |
| 2 — Historial | `69ad38a` | done | |
| 3 — Dibujar y exportar con los ajustes | `bb85d86` | done | |
| 4 — Teclas del control enfocado | `db8f099` | done | |
| 5 — Panel | `9cfb1dd` | done | con los defectos de T9 y T10, que vienen del plan |
| 6 — Deshacer y rehacer en pantalla | `59708f5` | done | |
| 7 — Confirmar antes de reemplazar | `c9d006d` | done | |
| 8 — El video respeta los ajustes | `2dbf70f` | done | el rojo puro se desvía 2 niveles al codificar (T3); el límite de 20 sobra |

Fuera de los pasos:
- `d682c74` hace que una prueba de exportación espere la importación antes de usar atajos. Es correcto, pero el plan no lo menciona.
- `780d995` y `57ab3f5` actualizan el roadmap. No tocan código; el segundo agrega el paso 26, ajeno a esta función.

## Findings

### Should fix

- [src/track-panel/TrackRow.tsx:75](../../src/track-panel/TrackRow.tsx#L75) — Confirmar un nombre al salir del campo mueve la lista entre presionar y soltar el ratón, y el clic se pierde. Escribir «First violins» y pulsar «Hide Cellos» cambia el nombre, pero no oculta los chelos. También pasa con la búsqueda activa: si el nombre nuevo ya no coincide, la fila desaparece y su propio botón no responde. Viene del plan, paso 5.
- [src/track-panel/TrackOpacitySlider.tsx:28](../../src/track-panel/TrackOpacitySlider.tsx#L28) — Soltar cualquier tecla cierra también el gesto del ratón. Arrastrar de 100 a 76, pulsar Espacio para reproducir y seguir hasta 56 deja dos pasos: «Undo» vuelve a 76. Incumple la decisión «Un arrastre completo es un solo paso de deshacer». Viene del plan, paso 5.
- [src/project-settings/create-default-project-settings.ts:22](../../src/project-settings/create-default-project-settings.ts#L22) — El nombre inicial conserva los saltos de línea del MIDI, pero el campo de texto los quita. Con «Violins\nI», entrar y salir del campo sin escribir registra un cambio, muestra «Originally Violins I» y hace que importar otro archivo pida confirmar sin motivo. Viene del plan, paso 1.

### Nits

- [e2e/export-video.spec.ts:180](../../e2e/export-video.spec.ts#L180) — El comentario dice «Measured: 1.3 and 3.2», medido antes de que el panel achicara la preview. Ahora da 0,81 y 2,79. El límite de 2 sigue sirviendo.

## Problems in the plan and the tests file

- Plan, paso 5: los recorridos de su Verify solo confirman nombres con Enter y arrastran sin tocar el teclado, así que no podían detectar T9 ni T10.
- Archivo de pruebas, T9: no cubre la fila que sale de la búsqueda al renombrarla. Una corrección que solo reserve espacio para «Originally …» pasaría el caso y dejaría ese clic perdido.

## Fixes applied

| Finding | Fix |
|---|---|
| Clic perdido al confirmar un nombre (T9) | `useValueHeldWhilePressing`: la lista conserva sus filas y su altura hasta que el clic llega a su botón |
| Arrastre partido en dos pasos (T10) | `TrackOpacitySlider` no cierra el gesto al soltar una tecla mientras dura el arrastre |
| Cambio que nadie hizo (T8) | el nombre inicial cambia los saltos de línea por espacios |
| Comentario con medidas antiguas | actualizado a 0,8 y 2,8 |
| Plan y archivo de pruebas | tres decisiones con fecha en el plan; T9 cubre también la fila que sale de la búsqueda |

Se agregaron una prueba unitaria y dos recorridos. Los tres fallaban antes de las correcciones.

**Repetido después:**
- `npm run check` → 88 pruebas, sin avisos. `npm run build` → código 0.
- Recorridos de Playwright → `23 passed` en Chromium y `7 passed` en Chrome.
- T6 a T20 → `19 passed` (15 casos y 4 sondas), incluidos T8, T9 y T10.

**No se repitió:** T2 a T5 y los manuales T22 a T24. La fluidez de T23 se midió antes de las correcciones, que solo agregan un redibujado de la lista al presionar y otro al soltar el ratón.

## Pull request

**Title**

```text
feat: change the look of each track, with undo and redo
```

**Description**

```markdown
Adds a side panel to change the color, opacity and visible name of each track, or hide it. Every change shows at once in the preview, is part of the exported video, and can be undone.

- **Settings apart from the work:** the imported work never changes, so the original names are kept. The preview and the export worker draw from the same settings, which only change through `ProjectSettingsEditor`.
- **One gesture, one undo step:** a whole drag, or a held key, is undone at once. Undo and Redo have buttons and shortcuts (Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y; Cmd on a Mac).
- **Made for 100 tracks:** search by visible or original name, **Only** and **Show all**. **Only** really hides the other tracks, also in the video.
- **Keyboard:** text fields keep their own keys, and the arrows change the opacity while its slider has the focus. Space still plays the work from there.
- **Importing over changes asks first.** Settings are not saved between sessions yet, so reloading the page loses them.
- **New dependencies:** `zustand` 5.1.1 and `zundo` 2.3.0, imported only in `src/project-settings/`.

It also updates the roadmap: the video export is done, and video backgrounds are a new step.

## How it was tested

- `npm run check` (88 unit tests), `npm run build` and `npm run test:e2e` (30 journeys) pass. One journey compares the colors, opacity and hidden track of the exported video with the preview.
- 15 more browser cases pass on the final code, including a 100-track file, 200-letter names, undoing in the middle of a drag, and invalid or dropped files over unsaved changes.
- Before the last fixes in the panel, a clean clone installed and built, its compiled version exported with the settings and without any outside request, and overlapping transparent notes and a video with every track hidden came out right.
- Checked by hand on Windows, also before those fixes: Chrome's real color picker is undone in one step, 100 tracks play at 165 fps with 100% of frames on time, and an exported work matches the preview in a Windows player.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```
