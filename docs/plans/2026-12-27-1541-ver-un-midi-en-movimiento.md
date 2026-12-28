# Un compositor importa un MIDI en la app publicada y ve caer sus notas con fluidez

## Context

**Cómo funciona hoy.** No hay código. El repositorio tiene su propio git, sin commits ni remoto, y solo contiene `docs/roadmaps/2026-12-27-1433-midi-to-video.md`. Este plan crea el proyecto y las convenciones que leerán los 24 pasos siguientes.

**Qué falta.** Comprobar de extremo a extremo la base del producto: leer una obra grande, dibujarla con fluidez y publicarla.

**La solución.** Una app React que se ejecuta entera en el navegador. Un archivo recorre este camino:

1. `src/midi/` convierte los bytes en una `MusicalWork`: pistas con notas medidas en segundos.
2. `src/video/` calcula qué rectángulos se ven en un instante y PixiJS los dibuja.
3. `src/playback/` dice en qué instante vamos.

**La idea clave: cada cuadro depende solo de la obra, el tema y el instante.** El dibujo no recuerda el cuadro anterior ni «mueve» notas. Por eso saltar a cualquier punto no requiere nada especial, y el paso 2 del roadmap podrá exportar pidiendo los mismos cuadros uno por uno.

Source: `docs/roadmaps/2026-12-27-1433-midi-to-video.md`, step 1.

## Agreed decisions

- **`midi-file` directo, en lugar de `@tonejs/midi`.** `@tonejs/midi` 2.0.28 divide cada pista por programa y canal (`splitTracks` en `src/Midi.ts`): deja trozos sin nombre y puede perder notas. Reemplaza lo decidido en el roadmap. («Sí», tras ver los casos concretos)
- **Separar por canal solo si todas las notas vienen en una pista.** Así una pista que usa canales para articulaciones sigue entera. («Separar solo en ese caso»)
- **Meta de fluidez: al menos el 95 % de los cuadros a tiempo para 60 fps**, en el Chrome del usuario. («60 fps en tu equipo»)
- **Medir con una obra generada de 10 minutos y 100 pistas, y con la obra del usuario.** La del usuario es más pequeña y no se sube al repositorio. («Es más pequeña, sumar una generada»; «No, queda solo en mi equipo»)
- **Medidor oculto con `?stats`.** Se puede repetir en cada paso. («Medidor oculto en la app»)
- **Repositorio público en GitHub con deploy automático a Cloudflare.** («GitHub + deploy automático»)
- **Dirección definitiva: `midi-project-visualizer.<tu-subdominio>.workers.dev`.** («workers.dev, midi-project-visualizer»)
- **Un archivo de tema para la interfaz y otro para el video.** Cambian por motivos distintos. («Dos archivos, uno por mundo»)
- **Las notas desaparecen al tocar la línea de «ahora»**, a un 15 % del borde inferior. («Cerca del borde inferior, y desaparecen»)
- **El ancho abarca un piano de 88 teclas.** Las notas de fuera no se ven. («Piano de 88 teclas»)
- **Un color generado por pista.** («Generados, uno por pista»)
- **Botón, barra y teclado:** Espacio, flechas (5 segundos) e Inicio. («Botones, barra y teclado»)
- **Interfaz oscura, un solo tema.** («Oscura»)
- **Playwright en ventana visible durante la implementación.** Los fps se miden en Chrome de Windows, porque dentro de WSL el dibujo puede no aprovechar la tarjeta gráfica. (Petición del usuario)
- **Ícono de pestaña vacío, por ahora.** `index.html` declara `data:,` para que Chrome no pida `/favicon.ico` ni muestre un 404 en la consola. El ícono real se diseñará más adelante. (2026-12-27, while implementing step 3)
- **Tras editar el tema del video en desarrollo hay que recargar la página.** El fondo se fija al crear el lienzo, y Vite lo conserva al actualizar el código. Rehacerlo cuando cambie el tema queda para cuando cada proyecto tenga el suyo. (2026-12-27, while implementing the closing Verification)
- **Un MIDI cortado se importa con lo que se pueda leer y muestra un aviso.** `midi-file` lo lee sin quejarse, y el usuario no sabría que faltan notas. (2026-12-27, while planning the tests)
- **Detalles aceptados con el acuerdo:** 4 segundos visibles por delante; al final se detiene y play vuelve a empezar; importar reemplaza la obra y parte en pausa; un archivo malo muestra un error y conserva la obra abierta; el aviso de navegador se puede cerrar; se muestran nombre, cantidad de pistas con notas y duración; `npm`, Vitest y un recorrido corto en Playwright.

## Approach

Primero las herramientas (1). Luego los datos: leer el MIDI (2) e importarlo desde la pantalla (3). El aviso de navegador (4) es independiente. Después la imagen: el cálculo sin gráficos (5), el dibujo (6) y el movimiento (7). Al final se mide (8) y se publica (9).

El cálculo de rectángulos va separado de PixiJS porque ahí están los errores fáciles de cometer (recortes, notas largas), y así se prueba sin tarjeta gráfica.

## Out of scope

- Exportar video (paso 2), editar o listar pistas (3), guardar (4), elegir rango y avisar de notas fuera (6), audio (7), dibujar un teclado (10).
- Velocity, controladores y compases: nadie los usa todavía. El lector los incorporará en los pasos 13 a 15.
- Ejecutar las pruebas antes de publicar: se eligió el deploy automático de Cloudflare, no GitHub Actions. El build sí falla si hay errores de tipos.

## Risks and open items

- **Risk:** 100 pistas no alcanzan los 60 fps → se mide en el paso 8. Si falla, la primera medida es cambiar los `Sprite` por `ParticleContainer`, solo dentro de `piano-roll-renderer.ts`.
- **Risk:** renombrar el Worker o el subdominio de Cloudflare cambia la dirección → `AGENTS.md` advierte que no se haga. Desde el paso 4 del roadmap se perderían los proyectos guardados.
- **Risk:** leer un MIDI bloquea la pantalla mientras dura → se observa con la obra generada en el paso 8. Si supera 2 segundos, se anota en `docs/performance.md` para decidir si usar un Web Worker.
- **Risk:** el código se escribió leyendo los tipos y fuentes de cada librería, sin ejecutarlo → cada Verify lo comprueba. Biome puede reordenar imports o cambiar el formato: `npm run format` lo resuelve.
- **Open:** el subdominio de Cloudflare y la URL de GitHub, que define el usuario → paso 9.

## Files

| File | New / Modified | Step | What changes |
|---|---|---|---|
| `package.json` | New, Modified | 1, 2, 3, 6, 7, 8, 9 | Scripts y dependencias |
| `package-lock.json` | Generated | 1 y siguientes | Lo genera `npm install` |
| `.gitignore`, `.nvmrc`, `LICENSE`, `README.md` | New | 1 | Base del repositorio |
| `AGENTS.md`, `CLAUDE.md` | New | 1 | Comandos y convenciones |
| `tsconfig.json`, `vite.config.ts`, `biome.json`, `index.html` | New | 1 | Herramientas |
| `src/main.tsx` | New | 1 | Arranque |
| `src/app/App.tsx` | New, Modified | 1, 3, 4, 6, 7, 8 | Pantalla principal |
| `src/styles/interface-theme.css` | New | 1 | Tema de la interfaz |
| `src/shared/sorted-search.ts` y su prueba | New | 2 | Búsqueda en listas ordenadas |
| `src/midi/*` | New | 2 | Modelo, tiempos y lectura |
| `test-support/midi-file-builder.ts` | New | 2 | MIDI de prueba |
| `docs/roadmaps/2026-12-27-1433-midi-to-video.md` | Modified | 2 | Cambio de librería |
| `src/shared/format-playback-time.ts` y su prueba | New | 3 | Tiempo legible |
| `src/app/import-midi-file.ts` | New, Modified | 3, 7 | De archivo a obra importada |
| `src/app/ImportMidiButton.tsx`, `src/app/use-midi-file-drop.ts` | New | 3 | Elegir o soltar un archivo |
| `playwright.config.ts`, `e2e/import-midi.spec.ts` | New | 3 | Recorridos |
| `src/browser-support/*`, `e2e/browser-support.spec.ts` | New | 4 | Aviso de navegador |
| `src/video/video-theme.ts` | New | 5 | Tema del video |
| `src/video/track-colors.ts`, `src/video/piano-roll-layout.ts` y pruebas | New | 5 | Colores y geometría |
| `src/shared/use-animation-frame.ts` | New | 6 | Una función por cuadro |
| `src/video/piano-roll-renderer.ts`, `src/video/PianoRollPreview.tsx` | New | 6 | Dibujo |
| `src/playback/*`, `e2e/playback.spec.ts` | New | 7 | Reloj y controles |
| `src/frame-timing/*`, `scripts/generate-stress-test-midi.ts`, `docs/performance.md` | New | 8 | Medición |
| `wrangler.jsonc` | New | 9 | Publicación |
| `README.md` | Modified | 9 | Dirección pública |

## How to verify

- **Run the app:** `npm run dev` → http://localhost:5173. La inicia el usuario; la implementación solo comprueba que responde.
- **Data:** cada prueba construye sus MIDI con `test-support/midi-file-builder.ts`. La obra grande se crea con `npm run generate:stress-midi` (paso 8).
- **Login:** not needed.
- **Integrations:** all off. La app no llama a ningún servidor.
- **Playwright:** desde el paso 3 hay suite: `npm run test:e2e`. Agrega `-- --headed` para verla en una ventana. Antes hay que instalar Chromium con `npx playwright install chromium`; si faltan librerías del sistema, el usuario ejecuta `sudo npx playwright install-deps chromium`.

## Steps index

1. **Crear el proyecto con sus herramientas y convenciones.** Deja una app vacía que se inicia, se compila y se revisa con un comando.
2. **Convertir un archivo MIDI en una obra con tiempos en segundos.** Conserva las pistas y sus nombres, y respeta los cambios de tempo.
3. **Importar un MIDI desde la pantalla.** Se elige o se arrastra un archivo; se muestra su resumen o un error claro.
4. **Avisar en navegadores no compatibles.** Un aviso que se puede cerrar aparece fuera de Chrome y Edge de computador.
5. **Calcular qué notas se ven en cada instante.** Define el tema del video, los colores de las pistas y la posición de cada nota.
6. **Dibujar la preview.** Muestra el primer instante de la obra en formato 16:9.
7. **Reproducir, pausar y saltar.** Agrega el reloj, los controles y los atajos de teclado.
8. **Medir la fluidez.** Agrega el medidor oculto y la obra de 100 pistas, y anota los resultados.
9. **Publicar la app.** Prepara Cloudflare y conecta el repositorio para que cada cambio en main se publique.

## Steps

### Step 1 — Crear el proyecto con sus herramientas y convenciones

Los pasos siguientes necesitan un lugar donde vivir y un comando que diga si algo se rompió. Las convenciones de estilo van aquí porque es más barato nacer con ellas que ordenar colores repartidos por 20 componentes.

**What we'll implement:**
- Create `package.json` with the agreed stack and the scripts `dev`, `build`, `typecheck`, `lint`, `format`, `test` and `check`; `check` runs types, linter and tests together.
- Configure TypeScript, Vite (with Vitest) and Biome.
- Create `interface-theme.css`, the only file with interface colors, named by role.
- Create an empty `App` with a header, and its entry point.
- Add the repository files: `.gitignore`, `.nvmrc`, MIT `LICENSE`, `README.md`, and `AGENTS.md` with commands and conventions, which `CLAUDE.md` imports.

**New** `package.json`
```json
{
  "name": "midi-project-visualizer",
  "version": "0.1.0",
  "private": true,
  "license": "MIT",
  "type": "module",
  "engines": {
    "node": ">=22.19.0"
  },
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "typecheck": "tsc",
    "lint": "biome check",
    "format": "biome check --write",
    "test": "vitest run --passWithNoTests",
    "check": "npm run typecheck && npm run lint && npm run test"
  },
  "dependencies": {
    "react": "19.3.1",
    "react-dom": "19.3.1"
  },
  "devDependencies": {
    "@biomejs/biome": "2.6.12",
    "@tailwindcss/vite": "4.3.5",
    "@types/node": "26.6.12",
    "@types/react": "19.3.4",
    "@types/react-dom": "19.3.0",
    "@vitejs/plugin-react": "6.4.0",
    "tailwindcss": "4.3.5",
    "typescript": "7.1.2",
    "vite": "8.4.6",
    "vitest": "5.1.2"
  }
}
```

**New** `tsconfig.json`
```json
{
  "compilerOptions": {
    "target": "ES2024",
    "lib": ["ES2024", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "types": ["vite/client", "node"],
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "verbatimModuleSyntax": true,
    "erasableSyntaxOnly": true,
    "skipLibCheck": true,
    "noEmit": true
  },
  "include": ["src", "e2e", "scripts", "test-support", "*.ts"]
}
```

**New** `vite.config.ts`
```ts
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    include: ["src/**/*.test.ts"],
  },
});
```

**New** `biome.json`
```json
{
  "$schema": "./node_modules/@biomejs/biome/configuration_schema.json",
  "files": {
    "includes": [
      "src/**",
      "e2e/**",
      "scripts/**",
      "test-support/**",
      "*.ts",
      "*.json",
      "*.jsonc",
      "!package-lock.json"
    ]
  },
  "formatter": {
    "indentStyle": "space",
    "lineWidth": 100
  },
  "css": {
    "parser": {
      "tailwindDirectives": true
    }
  }
}
```

**New** `index.html`
```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="description" content="Turn a multitrack MIDI file into a piano roll video." />
    <link rel="icon" href="data:," />
    <title>MIDI Project Visualizer</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

**New** `src/main.tsx`
```tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import "./styles/interface-theme.css";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("index.html must contain an element with the id 'root'.");
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

**New** `src/app/App.tsx`
```tsx
export function App() {
  return (
    <div className="flex h-dvh flex-col bg-surface text-content">
      <header className="flex items-center gap-4 border-b border-outline px-4 py-3">
        <h1 className="font-semibold">MIDI Project Visualizer</h1>
      </header>
      <main className="flex min-h-0 flex-1 flex-col gap-4 p-4" />
    </div>
  );
}
```

