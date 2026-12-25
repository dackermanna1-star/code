"""Narration script for a vertical short. (id, spoken text, pause after in seconds)"""
TITLE, FILE = "THE LONELIEST PLACE ON EARTH", "LoneliestPlace"
SIZE, LEAD = (1080, 1920), .25
SCENES = ("n1",)
LINES = [
    ("a1", "This is the loneliest place on Earth.", 0.30),
    ("a2", "If you were floating here, the closest people to you could be in space.", 0.45),
    ("b1", "It's called Point Nemo. It's in the middle of the Pacific Ocean.", 0.30),
    ("b2", "Swim any way you want. You won't hit land for more than sixteen hundred miles.", 0.35),
    ("b3", "But the space station flies only about two hundred and fifty miles up.", 0.25),
    ("b4", "So when it passes over your head, the astronauts are closer to you than anybody on land.", 0.45),
    ("c1", "And it gets weirder. Look down.", 0.45),
    ("c2", "Under you is a graveyard. For spaceships.", 0.40),
    ("c3", "When old spacecraft have to come down, this is where they crash them. Because there's nobody here to hit.", 0.30),
    ("c4", "There are hundreds of them down there. In the dark. More than two miles deep.", 0.40),
    ("d1", "And one day, the space station is coming here too.", 0.55),
    ("d2", "So, would you spend one night here, all alone?", 0.30),
    ("d3", "Tell me in the comments. And like and follow for more.", 1.3),
]
PASSAGES = [p.split() for p in "a1 a2|b1 b2|b3 b4|c1 c2|c3 c4|d1 d2 d3".split("|")]
assert [i for p in PASSAGES for i in p] == [l[0] for l in LINES]
def say(text): return text
SAY = {}
SWAP = {"sixteen hundred": "1,600", "two hundred and fifty": "250"}      # how the captions write spoken numbers
