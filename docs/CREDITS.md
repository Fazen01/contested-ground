# Credits and licences

Every outside asset (sound, model, texture, font, data) is listed here before it is used.

| Asset | Where in the project | Source | Licence |
|---|---|---|---|
| Real heights of the battle places (sampled, smoothed and scaled) | `maps/*/map.ts` | [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/): SRTM (NASA/USGS) and EU-DEM (produced using Copernicus data and information funded by the European Union) | Free with attribution |
| Course of roads, woods and streams at the battle places (redrawn by hand and scaled) | `maps/*/map.ts` | [Overture Maps](https://overturemaps.org), containing data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) | ODbL 1.0 |
| Overpass typeface | `public/fonts/overpass-*` | The Overpass Project Authors, npm `@fontsource-variable/overpass` | SIL OFL 1.1, text in `public/fonts/OFL-Overpass.txt` |
| Old Standard typeface | `public/fonts/old-standard-*` | The Old Standard Project Authors, npm `@fontsource/old-standard-tt` | SIL OFL 1.1, text in `public/fonts/OFL-OldStandard.txt` |
| La Belle Aurore typeface | `public/fonts/la-belle-aurore-*` | Kimberly Geswein, npm `@fontsource/la-belle-aurore` | SIL OFL 1.1, text in `public/fonts/OFL-LaBelleAurore.txt` |
| Human base shape (body, face, joints), reshaped and dressed by our own scripts | `art/men/body.py` reads it, results in `public/models/men-*.bin` | MakeHuman base mesh and targets (makehumancommunity.org), taken from the Python package `anny` 0.6.2 on PyPI, folder `data/mpfb2` | CC0 1.0 (public domain) |
| Area map around Saint-Lô: heights | `public/area/saint-lo.json` | [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/): SRTM (NASA/USGS) and EU-DEM (produced using Copernicus data and information funded by the European Union) | Free with attribution |
| Area map around Saint-Lô: rivers, roads, railway, woods, villages (simplified, modern bypasses left out) | `public/area/saint-lo.json` | [Overture Maps](https://overturemaps.org), release 2026-12-16, containing data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), and land cover from ESA WorldCover | ODbL 1.0, CC BY 4.0 |
| Area map between Lysyanka and Shanderovka: heights | `public/area/korsun.json` | [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/): SRTM (NASA/USGS) | Free with attribution |
| Area map between Lysyanka and Shanderovka: rivers, roads, woods, villages (simplified; today's reservoir and railway left out) | `public/area/korsun.json` | [Overture Maps](https://overturemaps.org), release 2026-12-16, containing data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), and land cover from ESA WorldCover | ODbL 1.0, CC BY 4.0 |