**New** `src/styles/interface-theme.css`
```css
@import "tailwindcss";

/*
 * The only place that defines interface colors. Names say what a color is for,
 * not what it looks like. The exported video has its own theme in
 * src/video/video-theme.ts.
 */
@theme {
  /* Removes Tailwind's default palette, so components can only use the names below. */
  --color-*: initial;

  --color-surface: #14161b;
  --color-surface-raised: #1e2128;
  --color-outline: #343944;
  --color-content: #eceef2;
  --color-content-muted: #a3a9b6;
  --color-accent: #7cb7ff;
  --color-accent-content: #0b1420;
  --color-warning-surface: #3b2f12;
  --color-warning-content: #ffdc8a;
  --color-danger-surface: #431d21;
  --color-danger-content: #ffc2c5;
}

:root {
  color-scheme: dark;
}
```

**New** `.gitignore`
```text
node_modules/
dist/
.wrangler/
.verify/
test-results/
playwright-report/

# Music used for local tests is never published.
*.mid
*.midi
```

**New** `.nvmrc`
```text
24
```

**New** `LICENSE`
```text
MIT License

Copyright (c) 2026 valentin-diaz

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

**New** `README.md`
```markdown
# MIDI Project Visualizer

A web app that turns a multitrack MIDI file into a piano roll video. Everything
runs in the browser: your files never leave your computer.

It targets desktop Chrome and Edge.

## Development

Requires Node.js 24.

    npm install
    npm run dev      # http://localhost:5173
    npm run check    # types, linter and unit tests

The conventions are in [AGENTS.md](AGENTS.md), and the roadmap in
[docs/roadmaps](docs/roadmaps).

## License

[MIT](LICENSE)
```

**New** `AGENTS.md`
```markdown
# MIDI Project Visualizer

A web app that turns a multitrack MIDI file into a customizable piano roll video.
It is static: no server, no accounts, and no file leaves the user's computer.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app at http://localhost:5173 |
| `npm run check` | Types, linter and unit tests. Run it before every commit |
| `npm run format` | Fixes formatting, import order and safe lint problems |
| `npm run build` | Checks types and builds the static site into `dist/` |

## Where things live

| Folder | Responsibility |
|---|---|
| `src/app/` | The screen, and how the other modules connect |
| `src/midi/` | Turns MIDI bytes into a `MusicalWork`. In the app, only this folder imports `midi-file` |
| `src/video/` | What the video looks like. Only `piano-roll-renderer.ts` imports `pixi.js` |
| `src/playback/` | The current position, and its controls |
| `src/shared/` | Small helpers used by several modules |
| `test-support/` | Code used only by tests |
| `docs/` | Roadmap and plans, in Spanish |

## Conventions

- **Styles stay out of the logic.** Interface colors live only in
  `src/styles/interface-theme.css`. The video's colors and sizes live only in
  `src/video/video-theme.ts`. Don't write colors anywhere else.
- **Every video frame depends only on the work, the theme and the time.** Never
  keep state between frames: seeking and exporting rely on it.
- The interface, the code and its comments are in English.
- Names are descriptive. Don't abbreviate.
- Unit tests live next to the code as `*.test.ts`.
- Don't rename the Worker: its name is part of the public address, and work saved
  in the browser is tied to that address.
- Never commit MIDI files. Tests build their own.
```

**New** `CLAUDE.md`
```markdown
@AGENTS.md
```

**Concepto: tokens semánticos.** En Tailwind 4, cada variable `--color-x` de `@theme` crea clases como `bg-x` y `text-x`. Con `--color-*: initial` se borra la paleta de fábrica ([documentación](https://tailwindcss.com/docs/theme)), de modo que `bg-red-500` deja de existir y nadie puede saltarse el tema por descuido.

**La trampa:** no nombres un color por su aspecto (`--color-blue`). El día que el acento sea verde, el nombre mentirá.

`--passWithNoTests` existe solo porque aún no hay pruebas; el paso 2 lo quita.

**Verify:**
1. `auto (command)` — `npm install` → termina sin errores y crea `package-lock.json`.
2. `auto (command)` — `npm run format`, luego `npm run check` → termina con código 0.
3. `auto (command)` — `npm run build` → termina con código 0 y crea `dist/index.html`.
4. `auto (browser)` — abre la app vacía.
   - **Needs:** el servidor de desarrollo y Chromium (ver How to verify).
   - **Consequences:** none: read only.
   - **Undo:** not needed.
   - **Steps:** 1. Abrir http://localhost:5173. Expected: aparece el encabezado «MIDI Project Visualizer» y no hay errores en la consola.
   - **Look yourself at:** el fondo oscuro y la legibilidad del título.

**Suggested commit name:** `chore: set up the project, tooling and conventions`

---

### Step 2 — Convertir un archivo MIDI en una obra con tiempos en segundos

Un MIDI no dice «esta nota empieza en el segundo 3». Dice «480 ticks después del evento anterior», y cuánto dura un tick depende del tempo vigente. Además, no guarda notas, sino inicios y finales sueltos. Este paso traduce todo eso una sola vez, para que el resto de la app solo vea segundos.

**What we'll implement:**
- Create the model: `MusicalWork` with `tracks` and `durationSeconds`, `MusicalTrack` with `name` and `notes`, and `MusicalNote` with `pitch`, `startSeconds` and `durationSeconds`.
- Create `createTickToSecondsConverter`, which applies tempo changes and assumes 120 bpm until the first one.
- Create `readMusicalWork`, which pairs note starts and ends, keeps each track whole and splits by channel only when a single track holds every note.
- Create `MidiImportError`, for problems the user should read.
- Create `countSortedItemsUpTo`, a binary search that step 5 reuses.
- Create a MIDI builder for tests, and the tests.
- Add `midi-file`, drop `--passWithNoTests`, and record the library change in the roadmap.

**Modified** `package.json`
```diff
@@ -13,10 +13,11 @@
     "typecheck": "tsc",
     "lint": "biome check",
     "format": "biome check --write",
-    "test": "vitest run --passWithNoTests",
+    "test": "vitest run",
     "check": "npm run typecheck && npm run lint && npm run test"
   },
   "dependencies": {
+    "midi-file": "1.2.4",
     "react": "19.3.1",
     "react-dom": "19.3.1"
   },
```

**New** `src/shared/sorted-search.ts`
```ts
/**
 * Counts the items whose value is at or below the limit, by binary search.
 * The items must already be sorted by that value, in ascending order.
 */
export function countSortedItemsUpTo<Item>(
  sortedItems: readonly Item[],
  limit: number,
  getValue: (item: Item) => number,
): number {
  let lowerIndex = 0;
  let upperIndex = sortedItems.length;
  while (lowerIndex < upperIndex) {
    const middleIndex = Math.floor((lowerIndex + upperIndex) / 2);
    if (getValue(sortedItems[middleIndex]) <= limit) {
      lowerIndex = middleIndex + 1;
    } else {
      upperIndex = middleIndex;
    }
  }
  return lowerIndex;
}
```

**New** `src/shared/sorted-search.test.ts`
```ts
import { describe, expect, it } from "vitest";
import { countSortedItemsUpTo } from "./sorted-search";

describe("countSortedItemsUpTo", () => {
  const sortedNumbers = [1, 3, 3, 7];

  it.each([
    { limit: 0, expectedCount: 0 },
    { limit: 1, expectedCount: 1 },
    { limit: 3, expectedCount: 3 },
    { limit: 5, expectedCount: 3 },
    { limit: 9, expectedCount: 4 },
  ])("counts $expectedCount items up to $limit", ({ limit, expectedCount }) => {
    expect(countSortedItemsUpTo(sortedNumbers, limit, (value) => value)).toBe(expectedCount);
  });

  it("returns zero for an empty list", () => {
    expect(countSortedItemsUpTo([], 5, (value: number) => value)).toBe(0);
  });
});
```

**New** `src/midi/musical-work.ts`
```ts
export interface MusicalNote {
  /** MIDI note number, from 0 to 127. Middle C is 60. */
  pitch: number;
  startSeconds: number;
  durationSeconds: number;
}

export interface MusicalTrack {
  /** The name stored in the MIDI file, or an empty string when it has none. */
  name: string;
  /** Sorted by start time. */
  notes: MusicalNote[];
}

export interface MusicalWork {
  /** Only tracks with notes, in the order of the file. */
  tracks: MusicalTrack[];
  /** When the last note ends. */
  durationSeconds: number;
}
```

**New** `src/midi/tick-to-seconds.ts`
```ts
import { countSortedItemsUpTo } from "../shared/sorted-search";

export interface TempoChange {
  tick: number;
  microsecondsPerQuarterNote: number;
}

export type TickToSecondsConverter = (tick: number) => number;

interface TempoSegment {
  startTick: number;
  startSeconds: number;
  microsecondsPerQuarterNote: number;
}

/** The MIDI standard's tempo until the file sets one: 120 beats per minute. */
const DEFAULT_MICROSECONDS_PER_QUARTER_NOTE = 500_000;

export function createTickToSecondsConverter(
  ticksPerQuarterNote: number,
  tempoChanges: readonly TempoChange[],
): TickToSecondsConverter {
  function convertWithinSegment(segment: TempoSegment, tick: number): number {
    const elapsedMicroseconds =
      ((tick - segment.startTick) * segment.microsecondsPerQuarterNote) / ticksPerQuarterNote;
    return segment.startSeconds + elapsedMicroseconds / 1_000_000;
  }

  let currentSegment: TempoSegment = {
    startTick: 0,
    startSeconds: 0,
    microsecondsPerQuarterNote: DEFAULT_MICROSECONDS_PER_QUARTER_NOTE,
  };
  const segments = [currentSegment];
  const sortedTempoChanges = [...tempoChanges].sort((first, second) => first.tick - second.tick);
  for (const { tick, microsecondsPerQuarterNote } of sortedTempoChanges) {
    currentSegment = {
      startTick: tick,
      startSeconds: convertWithinSegment(currentSegment, tick),
      microsecondsPerQuarterNote,
    };
    segments.push(currentSegment);
  }

  return (tick) => {
    const startedSegmentCount = countSortedItemsUpTo(
      segments,
      tick,
      (segment) => segment.startTick,
    );
    return convertWithinSegment(segments[startedSegmentCount - 1], tick);
  };
}
```

**New** `src/midi/tick-to-seconds.test.ts`
```ts
import { describe, expect, it } from "vitest";
import { createTickToSecondsConverter } from "./tick-to-seconds";

const TICKS_PER_QUARTER_NOTE = 480;
const SIXTY_BEATS_PER_MINUTE = 1_000_000;

describe("createTickToSecondsConverter", () => {
  it("uses 120 beats per minute when the file sets no tempo", () => {
    const convertTickToSeconds = createTickToSecondsConverter(TICKS_PER_QUARTER_NOTE, []);

    expect(convertTickToSeconds(960)).toBeCloseTo(1);
  });

  it("applies the first tempo only from where it appears", () => {
    const convertTickToSeconds = createTickToSecondsConverter(TICKS_PER_QUARTER_NOTE, [
      { tick: 1920, microsecondsPerQuarterNote: SIXTY_BEATS_PER_MINUTE },
    ]);

    expect(convertTickToSeconds(1920)).toBeCloseTo(2);
    expect(convertTickToSeconds(2400)).toBeCloseTo(3);
  });

  it("accumulates several tempo changes, even when they arrive unsorted", () => {
    const convertTickToSeconds = createTickToSecondsConverter(TICKS_PER_QUARTER_NOTE, [
      { tick: 960, microsecondsPerQuarterNote: 250_000 },
      { tick: 0, microsecondsPerQuarterNote: SIXTY_BEATS_PER_MINUTE },
    ]);

    expect(convertTickToSeconds(960)).toBeCloseTo(2);
    expect(convertTickToSeconds(1920)).toBeCloseTo(2.5);
  });
});
```

**New** `src/midi/read-musical-work.ts`
```ts
import { type MidiData, type MidiEvent, parseMidi } from "midi-file";
import type { MusicalNote, MusicalTrack, MusicalWork } from "./musical-work";
import {
  createTickToSecondsConverter,
  type TempoChange,
  type TickToSecondsConverter,
} from "./tick-to-seconds";

/** A problem with the file whose message can be shown to the user as is. */
export class MidiImportError extends Error {
  override name = "MidiImportError";
}

interface NoteWithChannel extends MusicalNote {
  /** From 0 to 15, as stored in the file. */
  channel: number;
}

interface TrackContent {
  name: string;
  notes: NoteWithChannel[];
}

export function readMusicalWork(fileBytes: Uint8Array): MusicalWork {
  const midiData = parseMidiOrExplainFailure(fileBytes);
  const convertTickToSeconds = createConverterForFile(midiData);
  const tracksWithNotes = midiData.tracks
    .map((events) => readTrackContent(events, convertTickToSeconds))
    .filter((track) => track.notes.length > 0);

  if (tracksWithNotes.length === 0) {
    throw new MidiImportError("This MIDI file has no notes.");
  }

  const tracks =
    tracksWithNotes.length === 1
      ? splitByChannelWhenItHasSeveral(tracksWithNotes[0])
      : tracksWithNotes.map(removeChannels);
  return { tracks, durationSeconds: findEndOfLastNote(tracks) };
}

function parseMidiOrExplainFailure(fileBytes: Uint8Array): MidiData {
  try {
    return parseMidi(fileBytes);
  } catch {
    throw new MidiImportError("This file is not a valid MIDI file.");
  }
}

function createConverterForFile({ header, tracks }: MidiData): TickToSecondsConverter {
  if (header.framesPerSecond && header.ticksPerFrame) {
    return createConverterForTimecode(header.framesPerSecond, header.ticksPerFrame);
  }
  if (!header.ticksPerBeat) {
    throw new MidiImportError("This file is not a valid MIDI file.");
  }
  return createTickToSecondsConverter(header.ticksPerBeat, tracks.flatMap(readTempoChanges));
}

/** Some files count video frames instead of beats. Tempo doesn't affect them. */
function createConverterForTimecode(
  framesPerSecond: number,
  ticksPerFrame: number,
): TickToSecondsConverter {
  // The standard writes 29 to mean 29.97 frames per second.
  const exactFramesPerSecond = framesPerSecond === 29 ? 30_000 / 1001 : framesPerSecond;
  return (tick) => tick / (exactFramesPerSecond * ticksPerFrame);
}

function readTempoChanges(events: readonly MidiEvent[]): TempoChange[] {
  const tempoChanges: TempoChange[] = [];
  let currentTick = 0;
  for (const event of events) {
    currentTick += event.deltaTime;
    if (event.type === "setTempo") {
      tempoChanges.push({
        tick: currentTick,
        microsecondsPerQuarterNote: event.microsecondsPerBeat,
      });
    }
  }
  return tempoChanges;
}

