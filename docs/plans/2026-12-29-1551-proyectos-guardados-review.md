# Pre-merge review: proyectos guardados

**Branch:** `feat/saved-projects` → **base:** `origin/main` · 8 commits, 42 files, ~4 980 lines (2 940 del plan y sus pruebas)
**Plan:** `docs/plans/2026-12-29-1551-proyectos-guardados.md` · **Tests file:** `docs/plans/2026-12-29-1551-proyectos-guardados-tests.md`
**Date:** 2026-12-30 · **Reviewed by:** Claude Code, Opus 5.6

## Verdict

Lista para integrar en cuanto a código: no hay bloqueantes, y todo lo automático pasa. El defecto que podía perder el MIDI ya está corregido (ver «Fixes applied»). El usuario completó las comprobaciones manuales en Windows (T21 y T22) el 2026-12-30.

Las tablas y los hallazgos siguientes describen la rama antes de la corrección.

## Checks

| Check | Result | Evidence |
|---|---|---|
| Tipos, linter y pruebas unitarias (Verification 1; Verify de los pasos 1 a 6) | pass | `npm run check` → 106 archivos sin correcciones, 108 pruebas |
| Build | pass | `npm run build` → `built in 891ms` |
| Recorridos de Playwright (Verification 2; Verify de los pasos 4 a 6) | pass | `npm run test:e2e` → `52 passed (1.1m)`, sin ventana visible |
| Merges cleanly into `origin/main` | yes | `git merge-tree` sin conflictos; `main` no tiene commits nuevos |
| Secretos, binarios, MIDI y lockfile | pass | ninguno en el rango; el lockfile solo suma `dexie` |
| Paso 2 Verify 1 — Dexie instalado | pass | T2 |
| Paso 4 Verify 3 — un proyecto se guarda solo | pass | las mismas filas, leídas por `e2e/project-autosave.spec.ts` |
| Paso 5 Verify 3 — cerrar Chrome y retomar | pass | confirmado por el usuario el 2026-12-30 (T22); recargar, renombrar, eliminar y dos pestañas pasan en la suite |
| Paso 6 Verify 3 — espacio agotado de verdad | pass | T20, con una cuota real de 0,1 MB |
| Paso 6 Verify 4 — sin avisos cuando todo va bien | pass | T3: diez recargas sin pregunta del navegador |
| Verification 3 — recargar justo después de un cambio | pass | T3: 10 de 10 |
| Verification 4 — fluidez con 100 pistas | pass | confirmado por el usuario el 2026-12-30 (T21) |
| Verification 5 — Edge | pass | confirmado por el usuario el 2026-12-30 (T22) |

### Test cases

Capturas en `.verify/evidence/review/saved-projects/` (carpeta local, ignorada por git). Se leyó cada prueba de T4 a T18: todas hacen los pasos de su caso y comprueban su resultado esperado.

| Case | Result | Evidence / reason |
|---|---|---|
| T1 — Suite completa | pass | 108 pruebas y 52 recorridos |
| T2 — Clon limpio | pass | `npm ci` y `npm run build`, código 0; `dexie@4.4.7` |
| T3 — Recargar tras un cambio, compilada | pass | 10 de 10; solo peticiones `GET` a `localhost:4174` |
| T4 a T18 | pass | en la suite (T8 unitaria, las demás de navegador) |
| T19 — Librerías y restos | pass | solo los archivos esperados |
| T20 — Espacio agotado de verdad | pass | automatizado con `Storage.overrideQuotaForOrigin`: «There is no space left…», y «Try again» guarda. No se probó con la casilla de DevTools |
| T21 — 100 pistas | pass | confirmado por el usuario el 2026-12-30; no se anotaron las cifras |
| T22 — Cerrar el navegador, en Chrome y Edge | pass | confirmado por el usuario el 2026-12-30 |

### Exploration

| Probe | Result |
|---|---|
| Soltar un MIDI con «Delete this project?» abierto | nada: se importa, no se elimina nada y la app responde |
| Renombrar y pulsar «Delete» con el mismo clic | finding: nombre anterior en el diálogo |
| Pulsar «Open» en otro proyecto mientras uno ocupado espera | finding: el segundo clic se ignora |
| Borrar los datos del navegador con un proyecto abierto, y cambiar algo | finding: proyecto sin MIDI |
| Nombre de 200 letras a 900×600, en la lista y el diálogo | nada |
| Pausas de casi 1 s, con guardado, a mitad de un arrastre de opacidad | nada: se conserva el valor final |
| Cambiar, salir y reabrir 8 veces seguidas | nada |
| Otra pestaña reordena la lista mientras se escribe un nombre | nada: se conservan el foco y el texto |
| Cancelar una eliminación con el teclado | finding: se pierde el foco |

## Plan against implementation

| Step | Commits | Status | Notes |
|---|---|---|---|
| 1 — Preparar los ajustes | `0c74dd9` | done | |
| 2 — Guardar y leer proyectos | `d2454af` | done | |
| 3 — Decidir cuándo se guarda | `d25e0db` | done | |
| 4 — Crear un proyecto al importar | `3a9e35b` | done | |
| 5 — Mostrar la lista | `21f1fd2` | done | |
| 6 — Avisar cuando no se puede guardar | `b792810` | done | Incluye abrir la base de forma explícita, decisión anotada en el plan |

Las dos incertidumbres quedaron resueltas: `Home` lleva la opacidad a 0, y `findSaveFailure` reconoce el error real de Chrome.

## Findings

### Should fix

