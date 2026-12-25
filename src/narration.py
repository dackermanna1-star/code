"""Narration script. (id, spoken text, pause after in seconds, optional TTS respelling)"""

TITLE, FILE = "3000 BC", "3000BC"
SCENES = ("sc1_open", "sc2_world", "sc3_hour", "sc4_day", "sc5_week", "sc6_people", "sc7_end")
LINES = [
    # ---------------------------------------------------------------- cold open
    ("c1", "Right now, you're surrounded by about five thousand years of other people's work.", 0.6),
    ("c2", "The glass in the window. The word, window. The water that comes out of the wall whenever you ask it to.", 0.8),
    ("c3", "You didn't make any of it. And if it all disappeared tomorrow, you probably couldn't make it again.", 0.8),
    ("c4", "So let's take it away. And see how long you'd last.", 1.6),
    # ------------------------------------------------------------------ rewind
    ("r1", "Go back a hundred years, and there are no antibiotics.", 0.6),
    ("r2", "At five hundred, nobody has ever seen a germ.", 0.6),
    ("r3", "At two thousand, there is no paper outside of China.", 0.6),
    ("r4", "At three thousand, there's no such thing as a coin.", 0.6),
    ("r5", "At four thousand, as far as we can tell, there are no chickens.", 1.1),
    ("r6", "And at five thousand years... we stop.", 2.2),
    ("r7", "You're standing in a field. You're alone. And there is no way back.", 9.5),   # title card
    # --------------------------------------------------------------- geography
    ("g1", "Before we start, there's a small problem of geography.", 0.5),
    ("g2", "If you were dropped at a random point on this planet, there's a seventy-one percent chance that the story is already over.", 1.2),
    ("g3", "Of the land that's left, much of it is ice, or desert, or mountain. And nearly all of it is empty.", 0.7),
    ("g4", "Estimates vary, but a common one puts the entire human population at around fourteen million. That's fewer people than live in Istanbul today, spread across the whole world.", 0.9),
    ("g5", "So let's be generous. Let's give you solid ground. A mild climate. A river.", 0.8),
    ("g6", "This is the valley of the Danube, just north of the Alps, in what will someday be southern Germany. It's a clear morning in late May. And as far as the year three thousand BC is concerned, this is a very good deal.", 1.4),
    # ------------------------------------------------------------------- world
    ("w1", "It helps to know what else is out there.", 0.6),
    ("w2", "In southern Iraq, there's a city called Uruk. Forty thousand people, maybe more. Quite possibly the largest city on Earth.", 0.5),
    ("w3", "Its accountants have recently started pressing marks into wet clay, to keep track of barley and beer. This is writing. It's a few centuries old, and so far... it's mostly receipts.", 0.9),
    ("w4", "In Egypt, the first kings have just united the Nile. The Great Pyramid won't exist for another four hundred years.", 0.8),
    ("w5", "In the south of England, people are digging a large circular ditch with the antlers of deer. The stones come later.", 0.8),
    ("w6", "And on an island off the coast of Siberia... there are still mammoths.", 1.6),
    ("w7", "But you're not in any of those places. You're here.", 6.5),                       # chapter: hour
    # -------------------------------------------------------------- first hour
    ("h1", "The first thing you'd notice is the quiet.", 1.8),
    ("h2", "No engines. No hum from the walls. You've spent your whole life inside a sound that you stopped hearing years ago... and it just stopped.", 1.2),
    ("h3", "The second thing is the forest. It starts at the edge of the meadow, and for all practical purposes, it doesn't end.", 1.0),
    ("h4", "And then, out of habit, you'd reach for your phone.", 0.6),
    ("h5", "It still works. But there are no towers, and no satellites. You're holding the most advanced object on the planet, and all it can do is tell you the time. Which is wrong.", 0.6),
    ("h6", "By tomorrow night, it'll be a very smooth rock.", 1.4),
    ("h7", "What most people would do next is start walking.", 0.5),
    ("h8", "In 2009, researchers took volunteers into a forest in Germany, and asked them to walk in a straight line for several hours. When the sun was out, they could. When it was cloudy, they walked in circles, and crossed their own paths without noticing.", 0.9),
    ("h9", "So don't walk. Not yet. Sit down, and work out what's going to kill you... and in what order.", 1.2),
    ("h10", "There's an old rule of thumb for this. Three minutes without air. Three hours without shelter, in bad conditions. Three days without water. Three weeks without food.", 0.7),
    ("h11", "It isn't exactly science. But it gets the order right. And the order surprises people, because hunger, the thing you'd worry about first, comes last.", 0.7),
    ("h12", "What comes first is the night.", 1.2),
    ("h13", "Even in May, it can drop to five degrees. And you're dressed for a room.", 0.7),
    ("h14", "Your body wants to be at thirty-seven. At thirty-five, you have hypothermia. And somewhere around thirty-two, the shivering stops... which feels like relief, and isn't.", 1.1),
    ("h15", "So your first hour in the ancient world isn't spent hunting, or exploring, or making fire. It's spent collecting leaves. A pile as deep as your arm is long, with you inside it.", 0.6),
    ("h16", "It's not dignified. But it works.", 6.5),                                         # chapter: day
    # --------------------------------------------------------------- first day
    ("d1", "By the afternoon, you're thirsty.", 0.7),
    ("d2", "And the river is right there. It's cold, and it's clear. There has never been a factory upstream, because there has never been a factory.", 0.7),
    ("d3", "But there are deer upstream. There are beavers. There are cattle, and there are people. And some of what they leave in the water can make you seriously ill, with as few as ten organisms.", 1.0),
    ("d4", "Ten.", 1.8),
    ("d5", "So you have a choice. Drink, and maybe get sick in a few days. Or don't drink, and be dead in about three.", 1.0),
    ("d6", "Everybody drinks.", 1.8),
    ("d7", "Boiling it would help. But for that you need a pot, which you don't have. And you need a fire.", 0.8),
    ("d8", "Now, you know how fire works. You could probably explain it. Fuel, oxygen, heat. The trouble is that explaining it doesn't make it any warmer.", 0.9),
    ("d9", "To start a fire by rubbing wood together, you have to grind out a small pile of dust, and get it to around four hundred degrees, before your arms give out. Someone who grew up doing this needs a minute or two. You have damp wood, two blisters, and a vague memory of a video.", 1.4),
    ("d10", "There's a man who could have helped you.", 0.7),
    ("d11", "We call him Ötzi. He lived in the mountains just south of here, roughly two centuries before you arrived. And because he was frozen into the ice, we know almost exactly what he was carrying.", 0.6),
    ("d12", "He had a pouch, with a fungus that catches a spark. And he had a small box made of birch bark, with embers inside, wrapped in fresh maple leaves. So that he'd never have to start a fire from nothing.", 1.0),
    ("d13", "He wasn't smarter than you. The only real difference... is that somebody taught him.", 2.6),
    ("n1", "Then the sun goes down. And for the first time in your life, you see what the night actually looks like.", 2.4),
    ("n2", "No city has ever dimmed this sky. The Milky Way is bright enough to cast a shadow.", 1.5),
    ("n3", "At first, it's a comfort. The constellations are all there. Five thousand years is nothing to a star. So you find the Big Dipper. You follow it to the North Star. And you wait.", 2.0),
    ("n4", "And it moves.", 2.0),
    ("n5", "The Earth wobbles, very slowly, like a spinning top. One turn takes twenty-six thousand years. And in three thousand BC, it's pointing at a different star. A faint one, called Thuban, in the constellation of the dragon.", 1.2),
    ("n6", "You've already lost your home, your century, and everyone you've ever met. And now... you've lost north.", 8.0),  # chapter: week
    # -------------------------------------------------------------- first week
    ("k1", "On the third day, the river catches up with you.", 0.7),
    ("k2", "It starts with a cramp. By the evening, you're losing water faster than you can drink it. And the only water you can replace it with... is the water that did this.", 1.2),
    ("k3", "There's nothing dramatic about it. But for most of human history, it was one of the most common ways to die.", 0.9),
    ("k4", "You haven't eaten, either. You're surrounded by food, and you can't see it. And late May turns out to be a terrible time to be hungry. Most of the berries, and all of the nuts, are still months away.", 0.7),
    ("k5", "Your body can live off its own fat for weeks. But it gets slow. You get cold, and clumsy, and you start making bad decisions.", 0.8),
    ("k6", "Which is unfortunate. Because on the fifth day... you see smoke.", 2.4),
    ("s1", "It's a thin grey line above the trees, a few kilometres down the valley.", 0.6),
    ("s2", "That means people. The only thing out here that can save your life. And also, the most dangerous thing in the valley.", 1.0),
    ("s3", "Remember the man in the ice? He didn't freeze to death. Ten years after he was found, an X-ray showed an arrowhead, buried in his shoulder. He'd been shot from behind, and he bled to death on the mountain.", 0.9),
    ("s4", "And he was from around here.", 1.8),
    ("v1", "The dogs notice you first. Then the children. And then, everybody.", 1.1),
    ("v2", "Try to see what they see. You're probably taller than any of them. Your hands are soft. You have all of your teeth. And you're wearing a colour that doesn't exist yet.", 1.0),
    ("v3", "And you can't explain yourself. There's no English here. There's no Latin, and no Greek. The language that will one day become English is being spoken by herders, on the grasslands north of the Black Sea. Their word for water was something like... wódr. Five thousand years later, you can almost understand it.", 0.9),
    ("v4", "But that's more than a thousand kilometres away. The language these people speak is gone. As far as anyone knows, not one sentence of it survives.", 0.9),
    ("v5", "So you do the only thing that works in every language. You show them your empty hands... and you sit down.", 2.4),
    ("o1", "Let's say they let you stay. What do you have to offer?", 0.8),
    ("o2", "On paper, you're the most educated person on the planet. You know that the Earth goes around the sun. You know about atoms, and electricity, and two entire continents on the other side of the ocean.", 0.7),
    ("o3", "But you can't build any of it. You know what a phone does. You don't know how to make the glass. Or the wire. Or the furnace that makes the wire. Nobody does. Not on their own.", 1.1),
    ("o4", "It turns out that you don't carry five thousand years of progress around in your head. You were just standing on it.", 2.2),
    ("o5", "There is one exception. One thing you know that would be worth more to them than any machine.", 0.7),
    ("o6", "Boil the water. Wash your hands.", 1.0),
    ("o7", "It'll be another four thousand eight hundred years before anybody can prove why that works. And you don't even have a word for it.", 1.6),
    ("x1", "But you've brought something else with you.", 0.8),
    ("x2", "You come from a world of eight billion people, and five thousand years of epidemics. Your body has seen things that theirs have not. Measles, as far as we can tell, doesn't exist yet. And the cold you had last week might be completely new.", 1.0),
    ("x3", "There's a version of this story where you're not the one who dies.", 4.0),
    ("l1", "But let's say you're lucky.", 1.0),
    ("l2", "The cold didn't take you. The water didn't take you. Nobody coughed, and nobody reached for an axe. And on the seventh day, you're sitting by a fire that somebody else made, and a woman hands you a bowl.", 1.0),
    ("l3", "It's boiled wheat. It's a little burnt. And it's the best thing you've ever eaten.", 2.6),
    # ---------------------------------------------------------------- ancestors
    ("a1", "There's something strange about the woman holding that bowl.", 1.0),
    ("a2", "You have two parents. Four grandparents. Eight great-grandparents. Every generation doubles it. And if you keep going, you very quickly need more ancestors than there have ever been people.", 0.8),
    ("a3", "The only way that works is if the lines cross. The same people, showing up in your family tree again and again. And in everybody else's.", 1.0),
    ("a4", "In 2004, three researchers modelled this for the entire world. They found that if you go back a few thousand years, there's a point where everyone alive falls into one of two groups. Either their line died out. Or, they're an ancestor of every single person living today.", 1.0),
    ("a5", "Their estimates range from about five thousand BC, to about two thousand BC. The simplest version of the model lands on three thousand.", 1.4),
    ("a6", "So the woman with the bowl isn't really a stranger. There's a good chance that she's your grandmother. Two hundred generations back.", 1.5),
    ("a7", "Which is an excellent reason... not to cough.", 3.6),
    # ------------------------------------------------------------------- ending
    ("e1", "So how long would you last?", 1.1),
    ("e2", "Alone? A few days. A week, if you're lucky.", 1.3),
    ("e3", "But nobody in three thousand BC was alone. The man in the ice carried embers because someone had shown him how. The woman by the fire learned it from her mother. It was never one person against the wild. It was always somebody, handing something, to somebody else.", 1.3),
    ("e4", "And that's been going on, without a single break, for five thousand years.", 3.0),
    ("e5", "The glass in the window. The word for it. The water that comes out of the wall.", 1.4),
    ("e6", "All the way... to you.", 21.0),
]

