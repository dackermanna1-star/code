import type { WorldContent } from '../../data/types';

export const content: WorldContent = {
  id: 'carboniferous',
  title: 'The Coal Forest',
  place: 'Joggins, Nova Scotia, Canada',
  dateLabel: 'c. 318 million years ago, Early Pennsylvanian (Carboniferous)',
  yearsAgo: 318_000_000,
  lat: 45.7,
  lon: -64.44,
  paleo:
    'In the low southern tropics. Current plate models place Joggins between about 5° and 15° south; this reconstruction uses 8° south.',
  tagline: 'A tropical swamp of scale-barked trees, where early reptiles sheltered in hollow trunks.',
  summary:
    'The sea cliffs at Joggins cut through more than sixty levels of fossil forest, with trees still standing where floods buried them. This reconstruction follows one such wetland at the start of a rainy season. A river has broken its bank and spread sand among the trunks. Behind it stand tree-sized relatives of today’s small clubmosses, on ground that is turning to peat. Farther on are a burnt stand, a brackish shore and a rise of dry red soil. There are no flowers, grasses or birds: none of them had evolved.',
  whyItMatters:
    'Peat from forests like this became much of the coal that powered the Industrial Revolution. Hollow trees at Joggins also preserved some of the oldest known skeletons of the group that led to reptiles, birds and mammals.',
  facts: {
    date:
      'About 318 million years ago, in the early Langsettian (Bashkirian) age. The rocks contain no directly dated ash; the age comes from spores, plants and comparison with dated rocks in Europe. Older books often give 310 to 315 million years.',
    location:
      'The Cumberland Basin, a sinking lowland between uplands. Today it is a cliff on the Bay of Fundy, a UNESCO World Heritage Site since 2008.',
    climate:
      'Hot and humid, with wet-season floods and dry spells long enough for lightning fires. Oxygen was probably somewhat higher than today, but estimates differ. Days were an hour or two shorter.',
    architecture:
      'The tallest trees here are about 25 metres high, on trunks usually 25 to 50 centimetres thick. Most are bare poles with a tuft of leaves, because many of these trees branched only late in life.',
    materials:
      'Peat, grey river mud, buff sand and red clay. Tree trunks had little wood: a tough rind of bark surrounded soft tissue that rotted quickly and left a hollow tube.',
    environment:
      'Peat swamp, sandy river banks, a brackish bay with small tides, and better-drained red ground with woody cordaitalean trees.',
  },
  compromises: [
    'Swamp, bay shore and dry red plain are all recorded at Joggins, but they replaced one another over time or lay kilometres apart. Here they are within a few minutes’ walk.',
    'The broken river bank, the burnt tree, the trackway and the waterhole come from different rock layers and are shown at one moment.',
    'The position of each tree is invented. Spacing follows a slightly younger forest buried by volcanic ash in the Czech Republic.',
    'The sand around the dead trees is about one metre deep. The layers that buried the real forests are commonly three to four metres thick.',
    'The colours of plants and animals, and all animal behaviour, are informed guesses.',
    'The griffinfly is modelled on a German fossil. None has been found at Joggins.',
    'The river is about 20 metres wide here. Its depth follows the rocks, but its width is an estimate.',
  ],
  points: [
    {
      id: 'river-channel',
      title: 'The river channel',
      text: 'This channel is about three metres deep and carries mud and sand toward a shallow bay. Sandstone fills of narrow channels like it cut through the forest layers at Joggins. Fish remains from the site include small ray-finned fish, xenacanth sharks, lungfish and large predatory lobe-finned fish. Many of them could live in both salt and fresh water.',
      evidence: 'A',
      evidenceNote: 'Channel depth and fish groups come from the Joggins rocks; the width and the colour of the water are estimates.',
      sources: ['davies2005', 'carpenter2015'],
    },
    {
      id: 'levee-breach',
      title: 'Where the bank broke',
      text: 'A flood has cut through the raised bank and spread a fan of sand over the forest floor. Geologists call this a crevasse splay. Repeated floods of this kind buried tree after tree at Joggins while they were still upright. Most of the standing forests are encased in layers of sand and mud left by rivers spilling over.',
      evidence: 'A',
      evidenceNote: 'Overbank sand and mud around standing trees is documented at many levels; this particular breach is a composite.',
      sources: ['calder2006', 'davies2005'],
    },
    {
      id: 'buried-trees',
      title: 'Dead trees, still standing',
      text: 'Sand has buried the bases of these trees and killed them. Their tops will snap off, the soft insides will rot, and later floods will fill the bark tubes with sediment that hardens into a stone cast. In the 1840s Charles Lyell estimated that some casts in the cliff stood 7.6 metres tall. The tallest seen in recent decades was six metres.',
      evidence: 'A',
      evidenceNote: 'Upright casts are preserved at sixty or more levels at Joggins; the number and arrangement of trees here are invented.',
      sources: ['calder2006', 'davies2005'],
    },
    {
      id: 'scour-hollows',
      title: 'Hollows and tails in the sand',
      text: 'Floodwater speeds up as it passes a trunk. It digs a hollow around the base and drops a tail of sand on the sheltered side. The same shapes are preserved around fossil trees at Joggins, where filled hollows reach two metres thick. They show that the trees were standing when the flood arrived.',
      evidence: 'A',
      evidenceNote: 'Seven kinds of plant-made sediment structure have been described from these rocks; the ones here are simplified.',
      sources: ['rygel2004', 'davies2005'],
    },
    {
      id: 'calamites-thicket',
      title: 'Calamites thicket',
      text: 'Calamites was a tree-sized relative of living horsetails, with jointed stems and rings of narrow leaves. It could sprout again through fresh sand, so it took over ground where other trees had died. One thicket at Joggins was buried with stems 10 to 12 centimetres thick, only 15 to 30 centimetres apart.',
      evidence: 'A',
      evidenceNote: 'Stem thickness and spacing were recorded at Joggins; only the lowest 1.5 metres were preserved, so the height is an estimate.',
      sources: ['ferguson1988', 'calder2006'],
    },
    {
      id: 'pole-trees',
      title: 'Trees without branches',
      text: 'These poles are young, living trees. Lepidodendron and its close relatives grew as single columns with leaves only near the top. They formed a branching crown late in life, produced cones, and then died. A living stand therefore looked more like a field of posts than a modern forest, and plenty of light reached the ground.',
      evidence: 'B',
      evidenceNote: 'The growth pattern is reconstructed from fossils at many sites; the mix of ages in this stand is an estimate.',
      sources: ['oplustil2009', 'dantonio2025'],
    },
    {
      id: 'scale-bark',
      title: 'Reading the bark',
      text: 'Each mark on these trunks is the place where a leaf was attached. Lepidodendron has upright diamonds about three centimetres tall, set in spirals. Sigillaria has vertical ribs, usually about a centimetre wide, each carrying a single row of scars. The patterns are regular enough to tell the trees apart from a small piece of bark.',
      evidence: 'A',
      evidenceNote: 'Pattern and size follow measured fossils from Joggins and neighbouring parts of the Maritime Provinces; the bark colour is unknown.',
      sources: ['alvarez2014'],
    },
    {
      id: 'fallen-crown',
      title: 'A fallen crown',
      text: 'This is Lepidophloios, lying where it fell. The crown, normally more than 15 metres overhead, forks again and again into leafy shoots tipped with cones. Its leaf cushions are wider than they are tall and overlap like shingles. Crowns of a related species in the Czech Republic were six to seven metres across.',
      evidence: 'B',
      evidenceNote: 'The bark is known from Joggins; the size and branching of the crown come from a slightly younger Czech forest.',
      sources: ['alvarez2014', 'oplustil2009'],
    },
    {
      id: 'scarred-trunk',
      title: 'A trunk with two rows of scars',
      text: 'Paralycopodites did not wait until the end of its life to reproduce. It grew short cone-bearing branches in two opposite rows and shed them as it became taller. Each left a round scar. Its large female spores are among the most abundant in the coal just below Joggins’ most famous hollow trees.',
      evidence: 'B',
      evidenceNote: 'The spores are from Joggins and the branching habit is well established from fossils elsewhere; the spacing and size of the scars on this trunk are approximate.',
      sources: ['hower1996', 'hower2000'],
    },
    {
      id: 'stigmaria',
      title: 'Roots with round scars',
      text: 'The flood has exposed the rooting system of a scale tree. Four main arms leave the trunk and fork repeatedly, spreading almost flat through the mud. Hundreds of thin rootlets grew from the round scars on their surface. These fossils, called Stigmaria, are common on the beach at Joggins, in pieces up to 20 centimetres thick.',
      evidence: 'A',
      evidenceNote: 'The form is known from many Joggins specimens, some still attached to trunks; this exposed example is a composite.',
      sources: ['ferguson1988', 'alvarez2014'],
    },
    {
      id: 'peat-floor',
      title: 'Peat, not yet coal',
      text: 'The dark ground is made of bark, leaves and roots that fell into wet soil and only partly decayed. Later layers pressed and heated it into coal. Most coal seams at Joggins are thin, because floods and a sinking land surface kept interrupting the swamp. The small ferns growing here belong to types found as fossils at the site.',
      evidence: 'A',
      evidenceNote: 'The coals, rooted soils and fern species are recorded at Joggins; the proportion of ground covered by ferns is an estimate.',
      sources: ['davies2005', 'alvarez2019'],
    },
    {
      id: 'peat-pool',
      title: 'A pool between the trees',
      text: 'Water seeping through peat usually turns clear brown, like strong tea, and looks black where it is deep. The swamp at Joggins was fed by groundwater and floods, so pools of this kind are likely. No individual pool has been mapped, and the shape, depth and position of this one are invented.',
      evidence: 'D',
      evidenceNote: 'The wet, groundwater-fed swamp is supported by the rocks; the pool itself and its colour are filled in from modern peatlands.',
      sources: ['calder2006'],
    },
    {
      id: 'seed-ferns',
      title: 'Ferns that made seeds',
      text: 'These plants have fern-like leaves but they were not ferns. They reproduced with seeds, some as large as a walnut. The leaflets match Alethopteris, which is found at Joggins. Whole plants from a slightly younger forest had stems 5 to 15 centimetres thick, held up by roots growing from the trunk, and stood three to five metres tall.',
      evidence: 'B',
      evidenceNote: 'The foliage is from Joggins; the height, stems and spacing come from the Czech ash-buried forest.',
      sources: ['alvarez2020', 'oplustil2009'],
    },
    {
      id: 'burnt-stand',
      title: 'Fire in a wet forest',
      text: 'Charcoal is common in the rocks at Joggins, and some standing trees were charred before they were buried. Lightning in the dry season is the likely cause. Higher oxygen in the air would have helped damp plants to burn. Many estimates for this period lie between 23 and 30 per cent, compared with 21 today, but recent modelling favours values closer to the present.',
      evidence: 'A',
      evidenceNote: 'Charred trees and charcoal are direct evidence of fire; the cause and the oxygen level are inferred and still debated.',
      sources: ['calder2006', 'glasspool2015', 'vitali2026'],
    },
    {
      id: 'hollow-tree',
      title: 'The hollow tree',
      text: 'Skeletons of small land animals lie with charcoal at the bottom of hollow trees at Joggins. For more than a century they were thought to have fallen in and been trapped. A study published in 2026 argues that the animals used the trees as dens. This tree follows that interpretation, with an entrance based on a real trunk that has a charred notch at its base.',
      evidence: 'C',
      evidenceNote: 'The bones, charcoal and charred notch are real finds; whether the trees were dens or traps is still an interpretation.',
      sources: ['calder2026', 'dawson1894'],
    },
    {
      id: 'hylonomus',
      title: 'Hylonomus lyelli',
      text: 'This slim animal, about 20 centimetres long, hunted insects and other small prey. Its bones were first found at Joggins in the 1850s inside a fossil tree. It is often called the oldest known reptile. Recent studies question its exact place in the family tree, and older footprints suggest that its relatives had already existed for millions of years.',
      evidence: 'B',
      evidenceNote: 'Skeletons come from Joggins; skin, colour and behaviour are reconstructed, and published body lengths vary.',
      sources: ['dawson1894', 'carroll1964', 'jenkins2025', 'long2025'],
    },
    {
      id: 'dendrerpeton',
      title: 'Dendrerpeton acadianum',
      text: 'Dendrerpeton was an amphibian with a broad head, large eyes and sturdy legs. Its skeleton lacks the grooves that water-living relatives used to sense movement, so it probably spent much of its life on land. Its ear was suited to hearing sounds in air. William Dawson, who collected many of its bones at Joggins, thought that the largest animals reached about 60 centimetres.',
      evidence: 'B',
      evidenceNote: 'Anatomy is known from Joggins skeletons; skin, colour and the resting place shown here are reconstructed.',
      sources: ['holmes1998', 'robinson2005', 'dawson1894'],
    },
    {
      id: 'giant-trackway',
      title: 'Footprints of a giant millipede relative',
      text: 'Two parallel rows of prints cross the damp sand. Trackways like this at Joggins were made by Arthropleura, a flat, many-legged animal related to millipedes. Elsewhere it grew to more than two metres. Only tracks and fragments are known from this site, so the animal shown nearby, 1.4 metres long, is an estimate.',
      evidence: 'A',
      evidenceNote: 'The trackways are well documented at Joggins; the width of this one and the body shape are based on finds from other places.',
      sources: ['stimson2018', 'ferguson1966', 'davies2021', 'lheritier2024'],
    },
    {
      id: 'griffinfly',
      title: 'Griffinfly',
      text: 'Griffinflies were distant relatives of dragonflies. This one is based on Namurotypus, from slightly older rocks in Germany, with a wingspan of 32 centimetres. No griffinfly has been found at Joggins, although a large relative is known from slightly younger rocks in New Brunswick. The more famous Meganeura lived in France many millions of years later.',
      evidence: 'C',
      evidenceNote: 'The insect is a real species of nearly the same age; its presence at Joggins is assumed.',
      sources: ['brauckmann1989', 'bechly2001', 'bethoux2021'],
    },
    {
      id: 'bay-shore',
      title: 'The edge of the bay',
      text: 'The water here is brackish, a mixture of river and sea. Small trees of the cordaitalean group, relatives of conifers, grew along this kind of shore at Joggins. Extra roots on their buried stems show that they survived repeated flooding, and they have been compared with mangroves. Mussels, shrimps and fish lived in the shallows.',
      evidence: 'B',
      evidenceNote: 'Small upright trees are preserved in shore deposits at Joggins; their identification as cordaitaleans is probable, not certain.',
      sources: ['falconlang2005c', 'davies2005'],
    },
    {
      id: 'red-ground',
      title: 'The dry red ground',
      text: 'Red soil forms where air can reach it, so this ground stood above the swamp for most of the year. Woody cordaitalean trees with long strap-shaped leaves grew here. One fossil stump from these beds was 17 centimetres thick above its flared base. The trees are estimated to have reached about 15 metres at most.',
      evidence: 'A',
      evidenceNote: 'Red soils, charcoal and a cordaitalean stump are recorded at Joggins; spacing and total height are estimates.',
      sources: ['falconlang2003', 'davies2005'],
    },
    {
      id: 'land-snail',
      title: 'A very old land snail',
      text: 'The small shells on the inside of this trunk belong to Dendropupa vetusta. They are no more than 12 millimetres tall, with up to nine turns. Lyell and Dawson found the first one in a fossil tree in the 1850s. It is among the earliest land snails known.',
      evidence: 'A',
      evidenceNote: 'Shells are known from hollow trees at Joggins; their position on the bark is a reasonable guess.',
      sources: ['solem1979', 'dawson1894'],
      hidden: true,
    },
    {
      id: 'shore-tracks',
      title: 'Marks on the tidal mud',
      text: 'The fine double row of scratches was made by a relative of horseshoe crabs. The oval mark at one end shows where the animal settled into the mud. Both kinds of trace are known from Joggins. One rippled slab from the cliffs also preserves the resting mark of a small shrimp, with the faint track that leads to it.',
      evidence: 'A',
      evidenceNote: 'These trace fossils are described from Joggins; the arrangement here combines several slabs.',
      sources: ['malay2024'],
      hidden: true,
    },
    {
      id: 'two-row-tree-fern',
      title: 'A rare tree fern',
      text: 'This small tree, Artisophyton, carries its fronds in two opposite rows, like a fan. Only three tree-fern trunks had been reported from Joggins by 2005, all of this type. The one with a known position grew on well-drained ground. Spores in the coal show that other tree ferns grew in the peat swamps, where they became much more important later in the Carboniferous.',
      evidence: 'B',
      evidenceNote: 'The trunks, leaf scars and dry setting are from Joggins; the fronds and the exact height are reconstructed.',
      sources: ['falconlang2005a', 'hower2000'],
      hidden: true,
    },
    {
      id: 'waterhole-clams',
      title: 'Giant clams in a shrinking pool',
      text: 'The large shells in the mud are Archanodon, a freshwater clam that reached 23 centimetres at Joggins. Many were found in one sandstone bed in the red rocks, together with land snails, charcoal and the bones of four-legged animals. Such channels may have held some of the last water in the dry season.',
      evidence: 'B',
      evidenceNote: 'The shells and the animals found with them are direct evidence; the drying pool is an interpretation of the setting.',
      sources: ['hebert2004', 'davies2005'],
      hidden: true,
    },
    {
      id: 'leaning-trees',
      title: 'Leaning trees',
      text: 'The trees on this bank tilt toward the river. Fossil trunks beside old channels at Joggins lean in the same way. Their roots held the bank together while the water slowly undercut it. The cliffs are one of the best places to see how plants began to shape the courses of rivers.',
      evidence: 'A',
      evidenceNote: 'Trees tilted toward channels are reported from Joggins; the angle and number of trees here are approximate.',
      sources: ['gibling2018'],
      hidden: true,
    },
  ],
  sources: {
    davies2005: {
      citation:
        'Davies, S.J., Gibling, M.R., Rygel, M.C., Calder, J.H. & Skilliter, D.M. (2005). The Pennsylvanian Joggins Formation of Nova Scotia: sedimentological log and stratigraphic framework of the historic fossil cliffs. Atlantic Geology 41(2/3).',
      url: 'https://doi.org/10.4138/182',
    },
    calder2006: {
      citation:
        'Calder, J.H., Gibling, M.R., Scott, A.C., Davies, S.J. & Hebert, B.L. (2006). A fossil lycopsid forest succession in the classic Joggins section of Nova Scotia: paleoecology of a disturbance-prone Pennsylvanian wetland. GSA Special Paper 399.',
      url: 'https://doi.org/10.1130/2006.2399(09)',
    },
    calder2026: {
      citation:
        'Calder, J.H., Scott, A.C., Hebert, B.L., Milner, A. & Stimson, M.R. (2026). Carboniferous tetrapod fauna of the fossil lycopsid trees at Joggins and the origin of the hollow tree guild. Proceedings of the Geologists’ Association 137(2), 101177.',
      url: 'https://doi.org/10.1016/j.pgeola.2026.101177',
    },
    rygel2004: {
      citation:
        'Rygel, M.C., Gibling, M.R. & Calder, J.H. (2004). Vegetation-induced sedimentary structures from fossil forests in the Pennsylvanian Joggins Formation, Nova Scotia. Sedimentology 51, 531–552.',
      url: 'https://doi.org/10.1111/j.1365-3091.2004.00635.x',
    },
    ferguson1988: {
      citation:
        'Ferguson, L. The fossil cliffs of Joggins. Wat on Earth, University of Waterloo (summarising his field guide of 1988, Nova Scotia Museum).',
      url: 'https://uwaterloo.ca/wat-on-earth/news/fossil-cliffs-joggins',
    },
    ferguson1966: {
      citation: 'Ferguson, L. (1966). The recovery of some large track-bearing slabs from Joggins, Nova Scotia. Maritime Sediments 2, 128–130.',
      url: 'https://journals.lib.unb.ca/index.php/ag/article/view/1501',
    },
    carpenter2015: {
      citation:
        'Carpenter, D.K., Falcon-Lang, H.J., Benton, M.J. & Grey, M. (2015). Early Pennsylvanian (Langsettian) fish assemblages from the Joggins Formation, Canada, and their implications for palaeoecology and palaeogeography. Palaeontology 58, 661–690.',
      url: 'https://doi.org/10.1111/pala.12164',
    },
    oplustil2009: {
      citation:
        'Opluštil, S., Pšenička, J., Libertín, M., Bashforth, A.R. et al. (2009). A Middle Pennsylvanian (Bolsovian) peat-forming forest preserved in situ in volcanic ash of the Whetstone Horizon in the Radnice Basin, Czech Republic. Review of Palaeobotany and Palynology 155, 234–274.',
      url: 'https://doi.org/10.1016/j.revpalbo.2009.03.002',
    },
    dantonio2025: {
      citation:
        'D’Antonio, M.P. & Boyce, C.K. (2025). Structural and physiological constraints on arborescent lycopsid establishment and growth. New Phytologist 249, 1605–1617.',
      url: 'https://doi.org/10.1111/nph.70777',
    },
    alvarez2014: {
      citation:
        'Álvarez-Vázquez, C. & Wagner, R.H. (2014). Lycopsida from the lower Westphalian (Middle Pennsylvanian) of the Maritime Provinces, Canada. Atlantic Geology 50.',
      url: 'https://doi.org/10.4138/atlgeol.2014.011',
    },
    alvarez2019: {
      citation:
        'Álvarez-Vázquez, C. (2019). Filicopsida from the lower Westphalian (Middle Pennsylvanian) of Nova Scotia and New Brunswick, Maritime Provinces, Canada. Atlantic Geology 55.',
      url: 'https://journals.lib.unb.ca/index.php/ag/article/view/26281',
    },
    alvarez2020: {
      citation:
        'Álvarez-Vázquez, C. (2020). Alethopteris and Neuralethopteris from the lower Westphalian (Middle Pennsylvanian) of Nova Scotia and New Brunswick, Maritime Provinces, Canada. Atlantic Geology 56.',
      url: 'https://journals.lib.unb.ca/index.php/ag/article/view/30481',
    },
    hower1996: {
      citation:
        'Hower, J.C., Calder, J.H., Eble, C.F. et al. (1996). Petrology, geochemistry, and palynology of Joggins Formation (Westphalian A) coals, Cumberland Basin, Nova Scotia. Abstract, AAPG Bulletin 80.',
      url: 'https://www.osti.gov/biblio/411935',
    },
    hower2000: {
      citation:
        'Hower, J.C., Calder, J.H., Eble, C.F., Scott, A.C., Robertson, J.D. & Blanchard, L.J. (2000). Metalliferous coals of the Westphalian A Joggins Formation, Cumberland Basin, Nova Scotia, Canada: petrology, geochemistry, and palynology. International Journal of Coal Geology 42, 185–206.',
      url: 'https://doi.org/10.1016/s0166-5162(99)00039-7',
    },
    glasspool2015: {
      citation:
        'Glasspool, I.J., Scott, A.C., Waltham, D., Pronina, N. & Shao, L. (2015). The impact of fire on the Late Paleozoic Earth system. Frontiers in Plant Science 6, 756.',
      url: 'https://doi.org/10.3389/fpls.2015.00756',
    },
    vitali2026: {
      citation:
        'Vitali, R., Belcher, C.M., Mills, B.J.W. & Watson, A.J. (2026). Combined effects of photorespiration and fire strongly regulate atmospheric oxygen levels. Science Advances 12(2), eady0542.',
      url: 'https://doi.org/10.1126/sciadv.ady0542',
    },
    dawson1894: {
      citation: 'Dawson, J.W. Some Salient Points in the Science of the Earth (chapter on the air-breathers of the coal period). Project Gutenberg 59658.',
      url: 'https://www.gutenberg.org/ebooks/59658',
    },
    carroll1964: {
      citation: 'Carroll, R.L. (1964). The earliest reptiles. Journal of the Linnean Society of London, Zoology 45, 61–83.',
      url: 'https://doi.org/10.1111/j.1096-3642.1964.tb00488.x',
    },
    jenkins2025: {
      citation:
        'Jenkins, X.A., Benson, R.B.J., Ford, D.P. et al. (2025). Evolutionary assembly of crown reptile anatomy clarified by late Paleozoic relatives of Neodiapsida. Peer Community Journal 5.',
      url: 'https://doi.org/10.1101/2024.11.25.625221',
    },
    long2025: {
      citation: 'Long, J.A., Niedźwiedzki, G., Garvey, J. et al. (2025). Earliest amniote tracks recalibrate the timeline of tetrapod evolution. Nature 641, 1193–1200.',
      url: 'https://doi.org/10.1038/s41586-025-08884-5',
    },
    holmes1998: {
      citation:
        'Holmes, R.B., Carroll, R.L. & Reisz, R.R. (1998). The first articulated skeleton of Dendrerpeton acadianum from the Lower Pennsylvanian locality of Joggins, Nova Scotia, and a review of its relationships. Journal of Vertebrate Paleontology 18, 64–79.',
      url: 'https://doi.org/10.1080/02724634.1998.10011034',
    },
    robinson2005: {
      citation:
        'Robinson, J., Ahlberg, P.E. & Koentges, G. (2005). The braincase and middle ear region of Dendrerpeton acadianum (Tetrapoda: Temnospondyli). Zoological Journal of the Linnean Society 143, 577–597.',
      url: 'https://doi.org/10.1111/j.1096-3642.2005.00156.x',
    },
    stimson2018: {
      citation:
        'Stimson, M., MacRae, A., Calder, J., Hebert, B. & Reid, L. (2018). The Diplichnites aenigma enigma: ichnotaxonomic implications of a restudy of Dawson’s type locality at Coal Mine Point, Joggins. Abstract, 1st Joggins Research Symposium, Atlantic Geology 54.',
      url: 'https://journals.lib.unb.ca/index.php/ag/article/view/28737',
    },
    gibling2018: {
      citation: 'Gibling, M.R. (2018). When did plants influence river landscapes much as they do today? Evidence from Early Pennsylvanian strata of the Joggins Fossil Cliffs. Abstract, 1st Joggins Research Symposium, Atlantic Geology 54.',
      url: 'https://journals.lib.unb.ca/index.php/ag/article/view/28737',
    },
    davies2021: {
      citation:
        'Davies, N.S., Garwood, R.J., McMahon, W.J., Schneider, J.W. & Shillito, A.P. (2021). The largest arthropod in Earth history: insights from newly discovered Arthropleura remains. Journal of the Geological Society 179(3).',
      url: 'https://doi.org/10.1144/jgs2021-115',
    },
    lheritier2024: {
      citation:
        'Lhéritier, M., Edgecombe, G.D., Garwood, R.J. et al. (2024). Head anatomy and phylogenomics show the Carboniferous giant Arthropleura belonged to a millipede-centipede group. Science Advances 10(41), eadp6362.',
      url: 'https://doi.org/10.1126/sciadv.adp6362',
    },
    brauckmann1989: {
      citation:
        'Brauckmann, C. & Zessin, W. (1989). Neue Meganeuridae aus dem Namurium von Hagen-Vorhalle (BRD) und die Phylogenie der Meganisoptera. Deutsche Entomologische Zeitschrift 36.',
      url: 'https://doi.org/10.1002/mmnd.19890360127',
    },
    bechly2001: {
      citation:
        'Bechly, G., Brauckmann, C., Zessin, W. & Gröning, E. (2001). New results concerning the morphology of the most ancient dragonflies (Insecta: Odonatoptera) from the Namurian of Hagen-Vorhalle (Germany). Journal of Zoological Systematics and Evolutionary Research 39, 209–226.',
      url: 'https://doi.org/10.1046/j.1439-0469.2001.00165.x',
    },
    bethoux2021: {
      citation:
        'Béthoux, O., Norrad, R.E., Stimson, M.R. & King, O.A. (2021). A unique, large-sized stem Odonata (Insecta) found in the early Pennsylvanian of New Brunswick (Canada). Fossil Record 24, 207–221.',
      url: 'https://doi.org/10.5194/fr-24-207-2021',
    },
    falconlang2005c: {
      citation:
        'Falcon-Lang, H.J. (2005). Small cordaitalean trees in a marine-influenced coastal habitat in the Pennsylvanian Joggins Formation, Nova Scotia. Journal of the Geological Society 162, 485–500.',
      url: 'https://doi.org/10.1144/0016-764904-080',
    },
    falconlang2003: {
      citation:
        'Falcon-Lang, H.J. (2003). Anatomically-preserved cordaitalean trees from Lower Pennsylvanian (Langsettian) dryland alluvial-plain deposits at Joggins, Nova Scotia. Atlantic Geology 39.',
      url: 'https://doi.org/10.4138/1185',
    },
    falconlang2005a: {
      citation: 'Falcon-Lang, H.J. (2005). Adpressed tree-fern trunks from the Early Pennsylvanian Joggins Formation of Nova Scotia. Atlantic Geology 41.',
      url: 'https://doi.org/10.4138/184',
    },
    solem1979: {
      citation: 'Solem, A. & Yochelson, E.L. (1979). North American Paleozoic land snails, with a summary of other Paleozoic nonmarine snails. USGS Professional Paper 1072.',
      url: 'https://doi.org/10.3133/pp1072',
    },
    malay2024: {
      citation:
        'Malay, B.C., Stimson, M.R., King, O.A. et al. (2024). A new cubichnium ichnogenus and ichnospecies, Pygocephalichnium reidi, from the Pennsylvanian UNESCO World Heritage Site at Joggins Fossil Cliffs, Canada. Atlantic Geoscience 60.',
      url: 'https://doi.org/10.4138/atlgeo.2024.009',
    },
    hebert2004: {
      citation:
        'Hebert, B.L. & Calder, J.H. (2004). On the discovery of a unique terrestrial faunal assemblage in the classic Pennsylvanian section at Joggins, Nova Scotia. Canadian Journal of Earth Sciences 41, 247–254.',
      url: 'https://doi.org/10.1139/e03-096',
    },
  },
};
