"""Narration script for a vertical short. (id, spoken text, pause after in seconds). The pauses are only a guess for drawing before the recording exists: he reads the whole script in one go."""
TITLE, FILE = "THE LOUDEST SOUND IN HISTORY", "LoudestSound"
SIZE, LEAD = (1080, 1920), .25
SCENES = ("l1",)
LINES = [
    ("a1", "You hear cannons.", 0.5),
    ("a2", "It's 1883. You're a cop, on a tiny island, in the middle of the ocean.", 0.5),
    ("a3", "So you look for a ship in trouble. There's no ship.", 0.6),
    ("b1", "Because that wasn't cannons. That was a volcano. Three thousand miles away.", 0.6),
    ("b2", "That's like standing in Boston, and hearing something blow up in Ireland.", 0.5),
    ("b3", "The sound took four hours to get to you.", 0.6),
    ("c1", "It was called Krakatoa. And it's the loudest sound in history.", 0.5),
    ("c2", "Forty miles away, sailors had their eardrums blown out.", 0.4),
    ("c2w", "One captain wrote down his last thoughts. They were about his wife. He was pretty sure it was Judgment Day.", 0.6),
    ("c3", "A hundred miles away, it was still louder than standing next to a jet engine.", 0.6),
    ("d1", "And it kept going. The shockwave went around the whole planet. More than three times.", 0.7),
    ("e1", "It's not really a fun story. It made giant waves. More than thirty-six thousand people died.", 0.7),
    ("e2", "And most of the island was just gone.", 0.7),
    ("f1", "Then, forty-four years later, something came up out of the water. Same spot.", 0.5),
    ("f2", "A new volcano. They named it Child of Krakatoa. It still erupts.", 0.7),
    ("g1", "Anyway. Like and follow for more. If you can still hear me.", 1.2),
]
PASSAGES = [[l[0] for l in LINES]]                          # one single read
SAY = {"1883.": "eighteen eighty-three."}
def say(text):
    for k, v in SAY.items(): text = text.replace(k, v)
    return text
SWAP = {"three thousand": "3,000", "thirty-six thousand": "36,000", "a hundred miles": "100 miles", "forty miles": "40 miles", "forty-four years": "44 years"}      # how the captions write spoken numbers
