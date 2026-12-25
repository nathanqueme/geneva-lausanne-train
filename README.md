# Genève – Lausanne

Ride the RegioExpress along Lake Geneva in your browser: 60 km of real track with the real stops, real houses, real trees and the real Alps.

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

Three.js draws it; there are no 3D models or image files besides the map data: train, stations, people, trees and sounds are made by the code in `src/`. Window layouts, wall colours and the people are invented; positions, sizes, roof shapes and roof colours are real.

`tools/` holds the Python scripts that made `public/data`. They expect the raw downloads in the folder `raw/`.
Order: `fetch.py`, `stac.py`, `track.py`, `dl.py`, `dl2.py`, `dxf.py`, `rail.py`, `sen.py`, `far.py`, `clash.py`, then `tiles.py`, `way.py`, `horizon.py`, `photo.py`, `strip.py get|heights`, `ground.py`, `ground.py strip`.

## Credits

© swisstopo · © OpenStreetMap contributors, Overture Maps Foundation · Contains modified Copernicus Sentinel data 2025 · Terrain Tiles: Mapzen, AWS Open Data
