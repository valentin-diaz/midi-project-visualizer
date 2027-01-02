# MIDI Project Visualizer

A web app that turns a multitrack MIDI file into a customizable piano roll video.
It is static: no server, no accounts, and no file leaves the user's computer.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app at http://localhost:5173 |
| `npm run check` | Types, linter and unit tests. Run it before every commit |
| `npm run test:e2e` | Browser journeys. Needs `npx playwright install chromium chrome` once: only real Chrome can encode video. Add `-- --headed` to watch |
| `npm run format` | Fixes formatting, import order and safe lint problems |
| `npm run build` | Checks types and builds the static site into `dist/` |
| `npm run generate:stress-midi` | Creates `stress-test.mid`, to measure smoothness as `docs/performance.md` explains |

## Where things live

| Folder | Responsibility |
|---|---|
| `src/app/` | The frame around the pages: the header, the notices and the dialogs |
| `src/pages/` | One folder per screen, with the parts that only that screen uses: the project list, and the workspace of an open project |
| `src/open-project/` | Creates, opens and closes the project on the screen, joining the modules it needs |
| `src/midi/` | Turns MIDI bytes into a `MusicalWork`. In the app, only this folder imports `midi-file` |
| `src/video/` | What the video looks like. Only `piano-roll-renderer.ts` imports `pixi.js` |
| `src/project-settings/` | What the user decides about a work, with undo and redo. Only this folder imports `zustand` and `zundo` |
| `src/project-storage/` | Keeps the projects in the browser and saves them on their own. Only this folder imports `dexie` |
| `src/track-panel/` | The list where the user changes each track and group |
| `src/export/` | Turns a work into an MP4 file, in a worker. Only this folder imports `mediabunny` |
| `src/playback/` | The current position, and its controls |
| `src/frame-timing/` | The smoothness meter, shown with `?stats` in the address |
| `src/shared/` | Small helpers used by several modules |
| `test-support/` | Code used only by tests |
| `docs/` | Roadmap and plans, in Spanish |

## Conventions

- **Styles stay out of the logic.** Interface colors live only in
  `src/styles/interface-theme.css`. The video's colors and sizes live only in
  `src/video/video-theme.ts`. Don't write colors anywhere else.
- **Every video frame depends only on the work, its settings, the theme and the
  time.** Never keep state between frames: seeking and exporting rely on it.
- **Folders depend on each other in one direction**: `app` → `pages` → `open-project` → the
  rest. `project-settings` never imports `video`, and `shared` imports no other folder.
  `biome.json` enforces this, and which folder may import each package. There, the last
  entry of `overrides` that matches a file replaces the earlier ones, so each one repeats
  the whole list.
- **Settings change only through `ProjectSettingsEditor`**, so that every change can
  be undone. They are plain data, and the `MusicalWork` never changes: it keeps
  what the MIDI file says.
- **A track in a group keeps only what differs from it**: a color or opacity of `null` is
  the group's. To know how a track looks, use `computeTrackStyle` or `computeTrackStyles`.
- **Middle C, the MIDI note 60, is C3.** Only `src/shared/note-names.ts` turns notes into
  text and back.
- **A track's `validRange` leaves out its keyswitches**, and a `null` end means no limit. The
  `keyboardRange` is what the whole video shows. A note is drawn only inside both.
- **Projects saved by older versions must keep opening.** Give each new setting a
  default in `createDefaultProjectSettings`. Don't rename a setting or change what its
  values mean. Don't change which tracks `readMusicalWork` returns, or their order:
  saved settings are matched to tracks by position.
- The interface, the code and its comments are in English.
- Names are descriptive. Don't abbreviate.
- Unit tests live next to the code as `*.test.ts`; browser journeys, in `e2e/*.spec.ts`.
- Don't rename the Worker: its name is part of the public address, and work saved
  in the browser is tied to that address.
- Never commit MIDI files. Tests build their own.

## Publishing

Cloudflare builds and publishes every push to `main`, following `wrangler.jsonc`.
The build fails on type errors but doesn't run the tests: run `npm run check` and
`npm run test:e2e` before merging.
