# Pre-merge review: exportar un MP4 básico

**Branch:** `feat/export-video` → **base:** `origin/main` · 8 commits, 28 files, ~2 740 lines (~1 750 del plan y sus pruebas)
**Plan:** `docs/plans/2026-12-28-1254-exportar-un-mp4-basico.md` · **Tests file:** `docs/plans/2026-12-28-1254-exportar-un-mp4-basico-tests.md`
**Date:** 2026-12-28 · **Reviewed by:** Claude Code, Opus 5.6

## Verdict

Lista para integrar. El único bloqueante, un falso «Export failed» al hacer doble clic en «Export video», ya está corregido (ver «Fixes applied»). El motor de exportación cumple el plan y resistió todos los fallos inyectados. El usuario completó las comprobaciones manuales en Windows (T15 a T17) el 2026-12-28, sin problemas.

Las tablas y los hallazgos siguientes describen la rama antes de las correcciones, salvo las comprobaciones manuales, que son posteriores.

## Checks

| Check | Result | Evidence |
|---|---|---|
| Tipos, linter y pruebas unitarias (Verification 1; Verify de los pasos 1 a 5) | pass | `npm run check` → 62 archivos sin correcciones, 68 pruebas |
| Recorridos de Playwright (Verification 3; pasos 2, 4 y 5) | pass | `npm run test:e2e` → `17 passed` |
| Build con el Worker (Verification 2; pasos 3 y 4) | pass | `vite build` → `video-export-worker-C7PCYe7c.js`; `npm run build` completo en el clon de T2 |
| Merges cleanly into `origin/main` | yes | `git merge-tree` sin conflictos; `main` no tiene commits nuevos |
| Secretos, binarios, MIDI y lockfile | pass | ninguno en el rango; el lockfile solo suma `mediabunny`, sus tipos y marcas `peer` |
| Paso 5 Verify 3 — recorridos con ventana visible | pass | `--project=chrome --headed` → `5 passed` |
| Paso 4 Verify 4 — recorrido manual en Windows | pass | confirmado por el usuario (T15, T16) |
| Paso 6 Verify 1 y Verification 5 — obra grande | pass, según el usuario | fila en `docs/performance.md`: 10:00, 814 MB, memoria de 454 a 300 MB. No se repitió. El usuario confirmó después que sigue avanzando al cambiar de ventana |
| Paso 6 Verify 2 — comparar tres instantes | pass | confirmado por el usuario (T15) |
| Verification 4 — versión compilada y reproductor común | pass | T3, y el reproductor de Windows confirmado por el usuario (T15) |

### Test cases

Capturas en `.verify/evidence/export-review/` (carpeta local, ignorada por git).

| Case | Result | Evidence / reason |
|---|---|---|
| T1 — Suite completa | pass | 68 pruebas y 17 recorridos |
| T2 — Clon limpio | pass | `npm ci` y `npm run build`, código 0, sobre `dcf400e` |
| T3 — Versión compilada | pass | 18 peticiones, todas `GET` locales y sin cuerpo; sin errores de consola |
| T4 — Final entre dos cuadros | pass | 1 pista `avc`, 121 cuadros, 60 fps, 2,0167 s |
| T5 — Duración cero | pass | 1 cuadro, sin errores |
| T6 — Nombre largo, ventana angosta | pass | botón y diálogo dentro de 900×600; `T6.png` |
| T7 — Soporte parcial | pass | en ambas variantes, botón desactivado y explicación visible |
| T8 — Arrepentirse mientras se reproduce | pass | sin diálogo, en pausa, sin errores |
| T9 — Cancelar con Espacio y reemplazar | pass | conserva los 30 000 000 bytes; luego 1200 cuadros y 20 s |
| T10 — Cancelar en 0 % | pass | se cierra en 8,5 s, sin tarjeta gráfica y con otros casos en paralelo; sin archivos |
| T11 — Cancelar en «finishing» | pass | nunca aparece «Video exported»; sin archivos |
| T12 — Doble clic | **fail** | «Export failed» a los 0,5 s, con la elección pendiente; `T12-before-fix.png`. Reproducido con la ventana real de Chrome 159 |
| T13 — Disco lleno | pass | mensaje correcto; el video anterior se conserva |
| T14 — Perder la tarjeta gráfica | pass | «Export failed», sin archivos |
| T15 — Obra propia en Windows | pass | confirmado por el usuario, incluido el avance con la pestaña oculta |
| T16 — Archivos reales | pass | confirmado por el usuario |
| T17 — Edge y Firefox | pass | confirmado por el usuario; no indicó si probó Firefox, que es opcional en el caso |
| T18 — Librerías y colores aislados | pass | solo los archivos esperados |

## Plan against implementation

| Step | Commits | Status | Notes |
|---|---|---|---|
| 1 — Cuadros, tiempo restante y nombre | `9b44b71` | done | idéntico al plan |
| 2 — Dibujo sin pantalla | `4ffcaa1` | done | PixiJS en un Worker funciona, también compilado |
| 3 — Dibujar, codificar y escribir | `e2ba0a0` | done | solo cambia el formato. `remove()` funciona en el almacenamiento privado; T16 lo confirma con un archivo real |
| 4 — Exportar desde la pantalla | `32807dd` | done | con el defecto del doble clic, que viene del plan |
| 5 — Probar en Chrome real | `c326d1f` | done | límites de imagen ajustados con mediciones y explicados en el plan |
| 6 — Medir la obra grande | `63328a7` | done | medición anotada; comparación visual confirmada en T15 |

