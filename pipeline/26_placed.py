"""Papers behind the species that the four published trees leave out, and corrections to where three of them sat. -> data/curated/placed.json, tree.json
Run once after 05_tree.py. `python3 26_placed.py` is safe to repeat: a species already in its new place is left alone."""
import json
from grid import ROOT
P = {}
def add(names, who, title, where, doi, says):
    for n in names: P[n] = [who, title, where, 'https://doi.org/'+doi, says]
add(['Pseudacris collinsorum'], 'Ospina and others 2020', 'Hidden diversity in the Mountain Chorus Frog (Pseudacris brachyphona) and the diagnosis of a new species of chorus frog in the southeastern United States', 'Copeia 108', '10.1643/ch2020009', 'separate P. brachyphona into the Northern and Southern clades')
add(['Pseudacris sierra', 'Pseudacris hypochondriaca'], 'Vélez and Ingram 2025', 'One or more species of Pacific tree frogs? insights from vocal sexual signals', 'Ecology and Evolution 15', '10.1002/ece3.72292', 'The nine focal populations were divided between a northern P. sierra clade … and a southern P. hypochondriaca clade')
add(['Siren nettingi'], 'Fedler and others 2023', 'Unraveling Siren (Caudata: Sirenidae) systematics and description of a small, seepage specialist', 'Zootaxa 5258', '10.11646/zootaxa.5258.4.1', 'We also elevate S. i. nettingi (lineage E) to species status')
add(['Macrochelys suwanniensis'], 'Thomas and others 2014', 'Taxonomic assessment of Alligator Snapping Turtles (Chelydridae: Macrochelys), with the description of two new species from the southeastern United States', 'Zootaxa 3786', '10.11646/zootaxa.3786.2.4', 'Macrochelys suwanniensis sp. nov. from the eastern lineage (Suwannee River drainage)')
add(['Arizona occidentalis'], 'Wood and others 2025', 'Desert ecosystems shape diversification in glossy snakes (genus Arizona) requiring a re-alignment of evolutionary and conservation units', 'Molecular Phylogenetics and Evolution 213', '10.1016/j.ympev.2025.108441', 'We confirmed an east-west phyletic division within the A. elegans complex')
add(['Lampropeltis floridana', 'Lampropeltis meansi'], 'Krysko and others 2017', 'Phylogenetics of kingsnakes, Lampropeltis getula complex (Serpentes: Colubridae), in eastern North America', 'Journal of Heredity', '10.1093/jhered/esw086', 'support recognition of these 3 lineages as distinct species (Lampropeltis floridana, Lampropeltis getula, and Lampropeltis meansi)')
add(['Lampropeltis multifasciata'], 'Rodríguez-Robles and others 1999', 'Phylogeography of the California mountain kingsnake, Lampropeltis zonata (Colubridae)', 'Molecular Ecology 8', '10.1046/j.1365-294x.1999.00793.x', 'a basal split within L. zonata that corresponds to southern and northern segments of its distribution')
add(['Lampropeltis rhombomaculata', 'Lampropeltis occipitolineata'], 'McKelvy and Burbrink 2017', 'Ecological divergence in the yellow-bellied kingsnake (Lampropeltis calligaster) at two North American biodiversity hotspots', 'Molecular Phylogenetics and Evolution 106', '10.1016/j.ympev.2016.09.006', 'We found three species inhabiting distinct ecological niches with divergences dating to the mid- and early-Pleistocene')
add(['Opheodrys carinatus'], 'Rittmeyer and others 2021', 'Phylogeography of the Rough Greensnake, Opheodrys aestivus (Squamata: Colubridae), using multilocus Sanger sequence and genomic ddRADseq data', 'Journal of Herpetology 55', '10.1670/20-040', 'three deeply divergent clades within O. aestivus: peninsular Florida, central Texas, and a Main clade')
add(['Pantherophis quadrivittatus'], 'Burbrink and others 2023', 'Considering admixture when producing draft genomes: an example in North American ratsnakes (Pantherophis alleghaniensis/Pantherophis obsoletus)', 'G3 13', '10.1093/g3journal/jkad113', 'four closely related species (Pantherophis bairdi, Pantherophis obsoletus, Pantherophis alleghaniensis, and Pantherophis quadrivittatus)')
add(['Crotalus stephensi'], 'Meik and others 2015', 'Limitations of climatic data for inferring species boundaries: insights from speckled rattlesnakes', 'PLOS ONE 10', '10.1371/journal.pone.0131435', 'Crotalus stephensi and C. tigris were also supported as sister species')
add(['Crotalus pyrrhus'], 'Meik and others 2015', 'Limitations of climatic data for inferring species boundaries: insights from speckled rattlesnakes', 'PLOS ONE 10', '10.1371/journal.pone.0131435', 'C. mitchellii, deep coalescence results in two divergent mitochondrial clades that render this taxon non-monophyletic with respect to C. pyrrhus')
add(['Uma thurmanae'], 'Derycke and others 2020', 'A new cryptic species of fringe-toed lizards from southwestern Arizona with a revised taxonomy of the Uma notata species complex (Squamata: Phrynosomatidae)', 'Zootaxa 4778', '10.11646/zootaxa.4778.1.3', 'constitute a cryptic species sister to the rest of the complex')
add(['Lichanura orcutti'], 'Wood and others 2008', 'Novel patterns of historical isolation, dispersal, and secondary contact across Baja California in the Rosy Boa (Lichanura trivirgata)', 'Molecular Phylogenetics and Evolution 46', '10.1016/j.ympev.2007.11.014', 'Lineage A and B are predominately separated along the Colorado River')
add(['Gastrophryne mazatlanensis'], 'Streicher and others 2012', 'Rapid range expansion in the Great Plains narrow-mouthed toad (Gastrophryne olivacea) and a revised taxonomy for North American microhylids', 'Molecular Phylogenetics and Evolution 64', '10.1016/j.ympev.2012.05.020', 'the resurrection of the nomen G. mazatlanensis Taylor (1943) for the disjunct western clade of G. olivacea')
add(['Acris blanchardi'], 'Gamble and others 2008', 'Species limits and phylogeography of North American cricket frogs (Acris: Hylidae)', 'Molecular Phylogenetics and Evolution 48', '10.1016/j.ympev.2008.03.015', 'we recognize Acris blanchardi as a distinct species')
add(['Eurycea tridentifera'], 'Bendik and others 2013', 'Biogeography, phylogeny, and morphological evolution of central Texas cave and spring salamanders', 'BMC Evolutionary Biology 13', '10.1186/1471-2148-13-201', 'clade LT includes representatives (including topotypes) of both E. latitans and E. tridentifera')
add(['Eurycea robusta'], 'Tovar and others 2025', 'Parallel sensory compensation following independent subterranean colonization by groundwater salamanders (Eurycea)', 'PNAS 122', '10.1073/pnas.2504850122', 'One clade (the subgenus Typhlomolge) contains obligately subterranean species (Eurycea rathbuni, Eurycea robusta, Eurycea waterlooensis, and an undescribed species)')
add(['Sternotherus intermedius', 'Sternotherus peltifer'], 'Scott and others 2018', 'Resolving taxonomic turbulence and uncovering cryptic diversity in the musk turtles (Sternotherus) using robust demographic modeling', 'Molecular Phylogenetics and Evolution 120', '10.1016/j.ympev.2017.11.008', 'strongly support the elevation of two nominal subspecies in Sternotherus to species and the recognition of a previously cryptic species (S. intermedius sp. nov.)')
add(['Terrapene triunguis'], 'Martin and others 2013', 'Sequence-based molecular phylogenetics and phylogeography of the American box turtles (Terrapene spp.) with support from DNA barcoding', 'Molecular Phylogenetics and Evolution 68', '10.1016/j.ympev.2013.03.006', 'formed a monophyletic clade with T. c. triunguis, and this clade was paraphyletic to the rest of T. carolina')
add(['Trimorphodon vilkinsonii', 'Trimorphodon lyrophanes'], 'Devitt 2006', 'Phylogeography of the Western Lyresnake (Trimorphodon biscutatus): testing aridland biogeographical hypotheses across the Nearctic-Neotropical transition', 'Molecular Ecology 15', '10.1111/j.1365-294x.2006.03015.x', 'five well-supported clades whose boundaries are concordant with existing geographical barriers')
add(['Sceloporus becki'], 'Salerno and others 2023', 'Near-shore island lizard fauna shaped by a combination of human-mediated and natural dispersal', 'Journal of Biogeography 50', '10.1111/jbi.14511', 'Sceloporus occidentalis is characterized by a single island-colonization event')
add(['Sonora annulata'], 'Wood and others 2014', 'Fuzzy boundaries: color and gene flow patterns among parapatric lineages of the western shovel-nosed snake and taxonomic implication', 'PLOS ONE 9', '10.1371/journal.pone.0097494', 'haplotypes of C. a. annulata from west-central Arizona (clade E) formed a well-supported mtDNA clade')
add(['Aspidoscelis tesselatus'], 'Singhal and others 2026', 'The evolutionary origins of the parthenogenetic lizard Aspidoscelis tesselatus', 'Journal of Heredity', '10.1093/jhered/esag077', 'likely arose from a single hybrid speciation event between A. scalaris and A. marmoratus')
add(['Aspidoscelis neomexicanus'], 'Ho and others 2025', 'Ancestral chromosome-level assemblies reveal posthybridization genome evolution in the New Mexico Whiptail Lizard (Aspidoscelis neomexicanus)', 'Genome Biology and Evolution 17', '10.1093/gbe/evaf228', 'A. marmoratus and A. arizonae, the parental species of the unisexual A. neomexicanus')
add(['Aspidoscelis laredoensis'], 'Barley and others 2022', 'Genetic diversity and the origins of parthenogenesis in the teiid lizard Aspidoscelis laredoensis', 'Molecular Ecology 31', '10.1111/mec.16213', 'a diploid unisexual lizard species from the vicinity of the Rio Grande River')
json.dump(P, open(ROOT/'data/curated/placed.json', 'w'), ensure_ascii=False, indent=1)

