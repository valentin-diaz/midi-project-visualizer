# Al recargar la página, se sigue en el proyecto abierto

## Context

**Cómo funciona hoy.** La app no tiene rutas: una sola dirección muestra la lista o un proyecto.

1. `src/open-project/use-open-project.ts` guarda el proyecto abierto en un estado de React, que parte en `null`.
2. `src/app/App.tsx` muestra `WorkspacePage` si hay un proyecto, y `ProjectListPage` si es `null`.
3. Todo cambio de proyecto pasa por `changeProject`: carga el siguiente, guarda el actual y llama a `showProject`. Si otro cambio está en curso, no hace nada.
4. Al abrir uno guardado, `openStoredProject` (`src/open-project/open-project.ts`) lo reserva para esta pestaña, lee su MIDI y sus ajustes, y crea un reloj en 0:00.

**Qué falta.** El estado de React se pierde al recargar, así que la app vuelve a la lista aunque el proyecto esté guardado. Fue una decisión del paso 4 del roadmap; este plan la reemplaza.

**La solución.** La pestaña recuerda el id del proyecto que muestra, y al partir lo abre por el mismo camino que el botón **Open**. La idea clave: **lo recordado es siempre lo que está en pantalla**. Se actualiza donde cambia la pantalla, no en cada botón.

