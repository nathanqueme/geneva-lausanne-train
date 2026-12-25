# Two train rides, with Santa

Ride a train in your browser, on real track with the real stops, past real houses and real trees. The train is full of elves and reindeer.

- **Lausanne – Genève**: 60 km along Lake Geneva, with the real Alps.
- **Brax – Toulouse** (`?line=toulouse`): 27 km from Brax-Léguevin and Pibrac over the Garonne to Toulouse-Matabiau, with the real Pyrenees.

The title screen has a button for each, and one to swap the direction (`?way=out`). What differs between them is in `src/lines.js` and `src/notes.js`.

- **Views**: Santa's window seat (1, how it starts), driver's cab (2), outside (3), a film that cuts from one picture to the next (4). Drag to look around, wheel or pinch to come closer.
- **Time of day**: morning, noon, golden hour, night (T). **Speed**: ×1, ×3, ×8 (F). On a keyboard also **sound** M and **hide everything** H.

The train leaves four seconds after boarding.

Before that the title shows a bar while everything round the station is fetched, sent to the graphics card and drawn once (`load()` in `src/main.js`). A device that cannot keep up gets less, step by step (`LESS`).

## Santa, his carriages and the scenes beside the track

`src/santa/kit.wasm` holds the two carriages, everybody in them, the scenes outside and the sheet music of the band. It is written in Blood, in the folder `v4/kit` of the repository `bloody-santa`; there `blood build v4/kit --emit cdylib --target wasm32-unknown-unknown -o build/kit.wasm` makes it. `kit.js` and `skin.js` draw what it says, `cabin.js` is the inside of the train, `scenes.js` decides who stands where, `band.js` plays the music. The camera of the film is `src/film.js`.

## Speed

The game is made for an iPad. At the end of loading it measures how fast the device draws and picks one of eight levels (`LEVELS` in `src/main.js`: sharpness, shadows, reach, grass, trees); during the ride it goes lower if it still gets slow. `?fps` shows the speed and the level, `?level=0` to `?level=7` fixes one.

## Sound

`src/sound.js` makes everything with WebAudio, and uses a recording from `src/sounds` instead wherever there is one. `node tools/sounds.mjs` orders the missing ones from ElevenLabs (train, doors, platform, bells, and a voice for every stop); it reads the key from `ELEVENLABS_API_KEY`. `--list` shows what it would order. Never put the key into this repository.

## Texts for a voice

`src/notes.js` keeps 53 texts about places along the lines. Nothing shows them at the moment. Each has `at` (metres along the line, counted from Genève or Toulouse), `side`, `title` and `text`. `L.notes` in `src/lines.js` gives them for the direction the train runs, in order; compare `at` with `ride.s` to know when to speak.

## Run it

```
npm install
npm run dev      # http://localhost:5173
npm run build    # writes dist/
```

On Vercel: import the repository once; the settings are in `vercel.json`. After that every push to `main` goes live and every other branch gets a preview address.

## What it is made of

| Part | Where it comes from |
| --- | --- |
| Track, platforms, roads, vineyards, lake | OpenStreetMap through Overture Maps |
| Ground (2 m), tree heights (from the surface model) | swisstopo swissALTI3D, swissSURFACE3D |
| Houses | swisstopo swissBUILDINGS3D 2.0, newer ones from Overture footprints |
| Colour of the ground and roofs | swisstopo SWISSIMAGE (25 cm beside the track) |
| Alps and Jura | AWS Terrain Tiles, colour from Sentinel-2 |

For Brax – Toulouse:

| Part | Where it comes from |
| --- | --- |
| Track, platforms, roads | OpenStreetMap through Overture Maps |
| Ground (2 m), tree heights | IGN LiDAR HD |
| Houses, their height, wall and roof material; rivers and canals | IGN BD TOPO |
| Colour of the ground and roofs | IGN BD ORTHO |
| Pyrenees and the far country | AWS Terrain Tiles, colour from Sentinel-2 |

Three.js draws it; there are no 3D models or image files besides the map data: train, stations, trees and sounds are made by the code in `src/`, Santa and his friends by the kit above. Window layouts and wall colours are invented; positions, sizes, roof shapes and roof colours are real. In Toulouse the roof shapes are worked out from the outline, eaves and ridge height of each house; the towers of churches and castles come from the laser scan. On the way back the train keeps to the same track as on the way out. The trains are drawn freely, after the kind that runs there.

`tools/` holds the Python scripts that made `public/data`. They expect the raw downloads in the folder `raw/`.
Order: `fetch.py`, `stac.py`, `track.py`, `dl.py`, `dl2.py`, `dxf.py`, `rail.py`, `sen.py`, `far.py`, `clash.py`, then `tiles.py`, `way.py`, `horizon.py`, `photo.py`, `strip.py get|heights`, `ground.py`, `ground.py strip`.

For the French line set `LINE=toulouse`; the raw downloads go to `raw-toulouse/`. Order: Overture's parquet files, then `track_fr.py`, `ign.py`, `rail.py`, `sen.py`, `far.py`, `houses_fr.py`, `river.py`, `clash.py`, `way.py`, `horizon.py`, `photo.py`, `tiles.py`, `ground.py`, `strip.py heights`, `ground.py strip`.

## Credits

© swisstopo · © IGN (LiDAR HD, BD ORTHO, BD TOPO; Licence Ouverte 2.0) · © OpenStreetMap contributors, Overture Maps Foundation · Contains modified Copernicus Sentinel data 2025 · Terrain Tiles: Mapzen, AWS Open Data
