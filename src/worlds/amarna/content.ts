import type { WorldContent } from '../../data/types';

export const content: WorldContent = {
  id: 'amarna',
  title: 'The City of the Sun Disc',
  place: 'Akhetaten (Tell el-Amarna), Egypt',
  dateLabel: 'c. 1340 BCE, reign of Akhenaten',
  yearsAgo: 3340,
  lat: 27.645,
  lon: 30.896,
  tagline: 'A royal city built on empty desert, occupied for about a generation, and then abandoned.',
  summary:
    'Around 1340 BCE, Akhenaten’s new capital stretched for some seven kilometres between the Nile and the desert cliffs. This is a late October afternoon: the flood is falling and dates are being picked. On one side of the street stands the Small Aten Temple, with altars open to the sky. On the other is the walled estate linked to the sculptor Thutmose, where the painted bust of Nefertiti was found. House, grain silos, well, studio and workers’ homes follow the excavated plan. To the west, boats, gardens and mud plots line the river.',
  whyItMatters:
    'Akhetaten was occupied so briefly that its streets, houses and rubbish give an unusually clear picture of one Egyptian city at one moment. It was also the centre of a short-lived royal cult that set aside most of the traditional gods.',
  facts: {
    date: 'About 1340 BCE, in the middle to later years of Akhenaten’s reign, when the Small Aten Temple had its brick pylon and still had its first Great Altar.',
    location: 'East bank of the Nile in Middle Egypt, on a desert plain about 50 m above sea level, ringed by low limestone cliffs 4 to 5 km away.',
    climate: 'Desert, with almost no rain. Late October is warm and clear, with a wind from the north. The noon sun stands about 50° high.',
    architecture: 'Mudbrick houses with a raised central hall, smaller rooms around it and a flat roof, set in walled compounds with silos, wells and sheds. Temples of the Aten were open to the sky.',
    materials: 'Sun-dried mudbrick and mud plaster, whitewash, palm and acacia timber, reed matting. Limestone was kept for thresholds, column bases, door frames and royal buildings.',
    clothing: 'Almost all excavated cloth is plain linen. Kilts, loincloths, loose tunics and wrapped dresses, often with a shawl. Many people went barefoot.',
    tools: 'Bronze chisels, flint blades, hard stone pounders, bow drills, clay moulds, saddle querns, stone mortars, looms.',
    domestic: 'Emmer bread and barley beer, onions, dates, figs, grapes, fish, pork, mutton, goat and beef. Rooms had low brick benches, mats, stools, pottery braziers and oil lamps.',
    infrastructure: 'A wide processional road, unpaved streets, private and public wells, riverside landing places and storehouses. No town drains are known. Rubbish lay in heaps and pits between the houses.',
    environment: 'Bare sand and gravel up to a narrow green strip by the river. Trees in the city grew in pits of carried Nile mud and were watered by hand.',
  },
  compromises: [
    'About 990 m of city has been removed. Thutmose’s estate really lay almost due south of the temple; here the two face each other across one street.',
    'The river has been moved closer. Its ancient bank is not known, and today it runs about 690 m west of the temple.',
    'The temple’s storehouses and bakery, which stood across its south street, are left out.',
    'The pylon is shown 13 m high. It stood 7.5 m in 1798–99, and its full height is unknown.',
    'No wall paintings are recorded from Thutmose’s house in the reports consulted. Its colours are borrowed from houses nearby, including that of General Ramose.',
    'The sculptures in the small east room were left there around 1327 BCE, when the workshop moved away. They are shown about a decade early.',
    'Doors are wider and higher, and rooms brighter, than the evidence suggests, so that a visitor can move and see.',
    'Houses beyond the excavated compounds are invented infill, and no royal person is shown.',
  ],
  points: [
    {
      id: 'pylon',
      title: 'Gateway of the Small Aten Temple',
      text:
        'Two mudbrick towers, each about 21 m wide, stand either side of an open gap with no doors. Slots in the front held tall flagstaffs. French surveyors found the towers still 7.5 m high in 1798–99. Today about 3 m survives.',
      evidence: 'B',
      evidenceNote: 'The plan, flagstaff slots and surviving height are recorded; the full height of 13 m, the cornice and the white front are restored.',
      sources: ['mallinson1989', 'coa3', 'davies6'],
    },
    {
      id: 'altars',
      title: 'One hundred and six small altars',
      text:
        'Rows of small brick altars fill both sides of this court, 53 on each side. Each is less than a metre across, plastered with mud and whitewashed. Excavation showed that they belong to an early stage of the temple. Tomb reliefs show altars heaped with bread, meat, vegetables and flowers.',
      evidence: 'A',
      evidenceNote: 'Number, size, spacing and whitewash come from excavation; the height is estimated, and which altars were in use on a given day is unknown.',
      sources: ['mallinson1989', 'coa3', 'davies1'],
    },
    {
      id: 'great-altar',
      title: 'The Great Altar',
      text:
        'This brick platform, packed with gravel and reached by steps from the west, stood on the temple’s main axis. Later in the temple’s short life it was levelled. A relief in the tomb of the official Tutu shows an altar and the pylon together, so both are standing here.',
      evidence: 'B',
      evidenceNote: 'Its foundations were excavated and measured; the height is not known, and the overlap with the pylon rests on a tomb relief.',
      sources: ['mallinson1989', 'davies6'],
    },
    {
      id: 'open-sky',
      title: 'A temple without a roof',
      text:
        'Most Egyptian temples led from light into darkness, towards a hidden statue of the god. Here the way to the sanctuary, beyond the third gateway, stays open to the sky. The Aten was the visible sun and had no cult statue. Artists drew it as a disc with rays ending in hands.',
      evidence: 'B',
      evidenceNote: 'Unroofed courts, offering tables and the disc with rays are well attested; the stone sanctuary survives only as foundations and broken blocks.',
      sources: ['mallinson1989', 'coa3', 'apCentral', 'davies1'],
    },
    {
      id: 'notch',
      title: 'The gap in the cliffs',
      text:
        'The temple axis points at the low break in the eastern skyline where the Royal Wadi opens. Akhenaten’s tomb was cut in that valley. By our calculation the sun rises in line with the axis in late October and again in mid-February. The name Akhetaten means “Horizon of the Aten”.',
      evidence: 'B',
      evidenceNote: 'The alignment was noted by the excavators and agrees with modern elevation data; the sunrise dates are calculated for this museum, and no ancient text consulted explains the choice.',
      sources: ['mallinson1989', 'apCentral'],
    },
    {
      id: 'garden-shrine',
      title: 'A shrine in a garden',
      text:
        'The neighbour’s walled garden held a small brick building on a raised base, with steps facing the gate. Early excavators called such buildings summer-houses. They are now usually read as shrines, where a household honoured the royal family under the sun disc. Trees stood around them in pits of Nile mud.',
      evidence: 'B',
      evidenceNote: 'Garden wall, gate and ground plan are excavated; the upper walls, the panel inside and the planting follow other Amarna gardens, and its use as a shrine is the prevailing interpretation.',
      sources: ['laboury2025', 'coa1', 'ikram1989'],
    },
    {
      id: 'gate',
      title: 'Thutmose’s gate',
      text:
        'Two short walls frame the entrance to a compound of nearly 2,500 square metres. Large estates in this city had gates wide enough for a chariot. A garden wall found fallen in one piece elsewhere in the suburb had stood more than 3.3 m high, which kept the household out of sight. Inside are a house, garden, silos, well, studio and yard.',
      evidence: 'A',
      evidenceNote: 'The compound plan was excavated in 1912–13; the wall height is taken from that other garden, the timber door is restored, and the owner’s name rests on one inscribed object.',
      sources: ['laboury2025', 'laboury2005', 'coa1'],
    },
    {
      id: 'front-hall',
      title: 'The front hall',
      text:
        'Visitors turned twice before reaching this room, so nobody saw in from the street. Two wooden columns carried the roof, and light came from slots high in the wall. The hall is far larger than is usual in a house of this size. Kate Spence suggests that it was meant to impress high-ranking visitors, perhaps clients ordering statues.',
      evidence: 'C',
      evidenceNote: 'The plan and column positions are excavated; wall colours are borrowed from nearby houses, and the use of the room is an interpretation.',
      sources: ['laboury2025', 'borchardt1915', 'coa1', 'weatherhead1989'],
    },
    {
      id: 'models-room',
      title: 'The room where Nefertiti was found',
      text:
        'In December 1912 excavators cleared this narrow room and found a painted limestone bust of Queen Nefertiti, 50 cm high. Around it lay dozens of other works, including plaster heads and faces. They were a sculptor’s working models, left behind when the court and its artists moved away.',
      evidence: 'A',
      evidenceNote: 'The room, the shelf groove in its wall and the finds are recorded; where each piece stood is estimated, and the group is shown about a decade early.',
      sources: ['laboury2020', 'laboury2025', 'laboury2005'],
    },
    {
      id: 'central-hall',
      title: 'The central hall',
      text:
        'The middle room rose above the roofs around it, with small grated windows near the ceiling. Halls like this had a low platform for the owner’s seat, a pottery dish for burning charcoal and a washing slab of limestone. Painted false doors were sometimes added to balance the real ones.',
      evidence: 'B',
      evidenceNote: 'Walls, doors and the single column come from this house; seat, brazier, slab and painted doors come from other houses in the city.',
      sources: ['borchardt1915', 'coa1', 'laboury2025'],
    },
    {
      id: 'stair',
      title: 'Up to the roof',
      text:
        'Solid brick stairs survive in many Amarna houses, but no roof does. Roofs were probably used for drying food, storage and sleeping. Whether large houses had a full upper storey is still argued. This one is shown with a terrace and a light shelter of poles and matting.',
      evidence: 'C',
      evidenceNote: 'The stair was excavated; everything above the ground floor is a cautious guess from fallen remains elsewhere.',
      sources: ['coa1', 'laboury2025'],
    },
    {
      id: 'plaster-studio',
      title: 'The plaster studio',
      text:
        'Splashes of plaster on this floor show what the room was for. Faces were first modelled in clay and then cast in plaster. The sloping bases of some heads suggest that the clay sat on a small board across the sculptor’s lap. Egyptian workshops had no workbenches.',
      evidence: 'A',
      evidenceNote: 'The room, its pillar and the plaster traces are excavated; the bowls, stools and work in progress are placed by analogy.',
      sources: ['laboury2025', 'laboury2020'],
    },
    {
      id: 'silos',
      title: 'Four grain silos',
      text:
        'These round brick bins, 3.3 to 3.9 m across, were filled from the top and emptied through a hatch at the foot. Grain served as food and as pay. The court could be reached only from the house side, so the household head controlled what the workers received.',
      evidence: 'B',
      evidenceNote: 'The four circles and the walled court are excavated; the domed tops follow Egyptian pictures and models, and the system of payment is inferred.',
      sources: ['laboury2025', 'laboury2005', 'coa1'],
    },
    {
      id: 'well',
      title: 'A well with a staircase',
      text:
        'The well was among the first things built here. A curved stair runs down inside a wide pit to a platform, and from there water was drawn up a narrower shaft. In this part of the city water lay about 8 m down. Households without a well of their own used shared ones in open squares.',
      evidence: 'A',
      evidenceNote: 'The pit and stair are on the excavation plan; the water level comes from other wells in the city, and the platform depth and kerb are estimated.',
      sources: ['laboury2025', 'coa1', 'apMain'],
    },
    {
      id: 'stable',
      title: 'Horses in the yard',
      text:
        'Thutmose’s estate had stables among its outbuildings. Fittings along this wall look like a manger and a feed bin, so the horses are placed here. Horses were costly and pulled light chariots in pairs; they were not ordinary riding animals. Tomb reliefs in the city show chariots waiting while the teams feed.',
      evidence: 'C',
      evidenceNote: 'Stables are named in published accounts of the estate, but placing them in this yard is our reading of the plan; the chariot is modelled on reliefs and surviving Egyptian examples.',
      sources: ['laboury2025', 'davies1', 'davies6'],
    },
    {
      id: 'yard',
      title: 'The sculptors’ yard',
      text:
        'Stone was worked outdoors, in bays along this wall shaded by a light roof. Statues were often made in parts: a head of brown quartzite, a body of white limestone, joined by pegs. Carvers sat on low stools or on the ground with bronze chisels, flint and hard stone pounders.',
      evidence: 'B',
      evidenceNote: 'The bays, stone pieces and a few tools were found in the compound; the roof and the arrangement of work are reconstructed.',
      sources: ['laboury2025', 'laboury2020', 'davies3'],
    },
    {
      id: 'workers-row',
      title: 'The workers’ row',
      text:
        'Against the outer face of the estate wall runs a line of small houses, each with one front room and two little rooms behind. Most cover 15 to 25 square metres. The villa’s front hall alone covers 60. The people who lived here were probably employed in the yard next door.',
      evidence: 'B',
      evidenceNote: 'The walls are excavated; the row was added after the villa, but it is not certain that it was finished by 1340 BCE, and the contents are typical rather than found here.',
      sources: ['laboury2025', 'laboury2005', 'atlas'],
    },
    {
      id: 'bread',
      title: 'Making bread',
      text:
        'Emmer was pounded in a stone mortar set in the floor, then ground by hand on a sloping stone. Both were slow, heavy work. Dough was baked in clay ovens or in pottery moulds. The four round structures in this corner may have been ovens, although small grain bins are also possible.',
      evidence: 'C',
      evidenceNote: 'The methods are well tested using Amarna finds; the use of these four circles is not established.',
      sources: ['samuel1989', 'laboury2025'],
    },
    {
      id: 'quay',
      title: 'The river landing',
      text:
        'No quay has been excavated opposite the temple, though its excavator thought one possible. The model for this stage is a carved scene in the tomb of May: platforms on wooden piles, small kiosks, boats tied to stakes, and sailors repairing their gear on the bank. Storehouses really did line this part of the river front.',
      evidence: 'C',
      evidenceNote: 'The carving is good evidence for what a royal landing looked like; its position here, and the line of the bank, are guesses.',
      sources: ['davies5', 'mallinson1989', 'horizon21'],
    },
    {
      id: 'shaduf',
      title: 'Lifting water by hand',
      text:
        'A shaduf is a pole with a bucket at one end and a clay weight at the other. In the tomb of Meryra one stands by a garden pool, with a second lower down for when the river fell. Once the flood left the fields, farmers sowed straight into wet mud.',
      evidence: 'B',
      evidenceNote: 'The device is shown in an Amarna tomb; the season follows nineteenth-century flood records, and the plots are placed here for the visit.',
      sources: ['davies1', 'willcocks1889'],
    },
    {
      id: 'neighbours',
      title: 'Beyond these walls',
      text:
        'The roofs past this point are filled in to keep the city from ending. Most of Akhetaten’s suburbs really were like this: large compounds with smaller houses packed between them and no regular street plan. These particular houses never existed. Their sizes copy excavated ones.',
      evidence: 'D',
      evidenceNote: 'The mixture of large and small houses is well documented; the individual buildings shown here are invented.',
      sources: ['atlas', 'apMain'],
    },
    {
      id: 'blinker',
      title: 'The name in the rubbish pit',
      text:
        'A broken ivory blinker from a horse’s harness lay in a pit in the courtyard between these houses. It was found on 17 December 1912. Its inscription names the king’s favourite, the chief of works and sculptor Thutmose. This scrap, 11 cm long, is the reason the whole compound carries his name.',
      evidence: 'A',
      evidenceNote: 'The object is in Berlin (ÄM 21193) and its reading is published; the exact position of the pit is approximate here.',
      sources: ['laboury2020', 'laboury2025', 'laboury2005'],
      hidden: true,
    },
    {
      id: 'stamped-brick',
      title: 'A stamped brick',
      text:
        'Many bricks in the temple’s enclosure wall were stamped with a royal building mark while the mud was soft. They measure about 37 by 19 by 14.5 cm, larger than most house bricks. Bricks in the King’s House, north of the temple, carry the same mark. Plaster would have hidden most of them.',
      evidence: 'A',
      evidenceNote: 'Stamps and sizes are recorded by the excavators; the bare patch of wall that reveals one is a display device.',
      sources: ['mallinson1989', 'coa3'],
      hidden: true,
    },
    {
      id: 'seven-hollows',
      title: 'Seven hollows',
      text:
        'In a house near that of the officer Ranefer, the low bench of the main room was edged or repaired with stone slabs. One slab has seven round hollows in its surface. The excavators recorded it without an explanation. It may have been a game, a tray or a reused block.',
      evidence: 'D',
      evidenceNote: 'The slab was found in house N49.19, not in this one; its purpose, and the arrangement of the hollows shown here, are open guesses.',
      sources: ['coa1'],
      hidden: true,
    },
    {
      id: 'tree-box',
      title: 'A tree in a brick ring',
      text:
        'Nothing grew in the city unaided. Trees were planted in pits filled with Nile mud, with a ring of bricks around the top so that watering did not wash the soil away. The tomb of May shows a tree at the quay in a holder pierced with openings. This one combines the two.',
      evidence: 'B',
      evidenceNote: 'Planting pits and brick borders are excavated in the city; the pierced form is copied from a tomb relief.',
      sources: ['davies5', 'borchardt1915', 'coa1', 'horizon21'],
      hidden: true,
    },
    {
      id: 'fleas',
      title: 'Smaller residents',
      text:
        'Insect remains sieved from the Workmen’s Village, east of this city, include human fleas and bedbugs. They are among the earliest known. In this house the bed stood in a recess at the end of the room, where the walls are thickened. Linen, mats and straw gave insects plenty of cover.',
      evidence: 'B',
      evidenceNote: 'The insects were identified at the village, not in this house; the recess is on the excavation plan, and the bed in it is reconstructed.',
      sources: ['panagiotakopulu1999', 'panagiotakopulu2001', 'laboury2025'],
      hidden: true,
    },
  ],
  sources: {
    mallinson1989: {
      citation: 'M. Mallinson, “Investigation of the Small Aten Temple”, in B. J. Kemp (ed.), Amarna Reports V, London: Egypt Exploration Society, 1989, ch. 6.',
      url: 'https://www.amarnaproject.com/wp-content/uploads/Chapter-6-Investigation-of-the-Small-Aten-Temple.pdf',
    },
    coa1: {
      citation: 'T. E. Peet and C. L. Woolley, The City of Akhenaten I, London: Egypt Exploration Society, 1923.',
      url: 'https://archive.org/details/EXCMEM38',
    },
    coa3: {
      citation: 'J. D. S. Pendlebury et al., The City of Akhenaten III: The Central City and the Official Quarters, London: Egypt Exploration Society, 1951.',
      url: 'https://archive.org/details/EXCMEM44.1',
    },
    borchardt1915: {
      citation: 'L. Borchardt, “Excavations at Tell el-Amarna, Egypt, in 1913–1914”, Annual Report of the Smithsonian Institution for 1915, 445–457.',
      url: 'https://archive.org/details/excavationsattel00borc_0',
    },
    laboury2005: {
      citation: 'D. Laboury, “Dans l’atelier du sculpteur Thoutmose”, in C. Cannuyer (ed.), La langue dans tous ses états: Michel Malaise in honorem, Acta Orientalia Belgica XVIII, 2005, 289–300.',
      url: 'https://orbi.uliege.be/bitstream/2268/151922/1/DL_Atelier%20Thoutmose_Fs%20M.%20Malaise.pdf',
    },
    laboury2020: {
      citation: 'D. Laboury, “The Workshop of the Sculptor Thutmose: ‘In the Studio of an Artist’”, in S. Connor and D. Laboury (eds), Tutankhamun: Discovering the Forgotten Pharaoh, Liège: Presses Universitaires de Liège, 2020, 156–160.',
    },
    laboury2025: {
      citation: 'D. Laboury, “In the Workshop of an Ancient Egyptian Sculptor”, Proceedings of the British Academy 274, 2025, 95–120.',
      url: 'https://orbi.uliege.be/bitstream/2268/316950/1/Laboury_D_Workshop%20Thutmose_Proceedings%20British%20Academy%20274%202025.pdf',
    },
    davies1: {
      citation: 'N. de G. Davies, The Rock Tombs of El Amarna I: The Tomb of Meryra, London: Egypt Exploration Fund, 1903.',
      url: 'https://archive.org/details/DaviesTheRockTombsOfElAmarnaPartI.Merira.1903',
    },
    davies3: {
      citation: 'N. de G. Davies, The Rock Tombs of El Amarna III: The Tombs of Huya and Ahmes, London: Egypt Exploration Fund, 1905.',
      url: 'https://archive.org/details/cu31924020525360',
    },
    davies5: {
      citation: 'N. de G. Davies, The Rock Tombs of El Amarna V: Smaller Tombs and Boundary Stelae, London: Egypt Exploration Fund, 1908.',
      url: 'https://archive.org/details/cu31924020525386',
    },
    davies6: {
      citation: 'N. de G. Davies, The Rock Tombs of El Amarna VI: Tombs of Parennefer, Tutu, and Aÿ, London: Egypt Exploration Fund, 1908.',
      url: 'https://archive.org/details/cu31924020525394',
    },
    samuel1989: {
      citation: 'D. Samuel, “Their Staff of Life: Initial Investigations on Ancient Egyptian Bread Baking”, in B. J. Kemp (ed.), Amarna Reports V, London: Egypt Exploration Society, 1989, ch. 12.',
      url: 'https://www.amarnaproject.com/wp-content/uploads/Chapter-12-Initial-Investigations-on-Ancient-Egyptian-Bread-Baking.pdf',
    },
    willcocks1889: {
      citation: 'W. Willcocks, Egyptian Irrigation, London: E. & F. N. Spon, 1889.',
      url: 'https://archive.org/details/egyptianirrigati00will',
    },
    horizon21: {
      citation: 'Horizon: The Amarna Project and Amarna Trust Newsletter 21, Spring 2021: “Amarna’s waterfront buildings”, 14–21, and “Garden plots at Amarna”, 27 ff.',
      url: 'https://www.amarnaproject.com/wp-content/uploads/2021/06/horizon-newsletter-21.pdf',
    },
    weatherhead1989: {
      citation: 'F. Weatherhead and A. Buckley, “Artists’ Pigments from Amarna”, in B. J. Kemp (ed.), Amarna Reports V, London: Egypt Exploration Society, 1989, ch. 10.',
      url: 'https://www.amarnaproject.com/wp-content/uploads/Chapter-10-Artists-Pigments-from-Amarna.pdf',
    },
    ikram1989: {
      citation: 'S. Ikram, “Domestic Shrines and the Cult of the Royal Family at el-‘Amarna”, Journal of Egyptian Archaeology 75, 1989, 89–101. Confirmed by search; full text not read.',
      url: 'https://doi.org/10.1177/030751338907500108',
    },
    panagiotakopulu1999: {
      citation: 'E. Panagiotakopulu and P. C. Buckland, “Cimex lectularius L., the common bed bug from Pharaonic Egypt”, Antiquity 73, 1999, 908–911. Confirmed by search; full text not read.',
      url: 'https://doi.org/10.1017/S0003598X00065674',
    },
    panagiotakopulu2001: {
      citation: 'E. Panagiotakopulu, “Fleas from pharaonic Amarna”, Antiquity 75, 2001, 499–500. Confirmed by search; full text not read.',
      url: 'https://doi.org/10.1017/S0003598X00088633',
    },
    apCentral: {
      citation: 'Amarna Project, “Central City” (site guide, web page).',
      url: 'https://www.amarnaproject.com/amarna-the-place/central-city/',
    },
    apMain: {
      citation: 'Amarna Project, “Main City” (site guide, web page).',
      url: 'https://www.amarnaproject.com/amarna-the-place/main-city/',
    },
    atlas: {
      citation: 'Amarna housing survey and atlas (web resource).',
      url: 'https://www.amarna3d.com/housing-survey',
    },
  },
};