El id se guarda en [`sessionStorage`](https://developer.mozilla.org/en-US/docs/Web/API/Window/sessionStorage), una memoria del navegador propia de cada pestaña: sobrevive a una recarga, una pestaña nueva parte vacía y una duplicada recibe una copia.

Source: request in the chat.

## Agreed decisions

- **Se recuerda en la pestaña, sin cambiar la dirección.** Es lo más simple, y el paso 4 ya había descartado las direcciones por proyecto. (Respuesta del usuario.)
- **Si el proyecto no se puede abrir, se muestra la lista con el mismo aviso que al pulsar Open.** Así se entiende por qué no volvió. Al recargar otra vez, queda la lista sin aviso. (Respuesta del usuario.)
- **La posición y el historial de deshacer no se conservan.** Ya se decidió en el paso 4. (Resumen aprobado por el usuario.)
- **Mientras se reabre, la zona central queda vacía.** Evita que la lista aparezca y desaparezca. (Resumen aprobado por el usuario.)
- **Si el navegador bloquea `sessionStorage`, la app funciona como hoy.** (Resumen aprobado por el usuario.)
- **Si el proyecto ya no existe, se acepta que el aviso diga «It was not deleted».** Es un caso raro, y evitarlo exige distinguir un error nuevo. (2027-01-02, test plan)

## Approach

Un módulo pequeño recuerda el id. `useOpenProject` lo actualiza cada vez que cambia el proyecto en pantalla, y lo usa una vez al partir. `App` solo necesita saber si se está reabriendo un proyecto, para no mostrar la lista. Es un solo paso: recordar sin reabrir no se puede comprobar, y reabrir sin recordar no hace nada.

## Out of scope

- Direcciones por proyecto y navegación con el botón Atrás: el usuario eligió la opción invisible.
- Conservar la posición, el historial, la selección de pistas o el desplazamiento del panel.
- Mensajes nuevos: se reutilizan los de hoy.

## Risks and open items

- **Risk:** se recarga justo después de un cambio y el guardado no alcanza a terminar → el riesgo ya existe desde el paso 4. Aquí se nota antes, porque el proyecto reaparece solo. El paso 1 lo mide recargando varias veces. En la app sin esta función, al recargar al instante, el último cambio se conservó 20 de 20 veces con «duet», 9 de 20 con `stress-test.mid`, y ninguna de 40 con la CPU 6 veces más lenta. (2027-01-02, test plan)
- **Risk:** la página nueva pide el proyecto antes de que el navegador libere el de la página anterior → `reserveProject` ya espera hasta 500 ms. Ver «Known uncertainty» del paso 1.
- **Risk:** un proyecto que nunca se guardó, por ejemplo por falta de espacio, no se puede reabrir. El aviso dice «It was not deleted», que ahí no es exacto → se acepta: el navegador ya pregunta antes de recargar si el último guardado falló.
- **Risk:** el aviso tampoco es exacto si el proyecto se eliminó. Por ejemplo, se cierra su pestaña, se elimina desde otra y se restaura la primera → se acepta: ver «Agreed decisions».
- **Risk:** un proyecto que rompiera la app al mostrarse volvería a abrirse en cada recarga → una pestaña nueva parte en la lista.

## Files

| File | New / Modified | Step | What changes |
|---|---|---|---|
| `src/project-storage/remembered-project.ts` | New | 1 | Recuerda en la pestaña qué proyecto está abierto |
| `src/open-project/use-open-project.ts` | Modified | 1 | Actualiza lo recordado y reabre el proyecto al partir |
| `src/app/App.tsx` | Modified | 1 | No muestra la lista mientras se reabre un proyecto |
| `e2e/saved-projects.spec.ts` | Modified | 1 | Adapta una prueba y agrega las nuevas |
| `docs/roadmaps/2026-12-27-1433-midi-to-video.md` | Modified | 1 | Anota la decisión |

## How to verify

- **Run the app:** `npm run dev` → http://localhost:5173. La inicia el usuario; la implementación solo comprueba que responde.
- **Data:** las pruebas construyen su MIDI («duet», 2 pistas, 10 segundos). A mano sirve cualquier MIDI propio, o `stress-test.mid`, que se crea con `npm run generate:stress-midi`.
- **Login:** not needed.
- **Integrations:** all off. La app no llama a ningún servidor. Los proyectos se guardan en la base `midi-project-visualizer` (IndexedDB) del navegador.
- **Playwright:** `npm run test:e2e`. Con `-- --headed` se ve en una ventana. Cada prueba usa un perfil temporal, así que no toca los proyectos del usuario. Si nada responde en el puerto 5173, Playwright inicia la app.

## Steps index

1. **Volver al proyecto abierto al recargar.** La pestaña recuerda qué proyecto muestra y lo abre de nuevo al partir. Si no puede, muestra la lista con un aviso.

## Steps

### Step 1 — Volver al proyecto abierto al recargar

Hoy, una recarga obliga a buscar el proyecto en la lista y abrirlo otra vez.

**What we'll implement:**
- Crear `remembered-project.ts`, que lee y cambia el id recordado en la pestaña, y nunca falla.
- Actualizar ese id en `useOpenProject` cada vez que la pantalla cambia de proyecto o vuelve a la lista.
- Reabrir el proyecto recordado una vez, cuando la app parte, y olvidarlo si no se puede.
- Entregar `isReopeningProject` desde `useOpenProject`, para que `App` deje vacía la zona central mientras tanto.
- Adaptar la prueba que espera la lista al recargar, agregar las nuevas y anotar la decisión en el roadmap.

**Contract:**

- **New** `src/project-storage/remembered-project.ts` — recuerda qué proyecto muestra esta pestaña. La app lo usa para volver a él cuando se recarga la página.
  - **Interface:**
    - `readRememberedProjectId(): string | null` — el id recordado, o `null` si no hay ninguno.
    - `rememberProject(projectId: string | null): void` — reemplaza lo recordado; `null` lo olvida.
  - **Hides:** que se usa `sessionStorage`, con qué clave, y qué pasa si el navegador lo bloquea.
- **Modified** `src/open-project/use-open-project.ts` — sabe qué proyecto está en pantalla y lo cambia por otro.
  - **Interface:** `useOpenProject(isBlocked: boolean)` no cambia. A lo que devuelve, usado solo por `App`, se suma `isReopeningProject: boolean`: verdadero desde el primer dibujo, si hay un proyecto recordado, hasta que se abre o falla.
- **Modified** `src/app/App.tsx` — la pantalla completa.
  - **Interface:** unchanged. Mientras `isReopeningProject` es verdadero, `<main>` no muestra ni el proyecto ni la lista.
- **Modified** `docs/roadmaps/2026-12-27-1433-midi-to-video.md` — ver **Docs**.

**Behavior:**
- Con un proyecto abierto o recién importado y guardado, recargar lo muestra de nuevo, con sus ajustes guardados, en 0:00, en pausa y con **Undo** desactivado.
- Tras importar o abrir otro proyecto, recargar muestra el último que estaba en pantalla.
- Tras volver con **Projects**, recargar muestra la lista. También si se salió con **Leave without saving**.
- Si se cancela «Leave without saving?», se sigue recordando el proyecto que quedó en pantalla.
- Si falla una importación con un proyecto abierto, ese proyecto se sigue recordando.
- Si el proyecto recordado no se puede abrir, se olvida y aparece la lista con el mensaje de hoy:
  - Está en otra pestaña: «This project is open in another tab.»
  - Cualquier otro error: «This project can't be opened. It was not deleted, and your other projects are not affected.»
- Recargar después de ese fallo muestra la lista sin aviso.
- Recargar otra vez mientras se está reabriendo vuelve a intentarlo: solo un fallo o un cambio de pantalla modifican lo recordado.
- Mientras se reabre, el encabezado es el de la lista, sin **Projects** ni **Export video**. Importar o soltar un archivo no hace nada, igual que hoy mientras se abre un proyecto.
- Una pestaña nueva parte en la lista.
- Si leer o escribir `sessionStorage` lanza un error, no se avisa al usuario: no se recuerda nada, y todo lo demás funciona.

**Reuses:** `changeProject`, `showProject`, `openStoredProject` y `describeOpenError` (`src/open-project/use-open-project.ts`); `reserveProject` (`src/project-storage/project-reservation.ts`), con su espera de 500 ms; el patrón de `useEffectEvent` de `src/app/use-midi-file-drop.ts`, para un efecto que no se repite.

**Tests:** `e2e/saved-projects.spec.ts`, con sus funciones `importDuet`, `goToProjectList`, `openProject` y `loseMidiFile`. No hay pruebas unitarias: Vitest corre aquí sin navegador, y una memoria simulada no probaría la recarga.
- Cambia «keeps a project as it was after reloading»: tras recargar ya no llama a `openProject`, sino que espera «duet · 2 tracks · 0:10». Sus demás comprobaciones quedan igual.
- Nuevas:
  - Con dos proyectos importados, recargar vuelve al segundo; tras **Projects**, recargar deja la lista.
  - Sin su archivo MIDI, recargar muestra la lista con el aviso; otra recarga, la lista sin aviso.
  - Una pestaña duplicada muestra la lista y «This project is open in another tab.», y la original sigue con su proyecto. La duplicación se imita copiando todo el `sessionStorage` a otra pestaña y recargándola, sin escribir la clave en la prueba.
  - La lista no aparece en ningún momento mientras se reabre el proyecto. Hay que observar el documento desde antes de que parta la app (`addInitScript`): comprobarlo al final no detectaría un parpadeo. También hay que demorar la lectura del proyecto: la lista no dibuja nada mientras carga, y con una reapertura rápida el error podría no verse (T8 del plan de pruebas).
  - Con `sessionStorage` bloqueado (leer `window.sessionStorage` lanza un `SecurityError`), se puede importar, y recargar muestra la lista con el proyecto.
  - Las demás están en el plan de pruebas, `2027-01-02-1552-seguir-en-el-proyecto-al-recargar-tests.md`: salir sin guardar (T5), cancelar una importación (T6), una importación que falla (T7), y recargar o importar mientras se reabre (T9 y T10).

**Docs:** en «Agreed decisions» del roadmap, una línea nueva: al recargar se vuelve al proyecto abierto en esa pestaña, y una pestaña nueva parte en la lista; reemplaza lo decidido en el paso 4; enlaza este plan y lleva la fecha de la implementación. No se agrega ni se renumera ningún paso. El plan del paso 4 no se toca: cuenta lo que se decidió entonces.

**Por qué así:**

- **Por el mismo camino que Open.** `changeProject` ya evita dos cambios a la vez, muestra los errores y los borra. Abrir el proyecto por fuera duplicaría esas reglas.
- **La trampa de `StrictMode`.** En desarrollo, React [ejecuta dos veces cada efecto](https://react.dev/reference/react/StrictMode) al montar. La segunda llamada a `changeProject` vuelve de inmediato, porque la primera sigue en curso. Si `isReopeningProject` se apagara cuando vuelve *cualquiera* de las dos, la lista aparecería un instante. Solo debe apagarlo el intento que de verdad abre el proyecto o falla.
- **Otra trampa: olvidar demasiado pronto.** Un efecto que copie el proyecto de la pantalla a la memoria borraría el id al partir, cuando todavía no hay proyecto en pantalla. Una segunda recarga rápida terminaría en la lista.
- **Por qué no `localStorage`.** Lo comparten todas las pestañas: una nueva intentaría abrir el proyecto de otra y solo mostraría un aviso.
- **Por qué hay que atrapar errores.** Si el usuario bloquea los datos del sitio, el solo hecho de leer `window.sessionStorage` lanza un error. Sin atraparlo, la app quedaría en blanco, cuando hoy permite trabajar sin guardar.

**Known uncertainty.** Leyendo el código no se puede saber si el navegador libera siempre la reserva de la página anterior en menos de 500 ms. En 80 recargas de la app sin esta función, llegó siempre en 275 ms o menos, incluso con la CPU 6 veces más lenta (2027-01-02, test plan). Con la función ya hecha, lo comprueba la recarga repetida del Verify 3. Si aparece «This project is open in another tab.» sin otra pestaña, hay que detenerse e informar al usuario antes de alargar la espera: también retrasaría el aviso cuando el proyecto sí está en otra pestaña.

**Verify:**
1. `auto (command)` — `npm run check` → sin errores de tipos ni de linter, y todas las pruebas unitarias pasan.
2. `auto (command)` — `npm run test:e2e -- saved-projects project-autosave` → pasan todas, incluidas las nuevas.
3. `auto (browser)` — recargar 10 veces justo después de un cambio, con «duet» y con `stress-test.mid`, en perfiles temporales. Es T12 del plan de pruebas.
   - **Needs:** la app en http://localhost:5173, Chrome real y `stress-test.mid`.
   - **Consequences:** crea un proyecto en IndexedDB y guarda su id en `sessionStorage`, en cada perfil temporal. Sistemas externos: none.
   - **Undo:** not needed.
   - **Steps:** 1. Importa el MIDI «duet» y espera a ver **Saved**. Expected: «duet · 2 tracks · 0:10». 2. Pulsa **Play**, luego **Hide Cellos** o **Show Cellos**, el que esté, y recarga de inmediato, 10 veces. Expected: cada vez vuelve el proyecto, sin avisos. Anota en cuántas se conservó el último cambio; si se pierde en alguna, se informa al usuario, porque es el riesgo que existe desde el paso 4. 3. En otro perfil, repite 1 y 2 con `stress-test.mid`, el botón **Hide** o **Show** de «Track 1» y la CPU 6 veces más lenta. Expected: lo mismo, con el proyecto «stress-test».
   - **Look yourself at:** si el momento vacío al recargar se siente natural.
4. `manual (happy path)` — seguir en el proyecto al recargar.
   - **Steps:** 1. Abre http://localhost:5173 e importa un MIDI. You should see: el proyecto. 2. Cambia el color de una pista, espera a ver **Saved** y pulsa F5. You should see: el mismo proyecto con el color nuevo, en 0:00, sin pasar por la lista. 3. Pulsa **Projects** y luego F5. You should see: la lista. 4. Abre el proyecto, y abre http://localhost:5173 en una pestaña nueva. You should see: la lista en la pestaña nueva. 5. Duplica la pestaña del proyecto. You should see: en la copia, la lista con «This project is open in another tab.».
   - **Leaves:** un proyecto en el navegador; se elimina desde **Projects**, después de cerrarlo en las demás pestañas.

**Suggested commit name:** `feat: stay in the open project after reloading`

## Verification

1. `auto (command)` — `npm run check` → sin errores, y todas las pruebas unitarias pasan.
2. `auto (command)` — `npm run build` → termina sin errores.
3. `auto (command)` — `npm run test:e2e` → pasan todos los recorridos. Incluye los vecinos que este cambio podría romper: las preguntas del navegador al recargar durante una exportación o sin espacio, el uso del proyecto en una sola pestaña y los proyectos de versiones anteriores. Requiere Chrome real, como explica `AGENTS.md`.
