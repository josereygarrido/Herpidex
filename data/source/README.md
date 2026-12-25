# Your source files

Nothing in this folder except this page goes to GitHub.

| Folder | What goes in it |
| --- | --- |
| `ranges/<contributor>/` | Range polygons, one GeoJSON per species, named like `Desmognathus_perlapsus.geojson` (WGS 84) |
| `guides/` | Field guides and keys you own |
| `papers/` | Species descriptions and revisions |
| `photos/` | Photos you have permission to use |

A file in `ranges/` replaces the modelled range of that species. After adding one, run steps 03, 09 and 08 from the main README.

The replacement range is then **published** in the app and in `data/ranges/`, so get the contributor's permission first.

To convert a shapefile that holds one species:

    ogr2ogr -t_srs EPSG:4326 Desmognathus_perlapsus.geojson perlapsus.shp