# Respellings used only for speech synthesis.
# lines that are spoken in one go, so the intonation carries from one to the next
PASSAGES = [p.split() for p in ("c1 c2 c3 c4|r1 r2 r3 r4 r5 r6 r7|g1 g2 g3 g4|g5 g6|w1 w2 w3|w4 w5 w6 w7|h1 h2 h3|h4 h5 h6|h7 h8|h9 h10 h11 h12|h13 h14 h15 h16|"
    "d1 d2 d3 d4|d5 d6 d7 d8|d9|d10 d11 d12 d13|n1 n2 n3 n4|n5 n6|k1 k2 k3|k4 k5 k6|s1 s2 s3 s4|v1 v2|v3 v4 v5|o1 o2|o3 o4|o5 o6 o7|x1 x2 x3|l1 l2 l3|a1 a2 a3|a4 a5|a6 a7|e1 e2|e3 e4|e5 e6").split("|")]
assert [i for p in PASSAGES for i in p] == [l[0] for l in LINES]

SAY = {
    "Ötzi": "Ertzi",
    "Uruk": "Oorook",
    "Thuban": "Thooban",
    "wódr": "woh-dur",
    "BC": "B.C.",
}

# lines that need written pauses to be spoken slowly enough
SLOW = {'n4':'And... it moves.','s4':'And he was... from around here.','e1':'So... how long would you last?','l1':"But... let's say you're lucky.",'w1':'It helps to know... what else is out there.','d10':"There's a man... who could have helped you."}

def say(text):
    for k, v in SAY.items():
        text = text.replace(k, v)
    return text

if __name__ == "__main__":
    n = sum(len(l[1].split()) for l in LINES)
    print(len(LINES), "lines", n, "words", "pauses", round(sum(l[2] for l in LINES), 1), "s; est", round(n / 160 + sum(l[2] for l in LINES) / 60, 1), "min")