G = json.load(open(ROOT/'data/curated/grafts.json')); F = ROOT/'app/public/data/tree.json'; T = json.load(open(F))
for n in ('Siren nettingi', 'Uma thurmanae', 'Crotalus stephensi'): G['sister'].pop(n, None)
G['sister']['Crotalus stephensi'] = 'Crotalus tigris'
G['mrca']['Siren nettingi'] = ['Siren intermedia', 'Siren lacertina']                       # Fedler 2023: S. intermedia is nearer S. lacertina than S. nettingi
G['stem']['Uma thurmanae'] = ['Uma notata', 'Uma inornata', 'Uma rufopunctata']
json.dump(G, open(ROOT/'data/curated/grafts.json', 'w'), ensure_ascii=False, indent=1)
class N: pass
nodes = []
for t in T: o = N(); o.t = t; o.k = []; o.p = nodes[t[0]] if t[0] >= 0 else None; nodes.append(o); o.p and o.p.k.append(o)
at = {o.t[3]: o for o in nodes if len(o.t) > 3 and o.t[3]}
def anc(o): return [o]+(anc(o.p) if o.p else [])
def common(L): return next(q for q in anc(L[0]) if all(q in anc(b) for b in L[1:]))
def lift(n):
    o = at[n]; p = o.p; p.k.remove(o)
    if len(p.k) == 1: c = p.k[0]; c.p = p.p; p.p.k[p.p.k.index(p)] = c
    return o
