import type { WorldContent } from '../../data/types';

const AY = 'https://www.collections.yorkarchaeologicaltrust.co.uk/files/original/';
const BHO = 'https://www.british-history.ac.uk/';

/** Goodramgate, York, June 1396. Build dossier: docs/research/york.md */
export const content: WorldContent = {
  id: 'york',
  title: 'Goodramgate, York',
  place: 'York, England',
  dateLabel: 'June 1396, reign of Richard II',
  yearsAgo: 604,
  lat: 53.9628,
  lon: -1.0785,
  tagline: 'A street of limewashed houses between a city gate and a cathedral that is half pulled down.',
  summary:
    'York in 1396 had about 12,000 to 13,000 people, which made it one of the largest cities in England. Goodramgate runs from Monk Bar, the northeast gate, ' +
    'towards the market streets. Much of it belongs to the vicars choral, the clergy who sing the services in York Minster. They let houses to ' +
    'metalworkers, brewers, widows and labourers, and their repair accounts survive. Behind the street stand their hall, ' +
    'a bronze foundry and a small parish church. Above the roofs, masons are rebuilding the east end of the Minster.',
  whyItMatters:
    'Ordinary medieval streets are rarely recorded. Here, standing buildings, excavations, rent accounts and household inventories all describe the same few hundred metres ' +
    'within a few years of each other.',
  facts: {
    date: 'A working morning in mid-June 1396. In that year Richard II made York a county in its own right, and the vicars choral finished a new latrine.',
    location: 'Goodramgate and Monkgate, inside and outside the northeast gate of the walled city. The Minster stands about 250 m to the west.',
    climate: 'Cool and temperate. June days reach 16 to 20 °C, with about seventeen hours of daylight and some showers.',
    architecture: 'Two-storey timber houses with one overhanging upper floor, set side-on to the street. Stone is kept for the walls, the churches and the vicars’ college.',
    materials: 'Oak frames; panels of brick, rubble or clay on laths, covered with plaster and limewash; clay roof tiles; cream magnesian limestone; sheet lead.',
    clothing: 'Wool and linen. Men wear a hood, a short tunic and hose; women a long gown, an apron and a veil or hood. Local inventories list blue, russet, white, red and green.',
    tools: 'Bellows, clay moulds and lathes in the foundry; looms and spinning wheels in houses; chisels, mallets and hoists at the Minster.',
    domestic: 'One or two rooms for a poor tenant; a hall with an open hearth, a chamber, a store-room and a kitchen for a better-off one.',
    infrastructure: 'Streets of rammed cobbles, limestone chips and gravel. Water comes from wells, some lined with old barrels. Ditches carry away waste.',
    environment: 'Flat farmland and hedged closes begin just outside the gate. The River Foss and its marsh lie to the east, the royal forest of Galtres to the north.',
  },
  compromises: [
    'About 59 m of Goodramgate has been left out south of College Street. Lady Row and Holy Trinity Church are that much closer to Monk Bar than in reality.',
    'Because of that cut, the Minster looks about 30 m nearer from the churchyard than it should. From everywhere else its distance is correct.',
    'The street is closed by house fronts at a real bend. In 1396 it carried on to King’s Court and Petergate.',
    'A door joins the vicars’ yard to the foundry so that visitors can walk in a loop. Excavation shows a linking alley only from the next rebuilding, in the 15th century.',
    'Most of the houses on the street no longer exist. Their fronts follow surviving York buildings of 1316 to 1364 and the repair accounts, not records of each house.',
    'The house shown as the Coupers’ is placed next to Monk Bar. The records say only that it was in Goodramgate.',
    'The height of the Minster’s old central tower and spire is invented, as is the exact progress of the building work.',
    'Far fewer people are shown than would have used a main street in the morning.',
  ],
  points: [
    {
      id: 'monk-bar',
      title: 'Monk Bar',
      text:
        'A bar is a city gate. This one was built of magnesian limestone in the early 14th century. Each floor could be defended even if the others were lost. ' +
        'The round turrets and the front of the gate have cross-shaped slits for archers. Today’s gate is one storey taller: the top floor, and the stone figures ' +
        'that seem to throw rocks, were added later.',
      evidence: 'A',
      evidenceNote: 'The gate still stands and has been recorded in detail; the line of the parapet before the late 15th-century storey was added is inferred.',
      sources: ['rchme2'],
    },
    {
      id: 'portcullis',
      title: 'The portcullis room',
      text:
        'The portcullis is an oak grille with iron-shod points, about 4.3 m high and 3.7 m wide. It slides in slots cut in the stone. It is raised with this ' +
        'windlass, an eight-sided beam turned with wooden bars. An iron ratchet stops it slipping. The machinery in the gate today still works.',
      evidence: 'B',
      evidenceNote: 'The slots belong to the 14th-century gate and the sizes are measured from the surviving machinery, whose timbers may be later replacements.',
      sources: ['rchme2'],
    },
    {
      id: 'barbican',
      title: 'The barbican',
      text:
        'Anyone entering the city first walked through this narrow, roofless stone passage. It forced attackers to bunch together under the walls. It was about 13 m long, ' +
        '8 m wide and 5 m high. All four main gates of York had one. This one was pulled down between 1815 and 1825; only Walmgate Bar still keeps its barbican.',
      evidence: 'B',
      evidenceNote: 'Its size and form are known from records made before and during demolition; some details are borrowed from the surviving one at Walmgate Bar.',
      sources: ['rchme2'],
    },
    {
      id: 'rampart',
      title: 'Wall and rampart',
      text:
        'Most of the height here is earth. The grass bank is about 27 m wide and rises 5 m or more above the ditch, and the stone wall runs along its top. ' +
        'The path behind the parapet is narrow and has no rail. The arches that carry parts of today’s walk were added later, and the parapet is largely 19th-century.',
      evidence: 'A',
      evidenceNote: 'The wall and bank survive and have been surveyed; the height of the 14th-century parapet and the grazing sheep are reconstructed.',
      sources: ['rchme2', 'bones'],
    },
    {
      id: 'kings-ditch',
      title: 'The King’s Ditch',
      text:
        'This ditch along the foot of the bank was one of several in York called the King’s Ditch. It was an open sewer. People who lived beside it emptied waste into it, ' +
        'and in 1419 it was the subject of a legal dispute. No trace of it can be seen here now.',
      evidence: 'B',
      evidenceNote: 'Its course and its use as a sewer come from documents of 1419 and later; its width, depth and plank crossings are filled in.',
      sources: ['rchme2'],
      hidden: true,
    },
    {
      id: 'parchment-yard',
      title: 'A parchment-maker’s yard',
      text:
        'Parchment is animal skin, usually sheep or calf, soaked in lime, stretched on a frame and scraped thin with a curved knife. Tax lists and wills show that ' +
        'parchment-makers gathered in the parishes around Monk Bar. The Minster and its clergy, close by, needed a steady supply for service books, accounts and deeds.',
      evidence: 'C',
      evidenceNote: 'The trade is documented in this neighbourhood; the position of this yard and its equipment follow general medieval practice.',
      sources: ['reesjones', 'rchme4'],
    },
    {
      id: 'thatched-house',
      title: 'Thatch outside the walls',
      text:
        'In 1312 the vicars choral paid to thatch a house in Monkgate with straw. Their many later accounts mention thatch within York nowhere else. ' +
        'Inside the walls they bought clay tiles, which were far less likely to spread a fire. No surviving city rule explains the difference.',
      evidence: 'C',
      evidenceNote: 'The 1312 payment is recorded; that a thatched house still stood here in 1396, and its form, are assumptions.',
      sources: ['rimmer', 'rchme5houses'],
    },
    {
      id: 'street-surface',
      title: 'The street under your feet',
      text:
        'A trench dug for a sewer cut through the medieval layers of Goodramgate. It showed rammed cobbles, fragments of limestone and gravel, laid again and again. ' +
        'Mud and dung covered them in daily use. In 1332 Edward III complained of the filth in the streets of York, and the city tried repeatedly to control wandering pigs.',
      evidence: 'A',
      evidenceNote: 'The layers were observed in this street; the gutter, the ruts and the amount of dirt on this morning are filled in.',
      sources: ['dean', 'vch-city'],
    },
    {
      id: 'limewashed-fronts',
      title: 'Not black and white',
      text:
        'The black-and-white timber house is mostly a later fashion. In 14th-century York the spaces between posts were filled with thin bricks, rubble or clay on laths. ' +
        'The wall was then plastered and limewashed, often right over the timbers. Windows were openings with wooden shutters. ' +
        'Glass was rare: two glass windows for a better house in Petergate were worth recording in 1407.',
      evidence: 'B',
      evidenceNote: 'Materials and payments are documented in the vicars’ accounts and in surviving York houses; the colour and condition of each front are chosen.',
      sources: ['rimmer', 'rchme5houses'],
    },
    {
      id: 'tiles-and-louvres',
      title: 'Roofs without chimneys',
      text:
        'Flat clay tiles covered most York houses by this date. Few of the roofs had a chimney. Smoke from an open hearth rose to a louvre, a small ' +
        'wooden box on the ridge with boards that could be opened and shut by strings. Chimneys of plaster, timber or brick were only beginning to appear in the vicars’ houses in the 1390s.',
      evidence: 'B',
      evidenceNote: 'Tiles, louvre strings and the first chimneys appear in dated accounts; which roof had which is arranged for this street.',
      sources: ['rimmer', 'aldwark'],
    },
    {
      id: 'cambhall-row',
      title: 'Small houses for rent',
      text:
        'The vicars choral built rows of small houses on this corner between 1360 and 1364, little more than a decade after the Black Death. The building accounts record bricks, timber, tiles and wages. ' +
        'Each tenant had a door, a shuttered window and a room or two on each floor. Rents paid for the clergy’s living. Parts of the row still stand at 30–32 Goodramgate.',
      evidence: 'A',
      evidenceNote: 'Building accounts and standing fabric survive; the layout of doors and shop windows on the ground floor is reconstructed.',
      sources: ['rimmer', 'rchme5houses'],
    },
    {
      id: 'minster-gate',
      title: 'The bridge that is not here',
      text:
        'A wall about 3.7 m high enclosed the Minster precinct, with a gate here opposite the vicars’ own gateway. The vicars had to cross the busy street to reach services. ' +
        'In 1396 they received a licence to build a bridge across Goodramgate at first-floor level, from one gatehouse to the other. ' +
        'Nothing shows that it was ever built.',
      evidence: 'A',
      evidenceNote: 'The licence is recorded in the royal rolls; the appearance of the Minster gate itself is reconstructed.',
      sources: ['rchme5bedern', 'rimmer'],
    },
    {
      id: 'minster-east-front',
      title: 'A window without its glass',
      text:
        'The eastern end of the Minster was begun in 1361. Its main window is about 23 m high. In 1396 the painted glass it is famous for had not been made: ' +
        'John Thornton of Coventry agreed to glaze it in 1405 and was given three years. Until money was found, such windows were usually closed with linen cloth or plain glass.',
      evidence: 'B',
      evidenceNote: 'The dates of the building and the glazing contract are recorded; the pale filling shown in the window is a likely temporary measure.',
      sources: ['cmp', 'willis'],
    },
    {
      id: 'new-quire',
      title: 'A gap in the cathedral',
      text:
        'The 12th-century quire, where the clergy sang, was demolished in the early 1390s. Its replacement was started around 1394 and took about 25 years. ' +
        'For this reason the finished east end stands apart from the rest of the church. The low walls, scaffolding and hoists between them belong to the new quire.',
      evidence: 'C',
      evidenceNote: 'The demolition and the start of work are dated from accounts and reused stones; how far the walls had risen by June 1396 is an estimate.',
      sources: ['cmp', 'stocker', 'willis'],
    },
    {
      id: 'crossing-tower',
      title: 'The tower that fell',
      text:
        'This is not the central tower that stands today. The 13th-century tower collapsed in the winter of 1407. One contemporary account blamed rotten timbers in the spire, ' +
        'the Pope blamed a storm, and the king blamed careless masons. The two west towers are missing too, because they were not begun until the 1430s.',
      evidence: 'C',
      evidenceNote: 'The tower, its timber spire and its fall are recorded; no picture survives, so the height and outline shown are conjecture.',
      sources: ['cmp'],
    },
    {
      id: 'couper-hall',
      title: 'The Coupers’ hall',
      text:
        'Geoffrey Couper rented a large house in Goodramgate. In 1399 the vicars replaced a sill-beam and three posts in it. An inventory of 1402 lists the goods of Geoffrey and Idonea Couper ' +
        'room by room. Their hall held an old wall-hanging, a long settle, benches, six cushions, basins and jugs for washing hands, and a board for reckoning money.',
      evidence: 'B',
      evidenceNote: 'Both documents survive and almost certainly concern the same man; the plan of the house and its position in the street are reconstructed.',
      sources: ['inventories', 'rimmer'],
    },
    {
      id: 'couper-kitchen',
      title: 'Brewing at home',
      text:
        'The Coupers’ kitchen had three bronze pots, two small skillets, a trivet, a pot-hook and a spinning wheel. Two lead pans set over an oven were for wort, the liquid that becomes ale. ' +
        'A lidded vat, hair cloths for drying malt and a pair of millstones complete the brewing gear. ' +
        'They still owed Alice Redehode 14 pence for beer.',
      evidence: 'B',
      evidenceNote: 'Every object named is in the inventory of 1402; their arrangement and the shape of the kitchen are filled in.',
      sources: ['inventories'],
    },
    {
      id: 'couper-barn',
      title: 'The barn by the bar dyke',
      text:
        'When the Coupers’ debts were counted in 1402, they owed a clergyman called Peter Moreby a shilling for the barn “close to the bar dyke”. ' +
        'The inventory mentions half a cartload of hay, and old wood, roofing, thatching and firewood in the barn. ' +
        'This phrase is why their house has been placed beside the city gate.',
      evidence: 'C',
      evidenceNote: 'The barn and its contents are documented; the inventory does not say which bar it stood near, so Monk Bar is an inference.',
      sources: ['inventories'],
      hidden: true,
    },
    {
      id: 'mason-poultry',
      title: 'A mason’s ducks',
      text:
        'Robert de Crakall, a mason, rented his home from the vicars of the Bedern and died in 1395. His inventory lists five ducks and six hens, a cow, two horses and 24 sheep. ' +
        'He also owned armour, maple bowls mounted in silver, and four saws. Some York craftsmen kept animals and brewed ale as well as working at a trade.',
      evidence: 'D',
      evidenceNote: 'The man and his animals are documented, but where he lived is not; the yard and the birds are placed here as an illustration.',
      sources: ['inventories'],
      hidden: true,
    },
    {
      id: 'bedern-hall',
      title: 'The vicars’ hall',
      text:
        'Thirty-six vicars choral stood in for absent cathedral canons at the daily services. They lived together in the Bedern, in small houses around a yard. ' +
        'In this mid-14th-century hall they ate at long tables near an open hearth, under a timber roof with a louvre for smoke. ' +
        'The hall still stands, much restored. Their chapel is opposite.',
      evidence: 'A',
      evidenceNote: 'The hall survives and has been excavated and recorded; the furniture and the positions of the vicars’ houses are reconstructed.',
      sources: ['rchme5bedern'],
    },
    {
      id: 'long-house',
      title: 'A new latrine',
      text:
        'The vicars built this communal latrine in 1395 and 1396 and called it the Long House. The budget was £41 16s 8d. The accounts describe ' +
        'a timber frame, a tiled roof and walls of plaster on laths or clay on wattle. It was later rebuilt as a stable.',
      evidence: 'B',
      evidenceNote: 'The date, cost and materials are in the accounts; historians differ on who used it, and its exact position and seating are unknown.',
      sources: ['rchme5bedern', 'rimmer'],
      hidden: true,
    },
    {
      id: 'foundry',
      title: 'The Bedern foundry',
      text:
        'Excavators found a metal workshop here with tile hearths, a clay vat, a barrel-lined well and more than 50 kg of broken clay moulds. The main product was the three-legged cooking pot, ' +
        'cast in bronze with a lot of lead in it. Each mould was shaped in clay, filled once and broken to free the pot. ' +
        'The makers were called potters.',
      evidence: 'A',
      evidenceNote: 'The building, hearths, moulds and waste were excavated on this site; the bellows, lathe and working positions follow other medieval evidence.',
      sources: ['foundry'],
    },
    {
      id: 'quire-stones',
      title: 'Second-hand cathedral stones',
      text:
        'The carved stones in this stack come from the Minster’s old quire, taken down a few years earlier. Archaeologists found pieces of it reused in the walls of the Bedern, ' +
        'including parts of 12th-century ribs and columns. Others seem to have gone into the foundry when it was next rebuilt. ' +
        'The finds help to show what the lost quire looked like.',
      evidence: 'B',
      evidenceNote: 'The reused stones were excavated in the Bedern and studied; storing them in a stack at this spot in 1396 is an assumption.',
      sources: ['stocker', 'foundry'],
      hidden: true,
    },
    {
      id: 'lady-row',
      title: 'Lady Row',
      text:
        'A deed of 1316 describes this row: 128 feet long, 18 feet deep and two storeys high. Tree rings show that its oaks were felled between 1311 and 1316. ' +
        'It was built on the edge of the churchyard, and the rents paid a priest to say masses at the altar of the Virgin Mary. ' +
        'Most of it still stands, with shops on the ground floor.',
      evidence: 'A',
      evidenceNote: 'The deed, the tree-ring dates and the frame agree; the original doors, windows and shutters are lost and have been reconstructed.',
      sources: ['rchme5houses', 'dendro', 'rimmer'],
    },
    {
      id: 'lady-row-room',
      title: 'A home in one bay',
      text:
        'Most tenants in Lady Row had one room down and one room up, each about 3 m by 5 m. There was no chimney. A steep stair stood in the corner. ' +
        'The spinning wheel, chest and brazier suggest a woman living alone. By the 1390s most tenants of the vicars’ cottages in nearby Aldwark were women.',
      evidence: 'D',
      evidenceNote: 'The size of the rooms is measured, but nobody knows who lived here in 1396; the tenant and all the furnishings are invented from similar cases.',
      sources: ['rchme5houses', 'aldwark', 'domestic'],
    },
    {
      id: 'holy-trinity',
      title: 'Holy Trinity without its tower',
      text:
        'The nave and chancel of this parish church are mainly 12th-century. The south aisle, with its square-topped windows, was rebuilt about 1340. ' +
        'The tower, the north aisle and the painted east window of 1471 had not been added. ' +
        'People stood or knelt: the wooden box pews inside the church today are several centuries younger.',
      evidence: 'A',
      evidenceNote: 'The building phases are recorded from the standing church; the small bell turret, wall painting and furnishings are reconstructed.',
      sources: ['rchme5trinity'],
    },
  ],
  sources: {
    rchme2: {
      citation: 'Royal Commission on Historical Monuments (England), An Inventory of the Historical Monuments in the City of York, vol. 2: The Defences (1972), pp. 34–55, 108–138.',
      url: `${BHO}rchme/york/vol2/pp108-138`,
    },
    rchme4: {
      citation: 'Royal Commission on Historical Monuments (England), City of York, vol. 4: Outside the City Walls East of the Ouse (1975), pp. 87–91 (Monkgate).',
      url: `${BHO}rchme/york/vol4/pp87-91`,
    },
    rchme5houses: {
      citation: 'Royal Commission on Historical Monuments (England), City of York, vol. 5: The Central Area (1981), preface and pp. 135–148 (Goodramgate).',
      url: `${BHO}rchme/york/vol5/pp135-148`,
    },
    rchme5bedern: {
      citation: 'Royal Commission on Historical Monuments (England), City of York, vol. 5: The Central Area (1981), pp. 57–68 (the Bedern).',
      url: `${BHO}rchme/york/vol5/pp57-68`,
    },
    rchme5trinity: {
      citation: 'Royal Commission on Historical Monuments (England), City of York, vol. 5: The Central Area (1981), pp. 5–9 (Holy Trinity, Goodramgate).',
      url: `${BHO}rchme/york/vol5/pp5-9`,
    },
    'vch-city': {
      citation: 'P. M. Tillott (ed.), A History of the County of York: the City of York (Victoria County History, 1961), chapters on the later Middle Ages.',
      url: `${BHO}vch/yorks/city-of-york/pp106-113`,
    },
    rimmer: {
      citation: 'J. Rimmer, Small Houses in Late Medieval York and Norwich, PhD thesis, University of York (2007).',
      url: 'https://etheses.whiterose.ac.uk/id/eprint/14091/',
    },
    reesjones: {
      citation: 'S. Rees Jones, Property, Tenure and Rents: Some Aspects of the Topography and Economy of Medieval York, DPhil thesis, University of York (1987).',
      url: 'https://etheses.whiterose.ac.uk/4273/',
    },
    dean: {
      citation: 'G. Dean, Urban Neighbourhoods: Spatial and Social Development in York c. 600–1600, PhD thesis, University of York (2012).',
      url: 'https://etheses.whiterose.ac.uk/id/eprint/13114/',
    },
    domestic: {
      citation: 'L. J. H. Liddy, Domestic Objects in York c. 1400–1600: Consumption, Neighbourhood and Choice, PhD thesis, University of York (2015).',
      url: 'https://etheses.whiterose.ac.uk/11614/',
    },
    inventories: {
      citation: 'P. M. Stell, Probate Inventories of the York Diocese 1350–1500, The Archaeology of York 2/3 (2006), pp. 493–496, 507–508.',
      url: `${AY}74458/GB2837-PUB-AY-02-03_Probate-Inventories-York-Diocese_1350-1500_P-M-Stell.pdf`,
    },
    aldwark: {
      citation: 'R. A. Hall, H. MacGregor and M. Stockwell, Medieval Tenements in Aldwark, and Other Sites, The Archaeology of York 10/2 (1988).',
      url: `${AY}94584/GB2837-PUB-AY-10-02_Medieval-Tenements-in-Aldwark-and-Other-Sites_R-A-Hall-H-MacGregor-M-Stockwell.pdf`,
    },
    foundry: {
      citation: 'J. D. Richards, The Bedern Foundry, The Archaeology of York 10/3 (1993).',
      url: `${AY}94585/GB2837-PUB-AY-10-03_The-Bedern-Foundry_J-D-Richards.pdf`,
    },
    stocker: {
      citation: 'D. A. Stocker, The College of the Vicars Choral of York Minster at Bedern: Architectural Fragments, The Archaeology of York 10/4 (1999).',
      url: `${AY}94586/GB2837-PUB-AY-10-04_The-College-of-the-Vicars-Choral-of-York-Minster-at-Bedern-Architectural-Fragments_D-A-Stocker.pdf`,
    },
    bones: {
      citation: 'J. M. Bond and T. P. O’Connor, Bones from Medieval Deposits at 16–22 Coppergate and Other Sites in York, The Archaeology of York 15/5 (1999).',
      url: `${AY}94593/GB2837-PUB-AY-15-05_Bones-From-Medieval-Deposits-at-16-22-Coppergate-and-Other-Sites-in-York_J-M-Bond-T-P-OConnor.pdf`,
    },
    dendro: {
      citation: 'A. J. Arnold and R. E. Howard, tree-ring analysis of timbers from Lady Row, Goodramgate, York, Nottingham Tree-ring Dating Laboratory (2011).',
      url: 'https://archaeologydataservice.ac.uk/catalogue/adsdata/arch-1135-1/dissemination/pdf/nottingh3-168558_1.pdf',
    },
    cmp: {
      citation: 'Alan Baxter Ltd, York Minster Precinct Conservation Management Plan (2021).',
      url: 'https://www.york.gov.uk/downloads/file/6672/york-minster-precinct-neighbourhood-plan-conservation-management-plan-2021',
    },
    willis: {
      citation: 'R. Willis, The Architectural History of York Cathedral (1848), chapter 3.',
      url: 'https://www.medart.pitt.edu/image/England/York/Minster/Text-Willis/York-Willis-ChapterIII.html',
    },
  },
};
