# Herpidex

An Android field guide that starts from where you are. It lists the amphibians and reptiles of any place in the lower 48 states, and tells you which look-alikes only the map can separate.

Install it from the [latest release](https://github.com/josereygarrido/Herpidex/releases/latest): download `herpidex.apk` on an Android 8 or newer phone and open it. It needs Android System WebView 108 or newer, which the Play Store keeps up to date; on an older one Herpidex asks you to update it.

## What it does

- **Here.** The species list for your location, or for a city, county, state, ecoregion, watershed or pair of coordinates. Also the EPA ecoregion (levels I to IV), the rock under you, coordinates to copy, and the public PARCA you are in, or the nearest one and its direction.
- **Key.** A key built on the spot from the species you picked or everything at that place, with photos or drawings of each feature and the age of each split.
- **Tree.** The phylogeny of just those species.
- **Maps.** Every species at that place, together or one at a time. Darker green means more species.
- **A page for every species.** Photos, identification, doubles, range, frog calls, eggs and larvae, relatives, newer revisions, quotes from the original description where the law allows, and links to research articles.

Lists, keys, trees and maps work with no signal. Photos, calls and the geology of a new place need a connection.

## What to trust

- Ranges are published maps, put on a grid of about 5 km. This project does not draw, trim or model any range, and uses none from iNaturalist. Each species page names its source.
- Many USGS maps date from 2001 to 2013. They can miss places, or include places where the species is gone.
- Recently split species often have no map of their own. They show spots for specimens in published papers, the older map in pale ink, or "no published range map".
- The character table was compiled for this app from general herpetological knowledge. It has not been checked against specimens or, for most species, against the original description. Treat the key as a guide.
- [`range_rules.json`](data/curated/range_rules.json) records which published map belongs to which species. `pipeline/13_check_states.py` compares the maps with the state records in NatureServe Explorer; it changes nothing.
- Facts in [`sourced.txt`](data/curated/sourced.txt) come from a named publication, linked on the species page. Everything in `data/curated/traits/` is general knowledge and still needs checking.
- Dashed branches in the tree have no published date.
- Newer revisions are shown as notes. Names stay with the SSAR checklist.
- Quotes from old books were read from scans by machine. Check spellings and numbers against the linked page. Most descriptions printed after 1930 are linked, not quoted.

## Folders

| Folder | Contents |
| --- | --- |
| `app/` | The app: plain JavaScript, wrapped for Android with Capacitor |
| `data/ranges/` | One range map per species, GeoJSON with its source |
| `data/curated/` | Hand-written rules: characters, traits, names on older maps, tree additions |
| `data/source/` | Your own files; see its [guide](data/source/README.md) |
| `data/raw/` | Downloads made by the pipeline, not in Git |
| `pipeline/` | Python scripts, numbered in the order they run |

## Build it

    cd app
    npm ci
    npm test
    npm run dev

The Android package is built and tested on an emulator by [GitHub Actions](.github/workflows/android.yml).

To rebuild the data, install the packages in `pipeline/requirements.txt` with Python 3.12 or newer and run the scripts in `pipeline/` in number order.

## Credits and licences

The code is under the [MIT licence](LICENSE). The data is not: each source keeps its own terms, listed in [docs/DATA.md](docs/DATA.md). Photos and calls belong to the people credited beside them, under the Creative Commons licence shown. Many are for non-commercial use only, so do not sell this app.
