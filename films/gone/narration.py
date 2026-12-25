"""Narration script. (id, spoken text, pause after in seconds)"""
TITLE, FILE = "EVERYONE’S GONE", "EveryonesGone"
SCENES = ("g1_open", "g2_hour", "g3_dark", "g4_week", "g5_year", "g6_alone", "g7_end")
LINES = [
    # ---------------------------------------------------------------- cold open
    ("c1", "There's a sound you've never noticed, because it has never stopped.", 1.0),
    ("c2", "Engines. Elevators. Footsteps in the apartment upstairs. Eight billion people, moving around on the same planet.", 0.9),
    ("c3", "In the spring of 2020, when much of the world stayed at home, seismologists watched it fade. The ground itself got quieter. In some places, by half.", 1.0),
    ("c4", "That was us, holding still.", 1.4),
    ("c5", "Now imagine it going to zero.", 3.0),
    ("c6", "No war. No virus. No explanation. One ordinary morning, everyone's gone.", 1.6),
    ("c7", "Except you.", 9.5),                                                             # title card
    # ------------------------------------------------------------------- rules
    ("r1", "This isn't a story about monsters. There aren't any.", 0.6),
    ("r2", "No bodies. No ruins. Nobody hiding in the dark. Just the world, exactly as they left it, with the kettle still on.", 1.0),
    ("r3", "I can't tell you why it happened. I can only tell you what would happen next.", 5.5),   # chapter: hour
    # -------------------------------------------------------------- first hour
    ("h1", "At six thirty, the alarm clocks go off.", 0.8),
    ("h2", "Millions of them, in empty bedrooms. They ring for a while, and they stop. And an hour later, one time zone to the west... it happens again.", 1.3),
    ("h3", "Every car that was moving keeps moving, for a few seconds.", 1.0),
    ("h4", "Trains do better. Many of them are built to notice when a driver lets go of the controls. And they brake, on their own.", 1.0),
    ("h5", "And then, there's the sky.", 1.0),
    ("h6", "On a normal day, there are more than ten thousand aircraft in the air at once. Most of them are flying themselves. And they'll keep flying, straight and level, for as long as there's fuel.", 1.0),
    ("h7", "We know this, because it has happened. In 2005, an airliner on its way to Athens lost its cabin pressure, and almost everyone on board passed out. The autopilot carried on without them. It flew to Athens. And then it circled, for more than an hour... waiting for instructions.", 1.6),
    ("h8", "By this time tomorrow, the sky would be empty. For the first time in about a century.", 1.8),
    ("y1", "You don't know any of this yet. You're standing in your kitchen, wondering why nobody's answering.", 0.8),
    ("y2", "Because of course, you call. Your mother. Your friends. The one number you know by heart. And it rings. The phone network doesn't need people to ring. It only needs people to answer.", 1.6),
    ("y3", "So you go outside, and you shout. And the strangest part is how far it carries.", 6.0),   # chapter: night
    # ------------------------------------------------------------- first night
    ("p1", "If you remember one thing from this film, let it be this. Don't take the elevator.", 1.0),
    ("p2", "Because the power's about to go out. And nobody's coming to open the doors.", 1.4),
    ("p3", "A power grid looks like a machine. But really, it's a balancing act. What goes in has to match what comes out, every second of every day. Right now, there are people in quiet rooms, doing exactly that.", 0.9),
    ("p4", "Without them, power stations start to trip, one after another. The nuclear plants notice that the grid is failing, and shut themselves down, exactly as designed.", 0.8),
    ("p5", "Nobody has ever tested this. But for most of the world, the best guess is somewhere between a few hours, and a day.", 1.0),
    ("p6", "And then, it goes dark. Not all at once. In pieces.", 4.5),
    ("p7", "A few lights stay on. Some dams can run by themselves for months. So somewhere, there might be a town with every streetlight burning, and nobody there to see it.", 1.6),
    ("p8", "But where you are, it's dark. And above the city, for the first time in a hundred years... there are stars.", 2.6),
    ("p9", "In 1994, an earthquake cut the power to Los Angeles, before dawn. The story goes that people called the emergency line, worried about a strange, silver cloud in the sky.", 0.9),
    ("p10", "It was the Milky Way.", 6.5),                                                    # chapter: week
    # -------------------------------------------------------------- first week
    ("w1", "So. Let's be practical.", 0.7),
    ("w2", "The water goes first. Taps run on pressure, and pressure runs on pumps. Within a day or two, they cough... and stop.", 0.9),
    ("w3", "But most homes have a tank of clean water that everybody forgets about. It's the water heater.", 0.9),
    ("w4", "Food is the easy part. A scientist once worked it out. The tins and the dry food in one average supermarket could keep one person alive for about fifty-five years.", 0.9),
    ("w5", "And there are a lot of supermarkets.", 1.0),
    ("w6", "Just don't open the fridges.", 1.6),
    ("w7", "Under New York, hundreds of pumps move about thirteen million gallons of water a day. And that's when it isn't raining. Without them, the subway starts to drown. Not in years. In days.", 1.2),
    ("w8", "And then there's the thing that everyone asks about.", 0.8),
    ("w9", "There are more than four hundred nuclear reactors in the world. When the grid fails, they fall back on diesel generators, to keep the fuel cool. At a typical plant, there's enough for about seven days.", 1.2),
    ("w10", "After that, the water starts to boil. Some of them would melt down. Probably not all of them. And nobody can tell you which.", 1.0),
    ("w11", "So if you live near one, leave. You have about a week. And check which way the wind blows.", 2.6),
    ("d1", "There's something else you'd hear, that first week.", 1.2),
    ("d2", "The dogs.", 2.0),
    ("d3", "There are close to a billion of them on Earth. Most have no owner, and they'd manage. But the rest are behind a door, waiting for somebody to come home.", 1.2),
    ("d4", "You can't open every door. You could spend that whole week breaking windows, and it wouldn't be enough.", 1.3),
    ("d5", "But you could open one.", 8.0),                                                   # chapter: year
    # -------------------------------------------------------------- first year
    ("m1", "After a month, there's a routine. Find water. Find food. Walk the dog.", 1.0),
    ("m2", "For a while, you drive. Any car you like. But gasoline goes stale. After about six months, it starts to fail. And within a year or two, the age of the car is over. You take a bicycle.", 1.0),
    ("m3", "Solar panels outlive almost everything. They lose about half a percent a year. So you could have light, and music, for the rest of your life.", 1.6),
    ("m4", "What gets you, in the end, isn't something big. It's something small.", 1.0),
    ("m5", "About one person in thirteen will have appendicitis, at some point in their life. It's one of the most routine operations there is. It takes about an hour.", 1.2),
    ("m6", "And it takes two people.", 2.6),
    ("m7", "A bad tooth. A rusty nail. A wet staircase. Almost nothing on that list is dangerous, as long as there's somebody else in the building.", 2.6),
    # ------------------------------------------------------------------- mind
    ("s1", "And then, there's the quiet.", 1.4),
    ("s2", "In 1704, a sailor named Alexander Selkirk was left behind on an island in the Pacific. He was alone for more than four years. When a ship finally found him, the captain wrote that they could hardly understand him. He'd forgotten so much of his own language, that he spoke his words by halves.", 1.4),
    ("s3", "In 1895, Joshua Slocum was sailing around the world, alone. One night, sick and delirious in a storm, he looked up, and saw a man at the wheel. The man said not to worry. He was the pilot of the Pinta, one of Columbus's ships. And he'd come to help.", 1.4),
    ("s4", "It seems that if you leave a mind alone for long enough... it starts to invent some company.", 3.0),
    # --------------------------------------------------------------- the last
    ("t1", "You might think that this has never really happened. That nobody has ever been the last one.", 1.4),
    ("t2", "Somebody has.", 2.0),
    ("t3", "In the Brazilian Amazon, there was a people whose name we don't know. Most of them were killed by men who wanted the land. By the middle of the nineteen nineties, there was one man left.", 1.1),
    ("t4", "He lived alone in that forest for about twenty-six years. He built more than fifty small houses. And inside them, for reasons that nobody ever learned, he dug a deep, narrow hole.", 1.1),
    ("t5", "People tried to reach him. He made it very clear that he didn't want to be reached. So they left him tools, and seeds. They guarded his forest. And they kept their distance.", 1.2),
    ("t6", "In August of 2022, they found him lying in his hammock. He was covered in the bright feathers of a macaw. As if he'd been waiting.", 1.8),
    ("t7", "We don't know what he was called. We don't know one word of his language. It was the end of a world. And it happened on an ordinary day, while the rest of us were busy.", 7.0),  # chapter: looking
    # ---------------------------------------------------------------- looking
    ("q1", "So here's what would keep you awake. How would you know?", 1.2),
    ("q2", "Say there's one other person out there. Just one, somewhere on Earth, at random.", 0.8),
    ("q3", "On average, the distance between you is ten thousand kilometres. A quarter of the way around the planet.", 1.1),
    ("q4", "You could search a hundred square kilometres every day, and never rest. To cover all of the land, you'd need about four thousand years.", 1.3),
    ("q5", "So you stop searching. And you try to be found.", 1.0),
    ("q6", "In a world with no other lights, you can see a single candle from more than two kilometres away. A bonfire, on a hill, a lot further than that.", 1.1),
    ("q7", "So you light one. Every night. Just in case.", 5.0),
    # ------------------------------------------------------------------- years
    ("f1", "Meanwhile, the world doesn't wait for you.", 0.9),
    ("f2", "The first winter bursts the pipes. The first dry summer brings fires that nobody puts out. In the cracks in the road, there's grass. And then bushes. And then, birch trees.", 1.3),
    ("f3", "We've seen this part, too. People left the land around Chernobyl in 1986. About thirty years later, researchers counted more than seven times as many wolves there, as in the nature reserves nearby.", 1.4),
    ("f4", "After a year or two, the Space Station comes down. You might even see it. One bright line, all the way across the sky.", 2.2),
    ("f5", "The dams go quiet. The last streetlight goes out. And as far as you can tell, the only light left on the planet... is yours.", 4.0),
    # ------------------------------------------------------------------ ending
    ("e1", "You could get old, if you're careful. And lucky.", 1.4),
    ("e2", "About a hundred and seventeen billion people have ever been born. And for all that time, there was always somebody else. Somebody to hear a noise in the night, and say... it's nothing. Go back to sleep.", 1.8),
    ("e3", "And now, all of it comes down to you. Every song. Every recipe. Every joke. The last copy of everything is in your head. And it's full of holes.", 1.8),
    ("e4", "So maybe, you'd do what people have always done, when the house gets too quiet. You'd leave something on. A radio. A recording. Just to have a voice in the room.", 1.8),
    ("e5", "It wouldn't know that you were there.", 1.6),
    ("e6", "It would sound a little like this.", 3.2),
    ("e7", "I should probably tell you. I'm one of those. This voice was made by a machine. Nobody is saying this to you.", 3.0),
    ("e8", "But in a moment, I'll stop. And it's going to be quiet.", 1.6),
    ("e9", "Listen for the noise. The traffic. The footsteps upstairs.", 3.4),
    ("e10", "That's them. They're still here.", 2.6),
    ("e11", "Go and say hello.", 24.0),
]
# lines that are spoken in one go, so the intonation carries from one to the next
PASSAGES = [p.split() for p in ("c1 c2|c3 c4 c5|c6 c7|r1 r2 r3|h1 h2|h3 h4 h5|h6|h7 h8|y1 y2 y3|p1 p2|p3 p4 p5|p6 p7|p8 p9 p10|w1 w2 w3|w4 w5 w6|w7 w8|w9 w10 w11|d1 d2 d3|d4 d5|m1 m2|m3|m4 m5 m6|m7 s1|s2|s3 s4|"
    "t1 t2|t3 t4|t5 t6|t7|q1 q2 q3|q4 q5|q6 q7|f1 f2|f3 f4|f5 e1|e2|e3|e4 e5 e6|e7 e8|e9 e10 e11").split("|")]
assert [i for p in PASSAGES for i in p] == [l[0] for l in LINES]
SAY = {"BC": "B.C."}
def say(text):
    for k, v in SAY.items(): text = text.replace(k, v)
    return text
if __name__ == "__main__":
    n = sum(len(l[1].split()) for l in LINES); print(len(LINES), "lines", len(PASSAGES), "passages", n, "words, pauses", round(sum(l[2] for l in LINES), 1), "s; est", round(n / 150 + sum(l[2] for l in LINES) / 60, 1), "min")
