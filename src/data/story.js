// Notes, objectives and radio lines.
export const NOTES = {
  start: {
    t: 'Taped to the counter',
    b: `You came in half frozen, so I will say it once more.\n\nThe Galleria's generator still turns. It wants three fuses, the big cartridge kind, and people have been hoarding those since the first week. Light the building and the set in Security will reach Ashford. Ashford still sends trucks.\n\nThe lights and the music will bring everything in this place to its feet. So get your fuses first, and get back behind my shutter before dark.\n\nI trade in relief chits. I do not trade in promises.\n\n— Marsh`,
  },
  neqa: {
    t: 'NEQA relief station, Harrow Creek',
    b: `DAY 9. Intake is closed. Do not form a line.\n\nPersons showing fever, tremor or a grey tongue must go UPSTAIRS to triage in the food court. Families will be kept together where possible.\n\nWater: 2 L per adult. Chits are not transferable.\n\nSomeone has written underneath in marker: they were not kept together`,
  },
  santa: {
    t: "Clipboard at Santa's workshop",
    b: `Photo with Santa, Dec 14\n\n10:10  Alvarez x3\n10:20  Theo C. (8), wants "a radio that gets far away"\n10:30  Whitlock twins\n10:40  Santa coughing. Break.\n10:55  Santa still on break.\n11:05  LOCK THE GATE LOCK THE GATE`,
  },
  fitting: {
    t: 'Written on a price tag',
    b: `They stand with the mannequins. They do it on purpose or they do it because standing is all that is left of them, I do not care which.\n\nIf you count nine in the window, count again.`,
  },
  pharm: {
    t: 'Pharmacy log, final page',
    b: `Gave the last of the amoxicillin to a woman with a boy in a red coat. He was not the one who was sick.\n\nShe kept her sleeve pulled down the whole time. I saw it anyway. I gave her the pills anyway.`,
  },
  barista: {
    t: 'Daybreak shift note',
    b: `Milk frother is OFF LIMITS. It screams, they scream back.\n\nBottle bank is by the back door. Throw one down the atrium and the whole ground floor goes to look. Bought us twenty minutes on Tuesday.`,
  },
  hart: {
    t: 'Hartwell stock clerk',
    b: `Pallets are blocking the dock on purpose. Go round by the service corridor, it runs behind every shop on the north side.\n\nThe tall one in turnout gear does not sleep and it does not lose interest. We called him Chief. If you hear air hissing, that is his tank. Leave.`,
  },
  ridge: {
    t: 'Ridgeline Outdoors',
    b: `Took: 2 tents, rope, all the good knives.\nLeft: a hatchet on the display, because my shoulder is finished.\n\nHead or knees. Everything else is just making noise.`,
  },
  mom1: {
    t: 'Folded page, neat handwriting',
    b: `Theo,\n\nIf you find this, I am in the washroom at the end and the door is locked from my side. Do NOT knock. Do not talk to me even if I answer.\n\nYou know the bookshop with the paper lanterns. Third case on the back wall, the one that wobbles. Push it like we pushed the couch. There are blankets and beans and the good torch.\n\nDad is coming. He is late because he is always late.\n\nI love you more than the whole building.\n\nMom`,
  },
  maint: {
    t: 'Maintenance whiteboard',
    b: `PANEL A blew again. Spare 200 A fuses went to:\n - Voltage (display wall)\n - coffee place, for the freezer\n - loading dock\n - Ridgeline workbench\n - triage, for the lights\n - arcade back room\nNobody has brought one back. I hate everyone.`,
  },
  dock: {
    t: 'Driver, NEQA 14',
    b: `Two trucks went out. We were the second.\n\nIf Ashford raises you on the set, tell them the front doors, not the dock. The dock ramp is a grave.`,
  },
  gen: {
    t: 'Grease pencil on the panel door',
    b: `THREE FUSES. BREAKER UP. PULL HARD.\n\nIt will be LOUD and the muzak comes on with it. I could not find the switch for the muzak. God forgive me.`,
  },
  theo1: {
    t: 'Crayon on the back of a menu',
    b: `day 2\n\nI can hear the big one walk. it goes hiss step hiss step. I counted. if I go when it hisses it does not hear my shoes.\n\nmom said wait so I am waiting`,
  },
  triage: {
    t: 'Triage lead',
    b: `We ran out of cots, then of names. The tags just say the colour of their coats.\n\nRed coat, boy, 8: no fever. NO FEVER. Bitten sleeve was his mother's, not his. Whoever takes over: that child is clean, put him on the first truck you see.`,
  },
  secu: {
    t: 'Night supervisor',
    b: `The set needs mains power and patience. Channel 6. Ashford listens on the hour.\n\nWhen the power is on, the front shutters will answer to the desk here. Do not raise them until you see headlights.`,
  },
  theo2: {
    t: 'Arcade ticket, both sides',
    b: `day 3\n\nthe toy reindeer sings if you squeeze it. I threw it down the stairs and they ALL went. I got the rabbit back.\n\nit is boring being brave`,
  },
  book: { t: 'Bookmark', b: `Whoever is living in here: I have heard you sneeze. I have not told anyone. I leave a tin by the lanterns on Fridays.\n\n— M.` },
  theo3: {
    t: 'Four days of tally marks',
    b: `dad\n\nI waited 4 days like mom said. a lady in a orange vest came and she had a real radio. she says there is a truck and a place called Ashford and it has a dog.\n\nI left you the rabbit so you know it was really me.\n\ncome fast ok\n\nTheo`,
  },
};
export const OBJ = {
  fuses: { t: 'Find three fuses for the main panel', s: g => `${Math.min(3, g.flags.fuses || 0)} of 3` },
  power: { t: 'Fit the fuses in the generator room', s: () => 'North service corridor, ground floor' },
  radio: { t: 'Reach the radio in Mall Security', s: g => (g.inv.has('key_sec') ? 'Upper level, east side' : 'The night supervisor will have had the card') },
  hold: { t: 'Survive until the truck comes', s: g => g.director?.truckText() || '' },
  exit: { t: 'Get to the main entrance', s: () => 'Ground floor, south doors' },
  endless: { t: 'Hold out as long as you can', s: g => `Night ${g.director.day}` },
};
export const RADIO = [
  '…ashford relay, say again your…',
  'Harrow Creek? We wrote Harrow Creek off.',
  'We have a boy here. Red coat. Will not stop talking about his dad being late.',
  'Truck leaves now. Front doors, not the dock. Hold until you see lights.',
];
export const TRADER = [
  'Shutter stays down after dark. Yours or mine, I do not mind which side you are on.',
  'You have the look of someone about to say "just one more shop".',
  'Boy in a red coat. I left tins out for him. He left me drawings.',
  'If you hear hissing, put something heavy between you and it.',
];