def beside(o, t):
    q = N(); p = t.p; q.t = [0, round((p.t[1]+t.t[1])/2, 2), 1]; q.p = p; q.k = [t, o]; p.k[p.k.index(t)] = q; t.p = o.p = q
if common([at['Uma thurmanae'], at['Uma rufopunctata']]) is at['Uma rufopunctata'].p and at['Uma thurmanae'].p.k[0] is at['Uma rufopunctata']:
    o = lift('Uma thurmanae'); beside(o, common([at[x] for x in G['stem']['Uma thurmanae']]))
if at['Siren nettingi'].p is at['Siren intermedia'].p:
    o = lift('Siren nettingi'); q = common([at['Siren intermedia'], at['Siren lacertina']]); q.k.append(o); o.p = q
if at['Crotalus stephensi'].p is at['Crotalus pyrrhus'].p: o = lift('Crotalus stephensi'); beside(o, at['Crotalus tigris'])
flat = []
def out(o, p):
    i = len(flat); flat.append([p]+o.t[1:])
    for c in o.k: out(c, i)
out(nodes[0], -1); assert sorted(at) == sorted(t[3] for t in flat if len(t) > 3 and t[3])
json.dump(flat, open(F, 'w'), separators=(',', ':')); print('papers for', len(P), 'species; tips', len(at))