`aaeb782` y `dcf400e` agregan el plan y su archivo de tests. No hay cambios fuera del alcance.

## Findings

### Blockers

- [src/export/use-video-export.ts:36](../../src/export/use-video-export.ts#L36) — `start` puede ejecutarse otra vez mientras «Guardar como» sigue abierto. Doble clic en «Export video» → Chrome rechaza la segunda llamada con `NotAllowedError` («File picker already active») → aparece «Export failed · Something went wrong and no video was saved» detrás de la ventana. Si el usuario guarda, la exportación sigue bien; si cierra la ventana, se queda con un error falso. No se pierden datos: es bloqueante porque hace fallar T12. Viene del plan, paso 4.

### Consider

- [e2e/export-video.spec.ts:217](../../e2e/export-video.spec.ts#L217) — el único fallo que cubre la suite es el del Worker que no carga. El mensaje de disco lleno depende de que Mediabunny entregue el error original con su nombre `QuotaExceededError`: si una actualización lo envuelve, el usuario leerá el mensaje genérico y ninguna prueba avisará. T13 ya funciona y podría pasar a la suite, a cambio de alargarla un poco. **Decisión del usuario (2026-12-28):** se deja como límite aceptado.

## Problems in the plan and the tests file

- Plan, paso 4: cierra las «puertas laterales» del diálogo, pero no la espera de «Guardar como», cuando todavía no hay diálogo que tape la app. De ahí sale el bloqueante.
- Plan, paso 6, y `docs/performance.md`: piden comprobar el avance con la pestaña oculta, pero la tabla no tiene dónde anotarlo. La decisión «sigue al cambiar de pestaña» no tenía evidencia escrita hasta que se hizo T15.

## Not run

- Medición de `stress-test.mid`: no se repitió; es del usuario.

## Fixes applied

2026-12-28, a pedido del usuario:

- **Bloqueante, doble clic.** `start` en `src/export/use-video-export.ts` ignora las llamadas hasta que termina la anterior. `e2e/export-video.spec.ts` gana el recorrido «ignores a second click while the file is being chosen», que falla sin el arreglo.
- **Plan, paso 4.** Explica la espera de «Guardar como» y refleja el código nuevo.
- **Plan, paso 6, y `docs/performance.md`.** La tabla tiene la columna «Avanza en segundo plano». La fila anota lo que confirmó el usuario: sí, al cambiar de ventana. Cambiar de pestaña quedó confirmado en T15.
- **Archivo de tests.** Pasa a 18 recorridos, y la nota de T12 ya no describe un fallo vigente.

| Repetido con las correcciones | Result | Evidence |
|---|---|---|
| `npm run check` | pass | 62 archivos, 68 pruebas |
| `npm run test:e2e` | pass | `18 passed` |
| Build | pass | `vite build` y `tsc`, sin errores |
| T12 — doble clic | fail antes, pass ahora | ningún diálogo a los 0,5 s; termina en «Video exported» |
| Doble clic con la ventana real de Chrome 159 | fail antes, pass ahora | sin diálogo ni errores de consola |
| T8 y T9 — arrepentirse, cancelar y volver a exportar | pass | |

## Pull request

```
feat: export the work as an MP4 video
```

```markdown
Adds an **Export video** button that turns the imported work into a silent 1080p, 60 fps MP4 (H.264), ready to publish. Everything still happens in the browser: no file leaves the computer.

- **Same drawing as the preview:** a worker asks the existing renderer for each frame at a calculated time, so a slow computer doesn't drop frames.
- **Straight to disk:** the file is chosen first and written as it is encoded, so long works don't pile up in memory.
- **All or nothing:** canceling or failing leaves no partial video, and a video about to be replaced is kept. Mediabunny closes its stream even when canceled, so it writes through an intermediate one and never closes the real file.
- **The app is blocked while exporting:** a dialog shows the progress and time left; shortcuts and dropped files are ignored, and leaving the page asks first.
- **Unsupported browsers:** the button is disabled, with an explanation, when the browser can't save to disk or encode these exact settings.
- **New dependency:** `mediabunny` 1.66.8, imported only in `src/export/`. Browser tests now also need real Chrome: `npx playwright install chrome`.

## How it was tested

- `npm run check` (68 unit tests), `npm run build` and `npm run test:e2e` (18 journeys) pass. One journey compares the exported video with the preview.
- A clean clone installs and builds, and its compiled version exports without any outside request.
- Extra browser checks pass: exact frame count, zero-length work, canceling at 0% and while finishing, full disk, lost graphics card, and a double click with Chrome's real "Save as" window. The full disk and lost graphics card checks are not part of the suite.
- Measured by hand on Windows: 10 minutes and 100 tracks export in about 6.5 minutes (814 MB) without memory growth, and the export continues after switching windows.
- Checked by hand on Windows: a real work plays in a Windows player and matches the preview, the export continues in a hidden tab, canceling or replacing real files leaves nothing behind, and Edge exports too.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```