- [src/project-list/ProjectList.tsx:77](../../src/project-list/ProjectList.tsx#L77) — El diálogo de eliminar guarda una copia del proyecto y no se entera de que cambió de nombre. Escribir «Sonata» sobre «duet» y pulsar «Delete» → la fila ya dice «Sonata», pero el diálogo dice «duet will be deleted forever». Es la única protección de algo definitivo, y nombra un proyecto que ya no existe. Bastaría guardar el `id` y buscar el proyecto en la lista. Viene del plan, paso 5.
- [src/app/open-project.ts:109](../../src/app/open-project.ts#L109) — Después del primer guardado, la app da por hecho que el MIDI sigue en el navegador. Si se borran los datos del sitio con un proyecto abierto y luego se cambia una pista, se guarda la fila sin su MIDI: no aparece ningún aviso y, al salir, el proyecto ya no se puede abrir. Es poco frecuente, pero el trabajo se pierde en silencio mientras el MIDI aún estaba en memoria. Bastaría conservar el `Blob` y volver a escribirlo, en la misma transacción, si falta. Viene del plan, paso 4.

### Consider

- [src/app/use-open-project.ts:35](../../src/app/use-open-project.ts#L35) — Mientras se espera medio segundo por un proyecto ocupado, se ignora cualquier otro «Open». Pulsar «Open busy» y enseguida «Open free» → «free» no se abre, y aparece «This project is open in another tab.», que parece hablar de «free». Nombrar el proyecto en el mensaje, como ya se hace al renombrar y eliminar, quitaría la confusión. Exige dos pestañas y dos clics en menos de medio segundo.
- [src/shared/ConfirmationDialog.tsx:24](../../src/shared/ConfirmationDialog.tsx#L24) — Al cancelar, el foco vuelve al inicio de la página y no al botón que abrió el diálogo, porque Radix solo lo devuelve a un `AlertDialog.Trigger`. Quien usa el teclado debe recorrer de nuevo toda la lista. Con pocos proyectos molesta poco.

### Nits

- [src/project-storage/project-database.ts:3](../../src/project-storage/project-database.ts#L3) — «Only the other files of this folder use it» no es exacto: `ProjectList.tsx` y `ProjectRow.tsx` importan el tipo `StoredProject`.

## Problems in the plan and the tests file

- «Not covered here» descarta soltar un MIDI con «Delete this project?» abierto por ser «el mismo camino de T5». No lo es: allí se desmonta un diálogo abierto. Se probó y funciona, pero ninguna prueba lo protege.
- T20 figura como manual, y se puede automatizar con `Storage.overrideQuotaForOrigin`.
- «How to verify» propone «Clear site data» para limpiar. Con un proyecto abierto, eso provoca el segundo hallazgo.

## Fixes applied

- **Proyecto guardado sin su MIDI** (Should fix, `open-project.ts`): el proyecto abierto conserva su MIDI en memoria. Después de cada guardado, comprueba si el navegador aún lo tiene y, si falta, vuelve a guardar todo. Si se borran los datos y no se cambia nada después, el proyecto no se guarda de nuevo.
  - **Test:** «saves the whole project again when the browser's data was cleared», en `e2e/saved-projects.spec.ts`, con un proyecto recién importado y con uno reabierto. Falló antes del cambio y pasa después.
  - **Por qué se comprueba después de guardar:** la primera versión lo hacía dentro de la escritura, y al recargar de inmediato conservó menos cambios (64 de 80, frente a 72 de 80 sin la corrección). Con la versión final no hay diferencia: 110 de 120, frente a 109 de 120.
  - **Re-run:** `npm run check` (108 pruebas), `npm run build`, los 53 recorridos y T20 pasan.

**Sobre T3:** diez recargas no bastan para medir ese riesgo. Con varias ventanas a la vez, cerca del 10 % de los cambios se pierde si se recarga al instante, también antes de la corrección. Es el riesgo que el plan ya aceptaba.

**Sin cambios, por decisión del usuario (2026-12-30):** el nombre anterior en el diálogo de eliminar se acepta como está. No se pidió corregir los demás hallazgos ni las notas sobre el plan y sus pruebas.

## Pull request

```
feat: save projects in the browser and reopen them from a list
```

```markdown
Every imported MIDI file is now a project that saves itself in the browser. The app opens on a list where projects can be opened, renamed and deleted, so work survives closing the browser.

- **What is saved:** the original MIDI file and the settings, never the parsed work. Opening a project reads the MIDI again and fills in any setting an older version didn't have, so saved settings must stay compatible (new rule in `AGENTS.md`). The playback position and the undo history are not saved.
- **When:** half a second after the last change, and at once when going back to the list or hiding the tab. A change made just before a reload can still be lost.
- **One tab per project:** a project open in another tab can't be opened, renamed or deleted. This uses Web Locks, so a crash never leaves it locked.
- **When saving fails:** a notice explains why and offers **Try again**. Work can go on, and leaving with unsaved changes asks first.
- **Importing no longer asks to replace the work:** it always creates another project. Exported videos take the project's name.
- **New dependency:** `dexie` 4.4.7, imported only in `src/project-storage/`.

It also updates the roadmap: track settings and saved projects are done, and later steps include what was decided here.

## How it was tested

- `npm run check` (108 unit tests), `npm run build` and `npm run test:e2e` (53 journeys) pass.
- Chrome's real out-of-space error shows the right notice, and trying again saves the project.
- Reloading right after a change, with several windows at once, kept 110 of 120 changes.
- Before the last fix, a clean clone installed and built, and its compiled version made no outside requests.
- Checked by hand on Windows: smoothness and opening time with 100 tracks, and closing the browser and resuming the work in Chrome and Edge.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```