function readTrackContent(
  events: readonly MidiEvent[],
  convertTickToSeconds: TickToSecondsConverter,
): TrackContent {
  let name: string | undefined;
  const notes: NoteWithChannel[] = [];
  const startTicksOfSoundingNotes = new Map<string, number[]>();
  let currentTick = 0;

  function addNote(channel: number, pitch: number, startTick: number) {
    const startSeconds = convertTickToSeconds(startTick);
    const durationSeconds = convertTickToSeconds(currentTick) - startSeconds;
    notes.push({ channel, pitch, startSeconds, durationSeconds });
  }

  for (const event of events) {
    currentTick += event.deltaTime;
    if (event.type === "trackName") {
      name ??= decodeMidiText(event.text);
    } else if (event.type === "noteOn") {
      const soundingNoteKey = `${event.channel}:${event.noteNumber}`;
      const startTicks = startTicksOfSoundingNotes.get(soundingNoteKey) ?? [];
      startTicks.push(currentTick);
      startTicksOfSoundingNotes.set(soundingNoteKey, startTicks);
    } else if (event.type === "noteOff") {
      const soundingNoteKey = `${event.channel}:${event.noteNumber}`;
      const startTick = startTicksOfSoundingNotes.get(soundingNoteKey)?.shift();
      if (startTick !== undefined) {
        addNote(event.channel, event.noteNumber, startTick);
      }
    }
  }

  // Notes the file never ends last until the end of their track.
  for (const [soundingNoteKey, startTicks] of startTicksOfSoundingNotes) {
    const [channel, pitch] = soundingNoteKey.split(":").map(Number);
    for (const startTick of startTicks) {
      addNote(channel, pitch, startTick);
    }
  }

  notes.sort((first, second) => first.startSeconds - second.startSeconds);
  return { name: name ?? "", notes };
}

/** midi-file maps each byte to one character, which garbles UTF-8 names such as "Violín". */
function decodeMidiText(textWithOneCharacterPerByte: string): string {
  const bytes = Uint8Array.from(textWithOneCharacterPerByte, (character) =>
    character.charCodeAt(0),
  );
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return textWithOneCharacterPerByte;
  }
}

function splitByChannelWhenItHasSeveral(track: TrackContent): MusicalTrack[] {
  const usedChannels = [...new Set(track.notes.map((note) => note.channel))].sort(
    (first, second) => first - second,
  );
  if (usedChannels.length === 1) {
    return [removeChannels(track)];
  }
  return usedChannels.map((channel) =>
    removeChannels({
      // Musicians count channels from 1.
      name: `Channel ${channel + 1}`,
      notes: track.notes.filter((note) => note.channel === channel),
    }),
  );
}

function removeChannels({ name, notes }: TrackContent): MusicalTrack {
  return {
    name,
    notes: notes.map(({ pitch, startSeconds, durationSeconds }) => ({
      pitch,
      startSeconds,
      durationSeconds,
    })),
  };
}

function findEndOfLastNote(tracks: readonly MusicalTrack[]): number {
  let endOfLastNote = 0;
  for (const track of tracks) {
    for (const note of track.notes) {
      endOfLastNote = Math.max(endOfLastNote, note.startSeconds + note.durationSeconds);
    }
  }
  return endOfLastNote;
}
```

**New** `test-support/midi-file-builder.ts`
```ts
import { type MidiEvent, writeMidi } from "midi-file";

export const TICKS_PER_BEAT = 480;

export function createNoteOn(deltaTime: number, noteNumber: number, channel = 0): MidiEvent {
  return { type: "noteOn", deltaTime, noteNumber, channel, velocity: 100 };
}

export function createNoteOff(deltaTime: number, noteNumber: number, channel = 0): MidiEvent {
  return { type: "noteOff", deltaTime, noteNumber, channel, velocity: 0 };
}

export function createTrackName(text: string): MidiEvent {
  return { type: "trackName", deltaTime: 0, text, meta: true };
}

export function createProgramChange(programNumber: number): MidiEvent {
  return { type: "programChange", deltaTime: 0, channel: 0, programNumber };
}

/** Builds a format 1 file at 120 beats per minute, unless a track sets another tempo. */
export function createMidiFileBytes(tracks: MidiEvent[][]): Uint8Array {
  const tracksWithEnding = tracks.map((events): MidiEvent[] => [
    ...events,
    { type: "endOfTrack", deltaTime: 0, meta: true },
  ]);
  return Uint8Array.from(
    writeMidi({
      header: { format: 1, numTracks: tracks.length, ticksPerBeat: TICKS_PER_BEAT },
      tracks: tracksWithEnding,
    }),
  );
}
```

**New** `src/midi/read-musical-work.test.ts`
```ts
import { describe, expect, it } from "vitest";
import {
  createMidiFileBytes,
  createNoteOff,
  createNoteOn,
  createProgramChange,
  createTrackName,
} from "../../test-support/midi-file-builder";
import { MidiImportError, readMusicalWork } from "./read-musical-work";

