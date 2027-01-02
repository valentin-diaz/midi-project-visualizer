# Pre-merge review: seguir en el proyecto al recargar

**Branch:** `feat/reopen-project-on-reload` → **base:** `origin/main` · 3 commits, 7 files, ~770 líneas (442 del plan y sus pruebas)
**Plan:** `docs/plans/2027-01-02-1552-seguir-en-el-proyecto-al-recargar.md` · **Tests file:** `docs/plans/2027-01-02-1552-seguir-en-el-proyecto-al-recargar-tests.md`
**Date:** 2027-01-02 · **Reviewed by:** Claude Code, Opus 5.6

## Verdict

Lista para integrar: el código hace lo que pide el plan, todas las comprobaciones automáticas pasan y no hay hallazgos. Falta la comprobación a mano (T14), que incluye duplicar una pestaña de verdad.

## Checks

| Check | Result | Evidence |
|---|---|---|
| Tipos, linter y pruebas unitarias (Verify 1; Verification 1) | pass | `npm run check` → 130 archivos sin correcciones, 183 pruebas |
| Build (Verification 2) | pass | `npm run build` → termina sin errores; solo el aviso de Vite por un archivo de más de 500 kB |
| Recorridos de Playwright (Verify 2; Verification 3) | pass | `npm run test:e2e`, por proyecto: 99 en Chromium y 10 en Chrome, 109 de 109 |
| Recargar justo después de un cambio (Verify 3) | pass | T12: volvió 20 de 20 veces, sin avisos ni errores en la consola |
| Seguir en el proyecto, a mano (Verify 4) | not run | manual: ver T14 |
| Merges cleanly into `origin/main` | yes | `git merge-tree` sin conflictos; `main` no tiene commits nuevos |
| Secretos, binarios, MIDI y lockfile | pass | ninguno en el rango |

### Test cases

Se leyeron las pruebas de T1 a T11: hacen los pasos de su caso y comprueban su resultado esperado.

| Case | Result | Evidence / reason |
|---|---|---|
| T1 a T11 | pass | en `e2e/saved-projects.spec.ts`, dentro de la suite |
| T12 — Recargar muchas veces justo después de un cambio | pass | «duet»: volvió 10/10 y conservó el último cambio 10/10. `stress-test.mid` con la CPU 6 veces más lenta: volvió 10/10 y conservó el último cambio 1/10 |
| T13 — Suite completa y build | pass | ver Checks |
| T14 — A mano | manual | requiere el menú del navegador y un juicio visual |

Perder el último cambio al recargar al instante no es un defecto de esta rama. Es el riesgo que existe desde el paso 4, y el plan midió lo mismo sin la función (0 de 40 con la CPU lenta).

### Exploration

En Chrome real, con perfiles temporales.

| Probe | Result |
|---|---|
| Recargar en cuanto aparece una importación, sin esperar «Saved»: 8 veces con «duet» y 8 con `stress-test.mid` | nothing found: volvió siempre |
| Varias recargas seguidas, separadas por 0 a 250 ms | nothing found |
| Ir a otra página y volver con Atrás | nothing found: vuelve el proyecto |
| Lo mismo, pero eliminando el proyecto desde otra pestaña entre medio | aparece la lista con «It was not deleted», como acepta el plan |
| Recargar cuando la base de datos ya no se puede abrir | nothing found: avisa, y todavía se puede importar |
| Soltar un archivo mientras se reabre | nothing found: se ignora, y no queda otro proyecto |
| Recargar mientras **Open** carga un proyecto | nothing found: queda la lista, que era lo que había en pantalla |
| Recargar con «Leave without saving?» abierta | nothing found: el navegador pregunta, y vuelve el proyecto de la pantalla |
| Editar, deshacer, reproducir, salir y abrir después de reabrir, con `?stats` | nothing found |
| La versión compilada, sin `StrictMode`, con la lectura retenida | nothing found: zona central vacía, y después el proyecto |

## Plan against implementation

| Step | Commits | Status | Notes |
|---|---|---|---|
| 1 — Volver al proyecto abierto al recargar | `6554798` | done | Respeta el contrato, las decisiones y el alcance. La línea del roadmap está. La incertidumbre sobre los 500 ms de la reserva se resolvió bien: no apareció el aviso en ninguna recarga |

## Not run

- **T14 / Verify 4:** los cinco pasos del Verify 4 del plan, en el navegador del usuario.

## Pull request

```text
feat: stay in the open project after reloading
```

```markdown
Reloading the page now goes back to the project that was open, instead of the project list. Before, the user had to find it in the list and open it again.

- **Each tab remembers the project on its screen**, in `sessionStorage`. Going back to **Projects** forgets it, and a new tab starts in the list. The address doesn't change.
- **The project is opened the same way as with Open**, so it comes back with its saved settings, at 0:00 and with nothing to undo.
- **If it can't be opened, the list appears with the usual message**, for example when a duplicated tab finds the project open in the original one. Reloading again shows the list without the message.
- **The center of the page stays empty while the project opens**, so the list doesn't flash.
- If the browser blocks `sessionStorage`, the app works as before.

A change made right before reloading can still be lost if the browser has no time to save it. This already happened, but it is easier to notice now that the project comes back.

## How it was tested

- `npm run check`: types, linter and 183 unit tests pass.
- `npm run test:e2e`: 109 browser journeys pass, 10 of them new.
- Reloading 20 times right after a change, half of them with a large file and a processor 6 times slower: the project always came back. The last change was kept 10 of 10 times with the small file, and 1 of 10 with the large one.
- The built site also goes back to the project after a reload.
- Pending: duplicating a tab from the browser's menu, and checking by eye that the empty moment feels natural.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```
