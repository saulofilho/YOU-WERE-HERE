# Plan

YOU WERE HERE. English only. The folder and the browser storage keep the first name, `globo-fotos`. Port 9703. Look: the first direction of the mood board, cobalt.

## What Google allows

The site cannot read the whole library and never gets a photo's location. The person picks photos in a Google window and places the pins by hand.

## First version (built 2026-12-30)

1. A globe that turns and zooms, with photos as pins. Pins that would overlap become one, with a count.
2. The open photo in 16 of its own colours, with place, date, previous and next.
3. Connect Google Photos: sign-in in the browser, picking window, download, session cleanup.
4. Photos without a place wait in a tray, grouped by day. Select one or several and click the globe.
5. Move, rename, send back to the tray, delete, undo.
6. Without an account: sample photos, and computer files that land by themselves if they have GPS.

## Google Takeout (built 2026-12-30)

Choose or drop the unzipped export: summary first, then import. Pins land by themselves from the `.json` next to each photo. Lists show 120 photos at a time and only the open photo is kept decoded, so thousands fit.

## Map styles, deep zoom and galaxy (built 2026-12-30)

One zoom from the Milky Way (0.0042) to a single city (130). The page paints a rough world at once; a worker paints 180-texel squares at seven levels with the detailed outlines, and the rough ones show until they arrive.

## Files

- `js/globe.js`: the sphere, the five styles, the zoom. `js/ground.js`: outlines to texels. `js/tiles.js`: the worker. `js/space.js`, `sky-palette.js`, `noise.js`: stars, Moon and galaxy, from WEB-GALAXY. `js/sun.js`: day and night.
- `js/earth.js`, `assets/map.bin`, `assets/cities.json`: made by `tools/map.mjs` from Natural Earth.
- `js/zones.js`, `px.js`, `photo.js`, `samples.js`: came from `globo/moodboard/`.
- `js/google.js`: sign-in and Photos Picker API. `js/download.js`: only the image download, so it can be replaced.
- `js/takeout.js`: reads the export and matches photos to their `.json`. `js/store.js`: IndexedDB. `js/app.js`: the screen.
- `relay.mjs`: local relay for the images. `tests/`: fake Google and tests.

## Open

- Trying a real Takeout export.
- Whether the direct download works with a real photo.
