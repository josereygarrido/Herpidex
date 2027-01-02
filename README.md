# Herpidex

An Android field guide that starts from where you are. It lists the amphibians and reptiles of any place in the lower 48 states.

Install it from the [latest release](https://github.com/josereygarrido/Herpidex/releases/latest): download `herpidex.apk` on an Android 8 or newer phone and open it. It needs Android System WebView 108 or newer, which the Play Store keeps up to date; on an older one Herpidex asks you to update it.

## What it does

- **Species.** The species list for your location, or for a city, county, state, ecoregion, watershed or pair of coordinates. Choose a radius in miles, or search the watershed (HUC6 to HUC12), county, state or ecoregion (levels I to IV) around the point. Each row gives the core habitat by life stage, whether the place is in the core or at the edge of the range, the nearest public record, and how much the species is reported this month. Introduced species carry a pink mark and can be switched off.
- **Key.** A key built on the spot from the species you picked or everything at that place, step by step, starting with what you can see without picking the animal up, with photos that change as you turn the species wheel, more than one way to split them where there is one, and the age of each split. "All features" searches a catalogue of the features that separate look-alikes, each with its source. Features without a photo of that species say "Pic needed", and a table lists them, takes photos from the phone and exports them with the editor notes, without their location unless you ask for it.
- **Tree.** The phylogeny of just those species, with group names. Tap a species for its sources, tap again for its page.
- **Maps.** Every species at that place, together or one at a time. Darker green means more species. Introduced ranges are pink. Add a satellite, topographic or OpenStreetMap basemap, watersheds, ecoregions, counties and public PARCAs. Touch the map for the species at that spot. Draw an area, or search the area in view.
- **Place.** Coordinates to copy, the EPA ecoregion, watershed, geology, and the public PARCA you are in, or the nearest one and its direction. At the bottom, public and protected land by agency, with distance and direction.
- **Life list.** Where, when and with whom, saved on the phone. Export it as CSV, or as KML for Google My Maps, and import either.
- **Editor notes.** The tab at the top of the screen keeps a screenshot with a typed or spoken note, and packs them for one email.
- **A page for every species.** Photos, state, federal, IUCN and global status, identification, doubles, subspecies, range, graphs of when it is seen by state and life stage, core habitat, frog calls, eggs and larvae, relatives, newer revisions, quotes from the original description where the law allows, and links to research articles.

Lists, keys, trees and maps work with no signal. Photos, calls, basemaps, address search and the geology of a new place need a connection.

## What to trust

- Ranges are published maps, put on a grid of about 5 km. Each species page names its source. No range map comes from iNaturalist.
- Coastal species follow USGS 30 m habitat maps. Elsewhere, parts of a range map that lie far from mapped habitat and from any record are marked "Possible". See [docs/DATA.md](docs/DATA.md).
- Monthly reports follow people as well as animals. The graphs correct for how many people were out, but they are not a survey.
- Introduced species are listed county by county, where they are established. The rule and its sources are in [docs/DATA.md](docs/DATA.md).
- Museum specimens and repeated observations within 25 km fill gaps in the maps, and place species whose only map is older than a split. They add a species to a list and are never drawn as a range.
- Many USGS maps date from 2001 to 2013, so they can include places where the species is gone.
- Recently split species often have no map of their own. They show spots for specimens in published papers, the older map in pale ink, or "no published range map".
- The character table was first compiled from general knowledge, then checked against books, papers and species accounts, not against specimens. Of 8,175 character states, 4,256 have a source for the species itself and 2,622 have one for its genus or family. For another 845 the only backing is an account of the whole animal that says nothing against the answer, and the card says so. For 452 no source was found; those are marked "No source found". Treat the key as a guide.
- [`range_rules.json`](data/curated/range_rules.json) records which published map belongs to which species. `pipeline/13_check_states.py` compares the maps with the state records in NatureServe Explorer; it changes nothing.
- Facts in [`sourced.txt`](data/curated/sourced.txt) come from a named publication, linked on the species page. The first draft of the characters is in `data/curated/traits/`; `corrections.json` lists the values the literature changed.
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
