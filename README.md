# Two train rides

Ride a train in your browser, on real track with the real stops, past real houses and real trees.

- **Lausanne – Genève**: 60 km along Lake Geneva, with the real Alps.
- **Brax – Toulouse** (`?line=toulouse`): 27 km from Brax-Léguevin and Pibrac over the Garonne to Toulouse-Matabiau, with the real Pyrenees.

The title screen has a button for each, and one to swap the direction (`?way=out`). What differs between them is in `src/lines.js` and `src/notes.js`.

- **Views**: window seat (1), driver's cab (2), outside (3), from the air (4). Drag to look around, wheel or pinch to come closer.
- **Time of day**: morning, noon, sunset, night (T). **Speed**: ×1, ×3, ×8 (F). **Sound** M, **hide everything** H.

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

Three.js draws it; there are no 3D models or image files besides the map data: train, stations, people, trees and sounds are made by the code in `src/`. Window layouts, wall colours and the people are invented; positions, sizes, roof shapes and roof colours are real. In Toulouse the roof shapes are worked out from the outline, eaves and ridge height of each house; the towers of churches and castles come from the laser scan. On the way back the train keeps to the same track as on the way out. The trains are drawn freely, after the kind that runs there.

`tools/` holds the Python scripts that made `public/data`. They expect the raw downloads in the folder `raw/`.
Order: `fetch.py`, `stac.py`, `track.py`, `dl.py`, `dl2.py`, `dxf.py`, `rail.py`, `sen.py`, `far.py`, `clash.py`, then `tiles.py`, `way.py`, `horizon.py`, `photo.py`, `strip.py get|heights`, `ground.py`, `ground.py strip`.

For the French line set `LINE=toulouse`; the raw downloads go to `raw-toulouse/`. Order: Overture's parquet files, then `track_fr.py`, `ign.py`, `rail.py`, `sen.py`, `far.py`, `houses_fr.py`, `river.py`, `clash.py`, `way.py`, `horizon.py`, `photo.py`, `tiles.py`, `ground.py`, `strip.py heights`, `ground.py strip`.

## Credits

© swisstopo · © IGN (LiDAR HD, BD ORTHO, BD TOPO; Licence Ouverte 2.0) · © OpenStreetMap contributors, Overture Maps Foundation · Contains modified Copernicus Sentinel data 2025 · Terrain Tiles: Mapzen, AWS Open Data
