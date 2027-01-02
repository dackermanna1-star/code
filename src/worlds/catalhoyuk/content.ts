import type { WorldContent } from '../../data/types';

export const content: WorldContent = {
  id: 'catalhoyuk',
  title: 'The Town Entered from Above',
  place: 'Çatalhöyük East Mound, Konya Plain, Türkiye',
  dateLabel: 'c. 6500 BCE, Level North G',
  yearsAgo: 8500,
  lat: 37.668,
  lon: 32.828,
  tagline: 'A mound of mudbrick houses on the Konya Plain, crossed by rooftop and entered by ladder.',
  summary:
    'Çatalhöyük was lived on for more than a thousand years, each house built on the walls of the one before. This is the northern rise of the mound around 6500 BCE, an afternoon in mid-June. The houses around you stand on their excavated positions, metre for metre: Buildings 1, 77, 52, 49 and 59 can be entered, and each is furnished from its own excavation record. Cooking, storage, painting, sleeping and burial shared the same rooms. Beyond the mound lie small river channels, ripening barley and grazing flocks.',
  whyItMatters:
    'Hundreds of people, perhaps several thousand, lived here side by side without any building yet recognised as a palace, temple or public hall. The houses are so well preserved that single coats of plaster, meals and burials can be read one by one.',
  facts: {
    date: 'About 6500 BCE, at the turn from the Middle to the Late phase of the East Mound (Hodder Level North G). Radiocarbon modelling places the building of Building 1 in the late 66th century BCE.',
    location: 'Northern eminence of the East Mound, 11 km north of modern Çumra, Konya Plain, about 1,000 m above sea level.',
    climate: 'Hot, dry summers and cold winters. Most rain fell from October to May; the small rivers ran highest in April and May.',
    architecture: 'Rectangular houses with their own walls, set against one another and mixed with yards, rubble plots and middens. Entry was by ladder through the roof, usually in the south-east corner above the oven.',
    materials: 'Sun-dried mudbrick and ashy mortar; oak, juniper and elm timber; reeds and clay for roofs; white lime-rich clay for plaster; red ochre, cinnabar and black pigment.',
    clothing: 'Woven and twined cloth of tree bast, hides and fur, bone and shell fastenings, strings of stone, shell and bone beads. Cut and colour of garments are not known.',
    tools: 'Obsidian blades and points, some flint, polished greenstone axes, querns and grinding stones, bone points, antler tools, baskets, wooden bowls.',
    domestic: 'Glume wheats, naked barley, peas, lentils, wild mustard seed, almonds, acorns and hackberries; mutton and goat; cattle, wild ass, boar and deer in smaller amounts.',
    infrastructure: 'No streets were laid out. People crossed roofs, yards and trodden midden. No wells, drains or defensive wall are known from this level.',
    environment: 'A dry plain crossed by a belt of small, shifting, silty channels with damp hollows, willow and poplar, sedge and reed. Oak and juniper grew on higher ground.',
  },
  compromises: [
    'The excavated neighbourhood, about 35 by 40 m, keeps its real plan. Houses farther south use the footprints of slightly later buildings on the same plots, and everything beyond the excavated area is invented infill.',
    'The houses shown belong to one building level, not to one proven day. Some may have stood a generation apart.',
    'Roof heights, parapets, hatches and the steps between roofs are reconstructed. Only collapsed pieces of roof survive.',
    'Roof openings and low passages between rooms are somewhat larger than the evidence allows, so that a visitor can pass.',
    'Interiors are brighter and far less smoky than measurements in a replica house suggest.',
    'Burials lie under the platforms and are described, not opened.',
    'The modern plain has been raised about 2 m by later river silt. The older, lower ground level has been restored.',
  ],
  points: [
    {
      id: 'roofs',
      title: 'A town without front doors',
      text:
        'Few houses had a doorway at ground level. Traces of ladders in the south-east corner of room after room show that people came in through the roof, so the roofs were also the way across town. Neighbouring houses did not share walls: each has its own, often a hand’s width from the next.',
      evidence: 'B',
      evidenceNote: 'Ladder traces, party gaps and missing doorways are excavated facts; rooftop movement is the accepted inference from them.',
      sources: ['ar1996', 'ar2008', 'mellaart1967', 'hodder2014'],
    },
    {
      id: 'roof-surface',
      title: 'What a roof was made of',
      text:
        'A piece of roof fell into Building 3, just east of here, and survived. It was built up of many clay and plaster layers, each about a centimetre thick, some scorched red or black. Burnt roof clay from Building 52 carries the prints of planks, split wood and poles laid beneath it. The scorching suggests that fires were lit and work was done up here.',
      evidence: 'A',
      evidenceNote: 'Both roofs were excavated in collapse; the exact order of beams, reeds and clay shown here is pieced together from the two.',
      sources: ['ar1998', 'ar2005arch', 'ar1996'],
    },
    {
      id: 'neighbours-unknown',
      title: 'The roofs beyond',
      text:
        'Past this cluster the excavators have not dug to this level, so these houses are filled in by rule rather than by plan. The proportion of houses to open ground follows recent estimates that roofs covered roughly two fifths of the mound and that not every house was lived in. Their sizes copy excavated neighbours.',
      evidence: 'D',
      evidenceNote: 'Individual houses here are invented; only the density and the range of sizes rest on published figures.',
      sources: ['kuijt2024', 'ar2017'],
    },
    {
      id: 'b1-ladder',
      title: 'Ladder, oven, hatch',
      text:
        'Plaster on this wall curves outward where a ladder once stood, and the floor beneath is puddled by feet. The first oven was cut into the wall beside it, so one opening in the roof served as door, window and chimney. In this phase that oven had already been bricked up and cooking had moved to the small west room.',
      evidence: 'A',
      evidenceNote: 'Ladder scar, trampled floor, blocked oven and new oven were all excavated in Building 1; the hatch itself is inferred.',
      sources: ['ar1996'],
    },
    {
      id: 'b1-burials',
      title: 'The dead beneath the platform',
      text:
        'The people of this house buried their dead under its floors. More than sixty were found in Building 1. Most of those under this north-west platform were children and babies, while adults lay under the platform to the east. Each time, the plaster was cut, a bound body was laid in a small pit, and the floor was sealed again.',
      evidence: 'A',
      evidenceNote: 'Burials, positions and resealed floors are excavated evidence; by 6500 BCE only part of the final number had been buried.',
      sources: ['ar1996', 'ar1997'],
    },
    {
      id: 'b1-painting',
      title: 'Painted, covered, painted again',
      text:
        'The west wall above the burial platform was replastered about twenty times, and at least ten of those coats were painted. Plain red panels came first, then tight patterns of red and black. Each painting was hidden under fresh white plaster before long, so most days this wall would have been blank.',
      evidence: 'B',
      evidenceNote: 'The sequence of coats and motifs was recorded in excavation; which coat was visible in the year shown cannot be known.',
      sources: ['ar1997'],
    },
    {
      id: 'kinship',
      title: 'Who shared a house',
      text:
        'DNA from 131 people buried at Çatalhöyük shows that those under one early house were often close relatives, linked mainly through the mother’s side. In later centuries many people buried together were not related. Building 1 stands near the middle of that change, so a household here need not have been a single family.',
      evidence: 'C',
      evidenceNote: 'The site-wide pattern is published genetic evidence; applying it to the households shown here is interpretation.',
      sources: ['yuncu2025', 'ar1997'],
      hidden: true,
    },
    {
      id: 'b131-plot',
      title: 'A house burnt on purpose',
      text:
        'Building 131 stood here until shortly before this time. Before it burned, its floors were covered with a thick coat of clean white plaster and some four litres of wheat were poured over the thigh bone of a young person. Afterwards the rubble was broken up and packed down. A later house was eventually built on top, on nearly the same lines.',
      evidence: 'B',
      evidenceNote: 'Plaster, wheat, bone, fire and packed rubble are excavated; that the plot lay open in this exact year follows from the order of the layers.',
      sources: ['ar2015', 'ar2016'],
    },
    {
      id: 'space-85',
      title: 'Yard, hearth and rubbish heap',
      text:
        'The ground between the houses was used as hard as the rooms. Here excavators found clay surfaces, spots where fires were lit directly on the ground, chaff from cleaning wheat, obsidian chips and animal bone, in thin layers of ash. Denser rubbish close to the walls suggests that people also tipped it down from the roofs.',
      evidence: 'A',
      evidenceNote: 'Based on grid-by-grid excavation of Spaces 85 and 610; tipping from roofs is the excavators’ reading of where finds are densest.',
      sources: ['ar2016', 'ar2017'],
    },
    {
      id: 'b77-horns',
      title: 'The horned platform',
      text:
        'Two clay pedestals guard the north-east platform of Building 77. Each holds the real skull-top and horns of an aurochs, the wild ox, bedded in clay, plastered and painted red. The platform edge and the walls behind it were red as well. Several people were buried below, one with the head resting on a stone palette stained with red pigment.',
      evidence: 'A',
      evidenceNote: 'Found standing in place after the fire that later destroyed the house; horn sheaths and the freshness of the paint are restored.',
      sources: ['ar2008', 'ar2010', 'ar2011', 'ar2014'],
    },
    {
      id: 'b77-hands',
      title: 'Hands on the north wall',
      text:
        'On the earliest coat of plaster uncovered in Building 77, twelve red prints of right hands run in a line along the north wall. They are alike in size, and one person probably made them all by pressing a painted palm to the wall. Near the east end two prints have a circle in the palm and were touched up with a brush. Later coats covered the whole row.',
      evidence: 'B',
      evidenceNote: 'Number, hand and position were recorded; they are shown uncovered here although later plaster may have hidden them by this date.',
      sources: ['ar2010', 'ar2011'],
    },
    {
      id: 'b77-hearth',
      title: 'Smoke in the house',
      text:
        'The oven is set into the south wall and the hearth stands in front of it. At least eight ovens and hearths followed one another in this corner. When researchers burned wood and dung in a replica house, fine smoke particles rose hundreds of times above modern safety limits and hung in the room long after the fire was out.',
      evidence: 'A',
      evidenceNote: 'Fire installations are excavated; the smoke figures come from an experiment in a replica that had an added doorway.',
      sources: ['ar2014', 'shillito2022'],
    },
    {
      id: 'b77-store',
      title: 'The side room',
      text:
        'A low gap beside the partition wall leads to the store. Two clay bins about a metre square stand at the north end, a small round bin before them, and three shallow basins line the south wall. Spilled wheat, grinding stones, two obsidian points and the talons of a large bird of prey lay on the floor.',
      evidence: 'A',
      evidenceNote: 'All fittings and finds are from the excavation of Space 337; the height of the gap is estimated.',
      sources: ['ar2008', 'ar2010'],
    },
    {
      id: 'b77-loft',
      title: 'An upper floor, perhaps',
      text:
        'The posts in these rooms are heavier than a flat roof needs. In two burnt houses on the southern part of the mound, excavators found fallen floors that seem to come from an upper storey or loft. No such floor was found in Building 77, so only hooks, bags and bundles hang from the beams here.',
      evidence: 'C',
      evidenceNote: 'Upper floors are argued for Buildings 79 and 80; for this house excavators suggest hanging objects and leave a second storey open.',
      sources: ['ar2009', 'ar2010'],
      hidden: true,
    },
    {
      id: 'b52-bull',
      title: 'The bull in Building 52',
      text:
        'A bull’s skull with both horns is set in a niche low in the west wall, and three more horn cores stand in a row along the bench beside it. Bones of wild cattle turn up in the remains of large shared meals. Around this time tame cattle were also beginning to reach the site, while the wild animal stayed on the walls.',
      evidence: 'A',
      evidenceNote: 'Skull, niche and bench are excavated; when herded cattle arrived is still debated, and the level shown falls within the change.',
      sources: ['ar2005', 'ar2006', 'ar2014', 'russell2005'],
    },
    {
      id: 'b52-bins',
      title: 'A family’s pantry',
      text:
        'Building 52 burned with its stores full. Separate clay bins held naked barley, wheat, peas and almonds still in their shells, and bundles of sheep and goat foot bones, kept for making tools, lay in a basket. Each house seems to have kept its food in its own back room, out of sight of visitors in the main room.',
      evidence: 'A',
      evidenceNote: 'Contents were identified from charred remains in each bin; shown intact, before the fire.',
      sources: ['ar2005', 'ar2006', 'bogaard2009', 'twiss2008'],
    },
    {
      id: 'b52-mustard',
      title: 'Forty litres of mustard seed',
      text:
        'The smallest square bin held more than forty litres of tiny seeds from a wild plant of the mustard family, cleaned and sealed under a clay lid. They were probably kept for oil or flavour. The thick clay may have been meant to keep out mice: charred mice were found in the pea bin next to it.',
      evidence: 'A',
      evidenceNote: 'Seeds, volume, lid and mice are recorded finds; the purpose of the seeds is inferred.',
      sources: ['ar2005', 'bogaard2009'],
      hidden: true,
    },
    {
      id: 'b49-hands',
      title: 'Five white hands',
      text:
        'Low on the front of this platform five hands were left white on a red ground by painting around them. Black and red geometric patterns covered the wall above. Within a few coats the hands had been plastered over, and a new design was painted in their place.',
      evidence: 'A',
      evidenceNote: 'The stencilled row was uncovered on platform F.1651; its visibility in the year shown is assumed.',
      sources: ['ar2008'],
      hidden: true,
    },
    {
      id: 'b59-large',
      title: 'A bigger house, fewer burials',
      text:
        'Building 59 covers about twice the ground of Building 77 and has its own kitchen, bins and back store. Seven heavy posts held its roof. Yet its walls had only a few coats of plaster, and its one burial lay in the store rather than under a platform. A large house was not always an elaborate one.',
      evidence: 'A',
      evidenceNote: 'Plan, posts, plaster and absence of platform graves are from the 2007 excavation; the contrast is an interpretation.',
      sources: ['ar2007'],
    },
    {
      id: 'space-271',
      title: 'Not quite a street',
      text:
        'Çatalhöyük is often described as a town without streets. This trodden strip between Buildings 52 and 55 is a reminder to be careful: its ashy layers were walked on often enough for the excavators to suggest a route between parts of the settlement. It was never laid out or kept clear, and people went on tipping rubbish into it.',
      evidence: 'B',
      evidenceNote: 'Trampled midden and eroded, buttressed walls are excavated; use as a through-route is the excavators’ suggestion.',
      sources: ['ar2008'],
    },
    {
      id: 'obsidian',
      title: 'Black glass from Cappadocia',
      text:
        'Nearly all the cutting tools are obsidian, a volcanic glass. Chemical tests trace most of it to Göllü Dağ and Nenezi Dağ, more than 150 km to the north-east. Some arrived as roughed-out blanks and was finished in and around the houses. Under the floor of Building 131 someone had hidden twenty-one long blades, one of them 22 cm.',
      evidence: 'A',
      evidenceNote: 'Sources and the hidden blades are published; a knapper working on this roof is a reconstruction.',
      sources: ['carter2006', 'ar2017'],
    },
    {
      id: 'pot',
      title: 'Dark pots and clay balls',
      text:
        'Pottery was still scarce. The usual vessel was a plain, thin-walled, dark jar with its mouth drawn in, made to stand in the heat. Fist-sized balls of fine clay had been common for generations; they have been explained as heated stones for cooking, though their purpose is being re-examined. Painted pottery belongs to a later time.',
      evidence: 'B',
      evidenceNote: 'Pot type, rarity and clay balls are well documented; how the balls were used is uncertain.',
      sources: ['last1994', 'ar2010', 'ar2015', 'ar2017'],
    },
    {
      id: 'cloth',
      title: 'Cloth from trees',
      text:
        'Scraps of woven cloth were first thought to be linen. Under the microscope most prove to be bast, the fibre beneath the bark of trees such as oak. The plain weave is known from burials in this neighbourhood. The shape of the garments, and any dye, are not known, so the clothes you see are kept simple and undyed.',
      evidence: 'C',
      evidenceNote: 'Fibre and weave are identified from preserved fragments; cut, drape and colour of clothing are conjecture.',
      sources: ['rast2021', 'loudon2023'],
      hidden: true,
    },
    {
      id: 'river',
      title: 'Small rivers, dry fields',
      text:
        'The plain was once pictured as one great marsh. Cores and trenches now point to a belt of small, shifting channels with dry ground between them and damp hollows beside them. In most years the water rose over the banks in spring. Wheat, barley and pulses could be grown close to the mound, on the higher ground.',
      evidence: 'B',
      evidenceNote: 'River type and flooding are modelled from sediment cores; the course of each channel and field shown here is invented.',
      sources: ['ayala2017', 'ayala2021', 'ayala2022'],
    },
    {
      id: 'flocks',
      title: 'Sheep at the edge of the mound',
      text:
        'Sheep and goats supplied most of the meat. They probably had hair rather than wool, and their dung was burnt as fuel. Layers of trampled dung at other spots on the mound show that animals were sometimes penned right beside the houses. This brushwood pen stands where no excavation has been made.',
      evidence: 'C',
      evidenceNote: 'Herding, dung fuel and penning are attested at the site; this pen, its place and its brushwood fence are supplied.',
      sources: ['ar2017', 'ar2014', 'russell2005'],
    },
    {
      id: 'hasan-dag',
      title: 'Hasan Dağ and the painting',
      text:
        'On a clear day the twin summits of Hasan Dağ show in the east-north-east, 128 km away and no higher above the horizon than the Moon is wide. A wall painting found in an older house in the 1960s has been read as this volcano erupting above a plan of the town. Others see a leopard skin above a geometric pattern. Dated pumice shows only that an eruption happened around that time.',
      evidence: 'C',
      evidenceNote: 'The view is computed from elevation data and the eruption is dated; the meaning of the painting is disputed.',
      sources: ['schmitt2014', 'meece2006', 'srtm'],
    },
  ],
  sources: {
    ar1996: { citation: 'Matthews, R. J. 1996. The excavation of Building 1, North Area. Çatalhöyük 1996 Archive Report.', url: 'https://www.catalhoyuk.com/archive_reports/1996/ar96_02.html' },
    ar1997: { citation: 'Lucas, G. M. 1997. The excavation of Building 1, North Area. Çatalhöyük 1997 Archive Report.', url: 'https://www.catalhoyuk.com/archive_reports/1997/ar97_03.html' },
    ar1998: { citation: 'Stevanović, M. & Tringham, R. 1998. The BACH 1 Area (Building 3). Çatalhöyük 1998 Archive Report.', url: 'https://www.catalhoyuk.com/archive_reports/1998/ar98_04.html' },
    last1994: { citation: 'Last, J. 1994. Pottery report, part I: Neolithic pottery from Çatalhöyük excavations, 1961–1965. Çatalhöyük 1994 Archive Report.', url: 'https://www.catalhoyuk.com/archive_reports/1994/ar94_03.html' },
    ar2005: { citation: 'Çatalhöyük Research Project 2005. Çatalhöyük 2005 Archive Report (Building 52).', url: 'https://www.catalhoyuk.com/sites/default/files/media/pdf/Archive_Report_2005.pdf' },
    ar2005arch: { citation: 'Çatalhöyük Research Project 2005. Report on building materials and roof daub of Building 52, in Çatalhöyük 2005 Archive Report.', url: 'https://www.catalhoyuk.com/archive_reports/2005/ar05_34.html' },
    ar2006: { citation: 'Çatalhöyük Research Project 2006. Çatalhöyük 2006 Archive Report (Buildings 49, 52; Spaces 60, 90).', url: 'https://www.catalhoyuk.com/sites/default/files/media/pdf/Archive_Report_2006.pdf' },
    ar2007: { citation: 'Çatalhöyük Research Project 2007. Çatalhöyük 2007 Archive Report (Building 59).', url: 'https://www.catalhoyuk.com/sites/default/files/media/pdf/Archive_Report_2007.pdf' },
    ar2008: { citation: 'Çatalhöyük Research Project 2008. Çatalhöyük 2008 Archive Report (Buildings 49, 52, 77; Space 271).', url: 'https://www.catalhoyuk.com/sites/default/files/media/pdf/Archive_Report_2008.pdf' },
    ar2009: { citation: 'Çatalhöyük Research Project 2009. Çatalhöyük 2009 Archive Report (Buildings 79, 80 and the upper-storey question).', url: 'https://catalhoyuk.ku.edu.tr/sites/default/files/media/pdf/Archive_Report_2009.pdf' },
    ar2010: { citation: 'Çatalhöyük Research Project 2010. Çatalhöyük 2010 Archive Report (Building 77; pottery chronology).', url: 'https://www.catalhoyuk.com/sites/default/files/media/pdf/Archive_Report_2010.pdf' },
    ar2011: { citation: 'Çatalhöyük Research Project 2011. Çatalhöyük 2011 Archive Report (Building 77).', url: 'https://www.catalhoyuk.com/sites/default/files/media/pdf/Archive_Report_2011.pdf' },
    ar2014: { citation: 'Çatalhöyük Research Project 2014. Çatalhöyük 2014 Archive Report (Buildings 77, 113, 114; faunal and wood reports).', url: 'https://www.catalhoyuk.com/sites/default/files/media/pdf/Archive_Report_2014.pdf' },
    ar2015: { citation: 'Çatalhöyük Research Project 2015. Çatalhöyük 2015 Archive Report (Buildings 131, 132; clay objects).', url: 'https://www.catalhoyuk.com/sites/default/files/media/pdf/Archive_Report_2015.pdf' },
    ar2016: { citation: 'Çatalhöyük Research Project 2016. Çatalhöyük 2016 Archive Report (Spaces 85 and 610; level assignments).', url: 'https://www.catalhoyuk.com/sites/default/files/media/pdf/Archive_Report_2016.pdf' },
    ar2017: { citation: 'Çatalhöyük Research Project 2017. Çatalhöyük 2017 Archive Report (Building 131, chipped stone, dating programme).', url: 'https://www.catalhoyuk.com/sites/default/files/media/pdf/Archive_Report_2017.pdf' },
    mellaart1967: { citation: 'Mellaart, J. 1967. Çatal Hüyük: A Neolithic Town in Anatolia. London: Thames & Hudson. (Used for the 1960s excavation only; drawings of paintings he published decades later are not used.)' },
    hodder2014: { citation: 'Hodder, I. (ed.) 2014. Çatalhöyük Excavations: The 2000–2008 Seasons. Çatalhöyük Research Project 7. British Institute at Ankara / Cotsen Institute of Archaeology.', url: 'https://ioa.ucla.edu/content/%C3%A7atalh%C3%B6y%C3%BCk-excavations-2000-2008-seasons-volume-7' },
    bogaard2009: { citation: 'Bogaard, A. et al. 2009. Private pantries and celebrated surplus: storing and sharing food at Neolithic Çatalhöyük, Central Anatolia. Antiquity 83, 649–668.', url: 'https://resolve.cambridge.org/core/journals/antiquity/article/private-pantries-and-celebrated-surplus-storing-and-sharing-food-at-neolithic-catalhoyuk-central-anatolia/3BAA8477B1B7E87B54D3D3EE79584327' },
    twiss2008: { citation: 'Twiss, K. C. et al. 2008. Arson or accident? The burning of a Neolithic house at Çatalhöyük, Turkey. Journal of Field Archaeology 33, 41–57.', url: 'https://doi.org/10.1179/009346908791071358' },
    kuijt2024: { citation: 'Kuijt, I. & Marciniak, A. 2024. How many people lived in the world’s earliest villages? Reconsidering community size and population pressure at Neolithic Çatalhöyük. Journal of Anthropological Archaeology 74, 101573.', url: 'https://doi.org/10.1016/j.jaa.2024.101573' },
    yuncu2025: { citation: 'Yüncü, E. et al. 2025. Female lineages and changing kinship patterns in Neolithic Çatalhöyük. Science.', url: 'https://doi.org/10.1126/science.adr2915' },
    russell2005: { citation: 'Russell, N., Martin, L. & Buitenhuis, H. 2005. Cattle domestication at Çatalhöyük revisited. Current Anthropology 46, S101–S108.', url: 'https://doi.org/10.1086/497664' },
    carter2006: { citation: 'Carter, T., Poupeau, G., Bressy, C. & Pearce, N. J. G. 2006. A new programme of obsidian characterization at Çatalhöyük, Turkey. Journal of Archaeological Science 33, 893–909.', url: 'https://research.aber.ac.uk/en/publications/a-new-programme-of-obsidian-characterization-at-%C3%A7atalh%C3%B6y%C3%BCk-turkey/' },
    shillito2022: { citation: 'Shillito, L.-M. et al. 2022. Analysis of fine particulates from fuel burning in a reconstructed building at Çatalhöyük. Environmental Geochemistry and Health 44, 1033–1048.', url: 'https://doi.org/10.1007/s10653-021-01000-2' },
    rast2021: { citation: 'Rast-Eicher, A., Karg, S. & Bender Jørgensen, L. 2021. The use of local fibres for textiles at Neolithic Çatalhöyük. Antiquity 95, 1129–1144.', url: 'https://doi.org/10.15184/aqy.2021.89' },
    loudon2023: { citation: 'Loudon, N. N., Wollstonecroft, M. & Fuller, D. Q. 2023. Plants to textiles: local bast fiber textiles at Pre-Pottery Neolithic Çatalhöyük. Journal of Archaeological Science: Reports 49, 103940.', url: 'https://doi.org/10.1016/j.jasrep.2023.103940' },
    ayala2017: { citation: 'Ayala, G., Wainwright, J., Walker, J. et al. 2017. Palaeoenvironmental reconstruction of the alluvial landscape of Neolithic Çatalhöyük, central southern Turkey. Journal of Archaeological Science 87, 30–43.', url: 'https://doi.org/10.1016/j.jas.2017.09.002' },
    ayala2021: { citation: 'Ayala, G., Wainwright, J., Lloyd, J. M. et al. 2021. Disentangling the palaeoenvironmental reconstructions of Çatalhöyük. In I. Hodder (ed.), Peopling the Landscape of Çatalhöyük, 31–46. British Institute at Ankara.', url: 'https://eprints.whiterose.ac.uk/id/eprint/178465/' },
    ayala2022: { citation: 'Ayala, G., Bogaard, A., Charles, M. et al. 2022. Resilience and adaptation of agricultural practice in Neolithic Çatalhöyük, Turkey. World Archaeology 54, 407–428.', url: 'https://doi.org/10.1080/00438243.2022.2125058' },
    schmitt2014: { citation: 'Schmitt, A. K. et al. 2014. Identifying the volcanic eruption depicted in a Neolithic painting at Çatalhöyük, Central Anatolia, Turkey. PLOS ONE 9(1), e84711.', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3885600/' },
    meece2006: { citation: 'Meece, S. 2006. A bird’s eye view – of a leopard’s spots: the Çatalhöyük ‘map’ and the development of cartographic representation in prehistory. Anatolian Studies 56, 1–16.', url: 'https://www.repository.cam.ac.uk/handle/1810/195777' },
    srtm: { citation: 'NASA Shuttle Radar Topography Mission, 1 arc-second elevation data; horizon computed for this exhibit.' },
  },
};