describe("readMusicalWork", () => {
  it("reads names, notes and duration, and skips tracks without notes", () => {
    const work = readMusicalWork(
      createMidiFileBytes([
        [createTrackName("Conductor")],
        [createTrackName("Violins"), createNoteOn(480, 60), createNoteOff(960, 60)],
        [createTrackName("Cellos"), createNoteOn(0, 48), createNoteOff(480, 48)],
      ]),
    );

    expect(work).toEqual({
      tracks: [
        { name: "Violins", notes: [{ pitch: 60, startSeconds: 0.5, durationSeconds: 1 }] },
        { name: "Cellos", notes: [{ pitch: 48, startSeconds: 0, durationSeconds: 0.5 }] },
      ],
      durationSeconds: 1.5,
    });
  });

  it("applies the tempo of the first track to the notes of the others", () => {
    const work = readMusicalWork(
      createMidiFileBytes([
        [{ type: "setTempo", deltaTime: 0, microsecondsPerBeat: 1_000_000, meta: true }],
        [createNoteOn(480, 60), createNoteOff(480, 60)],
      ]),
    );

    expect(work.tracks[0].notes).toEqual([{ pitch: 60, startSeconds: 1, durationSeconds: 1 }]);
  });

  it("keeps a track whole when its program changes while a note sounds", () => {
    const work = readMusicalWork(
      createMidiFileBytes([
        [
          createTrackName("Violins"),
          createProgramChange(1),
          createNoteOn(0, 60),
          createProgramChange(2),
          createNoteOff(480, 60),
          createNoteOn(0, 62),
          createNoteOff(480, 62),
        ],
      ]),
    );

    expect(work.tracks).toHaveLength(1);
    expect(work.tracks[0].name).toBe("Violins");
    expect(work.tracks[0].notes.map((note) => note.pitch)).toEqual([60, 62]);
  });

  it("splits by channel when a single track holds every note", () => {
    const work = readMusicalWork(
      createMidiFileBytes([
        [
          createTrackName("Whole song"),
          createNoteOn(0, 60, 0),
          createNoteOn(0, 36, 9),
          createNoteOff(480, 60, 0),
          createNoteOff(0, 36, 9),
        ],
      ]),
    );

    expect(work.tracks.map((track) => track.name)).toEqual(["Channel 1", "Channel 10"]);
  });

  it("does not split by channel when several tracks have notes", () => {
    const work = readMusicalWork(
      createMidiFileBytes([
        [
          createTrackName("Violins"),
          createNoteOn(0, 60, 0),
          createNoteOff(480, 60, 0),
          createNoteOn(0, 62, 1),
          createNoteOff(480, 62, 1),
        ],
        [createTrackName("Cellos"), createNoteOn(0, 48), createNoteOff(480, 48)],
      ]),
    );

    expect(work.tracks.map((track) => track.name)).toEqual(["Violins", "Cellos"]);
  });

  it("ends a repeated pitch in the order in which it started", () => {
    const work = readMusicalWork(
      createMidiFileBytes([
        [
          createNoteOn(0, 60),
          createNoteOn(480, 60),
          createNoteOff(480, 60),
          createNoteOff(480, 60),
        ],
      ]),
    );

    expect(work.tracks[0].notes).toEqual([
      { pitch: 60, startSeconds: 0, durationSeconds: 1 },
      { pitch: 60, startSeconds: 0.5, durationSeconds: 1 },
    ]);
  });

  it("extends a note without an ending to the end of its track", () => {
    const work = readMusicalWork(
      createMidiFileBytes([[createNoteOn(0, 60), createNoteOn(0, 64), createNoteOff(960, 64)]]),
    );

    expect(work.tracks[0].notes).toContainEqual({
      pitch: 60,
      startSeconds: 0,
      durationSeconds: 1,
    });
  });

  it("decodes track names written in UTF-8", () => {
    const nameWithOneCharacterPerByte = String.fromCharCode(...new TextEncoder().encode("Violín"));
    const work = readMusicalWork(
      createMidiFileBytes([
        [createTrackName(nameWithOneCharacterPerByte), createNoteOn(0, 60), createNoteOff(480, 60)],
      ]),
    );

    expect(work.tracks[0].name).toBe("Violín");
  });

  it("explains that a file is not MIDI", () => {
    const readTextFile = () => readMusicalWork(new TextEncoder().encode("This is plain text."));

    expect(readTextFile).toThrow(MidiImportError);
    expect(readTextFile).toThrow("This file is not a valid MIDI file.");
  });

  it("explains that a file has no notes", () => {
    expect(() => readMusicalWork(createMidiFileBytes([[createTrackName("Empty")]]))).toThrow(
      "This MIDI file has no notes.",
    );
  });
});
```

**Modified** `docs/roadmaps/2026-12-27-1433-midi-to-video.md`
```diff
@@ -86,7 +86,7 @@
 | Lenguaje e interfaz | [TypeScript 7.1](https://www.npmjs.com/package/typescript), [React 19.3](https://www.npmjs.com/package/react) | El autor ya los conoce | Vue o Svelte: habría que aprenderlos |
 | Construcción | [Vite 8.4](https://www.npmjs.com/package/vite) | Genera archivos estáticos, lo único necesario | Next.js: aporta un servidor que no se usaría |
 | Dibujo | [PixiJS 8.24](https://www.npmjs.com/package/pixi.js) | Usa la GPU sin exigir WebGL; trae [partículas y mezcla de colores](https://pixijs.com/8.x/guides/components/scene-objects/particle-container) | Canvas 2D: arriesgado con 100 pistas y 4K. Three.js: pensado para 3D |
-| Lectura de MIDI | [@tonejs/midi 2.0](https://www.npmjs.com/package/@tonejs/midi) | Entrega tiempos, velocity, controladores, tempo y compás | midi-file: habría que calcular los tiempos |
+| Lectura de MIDI | [midi-file 1.2](https://www.npmjs.com/package/midi-file) | Entrega los eventos tal como vienen, con pistas y nombres intactos; los tiempos los calcula la app | @tonejs/midi: divide las pistas por programa y canal, les quita el nombre y puede perder notas |
 | Exportación | [Mediabunny 1.66](https://mediabunny.dev/guide/writing-media-files) sobre WebCodecs, MP4 con H.264 y AAC | Codifica en el equipo y puede escribir directo al disco | ffmpeg.wasm: codifica por software. Grabar la pantalla: puede perder cuadros |
 | Estado y deshacer | [Zustand 5.1](https://www.npmjs.com/package/zustand), [zundo 2.3](https://www.npmjs.com/package/zundo) | Ajustes en un solo lugar, con historial | Redux: más código para lo mismo |
 | Guardado | IndexedDB con [Dexie 4.4](https://www.npmjs.com/package/dexie) | Guarda ajustes, audio e imágenes | localStorage: no sirve para archivos grandes |
@@ -102,7 +102,7 @@
 - Los navegadores de [Linux de escritorio no codifican AAC](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API/Codec_selection). Hay un [codificador de respaldo](https://www.npmjs.com/package/@mediabunny/aac-encoder).
 - El Chromium de Playwright [no trae todos los códecs](https://playwright.dev/docs/browsers): probar la exportación requiere Chrome real.
 - Lo guardado en el navegador [se pierde al borrar los datos del sitio](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) y no se traslada si cambia la dirección de la app.
-- @tonejs/midi no se actualiza desde 2022: debe quedar aislada para poder reemplazarla.
+- midi-file recibe pocos cambios: debe quedar aislada en `src/midi/` para poder reemplazarla.
 
 ## Agreed decisions
 
```

**Qué observar:**

- **Tramos de tempo.** Cada cambio abre un tramo que recuerda en qué segundo empieza. Convertir un tick es encontrar su tramo y sumar. La lista parte siempre con un tramo a 120 bpm, que es lo que manda el estándar antes del primer tempo.
- **Las notas se emparejan por canal y altura, nunca por programa.** Ahí fallaba `@tonejs/midi`.
- **La trampa de `Math.max(...notes)`:** con más de cien mil notas puede exceder el límite de argumentos y lanzar un error. Por eso `findEndOfLastNote` usa un bucle.
- **`midi-file` lanza textos, no `Error`** (`lib/midi-parser.js`), así que un `catch` que lea `error.message` obtendría `undefined`.
- Recibe `Uint8Array`, no `ArrayBuffer`: el lector accede con `[]`, que en un `ArrayBuffer` devuelve `undefined`.
- El prompt del paso 1 del roadmap conserva la mención a `@tonejs/midi`, como registro de lo que se pidió.

**Verify:**
1. `auto (command)` — `npm install && npm run format && npm run check` → código 0; pasan las pruebas de `sorted-search`, `tick-to-seconds` y `read-musical-work`.

**Suggested commit name:** `feat: read MIDI files into tracks timed in seconds`

---

### Step 3 — Importar un MIDI desde la pantalla

El lector no sirve de nada sin una forma de darle un archivo. También es el primer punto donde el usuario puede equivocarse, por lo que un archivo malo debe explicarse sin borrar la obra abierta.

**Left half-done:** al importar solo se ve el resumen de la obra. El paso 6 dibuja la preview.

**What we'll implement:**
- Create `importMidiFile`, which turns a `File` into an `ImportedWork` with `fileName` and `work`.
- Create `ImportMidiButton`, and `useMidiFileDrop` for dropping a file anywhere in the window.
- Create `formatPlaybackTime`, which writes seconds as `m:ss`.
- Make `App` show the file name, the number of tracks and the duration, or an error that keeps the current work.
- Set up Playwright with the import journey, and document its command.

**Modified** `package.json`
```diff
@@ -14,6 +14,7 @@
     "lint": "biome check",
     "format": "biome check --write",
     "test": "vitest run",
+    "test:e2e": "playwright test",
     "check": "npm run typecheck && npm run lint && npm run test"
   },
   "dependencies": {
@@ -23,6 +24,7 @@
   },
   "devDependencies": {
     "@biomejs/biome": "2.6.12",
+    "@playwright/test": "1.66.1",
     "@tailwindcss/vite": "4.3.5",
     "@types/node": "26.6.12",
     "@types/react": "19.3.4",
```

**Modified** `AGENTS.md`
```diff
@@ -9,6 +9,7 @@
 |---|---|
 | `npm run dev` | Starts the app at http://localhost:5173 |
 | `npm run check` | Types, linter and unit tests. Run it before every commit |
+| `npm run test:e2e` | Browser journeys. Needs `npx playwright install chromium` once. Add `-- --headed` to watch |
 | `npm run format` | Fixes formatting, import order and safe lint problems |
 | `npm run build` | Checks types and builds the static site into `dist/` |
 
@@ -33,7 +34,7 @@
   keep state between frames: seeking and exporting rely on it.
 - The interface, the code and its comments are in English.
 - Names are descriptive. Don't abbreviate.
-- Unit tests live next to the code as `*.test.ts`.
+- Unit tests live next to the code as `*.test.ts`; browser journeys, in `e2e/*.spec.ts`.
 - Don't rename the Worker: its name is part of the public address, and work saved
   in the browser is tied to that address.
 - Never commit MIDI files. Tests build their own.
```

**New** `src/shared/format-playback-time.ts`
```ts
/** Writes a time as minutes and seconds, for example 75.9 as "1:15". */
export function formatPlaybackTime(totalSeconds: number): string {
  const wholeSeconds = Math.floor(totalSeconds);
  const minutes = Math.floor(wholeSeconds / 60);
  const remainingSeconds = wholeSeconds % 60;
  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}
```

**New** `src/shared/format-playback-time.test.ts`
```ts
import { expect, it } from "vitest";
import { formatPlaybackTime } from "./format-playback-time";

it.each([
  { totalSeconds: 0, expectedText: "0:00" },
  { totalSeconds: 59.9, expectedText: "0:59" },
  { totalSeconds: 75.9, expectedText: "1:15" },
  { totalSeconds: 600, expectedText: "10:00" },
])("writes $totalSeconds seconds as $expectedText", ({ totalSeconds, expectedText }) => {
  expect(formatPlaybackTime(totalSeconds)).toBe(expectedText);
});
```

**New** `src/app/import-midi-file.ts`
```ts
import type { MusicalWork } from "../midi/musical-work";
import { readMusicalWork } from "../midi/read-musical-work";

export interface ImportedWork {
  fileName: string;
  work: MusicalWork;
}

export async function importMidiFile(file: File): Promise<ImportedWork> {
  const fileBytes = new Uint8Array(await file.arrayBuffer());
  const work = readMusicalWork(fileBytes);
  return { fileName: file.name, work };
}
```

**New** `src/app/ImportMidiButton.tsx`
```tsx
import { type ChangeEvent, useRef } from "react";

interface ImportMidiButtonProps {
  onFileSelected: (file: File) => void;
}

export function ImportMidiButton({ onFileSelected }: ImportMidiButtonProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleFileInputChange(event: ChangeEvent<HTMLInputElement>) {
    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
      onFileSelected(selectedFile);
    }
    // Without this, choosing the same file again would not fire a change event.
    event.target.value = "";
  }

  return (
    <>
      <button
        type="button"
        className="cursor-pointer rounded bg-accent px-3 py-1.5 font-medium text-accent-content"
        onClick={() => fileInputRef.current?.click()}
      >
        Import MIDI
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept=".mid,.midi"
        aria-label="MIDI file"
        className="hidden"
        onChange={handleFileInputChange}
      />
    </>
  );
}
```

**New** `src/app/use-midi-file-drop.ts`
```ts
import { useEffect, useEffectEvent } from "react";

/** Accepts a file dropped anywhere in the window. */
export function useMidiFileDrop(onFileDropped: (file: File) => void) {
  const notifyFileDropped = useEffectEvent(onFileDropped);

  useEffect(() => {
    function allowDrop(event: DragEvent) {
      event.preventDefault();
    }

    function handleDrop(event: DragEvent) {
      // Without this, the browser would leave the app and open the file.
      event.preventDefault();
      const droppedFile = event.dataTransfer?.files[0];
      if (droppedFile) {
        notifyFileDropped(droppedFile);
      }
    }

    window.addEventListener("dragover", allowDrop);
    window.addEventListener("drop", handleDrop);
    return () => {
      window.removeEventListener("dragover", allowDrop);
      window.removeEventListener("drop", handleDrop);
    };
  }, []);
}
```

**Modified** `src/app/App.tsx`
```diff
@@ -1,10 +1,55 @@
+import { useState } from "react";
+import { MidiImportError } from "../midi/read-musical-work";
+import { formatPlaybackTime } from "../shared/format-playback-time";
+import { ImportMidiButton } from "./ImportMidiButton";
+import { type ImportedWork, importMidiFile } from "./import-midi-file";
+import { useMidiFileDrop } from "./use-midi-file-drop";
+
 export function App() {
+  const [importedWork, setImportedWork] = useState<ImportedWork | null>(null);
+  const [importErrorMessage, setImportErrorMessage] = useState<string | null>(null);
+
+  async function handleMidiFile(file: File) {
+    try {
+      setImportedWork(await importMidiFile(file));
+      setImportErrorMessage(null);
+    } catch (error) {
+      setImportErrorMessage(
+        error instanceof MidiImportError ? error.message : "The file could not be read.",
+      );
+    }
+  }
+
+  useMidiFileDrop(handleMidiFile);
+
   return (
     <div className="flex h-dvh flex-col bg-surface text-content">
       <header className="flex items-center gap-4 border-b border-outline px-4 py-3">
         <h1 className="font-semibold">MIDI Project Visualizer</h1>
+        <ImportMidiButton onFileSelected={handleMidiFile} />
+        {importedWork && <WorkSummary importedWork={importedWork} />}
       </header>
-      <main className="flex min-h-0 flex-1 flex-col gap-4 p-4" />
+      {importErrorMessage && (
+        <p role="alert" className="bg-danger-surface px-4 py-2 text-danger-content">
+          {importErrorMessage}
+        </p>
+      )}
+      <main className="flex min-h-0 flex-1 flex-col gap-4 p-4">
+        {!importedWork && (
+          <p className="m-auto text-content-muted">Import a MIDI file, or drop it here.</p>
+        )}
+      </main>
     </div>
   );
 }
+
+function WorkSummary({ importedWork }: { importedWork: ImportedWork }) {
+  const { fileName, work } = importedWork;
+  const trackCount = work.tracks.length;
+  const trackCountText = trackCount === 1 ? "1 track" : `${trackCount} tracks`;
+  return (
+    <p className="truncate text-content-muted">
+      {`${fileName} · ${trackCountText} · ${formatPlaybackTime(work.durationSeconds)}`}
+    </p>
+  );
+}
```

**New** `playwright.config.ts`
```ts
import { defineConfig, devices } from "@playwright/test";

const APP_URL = "http://localhost:5173";

export default defineConfig({
  testDir: "e2e",
  use: {
    baseURL: APP_URL,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev -- --port 5173 --strictPort",
    url: APP_URL,
    reuseExistingServer: true,
  },
});
```

**New** `e2e/import-midi.spec.ts`
```ts
import { expect, type Page, test } from "@playwright/test";
import {
  createMidiFileBytes,
  createNoteOff,
  createNoteOn,
  createTrackName,
} from "../test-support/midi-file-builder";

const VALID_MIDI_BYTES = createMidiFileBytes([
  [createTrackName("Violins"), createNoteOn(0, 72), createNoteOff(9600, 72)],
  [createTrackName("Cellos"), createNoteOn(0, 48), createNoteOff(9600, 48)],
]);

async function importFile(page: Page, name: string, bytes: Uint8Array) {
  await page
    .getByLabel("MIDI file")
    .setInputFiles({ name, mimeType: "audio/midi", buffer: Buffer.from(bytes) });
}

test("shows a summary of the imported work", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Import a MIDI file, or drop it here.")).toBeVisible();

  await importFile(page, "quartet.mid", VALID_MIDI_BYTES);

  await expect(page.getByText("quartet.mid · 2 tracks · 0:10")).toBeVisible();
});

test("explains an invalid file and keeps the current work", async ({ page }) => {
  await page.goto("/");
  await importFile(page, "quartet.mid", VALID_MIDI_BYTES);

  await importFile(page, "notes.mid", new TextEncoder().encode("This is plain text."));

  await expect(page.getByRole("alert")).toHaveText("This file is not a valid MIDI file.");
  await expect(page.getByText("quartet.mid · 2 tracks · 0:10")).toBeVisible();

  await importFile(page, "quartet.mid", VALID_MIDI_BYTES);
  await expect(page.getByRole("alert")).toBeHidden();
});

test("imports a file dropped on the window", async ({ page }) => {
  await page.goto("/");
  const dataTransfer = await page.evaluateHandle((bytes) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([new Uint8Array(bytes)], "dropped.mid"));
    return transfer;
  }, Array.from(VALID_MIDI_BYTES));

  await page.dispatchEvent("main", "drop", { dataTransfer });

  await expect(page.getByText("dropped.mid · 2 tracks · 0:10")).toBeVisible();
});
```

**Concepto: `useEffectEvent`.** Los listeners se registran una vez, pero deben llamar siempre a la versión actual de la función recibida. [`useEffectEvent`](https://react.dev/reference/react/useEffectEvent) entrega eso sin volver a registrarlos en cada render.

**La trampa:** soltar un archivo sin `preventDefault` hace que Chrome abandone la app para abrirlo. Hay que cancelar `dragover` y también `drop`.

**Known uncertainty.** Biome podría pedir `notifyFileDropped` como dependencia del efecto. React indica no incluirla. Si ocurre, se desactiva `useExhaustiveDependencies` en esa línea, con ese motivo.

**Verify:**
1. `auto (command)` — `npm install && npm run format && npm run check` → código 0.
2. `auto (command)` — `npx playwright install chromium`, luego `npm run test:e2e` → pasan 3 recorridos.
3. `auto (browser)` — importa un MIDI válido y luego un archivo que no es MIDI.
   - **Needs:** los mismos archivos que construye `e2e/import-midi.spec.ts`.
   - **Consequences:** none: read only. El archivo se lee en memoria y no se guarda ni se envía.
   - **Undo:** not needed.
   - **Steps:** 1. Abrir http://localhost:5173. Expected: «Import a MIDI file, or drop it here.». 2. Elegir `quartet.mid` en el campo «MIDI file». Expected: «quartet.mid · 2 tracks · 0:10». 3. Elegir `notes.mid`, que contiene texto. Expected: el aviso «This file is not a valid MIDI file.» y el resumen de `quartet.mid` sigue visible.
   - **Look yourself at:** que el error se distinga y no tape el encabezado.

**Suggested commit name:** `feat: import a MIDI file from the browser`

---

### Step 4 — Avisar en navegadores no compatibles

La app se garantiza solo en Chrome y Edge de computador. Sin aviso, alguien en Firefox creería que un fallo es culpa de su MIDI.

**What we'll implement:**
- Create `isSupportedDesktopBrowser`, which accepts only the brands Google Chrome and Microsoft Edge outside mobile devices.
- Create `UnsupportedBrowserNotice`, which can be dismissed and never blocks the app.
- Show it in `App`, below the header.

**New** `src/browser-support/supported-browser.ts`
```ts
export interface UserAgentData {
  brands: readonly { brand: string }[];
  mobile: boolean;
}

const SUPPORTED_BRANDS = ["Google Chrome", "Microsoft Edge"];

/** Firefox and Safari don't provide this data, so its absence means "not supported". */
export function isSupportedDesktopBrowser(userAgentData: UserAgentData | undefined): boolean {
  if (!userAgentData || userAgentData.mobile) {
    return false;
  }
  return userAgentData.brands.some(({ brand }) => SUPPORTED_BRANDS.includes(brand));
}

export function readUserAgentData(): UserAgentData | undefined {
  return (navigator as Navigator & { userAgentData?: UserAgentData }).userAgentData;
}
```

**New** `src/browser-support/supported-browser.test.ts`
```ts
import { describe, expect, it } from "vitest";
import { isSupportedDesktopBrowser } from "./supported-browser";

describe("isSupportedDesktopBrowser", () => {
  it.each(["Google Chrome", "Microsoft Edge"])("accepts %s on a computer", (brand) => {
    const brands = [{ brand: "Chromium" }, { brand }];

    expect(isSupportedDesktopBrowser({ brands, mobile: false })).toBe(true);
  });

  it("rejects Chrome on a phone", () => {
    expect(isSupportedDesktopBrowser({ brands: [{ brand: "Google Chrome" }], mobile: true })).toBe(
      false,
    );
  });

  it("rejects other browsers based on Chromium", () => {
    const brands = [{ brand: "Chromium" }, { brand: "Opera" }];

    expect(isSupportedDesktopBrowser({ brands, mobile: false })).toBe(false);
  });

  it("rejects browsers that don't identify themselves this way", () => {
    expect(isSupportedDesktopBrowser(undefined)).toBe(false);
  });
});
```

**New** `src/browser-support/UnsupportedBrowserNotice.tsx`
```tsx
import { useState } from "react";
import { isSupportedDesktopBrowser, readUserAgentData } from "./supported-browser";

export function UnsupportedBrowserNotice() {
  const [isVisible, setIsVisible] = useState(
    () => !isSupportedDesktopBrowser(readUserAgentData()),
  );

  if (!isVisible) {
    return null;
  }
  return (
    <div
      role="status"
      className="flex items-center justify-between gap-4 bg-warning-surface px-4 py-2 text-warning-content"
    >
      <p>This app might not work in your browser. Use Chrome or Edge on a computer.</p>
      <button
        type="button"
        className="cursor-pointer font-medium underline"
        onClick={() => setIsVisible(false)}
      >
        Dismiss
      </button>
    </div>
  );
}
```

**Modified** `src/app/App.tsx`
```diff
@@ -1,4 +1,5 @@
 import { useState } from "react";
+import { UnsupportedBrowserNotice } from "../browser-support/UnsupportedBrowserNotice";
 import { MidiImportError } from "../midi/read-musical-work";
 import { formatPlaybackTime } from "../shared/format-playback-time";
 import { ImportMidiButton } from "./ImportMidiButton";
@@ -29,6 +30,7 @@
         <ImportMidiButton onFileSelected={handleMidiFile} />
         {importedWork && <WorkSummary importedWork={importedWork} />}
       </header>
+      <UnsupportedBrowserNotice />
       {importErrorMessage && (
         <p role="alert" className="bg-danger-surface px-4 py-2 text-danger-content">
           {importErrorMessage}
```

**New** `e2e/browser-support.spec.ts`
```ts
import { expect, type Page, test } from "@playwright/test";

const NOTICE_TEXT = "This app might not work in your browser. Use Chrome or Edge on a computer.";

async function identifyBrowserAs(page: Page, brand: string) {
  await page.addInitScript((brandToReport) => {
    Object.defineProperty(Navigator.prototype, "userAgentData", {
      configurable: true,
      get: () => ({ brands: [{ brand: brandToReport }], mobile: false }),
    });
  }, brand);
}

test("warns in another browser, and the notice can be dismissed", async ({ page }) => {
  await identifyBrowserAs(page, "Opera");
  await page.goto("/");
  await expect(page.getByText(NOTICE_TEXT)).toBeVisible();

  await page.getByRole("button", { name: "Dismiss" }).click();

  await expect(page.getByText(NOTICE_TEXT)).toBeHidden();
  await expect(page.getByRole("button", { name: "Import MIDI" })).toBeVisible();
});

test("does not warn in Chrome", async ({ page }) => {
  await identifyBrowserAs(page, "Google Chrome");
  await page.goto("/");

  await expect(page.getByRole("button", { name: "Import MIDI" })).toBeVisible();
  await expect(page.getByText(NOTICE_TEXT)).toBeHidden();
});
```

**El camino descartado:** buscar «Chrome» en `navigator.userAgent`. Opera, Brave y otros también lo incluyen. [`userAgentData`](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/userAgentData) informa la marca real.

**La trampa:** `userAgentData` solo existe en `localhost` y HTTPS. Si abres la app por la IP de la red local, el aviso aparecerá también en Chrome.

**Verify:**
1. `auto (command)` — `npm run format && npm run check` → código 0.
2. `auto (command)` — `npm run test:e2e` → pasan 5 recorridos.
3. `manual` — 1. Abrir http://localhost:5173 en Chrome de Windows. Expected: sin aviso. 2. Abrirla en Firefox, si está instalado. Expected: aviso visible, que se cierra con «Dismiss». Playwright solo simula la marca; esto comprueba la que informa cada navegador.

**Suggested commit name:** `feat: warn in unsupported browsers`

---

### Step 5 — Calcular qué notas se ven en cada instante

Esta es la parte central de la preview: dada una obra y un segundo, entrega rectángulos. No sabe nada de PixiJS ni de React, así que se prueba con números.

**What we'll implement:**
- Create `videoTheme`, the only file with the video's colors and sizes, measured on a 1920×1080 frame.
- Create `createTrackColor`, which gives each track a hue far from the previous one.
- Create `createNoteTimeline`, which merges the notes of all tracks in order and leaves out those beyond the 88 keys.
- Create `computeVisibleNoteRectangles`, which returns the rectangles for an instant, cut at the "now" line.

**New** `src/video/video-theme.ts`
```ts
/**
 * The only place that defines what the video looks like. Sizes are in pixels of
 * the frame below; the renderer scales them to the real resolution. The app's
 * interface has its own theme in src/styles/interface-theme.css.
 */
export interface VideoTheme {
  frame: { width: number; height: number };
  backgroundColor: string;
  nowLine: { color: string; thickness: number; distanceFromBottom: number };
  notes: {
    /** Seconds of music between the top of the frame and the "now" line. */
    visibleSecondsAhead: number;
    /** Empty space around each note, so that repeated notes look separate. */
    gap: number;
    /** Keeps very short notes, such as percussion, visible. */
    minimumHeight: number;
  };
  trackColors: {
    /** Hue of the first track, in degrees. */
    firstHue: number;
    /** Degrees between one track and the next. The golden angle never repeats a hue. */
    hueStep: number;
    /** Percentages. */
    saturation: number;
    lightness: number;
  };
}

export const videoTheme: VideoTheme = {
  frame: { width: 1920, height: 1080 },
  backgroundColor: "#0b0d12",
  nowLine: { color: "#ffffff", thickness: 3, distanceFromBottom: 162 },
  notes: { visibleSecondsAhead: 4, gap: 2, minimumHeight: 8 },
  trackColors: { firstHue: 210, hueStep: 137.508, saturation: 75, lightness: 62 },
};
```

**New** `src/video/track-colors.ts`
```ts
import type { VideoTheme } from "./video-theme";

/** Returns a CSS color whose hue is far from those of the neighboring tracks. */
export function createTrackColor(
  trackIndex: number,
  { firstHue, hueStep, saturation, lightness }: VideoTheme["trackColors"],
): string {
  const hue = (firstHue + trackIndex * hueStep) % 360;
  return `hsl(${hue.toFixed(3)}, ${saturation}%, ${lightness}%)`;
}
```

**New** `src/video/track-colors.test.ts`
```ts
import { expect, it } from "vitest";
import { createTrackColor } from "./track-colors";
import { videoTheme } from "./video-theme";

it("starts with the first hue of the theme", () => {
  const trackColors = { firstHue: 210, hueStep: 100, saturation: 75, lightness: 62 };

  expect(createTrackColor(0, trackColors)).toBe("hsl(210.000, 75%, 62%)");
  expect(createTrackColor(2, trackColors)).toBe("hsl(50.000, 75%, 62%)");
});

it("gives 100 tracks different colors", () => {
  const colors = Array.from({ length: 100 }, (_, trackIndex) =>
    createTrackColor(trackIndex, videoTheme.trackColors),
  );

  expect(new Set(colors).size).toBe(100);
});
```

**New** `src/video/piano-roll-layout.ts`
```ts
import type { MusicalNote, MusicalWork } from "../midi/musical-work";
import { countSortedItemsUpTo } from "../shared/sorted-search";
import type { VideoTheme } from "./video-theme";

const LOWEST_PIANO_PITCH = 21;
const HIGHEST_PIANO_PITCH = 108;
const PIANO_KEY_COUNT = HIGHEST_PIANO_PITCH - LOWEST_PIANO_PITCH + 1;

interface TimelineNote extends MusicalNote {
  trackIndex: number;
}

export interface NoteTimeline {
  /** The notes of every track within the piano's range, sorted by start time. */
  notes: TimelineNote[];
  longestNoteSeconds: number;
}

export interface NoteRectangle {
  trackIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export function createNoteTimeline(work: MusicalWork): NoteTimeline {
  const notes = work.tracks
    .flatMap((track, trackIndex) => track.notes.map((note) => ({ ...note, trackIndex })))
    .filter((note) => note.pitch >= LOWEST_PIANO_PITCH && note.pitch <= HIGHEST_PIANO_PITCH)
    .sort((first, second) => first.startSeconds - second.startSeconds);
  const longestNoteSeconds = notes.reduce(
    (longest, note) => Math.max(longest, note.durationSeconds),
    0,
  );
  return { notes, longestNoteSeconds };
}

/** Notes fall toward the "now" line and are cut there, as if the line consumed them. */
export function computeVisibleNoteRectangles(
  timeline: NoteTimeline,
  timeSeconds: number,
  theme: VideoTheme,
): NoteRectangle[] {
  const { frame, nowLine, notes: noteTheme } = theme;
  const nowLineY = frame.height - nowLine.distanceFromBottom;
  const pixelsPerSecond = nowLineY / noteTheme.visibleSecondsAhead;
  const minimumDrawnSeconds = noteTheme.minimumHeight / pixelsPerSecond;
  const keyWidth = frame.width / PIANO_KEY_COUNT;

  // Notes before the first index have ended, even the longest one. Notes from the
  // last index on have not reached the top of the frame yet.
  const longestDrawnSeconds = Math.max(timeline.longestNoteSeconds, minimumDrawnSeconds);
  const firstIndex = countSortedItemsUpTo(
    timeline.notes,
    timeSeconds - longestDrawnSeconds,
    (note) => note.startSeconds,
  );
  const endIndex = countSortedItemsUpTo(
    timeline.notes,
    timeSeconds + noteTheme.visibleSecondsAhead,
    (note) => note.startSeconds,
  );

  const rectangles: NoteRectangle[] = [];
  for (let index = firstIndex; index < endIndex; index += 1) {
    const note = timeline.notes[index];
    const drawnSeconds = Math.max(note.durationSeconds, minimumDrawnSeconds);
    const secondsUntilStart = note.startSeconds - timeSeconds;
    const secondsUntilEnd = secondsUntilStart + drawnSeconds;
    const bottom = nowLineY - Math.max(secondsUntilStart, 0) * pixelsPerSecond;
    const top = Math.max(nowLineY - secondsUntilEnd * pixelsPerSecond + noteTheme.gap, 0);
    if (top < bottom) {
      rectangles.push({
        trackIndex: note.trackIndex,
        x: (note.pitch - LOWEST_PIANO_PITCH) * keyWidth + noteTheme.gap / 2,
        y: top,
        width: keyWidth - noteTheme.gap,
        height: bottom - top,
      });
    }
  }
  return rectangles;
}
```

**New** `src/video/piano-roll-layout.test.ts`
```ts
import { describe, expect, it } from "vitest";
import type { MusicalNote } from "../midi/musical-work";
import { computeVisibleNoteRectangles, createNoteTimeline } from "./piano-roll-layout";
import { type VideoTheme, videoTheme } from "./video-theme";

/** Round numbers: each key is 10 pixels wide, each second 100 tall, and "now" is at 400. */
const testTheme: VideoTheme = {
  ...videoTheme,
  frame: { width: 880, height: 500 },
  nowLine: { ...videoTheme.nowLine, distanceFromBottom: 100 },
  notes: { visibleSecondsAhead: 4, gap: 0, minimumHeight: 10 },
};

function computeRectanglesOfNotes(notes: MusicalNote[], timeSeconds: number) {
  const timeline = createNoteTimeline({
    tracks: [{ name: "Violins", notes }],
    durationSeconds: 100,
  });
  return computeVisibleNoteRectangles(timeline, timeSeconds, testTheme);
}

describe("computeVisibleNoteRectangles", () => {
  it("places a future note above the line, by pitch and time", () => {
    const rectangles = computeRectanglesOfNotes(
      [{ pitch: 23, startSeconds: 1, durationSeconds: 2 }],
      0,
    );

    expect(rectangles).toEqual([{ trackIndex: 0, x: 20, y: 100, width: 10, height: 200 }]);
  });

  it("cuts a sounding note at the line", () => {
    const rectangles = computeRectanglesOfNotes(
      [{ pitch: 21, startSeconds: 0, durationSeconds: 2 }],
      1.5,
    );

    expect(rectangles).toEqual([{ trackIndex: 0, x: 0, y: 350, width: 10, height: 50 }]);
  });

  it("cuts a note taller than the frame at the top", () => {
    const rectangles = computeRectanglesOfNotes(
      [{ pitch: 21, startSeconds: 0, durationSeconds: 50 }],
      1,
    );

    expect(rectangles).toEqual([{ trackIndex: 0, x: 0, y: 0, width: 10, height: 400 }]);
  });

  it("omits notes that ended or are too far ahead", () => {
    const notes = [
      { pitch: 60, startSeconds: 0, durationSeconds: 1 },
      { pitch: 60, startSeconds: 20, durationSeconds: 1 },
    ];

    expect(computeRectanglesOfNotes(notes, 10)).toEqual([]);
  });

  it("keeps a long note that started before many short ones", () => {
    const shortNotes = Array.from({ length: 50 }, (_, index) => ({
      pitch: 60,
      startSeconds: 1 + index * 0.5,
      durationSeconds: 0.25,
    }));
    const pedalNote = { pitch: 21, startSeconds: 0, durationSeconds: 40 };

    const rectangles = computeRectanglesOfNotes([pedalNote, ...shortNotes], 30);

    expect(rectangles).toEqual([{ trackIndex: 0, x: 0, y: 0, width: 10, height: 400 }]);
  });

  it("gives very short notes the minimum height", () => {
    const [rectangle] = computeRectanglesOfNotes(
      [{ pitch: 60, startSeconds: 1, durationSeconds: 0 }],
      0,
    );

    expect(rectangle.height).toBeCloseTo(10);
  });

  it("omits pitches outside the 88 keys", () => {
    const notes = [20, 21, 108, 109].map((pitch) => ({
      pitch,
      startSeconds: 0,
      durationSeconds: 1,
    }));

    expect(computeRectanglesOfNotes(notes, 0)).toHaveLength(2);
  });
});
```

**Qué observar:**

- **El tema se recibe como argumento.** Las pruebas usan uno con números redondos, y los pasos siguientes podrán pasar uno distinto por proyecto sin tocar el cálculo.
- **Buscar solo por inicio no basta.** Una nota pedal de 40 segundos empezó mucho antes que las cortas. Por eso la búsqueda retrocede lo que dura la nota más larga. Es el error típico aquí, y tiene su prueba.
- **Todas las teclas miden lo mismo.** Es lo más simple mientras no haya teclado. El paso 10 decidirá si las negras son más angostas, y solo cambiaría este archivo.
- Donde dos notas se superponen, queda encima la que empieza después. El paso 12 permitirá elegir.

**Verify:**
1. `auto (command)` — `npm run format && npm run check` → código 0; pasan las pruebas de `track-colors` y `piano-roll-layout`.

**Suggested commit name:** `feat: compute the visible notes of each video frame`

---

### Step 6 — Dibujar la preview

Los rectángulos ya existen como números; ahora PixiJS los lleva a la pantalla.

**Left half-done:** la preview muestra solo el segundo 0. El paso 7 la pone en movimiento.

**What we'll implement:**
- Create `createPianoRollRenderer`, the only code that uses PixiJS, with `renderFrame`, `resize` and `destroy`.
- Create `createPianoRollScene`, which prepares the timeline and track colors once per work.
- Create `useAnimationFrame`, which calls a function on every browser frame.
- Create `PianoRollPreview`, which owns the canvas, follows the container's size and explains when drawing isn't possible.
- Show the preview in `App`, as large as fits in 16:9.

**Modified** `package.json`
```diff
@@ -19,6 +19,7 @@
   },
   "dependencies": {
     "midi-file": "1.2.4",
+    "pixi.js": "8.24.0",
     "react": "19.3.1",
     "react-dom": "19.3.1"
   },
```

**New** `src/shared/use-animation-frame.ts`
```ts
import { useEffect, useEffectEvent } from "react";

/** Calls the function before each browser repaint, with the frame's timestamp. */
export function useAnimationFrame(onFrame: (timestampMilliseconds: number) => void) {
  const handleFrame = useEffectEvent(onFrame);

  useEffect(() => {
    let requestId = requestAnimationFrame(function runFrame(timestampMilliseconds) {
      handleFrame(timestampMilliseconds);
      requestId = requestAnimationFrame(runFrame);
    });
    return () => cancelAnimationFrame(requestId);
  }, []);
}
```

**New** `src/video/piano-roll-renderer.ts`
```ts
import { autoDetectRenderer, Color, Container, Sprite, Texture } from "pixi.js";
import type { MusicalWork } from "../midi/musical-work";
import {
  computeVisibleNoteRectangles,
  createNoteTimeline,
  type NoteTimeline,
} from "./piano-roll-layout";
import { createTrackColor } from "./track-colors";
import type { VideoTheme } from "./video-theme";

/** Everything a frame needs besides the time. Prepared once per work. */
export interface PianoRollScene {
  timeline: NoteTimeline;
  /** One RGB number per track, so frames don't parse color text. */
  trackColors: number[];
}

export interface PianoRollRenderer {
  renderFrame: (scene: PianoRollScene, timeSeconds: number) => void;
  /** Sets the size of the drawing, in real pixels. */
  resize: (widthInPixels: number, heightInPixels: number) => void;
  destroy: () => void;
}

export function createPianoRollScene(work: MusicalWork, theme: VideoTheme): PianoRollScene {
  return {
    timeline: createNoteTimeline(work),
    trackColors: work.tracks.map((_, trackIndex) =>
      new Color(createTrackColor(trackIndex, theme.trackColors)).toNumber(),
    ),
  };
}

export async function createPianoRollRenderer(
  canvas: HTMLCanvasElement,
  theme: VideoTheme,
): Promise<PianoRollRenderer> {
  const pixiRenderer = await autoDetectRenderer({
    canvas,
    width: theme.frame.width,
    height: theme.frame.height,
    background: theme.backgroundColor,
    preference: "webgl",
    antialias: true,
  });

  const stage = new Container();
  const noteLayer = new Container();
  stage.addChild(noteLayer, createNowLine(theme));
  const noteSprites: Sprite[] = [];

  function getNoteSprite(spriteIndex: number): Sprite {
    const existingSprite = noteSprites[spriteIndex];
    if (existingSprite) {
      return existingSprite;
    }
    const newSprite = new Sprite(Texture.WHITE);
    noteSprites.push(newSprite);
    noteLayer.addChild(newSprite);
    return newSprite;
  }

  return {
    renderFrame(scene, timeSeconds) {
      const rectangles = computeVisibleNoteRectangles(scene.timeline, timeSeconds, theme);
      for (const [spriteIndex, rectangle] of rectangles.entries()) {
        const noteSprite = getNoteSprite(spriteIndex);
        noteSprite.visible = true;
        noteSprite.tint = scene.trackColors[rectangle.trackIndex];
        noteSprite.position.set(rectangle.x, rectangle.y);
        noteSprite.setSize(rectangle.width, rectangle.height);
      }
      for (const unusedSprite of noteSprites.slice(rectangles.length)) {
        unusedSprite.visible = false;
      }
      pixiRenderer.render({ container: stage });
    },
    resize(widthInPixels, heightInPixels) {
      pixiRenderer.resize(widthInPixels, heightInPixels);
      stage.scale.set(widthInPixels / theme.frame.width, heightInPixels / theme.frame.height);
    },
    destroy() {
      stage.destroy({ children: true });
      pixiRenderer.destroy();
    },
  };
}

function createNowLine({ frame, nowLine }: VideoTheme): Sprite {
  const nowLineSprite = new Sprite(Texture.WHITE);
  nowLineSprite.tint = nowLine.color;
  nowLineSprite.position.set(0, frame.height - nowLine.distanceFromBottom);
  nowLineSprite.setSize(frame.width, nowLine.thickness);
  return nowLineSprite;
}
```

**New** `src/video/PianoRollPreview.tsx`
```tsx
import { useEffect, useMemo, useRef, useState } from "react";
import type { MusicalWork } from "../midi/musical-work";
import { useAnimationFrame } from "../shared/use-animation-frame";
import {
  createPianoRollRenderer,
  createPianoRollScene,
  type PianoRollRenderer,
} from "./piano-roll-renderer";
import { videoTheme } from "./video-theme";

interface PianoRollPreviewProps {
  work: MusicalWork;
  getPositionSeconds: () => number;
}

export function PianoRollPreview({ work, getPositionSeconds }: PianoRollPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [renderer, setRenderer] = useState<PianoRollRenderer | null>(null);
  const [hasDrawingFailed, setHasDrawingFailed] = useState(false);
  const scene = useMemo(() => createPianoRollScene(work, videoTheme), [work]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    // A canvas can't be reused once its renderer is destroyed, so each mount creates its own.
    const canvas = document.createElement("canvas");
    canvas.className = "absolute inset-0 h-full w-full";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "Piano roll preview");
    container.append(canvas);

    let isUnmounted = false;
    let createdRenderer: PianoRollRenderer | null = null;
    createPianoRollRenderer(canvas, videoTheme).then(
      (newRenderer) => {
        if (isUnmounted) {
          newRenderer.destroy();
          return;
        }
        createdRenderer = newRenderer;
        setRenderer(newRenderer);
      },
      () => {
        if (!isUnmounted) {
          setHasDrawingFailed(true);
        }
      },
    );

    return () => {
      isUnmounted = true;
      setRenderer(null);
      createdRenderer?.destroy();
      canvas.remove();
    };
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !renderer) {
      return;
    }
    const resizeObserver = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) {
        renderer.resize(
          Math.round(width * window.devicePixelRatio),
          Math.round(height * window.devicePixelRatio),
        );
      }
    });
    resizeObserver.observe(container);
    return () => resizeObserver.disconnect();
  }, [renderer]);

  useAnimationFrame(() => renderer?.renderFrame(scene, getPositionSeconds()));

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center [container-type:size]">
      <div
        ref={containerRef}
        className="relative aspect-video w-[min(100cqw,calc(100cqh*16/9))] overflow-hidden"
      >
        {hasDrawingFailed && (
          <p role="alert" className="p-4 text-danger-content">
            Your browser could not draw the preview. Check that hardware acceleration is on.
          </p>
        )}
      </div>
    </div>
  );
}
```

**Modified** `src/app/App.tsx`
```diff
@@ -2,6 +2,7 @@
 import { UnsupportedBrowserNotice } from "../browser-support/UnsupportedBrowserNotice";
 import { MidiImportError } from "../midi/read-musical-work";
 import { formatPlaybackTime } from "../shared/format-playback-time";
+import { PianoRollPreview } from "../video/PianoRollPreview";
 import { ImportMidiButton } from "./ImportMidiButton";
 import { type ImportedWork, importMidiFile } from "./import-midi-file";
 import { useMidiFileDrop } from "./use-midi-file-drop";
@@ -37,7 +38,9 @@
         </p>
       )}
       <main className="flex min-h-0 flex-1 flex-col gap-4 p-4">
