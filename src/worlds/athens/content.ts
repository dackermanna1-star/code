import type { WorldContent } from '../../data/types';

/** Classical Agora of Athens, June 415 BCE. Build dossier: docs/research/athens.md */
export const content: WorldContent = {
  id: 'athens',
  title: 'The Agora of Athens',
  place: 'Athens, Greece',
  dateLabel: 'June 415 BCE, days before the fleet sails for Sicily',
  yearsAgo: 2414,
  lat: 37.9761,
  lon: 23.7227,
  tagline: 'The public square of Athens, about a week after someone smashed the faces of its guardian statues.',
  summary:
    'The Agora was the open square where Athenians bought food, sat on juries, checked public notices and argued. It is June 415 BCE, sixteen ' +
    'years after war with Sparta broke out. A fleet is about to leave for Sicily. One night, unknown men damaged the stone herms that ' +
    'stand across the city, and officials are collecting accusations. Stoas and council buildings line the west side; the temple of Hephaistos ' +
    'stands above them. Craftsmen work in the streets to the southwest. The Acropolis to the southeast is still partly a building site.',
  whyItMatters:
    'Few ancient public squares have been excavated so fully or can be matched so closely to texts written by people who used them. The buildings show how ' +
    'a citizen democracy worked day to day, and who was left outside it.',
  facts: {
    date: 'Early summer 415 BCE. The exact day of the damage to the herms is disputed, between late May and mid-June.',
    location: 'A sloping square northwest of the Acropolis, crossed by the road from the Dipylon Gate to the citadel.',
    climate: 'Dry Mediterranean early summer: clear mornings, hot afternoons, light northerly wind, very little rain.',
    architecture: 'Long open colonnades (stoas), a round dining hall, a square council house and a marble Doric temple. Houses are low, built around courtyards.',
    materials: 'Local poros limestone, often stuccoed; marble from Mount Pentelikon; sun-dried mudbrick on stone footings; timber roofs with terracotta tiles; floors of packed clay.',
    clothing: 'Wool and linen cloth, draped and pinned rather than cut: short tunics for work, a large wrapped cloak for older men, long dresses and a mantle for women.',
    tools: 'Iron chisels, points and bow drills for marble; knives and awls for leather; upright looms with clay weights; bronze cast in clay moulds.',
    domestic: 'Rooms open onto a court with a well. Cooking is done on portable clay braziers; light comes from small oil lamps.',
    infrastructure: 'A stone-built drain about a metre wide and deep runs under the west street. A terracotta pipeline feeds the southeast fountain house. Roads are packed gravel.',
    environment: 'Plane trees planted two generations earlier shade part of the square. Dry grass and scrub cover the rocky hills; olive groves lie west of the city.',
  },
  compromises: [
    'House C, the courtyard house, has been moved about 110 m closer to the square along the same street. Its plan and orientation are unchanged.',
    'The sculptors’ house of Mikion has been moved about 58 m north within its own block.',
    'The public buildings stand at their surveyed positions, to within about 2 m. Ground heights are less certain, because few ancient levels are published.',
    'The houses and shelters along the east side are facades. Remains there are scattered, and their fronts are invented.',
    'The square holds about fifty people. On a market morning there would have been many more.',
    'The paintings in the Painted Stoa are lost. The panels shown follow written descriptions of their subjects, not their appearance.',
    'The damage to individual herms, and where each one stood, is arranged for this reconstruction.',
  ],
  points: [
    {
      id: 'panathenaic-way',
      title: 'The Panathenaic Way',
      text:
        'This road runs from the Dipylon Gate across the square and up to the Acropolis, and the procession of the Panathenaia festival followed it every summer. ' +
        'Here at the northwest corner it was about 20 m wide. The surface is packed gravel, renewed many times and rutted by carts, with open stone gutters to carry off rain.',
      evidence: 'A',
      evidenceNote: 'The road, its gravel layers and its gutters were excavated; the pattern of ruts on this day is filled in.',
      sources: ['agora14', 'shear1973', 'shear1984'],
    },
    {
      id: 'herms',
      title: 'The broken herms',
      text:
        'A herm is a square stone pillar with the head of the god Hermes and male genitals. They stood at doorways, shrines and especially at this corner of the Agora. ' +
        'Thucydides writes that most of the herms in the city had their faces damaged in a single night. Many Athenians took it as a bad omen for the Sicilian expedition, ' +
        'and as a sign of a plot against the democracy.',
      evidence: 'B',
      evidenceNote: 'The event and the crowd of herms at this corner are recorded in ancient texts; the number, positions and exact damage shown are reconstructed.',
      sources: ['thucydides6', 'andokides1', 'agora14', 'agora3'],
    },
    {
      id: 'crossroads-enclosure',
      title: 'A head in the shrine',
      text:
        'This low stone fence surrounds an unworked boulder that people treated as holy. Visitors threw in gifts: oil flasks, cups, loom weights, knucklebones, babies’ feeding cups. ' +
        'Excavators also found the marble head of a small herm among them. It was barely weathered and had been knocked from its shaft ' +
        'before the end of the 5th century BCE, so they suggested it was a casualty of 415.',
      evidence: 'A',
      evidenceNote: 'The enclosure, the boulder, the offerings and the head were all excavated; linking the head to 415 is the excavator’s suggestion.',
      sources: ['shear1973'],
      hidden: true,
    },
    {
      id: 'royal-stoa',
      title: 'The Royal Stoa',
      text:
        'This small colonnade was the office of the king archon, the magistrate for religious law and homicide charges. Plato sets a conversation here in 399 BCE, when Socrates came to answer ' +
        'the charge that led to his death. The long flat stone on the step is probably the one on which officials stood to swear their oath. Its top is polished by feet.',
      evidence: 'A',
      evidenceNote: 'The building and the stone were excavated in place; its use for oaths is inferred from ancient descriptions of such a stone here.',
      sources: ['shear1971', 'agora14', 'plato-euthyphro'],
    },
    {
      id: 'stoa-poikile',
      title: 'The Painted Stoa',
      text:
        'Built around 470–460 BCE, this stoa was open to anyone who wanted shade, company or an audience. Ancient writers describe large paintings on its back wall: a battle at Oinoe, Athenians fighting Amazons, ' +
        'the fall of Troy and the battle of Marathon. The steps are hard limestone with joints fine enough to look like hairlines.',
      evidence: 'B',
      evidenceNote: 'The west end and part of the back wall are excavated, and most scholars accept the identification; the east end and the look of the paintings are not known.',
      sources: ['shear1984', 'camp2007', 'agora3'],
    },
    {
      id: 'pylos-shield',
      title: 'A Spartan shield',
      text:
        'In 425 BCE Athens captured a Spartan force near Pylos and hung some of its shields in this stoa. Excavators found one of them, far from this spot. ' +
        'Letters punched through its bronze read: “The Athenians from the Lakedaimonians from Pylos”. Pausanias saw shields here almost six centuries later, smeared with pitch to stop corrosion.',
      evidence: 'A',
      evidenceNote: 'One inscribed shield survives and the display is described by Pausanias; how the shields were arranged on the wall is filled in.',
      sources: ['agora14', 'agora3', 'camp2007'],
      hidden: true,
    },
    {
      id: 'stoa-zeus',
      title: 'The Stoa of Zeus Eleutherios',
      text:
        'This stoa honoured Zeus as the god of freedom, a cult linked to victory over the Persians. Its two wings end in temple-like fronts, an unusual design. Work began around 430 BCE and may have finished ' +
        'only after the peace of 421. Two writers of the next century set conversations of Socrates here.',
      evidence: 'B',
      evidenceNote: 'The foundations and many blocks survive; the completion date and the upper parts are reconstructed, so the roof statues added later are left out.',
      sources: ['agora14', 'agora3'],
    },
    {
      id: 'twelve-gods',
      title: 'The Altar of the Twelve Gods',
      text:
        'Distances from Athens were measured from this altar. It was also a place of asylum: people in danger sat on it to claim protection. Plutarch writes that around the time the herms were damaged, a man jumped onto the altar ' +
        'and mutilated himself with a stone. The fence of posts and thin panels replaced an older one.',
      evidence: 'A',
      evidenceNote: 'The stone sill and the sockets of the fence survive, and an inscribed statue base names the Twelve; the height of the fence is estimated.',
      sources: ['agora14', 'plutarch-nikias'],
    },
    {
      id: 'post-sockets',
      title: 'Square sockets in the road',
      text:
        'Five stone blocks, each with a square hole for a wooden post, were found in line across the road. The excavator read them as the starting line for foot races, because the spacing matches one at Epidauros. ' +
        'Later digging found more sockets, and another view sees a roped enclosure, perhaps for voting. The posts could be lifted out, so traffic could pass on ordinary days.',
      evidence: 'C',
      evidenceNote: 'The blocks are real and dated to the later 5th century BCE; their purpose is disputed, and some of the row is restored.',
      sources: ['shear1975', 'topostext'],
      hidden: true,
    },
    {
      id: 'tyrannicides',
      title: 'Harmodios and Aristogeiton',
      text:
        'In 514 BCE these two men killed Hipparchos, brother of the tyrant Hippias. Athens later honoured them as founders of its freedom, though Thucydides blamed a private quarrel. These bronzes by Kritios and Nesiotes were set up in 477/6 BCE ' +
        'to replace a pair carried off by the Persians. They were among the first statues of citizens placed in the square.',
      evidence: 'C',
      evidenceNote: 'The date is recorded and part of an inscribed base was found nearby; the poses follow later copies and the exact position is approximate.',
      sources: ['agora14'],
    },
    {
      id: 'plane-trees',
      title: 'Kimon’s plane trees',
      text:
        'Plutarch says the statesman Kimon planted plane trees in the Agora, in the decades after the Persian sack of 480 BCE. By 415 they would be about fifty to sixty years old and give broad shade. ' +
        'Oriental planes need plenty of water, which the drains and overflow from fountains could supply.',
      evidence: 'C',
      evidenceNote: 'The planting is reported by Plutarch five centuries later; the number, size and position of these trees are guesses.',
      sources: ['agora3', 'pb8'],
    },
    {
      id: 'market-stalls',
      title: 'Market stalls',
      text:
        'Sellers of the same goods gathered together, and Athenians named places by what was sold there: “the fish”, “the onions”, “the perfume”. Money changers worked at tables. Most stalls were temporary, with trestles, wicker screens and cloth awnings. ' +
        'A day’s skilled wage was about one drachma; shoes cost several times that.',
      evidence: 'D',
      evidenceNote: 'Texts name the trades and some prices, but stalls of this date leave almost no trace, so this layout is invented.',
      sources: ['agora3', 'pb12'],
    },
    {
      id: 'hephaisteion',
      title: 'The Temple of Hephaistos',
      text:
        'This temple honours Hephaistos, god of metalworking, and Athena as patron of crafts. Workshops of bronze casters lay around the hill. The building was begun around 450 BCE and finished slowly, during and after years of war. ' +
        'The blue and red on the upper parts are based on pigment traces from temples of the same age on the Acropolis.',
      evidence: 'A',
      evidenceNote: 'The temple still stands nearly complete; the colours are transferred from the Parthenon and Propylaia and are less certain here.',
      sources: ['agora14', 'polychromy2022'],
    },
    {
      id: 'cult-statues',
      title: 'Two new bronze gods',
      text:
        'Accounts carved between 421 and 415 BCE list the cost of making and installing a pair of statues for this temple: bronze, tin, lead, timber for crates, ladders and scaffolding. Ancient writers credit the sculptor Alkamenes with a Hephaistos ' +
        'whose lameness showed only slightly under his clothes. The base was dark limestone with white marble figures attached.',
      evidence: 'B',
      evidenceNote: 'Two blocks of the base and parts of the accounts survive; the statues are lost and their appearance is reconstructed from brief descriptions.',
      sources: ['agora14'],
    },
    {
      id: 'casting-pit',
      title: 'A filled pit behind the temple',
      text:
        'About ten metres southwest of the temple, excavators found a pit full of sand and broken clay moulds for large bronze statues. Large bronzes were cast close to where they would stand, because moving them was risky. ' +
        'The mould fragments show drapery in late 5th-century style. The pit may have been used for the temple’s own statues.',
      evidence: 'A',
      evidenceNote: 'The pit and moulds were excavated; the link to the temple statues is likely but not proved, and the fresh fill shown here is an assumption.',
      sources: ['agora14', 'pb20'],
      hidden: true,
    },
    {
      id: 'old-bouleuterion',
      title: 'The Council House',
      text:
        'The Council met here: 500 citizens, fifty from each of ten tribes, chosen by lot for one year. They prepared business for the Assembly and oversaw officials. In the days after the herms were attacked, ' +
        'informers gave evidence to them, and Andokides recalls people fleeing the Agora in fear of arrest whenever the Council was called.',
      evidence: 'B',
      evidenceNote: 'Foundations of the square building and its supports survive; the wooden benches and upper walls are restored from similar buildings.',
      sources: ['agora14', 'shear1993', 'andokides1'],
    },
    {
      id: 'new-bouleuterion',
      title: 'Cutting back the hill',
      text:
        'Workers are levelling the rock behind the Council House for a second, larger meeting hall. Its builders left a small heap of rubbish in a foundation trench: a pot of red chalk for marking stone, ' +
        'ashes of fires, water jars and dishes from their meals.',
      evidence: 'C',
      evidenceNote: 'The later hall and the workmen’s rubbish are known and date to the last quarter of the 5th century BCE; that work had begun by 415 is a guess.',
      sources: ['agora14'],
    },
    {
      id: 'tholos',
      title: 'The Tholos',
      text:
        'This round hall was the headquarters of the fifty councillors on duty, who ate here at public cost. Some slept here so that someone was always in charge, and Andokides says that during the herms affair the duty councillors ' +
        'spent the night here. Official weights and measures were kept in the building. The cone roof had diamond-shaped tiles.',
      evidence: 'A',
      evidenceNote: 'The wall base, six column positions, floor and many roof tiles were excavated; seating and wall height are reconstructed.',
      sources: ['agora14', 'tholos-suppl', 'andokides1'],
    },
    {
      id: 'great-drain',
      title: 'The Great Drain',
      text:
        'One cover slab has been lifted for cleaning. Below is a channel about one metre wide and one metre deep, with walls of carefully fitted many-sided stones. Built early in the 5th century BCE, it carries storm water and waste from the ' +
        'public buildings north to the Eridanos stream. In 1931, after a storm flooded the excavation, the water found the ancient drain and ran away through it.',
      evidence: 'A',
      evidenceNote: 'Long stretches of the drain are preserved and still work; the open slab and the cleaning are staged.',
      sources: ['agora14'],
      hidden: true,
    },
    {
      id: 'boundary-stone',
      title: '“I am the boundary of the Agora”',
      text:
        'This marble post speaks in the first person. The Agora was partly sacred ground, and some people were barred from entering, among them those who had avoided military service or mistreated their parents. ' +
        'The letters date from around 500 BCE. The stone was found standing where it was set, against the wall of a shoemaker’s house.',
      evidence: 'A',
      evidenceNote: 'The inscribed stone was found upright in its original position; only its surroundings at eye level are restored.',
      sources: ['agora14', 'agora3'],
    },
    {
      id: 'simon-shop',
      title: 'Simon the shoemaker',
      text:
        'The floors of this house were strewn with iron hobnails and bone rings, probably eyelets for laces. A broken cup found just outside has the name Simon scratched on its foot. A later writer, Diogenes Laertius, says that Socrates ' +
        'visited a shoemaker named Simon, who wrote down their talks. The name, trade, place and date all fit.',
      evidence: 'B',
      evidenceNote: 'The house, nails, eyelets and cup were excavated; that this is the Simon who knew Socrates is probable, and the layout beyond the court is filled in.',
      sources: ['agora14', 'agora3', 'pb12'],
    },
    {
      id: 'marble-yard',
      title: 'A sculptors’ workshop',
      text:
        'Sculptors lived and worked in this house for about 150 years. Every floor was strewn with marble chips and dust. Excavators found unfinished pieces, lead and bone tools, and a bone stylus on which the owner had scratched that Mikion made it. ' +
        'Plutarch mentions a street of herm carvers in this part of the city.',
      evidence: 'B',
      evidenceNote: 'The house and its debris are excavated, though only part of the plan survives; the herm repair work shown in the yard is an interpretation.',
      sources: ['shear1969', 'pb27', 'agora14'],
    },
    {
      id: 'house-c',
      title: 'A house around a court',
      text:
        'A narrow passage leads from the street to a court with a well, so passers-by cannot see in. The large north room may be the andron, where men dined with guests. In a small south room, excavators found twenty clay loom weights and a spindle whorl. ' +
        'Women of the household, free and enslaved, made most of the family’s cloth.',
      evidence: 'C',
      evidenceNote: 'The plan and loom weights are excavated; the use of the large room, the furniture and the wall colours are interpretation, and the house has been moved.',
      sources: ['young1951', 'agora14', 'pb12'],
    },
    {
      id: 'south-stoa',
      title: 'Dining rooms in the South Stoa',
      text:
        'Behind this long colonnade are fifteen square rooms. Their doors are set off-centre so that seven dining couches fit around the walls. Boards of officials probably worked and ate here. The stoa was built around 430–420 BCE, in wartime, ' +
        'and cheaply: the upper walls are mudbrick and the floors are clay.',
      evidence: 'A',
      evidenceNote: 'The plan, a couch border and the materials are excavated; the officials, the furniture and a possible upper floor are less certain.',
      sources: ['agora14', 'thompson1968'],
    },
    {
      id: 'eponymous-heroes',
      title: 'The notice board of the tribes',
      text:
        'Ten bronze heroes stand on this base, one for each tribe of citizens. Draft laws, lists for military service and lawsuits were posted below them on whitened boards. In a comedy of 421 BCE, Aristophanes describes a man who finds his name on the list ' +
        'without warning. The well-known monument further north was built in the next century.',
      evidence: 'C',
      evidenceNote: 'A base of the right date and shape was found here, and its identification is likely but not certain; the statues themselves are generic.',
      sources: ['shear1970', 'agora14'],
    },
    {
      id: 'acropolis-view',
      title: 'The Acropolis, unfinished',
      text:
        'The Parthenon was completed in 432 BCE. The gateway beside it, the Propylaia, was left incomplete when war began, with lifting knobs still on its walls. Farther left is the Erechtheion. A survey carved in 409/8 BCE records its columns unfluted, ' +
        'walls unsmoothed and roof timbers not yet in place.',
      evidence: 'B',
      evidenceNote: 'The monuments survive and the survey text is preserved; the state of the Erechtheion six years earlier, in 415, is estimated from it.',
      sources: ['aio-erechtheion', 'polychromy2022'],
    },
  ],
  sources: {
    agora14: {
      citation: 'H. A. Thompson and R. E. Wycherley, The Agora of Athens: The History, Shape and Uses of an Ancient City Center (The Athenian Agora XIV), Princeton 1972.',
      url: 'https://www.ascsa.edu.gr/uploads/media/oa_ebooks/oa_agora/Agora_XIV.pdf',
    },
    agora3: {
      citation: 'R. E. Wycherley, Literary and Epigraphical Testimonia (The Athenian Agora III), Princeton 1957.',
      url: 'https://www.ascsa.edu.gr/uploads/media/oa_ebooks/oa_agora/Agora_III.pdf',
    },
    shear1969: {
      citation: 'T. L. Shear Jr., “The Athenian Agora: Excavations of 1968”, Hesperia 38 (1969), pp. 382–417.',
      url: 'https://www.ascsa.edu.gr/uploads/media/hesperia/147673.pdf',
    },
    shear1970: {
      citation: 'T. L. Shear Jr., “The Monument of the Eponymous Heroes in the Athenian Agora”, Hesperia 39 (1970), pp. 145–222.',
      url: 'https://www.ascsa.edu.gr/uploads/media/hesperia/147592.pdf',
    },
    shear1971: {
      citation: 'T. L. Shear Jr., “The Athenian Agora: Excavations of 1970”, Hesperia 40 (1971), pp. 241–279.',
      url: 'https://www.ascsa.edu.gr/uploads/media/hesperia/147527.pdf',
    },
    shear1973: {
      citation: 'T. L. Shear Jr., “The Athenian Agora: Excavations of 1971”, Hesperia 42 (1973), pp. 121–179.',
      url: 'https://www.ascsa.edu.gr/uploads/media/hesperia/147544.pdf',
    },
    shear1975: {
      citation: 'T. L. Shear Jr., “The Athenian Agora: Excavations of 1973–1974”, Hesperia 44 (1975), pp. 331–374.',
      url: 'https://www.ascsa.edu.gr/uploads/media/hesperia/147506.pdf',
    },
    shear1984: {
      citation: 'T. L. Shear Jr., “The Athenian Agora: Excavations of 1980–1982”, Hesperia 53 (1984), pp. 1–57.',
      url: 'https://www.ascsa.edu.gr/uploads/media/hesperia/147938.pdf',
    },
    shear1993: {
      citation: 'T. L. Shear Jr., “The Persian Destruction of Athens: Evidence from Agora Deposits”, Hesperia 62 (1993), pp. 383–482.',
      url: 'https://www.ascsa.edu.gr/uploads/media/hesperia/148190.pdf',
    },
    thompson1968: {
      citation: 'H. A. Thompson, “Activity in the Athenian Agora: 1966–1967”, Hesperia 37 (1968), pp. 36–72.',
      url: 'https://www.ascsa.edu.gr/uploads/media/hesperia/147537.pdf',
    },
    'tholos-suppl': {
      citation: 'H. A. Thompson, The Tholos of Athens and Its Predecessors (Hesperia Supplement IV), 1940.',
      url: 'https://www.ascsa.edu.gr/uploads/media/oa_ebooks/oa_hesperia_supplements/HS4.pdf',
    },
    young1951: {
      citation: 'R. S. Young, “An Industrial District of Ancient Athens”, Hesperia 20 (1951), pp. 135–288.',
      url: 'https://www.ascsa.edu.gr/uploads/media/hesperia/146745.pdf',
    },
    camp2007: {
      citation: 'J. McK. Camp II, “Excavations in the Athenian Agora: 2002–2007”, Hesperia 76 (2007), pp. 627–663.',
      url: 'https://www.ascsa.edu.gr/uploads/media/hesperia/25068038.pdf',
    },
    pb8: { citation: 'D. B. Thompson and R. E. Griswold, Garden Lore of Ancient Athens (Agora Picture Book 8), Princeton 1963.' },
    pb12: { citation: 'D. B. Thompson, An Ancient Shopping Center: The Athenian Agora (Agora Picture Book 12), revised 1993.' },
    pb20: { citation: 'C. C. Mattusch, Bronzeworkers in the Athenian Agora (Agora Picture Book 20), 1982.' },
    pb27: { citation: 'C. Lawton, Marbleworkers in the Athenian Agora (Agora Picture Book 27), 2006.' },
    polychromy2022: {
      citation: 'E. Aggelakopoulou, S. Sotiropoulou and G. Karagiannis, “Architectural Polychromy on the Athenian Acropolis: An In Situ Non-Invasive Analytical Investigation of the Colour Remains”, Heritage 5 (2022), pp. 756–787.',
      url: 'https://www.mdpi.com/2571-9408/5/2/42',
    },
    'aio-erechtheion': {
      citation: 'Attic Inscriptions Online, OR 181A: Erechtheion building accounts, 409/8 BC (IG I³ 474), translation and notes.',
      url: 'https://atticinscriptions.com/inscription/OR/181a',
    },
    topostext: {
      citation: 'ToposText, “Perischoinisma (Athens Agora)”, summarising J. Camp, Hesperia 84.3 (2015).',
      url: 'https://topostext.org/place/380237XPes',
    },
    andokides1: {
      citation: 'Andokides, On the Mysteries 36–45 and 62, transl. K. J. Maidment, Perseus Digital Library.',
      url: 'http://www.perseus.tufts.edu/hopper/text?doc=Andoc.+1+36&fromdoc=Perseus%3Atext%3A1999.01.0018',
    },
    thucydides6: {
      citation: 'Thucydides, History of the Peloponnesian War 6.27–28, Perseus Digital Library.',
      url: 'http://www.perseus.tufts.edu/hopper/text?doc=Thuc.+6.27',
    },
    'plutarch-nikias': {
      citation: 'Plutarch, Life of Nikias 13.2, transl. B. Perrin, Perseus Digital Library.',
      url: 'http://www.perseus.tufts.edu/hopper/text?doc=Plut.+Nic.+13.2',
    },
    'plato-euthyphro': {
      citation: 'Plato, Euthyphro 2a, Perseus Digital Library.',
      url: 'http://www.perseus.tufts.edu/hopper/text?doc=Plat.+Euthyph.+2a',
    },
  },
};
