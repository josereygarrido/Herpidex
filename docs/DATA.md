# Data sources and terms

| Data | Source | Terms |
| --- | --- | --- |
| Names | SSAR, *Scientific and Standard English Names of Amphibians and Reptiles of North America North of Mexico* | Names only are used, not the comments |
| Ranges | USGS Gap Analysis Project | Public domain |
| Reptile ranges, once downloaded | GARD 1.7: Roll and others 2017; Caetano and others 2022, [doi 10.5061/dryad.9cnp5hqmb](https://doi.org/10.5061/dryad.9cnp5hqmb) | CC0; cite both papers |
| Published specimens | Pyron and Beamer 2022 and 2023 specimen tables; specimens cited in papers and type specimens, through GBIF | Coordinates are not included here, only 5 km cells |
| Introduced species | USGS Nonindigenous Aquatic Species database | Public domain; cite the database |
| Museum specimens and observations | GBIF, as counts per 8 km square and year. Observations include research-grade iNaturalist records | Used to decide where a species has a population. No coordinates are included here |
| State records | NatureServe Explorer | Decides where a species with an outdated map is listed; cite NatureServe |
| Eggs and larvae | Gregoire 2005 and Parmelee, Knutson and Lyon 2002, USGS | Public domain, reworded |
| Species descriptions | Plazi treatments on Zenodo (CC0) and open-access papers (CC BY) | Reworded; listed in `data/curated/sourced.txt` and linked in the app |
| Original descriptions and early accounts | Books and journals printed before 1931, scanned by the Internet Archive | Public domain; each quote names its source and links to the page |
| Recent descriptions quoted | Plazi treatments through GBIF | CC0; each quote names its paper |
| Recent original descriptions quoted | Open papers through Europe PMC, listed in `data/curated/open_originals.json` | CC BY; each quote names its paper and licence |
| Newer revisions | `data/curated/revisions.json`, written from each paper's summary | Reworded and linked; names in the app do not change |
| Article lists | Crossref, Europe PMC and the public links in the ARC Conservation Document Library index | Titles, authors, years and links only |
| Frog tree | Portik, Streicher and Wiens 2023, [doi 10.1016/j.ympev.2023.107907](https://doi.org/10.1016/j.ympev.2023.107907) | Cite the paper |
| Salamander tree | Stewart and Wiens 2025, [salamander-timetree](https://github.com/aast242/salamander-timetree) | GPL-3.0; cite the paper |
| Squamate tree | Title and others 2024, [squamata](https://github.com/macroevolution/squamata) | CC0; cite the paper |
| Turtle tree | Thomson, Spinks and Shaffer 2021, Zenodo 4458620 | CC0 |
| Ages joining the trees | TimeTree | Approximate |
| Ecoregions | US EPA | Public domain |
| Watersheds | USGS Watershed Boundary Dataset | Public domain |
| Counties, places | US Census Bureau | Public domain |
| Coast, rivers | Natural Earth | Public domain |
| PARCAs | Amphibian and Reptile Conservancy; only areas marked as public | Credit ARC |
| Geology | Macrostrat, fetched live | CC BY 4.0 |
| Photos, calls | iNaturalist observers | CC0, CC BY, CC BY-SA, CC BY-NC or CC BY-NC-SA, shown with each |
| Silhouettes | PhyloPic, listed in `data/curated/silhouettes/credits.json` | CC0 or CC BY 4.0, credited in the app |
| Habitat, breeding, diagnosis, ranks (global, national, state) and IUCN category | NatureServe Explorer, long passages shortened | CC BY 4.0, linked on each page |
| Federal listings | USFWS ECOS | Public domain |
| State action plan listings | USGS Species of Greatest Conservation Need database, [doi 10.5066/P9OLCQR1](https://doi.org/10.5066/P9OLCQR1) | Public domain |
| State legal categories | `data/curated/state_law.json`: all 48 states, each linked to the agency list or rule, with its date | Facts only. Kentucky, West Virginia, North Dakota, Utah and Montana have no state endangered list that names amphibians or reptiles |
| Characters and habitat | Peterson field guides, eastern (4th ed., 2016) and western (4th ed., 2018); Petranka 1998, *Salamanders of the United States and Canada*; Altig and McDiarmid 2015, *Handbook of Larval Amphibians*; SSAR *Catalogue of American Amphibians and Reptiles*; Missouri Department of Conservation field guide | Facts in our words with the printed page. No text or pictures from the books are in this repository |
| Habitat maps | USGS Gap Analysis Project, 30 m, 2001 land cover; the DOI of each species' map is on its page | Public domain. Used to check ranges and to list land cover types |
| Nearest records | GBIF: research-grade iNaturalist, other shared observations, museum specimens | Packed as 0.05-degree cells with a year, or by county for protected species. No exact coordinates are included here |
| Monthly reports | Research-grade iNaturalist observations, through GBIF and iNaturalist's monthly counts | Counts only |
| Features of look-alikes | `data/curated/marks/`: the 2 Peterson guides and the works in `papers.json`, by printed page | Reworded. A dissertation, a slide deck and a self-published guide are labeled as not peer reviewed |
| Subspecies | `data/curated/subspecies.txt`, from the 2 Peterson guides, by printed page | Reworded |
| Names compared | Amphibian Species of the World, AmphibiaWeb, Reptile Database through GBIF and Catalogue of Life | Differences only, each linked |
| Family characters | AmphibiaWeb family accounts | CC BY-NC 4.0; short quotes with a link |
| Public and protected land | USGS PAD-US 4.1, 2024, [doi 10.5066/P96WBCHS](https://doi.org/10.5066/P96WBCHS); USDA Forest Service ranger districts and surface ownership, 2025. Read from the Boettiger Lab copies on source.coop | Public domain. `pipeline/36_lands.py` packs each place as the 0.01-degree cells it touches, so distances are good to about half a mile. Left out: easements, tribal land, closed local sites, tracts named for private people, city sites under 40 acres, other local and trust sites under 10 acres |
| Satellite and topographic basemaps | USGS The National Map, fetched live | Public domain |
| Street basemap, address and landmark search | OpenStreetMap tiles and Nominatim, fetched live when asked | © OpenStreetMap contributors, ODbL |
| Fonts | Londrina Solid, Alegreya Sans | SIL Open Font License |

USGS frog call recordings are used there by permission of their owners, so the app links to the USGS Frog Quiz instead of copying them.

## Sources for characters

`pipeline/24_evidence.py` looks for each character of the key in the quoted descriptions, the NatureServe diagnoses, the papers in `sourced.txt` and the AmphibiaWeb family accounts, one clause at a time. The matches were then read by eye and the wrong ones are listed in the script. `data/curated/library.json` adds passages from page scans in the Biodiversity Heritage Library, each read by eye against its page, with the work, the page and the name used there. Old names often covered what are now several species, so the source card shows the old name. Statements about a whole genus or family are used only where no passage covers the species itself, and the card says so. A character with a match shows a Source button. The others are marked "No source found".

As of 2026-12-31 the key holds 8,175 character states: 4,256 for the species itself and 2,622 for its genus or family. For another 845 the only backing is an account of the whole animal that says nothing against the answer, and the card says so. For 452 no source was found. `data/curated/corrections.json` lists the values that changed. Where the literature contradicted a character it was corrected: skin folds (collared, leopard and horned lizards, desert iguana, Gila monster, spiny-tailed iguanas), head width (garter, patch-nosed and glossy snakes, where authors disagree, so both answers fit), the collar of the reticulate collared lizard and the anal plate of the thornscrub hook-nosed snake.

`pipeline/26_placed.py` holds the paper behind each species the published trees leave out. Species without one say so under Closest relatives.

## Photos of features

`data/curated/shows.json` says which photo shows which feature of a species. Each was picked by looking at the photo, and `pipeline/27_shows.py` puts a small copy in the app. A pair with no such photo stays "Pic needed": 2,403 on 2026-12-31. Portraits rarely show vents, bellies, jaws, facial pits and anal plates, so most of those are still open.

## Frog calls

`data/curated/calls_extra.json` holds recordings chosen by hand. iNaturalist files the three Pacific chorus frogs as one species, so those recordings come only from places where the published maps show one of them. No openly licensed recording was found for 16 frogs in December 2026.

## When an introduced species is listed

A county counts when one of these is true. Failed, eradicated and extirpated introductions are left out.

- The USGS calls the species established there, with a record since 1990 for the status or since 2000 for the species.
- It was found there in at least 3 different years, with at least 5 records, the last in 2005 or later.

Species native to other parts of the lower 48 follow the same rule where the USGS lists them as nonindigenous. Anywhere else more than 150 km from their native map, they need 5 years and 10 records, because single pets are often let go. In counties larger than 5,000 square km only the part within 25 km of the records is marked. The result is in `data/derived/established.json`.

## Records that fill gaps in the maps

A species is also listed within 25 km (15 miles) of museum specimens from two or more years, or of a square where it was observed in three or more years at least five times, when NatureServe records it as native in that state. This applies at the edge of a published map, in a state the map leaves out, and to species with no map or only a map from before a split. The lists mark such species "Record within 15 miles". These areas are never drawn as part of a range.

## Short facts on each species row

`pipeline/34_habitat.py` packs the core habitat notes in `data/curated/habitat/`. They are in our own words, from the NatureServe Explorer account or the page linked on the species. The land cover types come from the species' USGS habitat model.

`pipeline/33_near.py` packs the nearest records. Left out: records placed worse than 5 km, records whose place is withheld, lone records more than 15 km from the range, and squares with only 1 observation for the most reported species. The app shows the nearest record since 2000, or an older one when none is within 25 miles. Species that are federally listed, or whose places iNaturalist mostly hides, are shown by county only.

`pipeline/35_range_check.py` works out the place in the range. A patch 50 km or more from the largest one, and under half its size, is a cut-off population. Inside a patch, core means at least 40 km from the edge, or half of the patch's deepest point when that is less. Coasts and national borders do not count as edges. A range under 5,000 square km is called small. The idea follows Channell and Lomolino 2000, [doi 10.1038/47487](https://doi.org/10.1038/47487). The cut-offs are this project's own.

## When it is seen

`pipeline/30_season.py` and `30b_season_inat.py` count research-grade iNaturalist observations by month, state and life stage. Each month is divided by all iNaturalist observations of anything in that state and month, after the target-group correction of Phillips and others 2009, [doi 10.1890/07-2153.1](https://doi.org/10.1890/07-2153.1). Each line is then a share of its own best month. A line needs 30 reports, or 15 for eggs, larvae or calls. Lines with under 200 reports are smoothed over 3 months. On a species row, "high" is 60% of the best month or more, "fair" 25%, "low" 5%, and "near 0" below that.

This measures reports, not true detection probability, which needs repeated surveys. Life stage is marked on a small share of observations, so the first graph is every report not marked as an egg or larva.

## Checking the range maps

USGS range maps are lists of whole 12-digit watersheds, so a sea turtle's map reached as far inland as Hinesville, Georgia. `pipeline/35_range_check.py` compares each map with the USGS 30 m habitat map of the same species:

- Sea turtles, the terrapin, the saltmarsh snake and the American crocodile keep only cells with mapped habitat (1 square km, 5 for sea turtles) or an accurate record.
- For other species, a mapped cell more than 10 km from any mapped habitat and 15 km from any record becomes "Possible". It is still listed, because the habitat maps use 2001 land cover and miss small pools, seeps and burrows.
- As of 2027-01-02, 416 species are compared. 262 more have a habitat map that is not read yet, and 84 have none. `data/derived/range_check.json` lists the ones compared.
- Parts of an old map that a paper gives to another species are no longer listed. Each has its source in the script.

`data/derived/range_check.json` lists the species compared so far, with the number of cells mapped and changed.