-        {!importedWork && (
+        {importedWork ? (
+          <PianoRollPreview work={importedWork.work} getPositionSeconds={() => 0} />
+        ) : (
           <p className="m-auto text-content-muted">Import a MIDI file, or drop it here.</p>
         )}
       </main>
```

**Qué observar:**

- **Un solo sistema de medidas.** Todo se calcula en 1920×1080 y `stage.scale` lo lleva al tamaño real. Así la preview pequeña y el futuro video en 4K muestran lo mismo.
- **Los sprites se reutilizan.** Crear miles por cuadro obligaría al navegador a limpiar memoria a mitad de la animación, y eso se ve como tirones.
- **La trampa de `StrictMode`:** en desarrollo, React monta, desmonta y vuelve a montar cada componente. Como PixiJS se inicia de forma asíncrona, puede terminar después del desmontaje. De eso se ocupa `isUnmounted`.

**Known uncertainty.** No está comprobado que dos renderers de PixiJS convivan bien durante el doble montaje de `StrictMode`. Se verá en la consola en este Verify. Si falla, `PianoRollPreview` esperará a que el primero se destruya antes de crear el segundo.

**Verify:**
1. `auto (command)` — `npm install && npm run format && npm run check` → código 0.
2. `auto (command)` — `npm run test:e2e` → siguen pasando los 5 recorridos.
3. `auto (browser)` — importa una obra y observa el primer instante.
   - **Needs:** un MIDI de 2 pistas creado con `test-support/midi-file-builder.ts`, con notas que empiezan en los segundos 0, 1, 2 y 3.
   - **Consequences:** none: read only.
   - **Undo:** not needed.
   - **Steps:** 1. Abrir http://localhost:5173 e importar el archivo. Expected: aparece la imagen «Piano roll preview», con notas de 2 colores sobre una línea blanca, y la consola no tiene errores. 2. Achicar la ventana a 900×600. Expected: la preview sigue completa y su ancho dividido por su alto es 1,78 (±0,01).
   - **Look yourself at:** que los colores se distingan, que los bordes se vean nítidos y que nada se deforme.

**Suggested commit name:** `feat: draw the piano roll preview`

---

### Step 7 — Reproducir, pausar y saltar

El dibujo ya acepta cualquier instante. Falta quien diga cuál.

**What we'll implement:**
- Create `PlaybackClock` with `play`, `pause`, `seekTo`, `getPositionSeconds` and `isPlaying`; it stops at the end, and playing again restarts.
- Create `PlaybackControls` with the play/pause button, the seek bar and the current and total time.
- Create `usePlaybackShortcuts`: Space plays or pauses, the arrows jump 5 seconds and Home returns to the start.
- Give each `ImportedWork` its own `clock`, so that importing always starts paused at the beginning.
- Test the clock and the full playback journey.

**Modified** `package.json`
```diff
@@ -20,6 +20,7 @@
   "dependencies": {
     "midi-file": "1.2.4",
     "pixi.js": "8.24.0",
+    "radix-ui": "1.10.1",
     "react": "19.3.1",
     "react-dom": "19.3.1"
   },
```

**New** `src/playback/playback-clock.ts`
```ts
/**
 * Knows the current position of a work. It derives the position from the system
 * clock instead of adding up frames, so slow frames never delay the music.
 */
export class PlaybackClock {
  readonly durationSeconds: number;
  readonly #getNowMilliseconds: () => number;
  /** The position when playback last started, or where it is paused. */
  #anchorPositionSeconds = 0;
  /** When playback last started, or null while paused. */
  #startedAtMilliseconds: number | null = null;

  constructor(durationSeconds: number, getNowMilliseconds = () => performance.now()) {
    this.durationSeconds = durationSeconds;
    this.#getNowMilliseconds = getNowMilliseconds;
  }

  getPositionSeconds(): number {
    if (this.#startedAtMilliseconds === null) {
      return this.#anchorPositionSeconds;
    }
    const elapsedSeconds = (this.#getNowMilliseconds() - this.#startedAtMilliseconds) / 1000;
    return this.#limitToWork(this.#anchorPositionSeconds + elapsedSeconds);
  }

  isPlaying(): boolean {
    return (
      this.#startedAtMilliseconds !== null && this.getPositionSeconds() < this.durationSeconds
    );
  }

  /** Continues from the current position, or from the start when the work has ended. */
  play() {
    if (this.isPlaying()) {
      return;
    }
    const positionSeconds = this.getPositionSeconds();
    this.#anchorPositionSeconds = positionSeconds < this.durationSeconds ? positionSeconds : 0;
    this.#startedAtMilliseconds = this.#getNowMilliseconds();
  }

  pause() {
    this.#anchorPositionSeconds = this.getPositionSeconds();
    this.#startedAtMilliseconds = null;
  }

  /** Jumps to a position and keeps playing or paused, as it was. */
  seekTo(positionSeconds: number) {
    const wasPlaying = this.isPlaying();
    this.#anchorPositionSeconds = this.#limitToWork(positionSeconds);
    this.#startedAtMilliseconds = wasPlaying ? this.#getNowMilliseconds() : null;
  }

  #limitToWork(positionSeconds: number): number {
    return Math.min(Math.max(positionSeconds, 0), this.durationSeconds);
  }
}
```

**New** `src/playback/playback-clock.test.ts`
```ts
import { beforeEach, describe, expect, it } from "vitest";
import { PlaybackClock } from "./playback-clock";

describe("PlaybackClock", () => {
  let nowMilliseconds: number;
  let clock: PlaybackClock;

  beforeEach(() => {
    nowMilliseconds = 5000;
    clock = new PlaybackClock(10, () => nowMilliseconds);
  });

  function advanceSeconds(seconds: number) {
    nowMilliseconds += seconds * 1000;
  }

  it("starts paused at the beginning", () => {
    advanceSeconds(3);

    expect(clock.isPlaying()).toBe(false);
    expect(clock.getPositionSeconds()).toBe(0);
  });

  it("advances while playing and stays still while paused", () => {
    clock.play();
    advanceSeconds(3);
    clock.pause();
    advanceSeconds(4);

    expect(clock.getPositionSeconds()).toBe(3);

    clock.play();
    advanceSeconds(1);
    expect(clock.getPositionSeconds()).toBe(4);
  });

  it("keeps playing after a jump", () => {
    clock.play();
    clock.seekTo(6);
    advanceSeconds(1);

    expect(clock.isPlaying()).toBe(true);
    expect(clock.getPositionSeconds()).toBe(7);
  });

  it("stays paused after a jump", () => {
    clock.seekTo(6);
    advanceSeconds(1);

    expect(clock.isPlaying()).toBe(false);
    expect(clock.getPositionSeconds()).toBe(6);
  });

  it("stops at the end and starts over on the next play", () => {
    clock.play();
    advanceSeconds(30);
    expect(clock.isPlaying()).toBe(false);
    expect(clock.getPositionSeconds()).toBe(10);

    clock.play();
    advanceSeconds(1);
    expect(clock.getPositionSeconds()).toBe(1);
  });

  it("limits jumps to the work", () => {
    clock.seekTo(-5);
    expect(clock.getPositionSeconds()).toBe(0);

    clock.seekTo(50);
    expect(clock.getPositionSeconds()).toBe(10);
  });
});
```

**New** `src/playback/toggle-playback.ts`
```ts
import type { PlaybackClock } from "./playback-clock";

export function togglePlayback(clock: PlaybackClock) {
  if (clock.isPlaying()) {
    clock.pause();
  } else {
    clock.play();
  }
}
```

**New** `src/playback/use-playback-shortcuts.ts`
```ts
import { useEffect } from "react";
import type { PlaybackClock } from "./playback-clock";
import { togglePlayback } from "./toggle-playback";

const JUMP_SECONDS = 5;

export function usePlaybackShortcuts(clock: PlaybackClock) {
  useEffect(() => {
    function runShortcut(event: KeyboardEvent): boolean {
      switch (event.key) {
        case " ":
          // Holding the key down must not toggle playback over and over.
          if (!event.repeat) {
            togglePlayback(clock);
          }
          return true;
        case "ArrowLeft":
          clock.seekTo(clock.getPositionSeconds() - JUMP_SECONDS);
          return true;
        case "ArrowRight":
          clock.seekTo(clock.getPositionSeconds() + JUMP_SECONDS);
          return true;
        case "Home":
          clock.seekTo(0);
          return true;
        default:
          return false;
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      const hasModifier = event.ctrlKey || event.metaKey || event.altKey || event.shiftKey;
      if (!hasModifier && runShortcut(event)) {
        // Keeps the focused button or slider from also reacting to the key.
        event.preventDefault();
        event.stopPropagation();
      }
    }

    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, [clock]);
}
```

**New** `src/playback/PlaybackControls.tsx`
```tsx
import { Slider } from "radix-ui";
import { useState } from "react";
import { formatPlaybackTime } from "../shared/format-playback-time";
import { useAnimationFrame } from "../shared/use-animation-frame";
import type { PlaybackClock } from "./playback-clock";
import { togglePlayback } from "./toggle-playback";
import { usePlaybackShortcuts } from "./use-playback-shortcuts";

const SEEK_STEP_SECONDS = 0.01;

export function PlaybackControls({ clock }: { clock: PlaybackClock }) {
  const [positionSeconds, setPositionSeconds] = useState(() => clock.getPositionSeconds());
  const [isPlaying, setIsPlaying] = useState(() => clock.isPlaying());

  // React skips the render when neither value changed, so this costs nothing while paused.
  useAnimationFrame(() => {
    setPositionSeconds(clock.getPositionSeconds());
    setIsPlaying(clock.isPlaying());
  });
  usePlaybackShortcuts(clock);

  const positionText = formatPlaybackTime(positionSeconds);
  const durationText = formatPlaybackTime(clock.durationSeconds);
  return (
    <div className="flex items-center gap-4">
      <button
        type="button"
        className="w-20 cursor-pointer rounded border border-outline bg-surface-raised px-3 py-1.5"
        onClick={() => togglePlayback(clock)}
      >
        {isPlaying ? "Pause" : "Play"}
      </button>
      <Slider.Root
        data-testid="seek-bar"
        className="relative flex h-5 flex-1 cursor-pointer touch-none items-center"
        max={clock.durationSeconds}
        step={SEEK_STEP_SECONDS}
        value={[positionSeconds]}
        onValueChange={([newPositionSeconds]) => {
          clock.seekTo(newPositionSeconds);
          setPositionSeconds(newPositionSeconds);
        }}
      >
        <Slider.Track className="relative h-1.5 flex-1 rounded-full bg-outline">
          <Slider.Range className="absolute h-full rounded-full bg-accent" />
        </Slider.Track>
        <Slider.Thumb
          aria-label="Position"
          aria-valuetext={`${positionText} of ${durationText}`}
          className="block size-4 rounded-full bg-content"
        />
      </Slider.Root>
      <p className="text-content-muted tabular-nums">{`${positionText} / ${durationText}`}</p>
    </div>
  );
}
```

**Modified** `src/app/import-midi-file.ts`
```diff
@@ -1,13 +1,15 @@
 import type { MusicalWork } from "../midi/musical-work";
 import { readMusicalWork } from "../midi/read-musical-work";
+import { PlaybackClock } from "../playback/playback-clock";
 
 export interface ImportedWork {
   fileName: string;
   work: MusicalWork;
+  clock: PlaybackClock;
 }
 
 export async function importMidiFile(file: File): Promise<ImportedWork> {
   const fileBytes = new Uint8Array(await file.arrayBuffer());
   const work = readMusicalWork(fileBytes);
-  return { fileName: file.name, work };
+  return { fileName: file.name, work, clock: new PlaybackClock(work.durationSeconds) };
 }
```

**Modified** `src/app/App.tsx`
```diff
@@ -1,6 +1,7 @@
 import { useState } from "react";
 import { UnsupportedBrowserNotice } from "../browser-support/UnsupportedBrowserNotice";
 import { MidiImportError } from "../midi/read-musical-work";
+import { PlaybackControls } from "../playback/PlaybackControls";
 import { formatPlaybackTime } from "../shared/format-playback-time";
 import { PianoRollPreview } from "../video/PianoRollPreview";
 import { ImportMidiButton } from "./ImportMidiButton";
@@ -39,7 +40,13 @@
       )}
       <main className="flex min-h-0 flex-1 flex-col gap-4 p-4">
         {importedWork ? (
-          <PianoRollPreview work={importedWork.work} getPositionSeconds={() => 0} />
+          <>
+            <PianoRollPreview
+              work={importedWork.work}
+              getPositionSeconds={() => importedWork.clock.getPositionSeconds()}
+            />
+            <PlaybackControls clock={importedWork.clock} />
+          </>
         ) : (
           <p className="m-auto text-content-muted">Import a MIDI file, or drop it here.</p>
         )}
```

**New** `e2e/playback.spec.ts`
```ts
import { expect, type Page, test } from "@playwright/test";
import {
  createMidiFileBytes,
  createNoteOff,
  createNoteOn,
  createTrackName,
} from "../test-support/midi-file-builder";

const NOTE_COUNT = 20;
const TICKS_PER_SECOND = 960;

/** Two tracks of 20 seconds, with one note per second. */
const TWENTY_SECOND_WORK_BYTES = createMidiFileBytes(
  [72, 48].map((firstPitch) => [
    createTrackName(`Track from ${firstPitch}`),
    ...Array.from({ length: NOTE_COUNT }, (_, noteIndex) => [
      createNoteOn(0, firstPitch + (noteIndex % 5)),
      createNoteOff(TICKS_PER_SECOND, firstPitch + (noteIndex % 5)),
    ]).flat(),
  ]),
);

async function readPositionSeconds(page: Page): Promise<number> {
  return Number(await page.getByRole("slider", { name: "Position" }).getAttribute("aria-valuenow"));
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("MIDI file").setInputFiles({
    name: "scale.mid",
    mimeType: "audio/midi",
    buffer: Buffer.from(TWENTY_SECOND_WORK_BYTES),
  });
  await expect(page.getByText("0:00 / 0:20")).toBeVisible();
});

test("plays, moves the notes and pauses", async ({ page }) => {
  const preview = page.getByRole("img", { name: "Piano roll preview" });
  // Gives the renderer time to draw the first frame, so the images differ only by movement.
  await page.waitForTimeout(500);
  const imageAtStart = await preview.screenshot();

  await page.getByRole("button", { name: "Play" }).click();
  await expect.poll(() => readPositionSeconds(page)).toBeGreaterThan(1);
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();

  const pausedPosition = await readPositionSeconds(page);
  await page.waitForTimeout(300);
  expect(await readPositionSeconds(page)).toBe(pausedPosition);
  expect((await preview.screenshot()).equals(imageAtStart)).toBe(false);
});

test("jumps to the clicked point of the bar", async ({ page }) => {
  await page.getByTestId("seek-bar").click();

  const positionSeconds = await readPositionSeconds(page);
  expect(positionSeconds).toBeGreaterThan(9.5);
  expect(positionSeconds).toBeLessThan(10.5);
});

test("responds to the keyboard, whatever has the focus", async ({ page }) => {
  await page.getByRole("slider", { name: "Position" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("0:05 / 0:20")).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("0:00 / 0:20")).toBeVisible();

  await page.getByRole("button", { name: "Play" }).focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();

  await page.keyboard.press("Home");
  await expect.poll(() => readPositionSeconds(page)).toBe(0);
});

test("stops at the end and starts over", async ({ page }) => {
  for (let jumpCount = 0; jumpCount < 4; jumpCount += 1) {
    await page.keyboard.press("ArrowRight");
  }
  await expect(page.getByText("0:20 / 0:20")).toBeVisible();

  await page.getByRole("button", { name: "Play" }).click();

  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  expect(await readPositionSeconds(page)).toBeLessThan(5);
});
```

**Qué observar:**

- **La posición se calcula, no se acumula.** Sumar 1/60 por cuadro sería lo obvio, pero cada tirón atrasaría la obra respecto de la música.
- **Cada obra trae su reloj.** Importar crea ambos juntos, y así no hay que acordarse de reiniciar nada.
- **Los atajos se atienden en la fase de captura.** Si no, con la barra enfocada las flechas moverían 0,01 segundos, y tras importar, Espacio volvería a abrir el selector de archivos. El costo: con una obra abierta, los botones se activan con Enter y no con Espacio.
- **La trampa que viene:** cuando haya campos de texto (paso 3 del roadmap), estos atajos deberán ignorarlos o no se podrá escribir un espacio.

**Known uncertainty.** Se asume que cancelar `keydown` impide que Chrome active el botón enfocado al soltar Espacio. Lo comprueba el recorrido del teclado: si no fuera así, play se activaría dos veces y nunca aparecería «Pause». La alternativa es cancelar también `keyup`.

**Verify:**
1. `auto (command)` — `npm install && npm run format && npm run check` → código 0; pasan las pruebas de `playback-clock`.
2. `auto (command)` — `npm run test:e2e` → pasan 9 recorridos.
3. `auto (browser)` — reproduce, salta y pausa a la vista del usuario.
   - **Needs:** el MIDI de 20 segundos de `e2e/playback.spec.ts`.
   - **Consequences:** none: read only.
   - **Undo:** not needed.
   - **Steps:** 1. Importar el archivo. Expected: «0:00 / 0:20» y el botón «Play». 2. Pulsar «Play» y esperar 5 segundos. Expected: el botón dice «Pause» y el tiempo avanza. 3. Hacer clic en el centro de la barra. Expected: el tiempo salta a «0:10» y sigue avanzando. 4. Presionar Espacio. Expected: el tiempo se detiene.
   - **Look yourself at:** que las notas caigan sin saltos y desaparezcan justo en la línea.

**Suggested commit name:** `feat: play, pause and seek the preview`

---

### Step 8 — Medir la fluidez

«Se ve fluido» no se puede comparar entre pasos. Un número sí, y conviene tenerlo antes de sumar brillo y partículas.

**What we'll implement:**
- Create `FrameTimingRecorder`, which measures the time between frames and summarizes frames per second and the percentage on time.
- Create `FrameTimingOverlay`, shown only with `?stats` in the address; it measures while playing and starts over with each play.
- Create the script `generate:stress-midi`, which writes `stress-test.mid` with 100 tracks and 10 minutes.
- Create `docs/performance.md` with the method and the results.

**Modified** `package.json`
```diff
@@ -15,6 +15,7 @@
     "format": "biome check --write",
     "test": "vitest run",
     "test:e2e": "playwright test",
+    "generate:stress-midi": "node scripts/generate-stress-test-midi.ts",
     "check": "npm run typecheck && npm run lint && npm run test"
   },
   "dependencies": {
```

**New** `src/frame-timing/frame-timing-recorder.ts`
```ts
export interface FrameTimingSummary {
  frameCount: number;
  averageFramesPerSecond: number;
  onTimePercentage: number;
}

/**
 * At 60 frames per second a frame lasts 16.7 ms, and missing one takes 33.3 ms.
 * The margin accepts normal variation and still detects every missed frame.
 */
const LONGEST_ON_TIME_FRAME_MILLISECONDS = 20;

export class FrameTimingRecorder {
  #previousTimestampMilliseconds: number | null = null;
  #frameCount = 0;
  #onTimeFrameCount = 0;
  #totalMilliseconds = 0;

  recordFrame(timestampMilliseconds: number) {
    if (this.#previousTimestampMilliseconds !== null) {
      const frameMilliseconds = timestampMilliseconds - this.#previousTimestampMilliseconds;
      this.#frameCount += 1;
      this.#totalMilliseconds += frameMilliseconds;
      if (frameMilliseconds <= LONGEST_ON_TIME_FRAME_MILLISECONDS) {
        this.#onTimeFrameCount += 1;
      }
    }
    this.#previousTimestampMilliseconds = timestampMilliseconds;
  }

  summarize(): FrameTimingSummary {
    if (this.#frameCount === 0) {
      return { frameCount: 0, averageFramesPerSecond: 0, onTimePercentage: 0 };
    }
    return {
      frameCount: this.#frameCount,
      averageFramesPerSecond: (this.#frameCount * 1000) / this.#totalMilliseconds,
      onTimePercentage: (this.#onTimeFrameCount * 100) / this.#frameCount,
    };
  }
}
```

**New** `src/frame-timing/frame-timing-recorder.test.ts`
```ts
import { expect, it } from "vitest";
import { FrameTimingRecorder } from "./frame-timing-recorder";

it("reports zeros before the first interval", () => {
  const recorder = new FrameTimingRecorder();
  recorder.recordFrame(1000);

  expect(recorder.summarize()).toEqual({
    frameCount: 0,
    averageFramesPerSecond: 0,
    onTimePercentage: 0,
  });
});

it("counts a missed frame as late", () => {
  const recorder = new FrameTimingRecorder();
  for (const timestampMilliseconds of [0, 16, 32, 48, 80]) {
    recorder.recordFrame(timestampMilliseconds);
  }

  expect(recorder.summarize()).toEqual({
    frameCount: 4,
    averageFramesPerSecond: 50,
    onTimePercentage: 75,
  });
});
```

**New** `src/frame-timing/FrameTimingOverlay.tsx`
```tsx
import { useRef, useState } from "react";
import type { PlaybackClock } from "../playback/playback-clock";
import { useAnimationFrame } from "../shared/use-animation-frame";
import { FrameTimingRecorder, type FrameTimingSummary } from "./frame-timing-recorder";

const DISPLAY_INTERVAL_MILLISECONDS = 500;

export function isFrameTimingRequested(): boolean {
  return new URLSearchParams(window.location.search).has("stats");
}

/** Measures while the work plays, and starts over each time playback starts. */
export function FrameTimingOverlay({ clock }: { clock: PlaybackClock }) {
  const recorderRef = useRef<FrameTimingRecorder | null>(null);
  const lastDisplayRef = useRef(0);
  const [summary, setSummary] = useState<FrameTimingSummary | null>(null);

  useAnimationFrame((timestampMilliseconds) => {
    if (!clock.isPlaying()) {
      if (recorderRef.current) {
        setSummary(recorderRef.current.summarize());
        recorderRef.current = null;
      }
      return;
    }
    recorderRef.current ??= new FrameTimingRecorder();
    recorderRef.current.recordFrame(timestampMilliseconds);
    if (timestampMilliseconds - lastDisplayRef.current >= DISPLAY_INTERVAL_MILLISECONDS) {
      lastDisplayRef.current = timestampMilliseconds;
      setSummary(recorderRef.current.summarize());
    }
  });

  return (
    <p className="text-content-muted tabular-nums">
      {summary
        ? `${summary.averageFramesPerSecond.toFixed(1)} fps · ${summary.onTimePercentage.toFixed(1)}% on time · ${summary.frameCount} frames`
        : "Press Play to measure"}
    </p>
  );
}
```

**Modified** `src/app/App.tsx`
```diff
@@ -1,5 +1,6 @@
 import { useState } from "react";
 import { UnsupportedBrowserNotice } from "../browser-support/UnsupportedBrowserNotice";
+import { FrameTimingOverlay, isFrameTimingRequested } from "../frame-timing/FrameTimingOverlay";
 import { MidiImportError } from "../midi/read-musical-work";
 import { PlaybackControls } from "../playback/PlaybackControls";
 import { formatPlaybackTime } from "../shared/format-playback-time";
@@ -46,6 +47,7 @@
               getPositionSeconds={() => importedWork.clock.getPositionSeconds()}
             />
             <PlaybackControls clock={importedWork.clock} />
+            {isFrameTimingRequested() && <FrameTimingOverlay clock={importedWork.clock} />}
           </>
         ) : (
           <p className="m-auto text-content-muted">Import a MIDI file, or drop it here.</p>
```

**New** `scripts/generate-stress-test-midi.ts`
```ts
/** Writes stress-test.mid: 100 tracks and 10 minutes, always identical. */
import { writeFileSync } from "node:fs";
import { type MidiEvent, writeMidi } from "midi-file";

const OUTPUT_FILE = "stress-test.mid";
const TRACK_COUNT = 100;
const TICKS_PER_BEAT = 480;
/** Ten minutes at 120 beats per minute, the default MIDI tempo. */
const TOTAL_TICKS = 1200 * TICKS_PER_BEAT;
/** Eighths, quarters, whole notes and eighths again: moving lines and sustained ones. */
const NOTE_DURATIONS_IN_TICKS = [240, 480, 1920, 240];
const SCALE_INTERVALS = [0, 2, 4, 5, 7, 9, 11, 12];

function createTrackEvents(trackIndex: number): MidiEvent[] {
  const noteDuration = NOTE_DURATIONS_IN_TICKS[trackIndex % NOTE_DURATIONS_IN_TICKS.length];
  const lowestPitch = 24 + (trackIndex % 72);
  const channel = trackIndex % 16;
  const events: MidiEvent[] = [
    { type: "trackName", deltaTime: 0, text: `Track ${trackIndex + 1}`, meta: true },
  ];
  for (let noteIndex = 0; noteIndex < TOTAL_TICKS / noteDuration; noteIndex += 1) {
    const noteNumber = lowestPitch + SCALE_INTERVALS[noteIndex % SCALE_INTERVALS.length];
    events.push(
      { type: "noteOn", deltaTime: 0, channel, noteNumber, velocity: 100 },
      { type: "noteOff", deltaTime: noteDuration, channel, noteNumber, velocity: 0 },
    );
  }
  events.push({ type: "endOfTrack", deltaTime: 0, meta: true });
  return events;
}

const midiBytes = writeMidi({
  header: { format: 1, numTracks: TRACK_COUNT, ticksPerBeat: TICKS_PER_BEAT },
  tracks: Array.from({ length: TRACK_COUNT }, (_, trackIndex) => createTrackEvents(trackIndex)),
});
writeFileSync(OUTPUT_FILE, Uint8Array.from(midiBytes));
console.log(`Created ${OUTPUT_FILE}`);
```

**New** `docs/performance.md`
```markdown
# Fluidez de la preview

**Meta:** al menos el 95 % de los cuadros a tiempo para 60 fps, con una obra de
10 minutos y 100 pistas. Un cuadro llega a tiempo si tarda 20 ms o menos.

## Cómo medir

1. `npm run generate:stress-midi` crea `stress-test.mid`.
2. `npm run build` y `npx vite preview` sirven la versión final en
   http://localhost:4173.
3. Abrir http://localhost:4173/?stats en Chrome, con la ventana maximizada, el
   equipo enchufado y otras pestañas cerradas.
4. Importar el archivo, presionar Play y no tocar nada durante 60 segundos. La
   pestaña debe seguir visible: Chrome detiene los cuadros de las ocultas.
5. Presionar Pause y anotar los valores.

## Resultados

| Fecha | Obra | Pistas y duración | Equipo y pantalla | fps | A tiempo | Importación |
|---|---|---|---|---|---|---|
```

**Modified** `AGENTS.md`
```diff
@@ -12,6 +12,7 @@
 | `npm run test:e2e` | Browser journeys. Needs `npx playwright install chromium` once. Add `-- --headed` to watch |
 | `npm run format` | Fixes formatting, import order and safe lint problems |
 | `npm run build` | Checks types and builds the static site into `dist/` |
+| `npm run generate:stress-midi` | Creates `stress-test.mid`, to measure smoothness as `docs/performance.md` explains |
 
 ## Where things live
 
@@ -21,6 +22,7 @@
 | `src/midi/` | Turns MIDI bytes into a `MusicalWork`. In the app, only this folder imports `midi-file` |
 | `src/video/` | What the video looks like. Only `piano-roll-renderer.ts` imports `pixi.js` |
 | `src/playback/` | The current position, and its controls |
+| `src/frame-timing/` | The smoothness meter, shown with `?stats` in the address |
 | `src/shared/` | Small helpers used by several modules |
 | `test-support/` | Code used only by tests |
 | `docs/` | Roadmap and plans, in Spanish |
```

**Qué observar:**

- **El promedio engaña.** Una preview puede promediar 58 fps y dar un tirón por segundo. El porcentaje a tiempo lo delata.
- **Se mide la versión compilada.** En desarrollo, React hace trabajo extra que el usuario final nunca verá.
- Node 24 ejecuta TypeScript directamente al [quitar los tipos](https://nodejs.org/api/typescript.html). Por eso `tsconfig.json` activa `erasableSyntaxOnly`.
- El medidor vuelve a cero en cada play. Pausar conserva el último resultado en pantalla.

**Verify:**
1. `auto (command)` — `npm run format && npm run check && npm run build` → código 0; pasan las pruebas de `frame-timing-recorder`.
2. `auto (command)` — `npm run generate:stress-midi` → imprime «Created stress-test.mid», y `git status --short` no muestra el archivo.
3. `auto (browser)` — importa la obra grande con el medidor.
   - **Needs:** `stress-test.mid`.
   - **Consequences:** none: read only.
   - **Undo:** not needed.
   - **Steps:** 1. Abrir http://localhost:5173/?stats e importar `stress-test.mid`. Expected: «stress-test.mid · 100 tracks · 10:00» y «Press Play to measure». 2. Pulsar «Play» y esperar 3 segundos. Expected: aparecen los fps, el porcentaje a tiempo y los cuadros. 3. Abrir http://localhost:5173 sin `?stats` e importar el archivo. Expected: no aparece el medidor. Los valores vistos aquí no cuentan como medición.
4. `manual` — seguir «Cómo medir» de `docs/performance.md` en Chrome de Windows. 1. Medir `stress-test.mid`, cronometrando desde que se elige el archivo hasta que aparece la preview. 2. Medir la obra propia. 3. Anotar una fila por obra; de la propia, solo pistas y duración, sin su nombre. Expected: ambas con 95 % o más a tiempo. Necesita la tarjeta gráfica real, que WSL puede no aprovechar.

**Suggested commit name:** `feat: measure preview smoothness with a stress test`

---

### Step 9 — Publicar la app

«Funciona en mi equipo» no era el objetivo: el paso termina cuando cualquiera con el enlace puede usarla.

**Left half-done:** la dirección pública se conoce al crear el proyecto en Cloudflare, así que el README se completa durante este paso.

**What we'll implement:**
- Create `wrangler.jsonc`, which publishes `dist/` as static files under the name `midi-project-visualizer`, with no server code.
- Add `wrangler` pinned to a version, so that Cloudflare uses the same one.
- Add the public address to the README, and document how publishing works.

**New** `wrangler.jsonc`
```jsonc
{
  "$schema": "./node_modules/wrangler/config-schema.json",
  // Part of the public address. Changing it would leave behind work saved in browsers.
  "name": "midi-project-visualizer",
  "compatibility_date": "2026-12-27",
  "assets": {
    "directory": "./dist"
  }
}
```

**Modified** `package.json`
```diff
@@ -36,6 +36,7 @@
     "tailwindcss": "4.3.5",
     "typescript": "7.1.2",
     "vite": "8.4.6",
-    "vitest": "5.1.2"
+    "vitest": "5.1.2",
+    "wrangler": "4.177.0"
   }
 }
```

**Modified** `README.md` (`<subdomain>` se reemplaza por el subdominio real antes del commit)
```diff
@@ -3,6 +3,8 @@
 A web app that turns a multitrack MIDI file into a piano roll video. Everything
 runs in the browser: your files never leave your computer.
 
+**Use it at https://midi-project-visualizer.<subdomain>.workers.dev**
+
 It targets desktop Chrome and Edge.
 
 ## Development
```

**Modified** `AGENTS.md`
```diff
@@ -40,3 +40,9 @@
 - Don't rename the Worker: its name is part of the public address, and work saved
   in the browser is tied to that address.
 - Never commit MIDI files. Tests build their own.
+
+## Publishing
+
+Cloudflare builds and publishes every push to `main`, following `wrangler.jsonc`.
+The build fails on type errors but doesn't run the tests: run `npm run check` and
+`npm run test:e2e` before merging.
```

**Qué observar:** sin una entrada `main` en `wrangler.jsonc`, no hay código de servidor. Cloudflare solo entrega archivos, algo [gratis y sin límite de visitas](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/).

**La trampa:** el nombre del Worker en el panel debe coincidir con `name` en `wrangler.jsonc`, o el deploy conectado a Git falla.

**Known uncertainty.** Los nombres de menús y campos del panel de Cloudflare pueden haber cambiado. Si no coinciden, seguir la [guía de Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/).

**Verify:**
1. `auto (command)` — `npm install && npm run format && npm run check && npm run build` → código 0.
2. `auto (command)` — `npx wrangler deploy --dry-run` → código 0; lee los archivos de `dist/` sin publicar nada.
3. `manual` — requiere las cuentas del usuario. 1. En GitHub, crear el repositorio público vacío `midi-project-visualizer`. 2. Conectarlo con `git remote add origin <url>`, integrar la rama en `main` y hacer push. 3. En Cloudflare, ir a Workers & Pages, crear una aplicación e importar ese repositorio. Usar el nombre `midi-project-visualizer`, el comando de build `npm run build` y el de deploy `npx wrangler deploy`. 4. Esperar a que termine. Expected: Cloudflare muestra `https://midi-project-visualizer.<tu-subdominio>.workers.dev`. 5. Escribir esa dirección en el README y hacer push. Expected: empieza otro deploy sin intervención.
4. `manual` — recorrido en la dirección pública, desde Chrome de Windows. 1. Abrirla e importar la obra propia. 2. Reproducir, pausar y saltar. Expected: funciona igual que en local, sin aviso de navegador, y la pestaña Network no muestra ninguna petición con el archivo. Es producción, por eso no es `auto`; si el usuario lo pide, el agente puede recorrerla en una ventana visible, porque solo lee archivos estáticos.

**Suggested commit name:** `chore: publish the app on Cloudflare`

## Verification

1. `auto (command)` — `npm run check && npm run build` → código 0.
2. `auto (command)` — `npm run test:e2e` → pasan 9 recorridos: importar, archivo inválido, arrastrar, aviso de navegador, reproducir, saltar, teclado y final de la obra.
3. `auto (command)` — `grep -rnE "#[0-9a-fA-F]{6}|hsl\(" src --include=*.ts --include=*.tsx --include=*.css | grep -v "\.test\.ts"` → solo aparecen `interface-theme.css`, `video-theme.ts` y la fórmula de `track-colors.ts`.
4. `auto (browser)` — cambia un valor de cada tema y comprueba que basta con un solo lugar.
   - **Needs:** el servidor de desarrollo y el MIDI de `e2e/playback.spec.ts`.
   - **Consequences:** modifica temporalmente `src/styles/interface-theme.css` y `src/video/video-theme.ts`.
   - **Undo:** devolver a mano los dos valores y confirmar con `git diff` que no queda ningún cambio.
   - **Steps:** 1. Importar el archivo. 2. Cambiar `--color-accent` a `#7dffb0`. Expected: el botón «Import MIDI» y la barra pasan a verde. 3. Cambiar `backgroundColor` a `#301020`, recargar la página y volver a importar. Expected: el fondo de la preview cambia y la interfaz no.
   - **Look yourself at:** que no quede ningún elemento con el color anterior.
5. `manual` — un MIDI con cambios de tempo. 1. Importar una obra propia que los tenga. 2. Comparar en el DAW el tiempo de un momento reconocible posterior a un cambio. Expected: coincide con el de la app, con menos de un segundo de diferencia. Requiere el DAW.
6. `manual` — fluidez anotada: `docs/performance.md` tiene una fila para la obra generada y otra para la propia, ambas con 95 % o más a tiempo. Se mide en el equipo del usuario.
7. `manual` — la app pública funciona, según el paso 9. Requiere las cuentas del usuario.
