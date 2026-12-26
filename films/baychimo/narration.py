"""Narration script for a vertical short. (id, spoken text, pause after in seconds). The pauses are only a guess for drawing before the recording exists: he reads the whole script in one go."""
TITLE, FILE = "THE GHOST SHIP", "GhostShip"
SIZE, LEAD = (1080, 1920), .25
SCENES = ()
LINES = [
    ("a1", "This ship sailed for thirty-eight years. With nobody on it.", 0.6),
    ("b1", "It's called the Baychimo. A cargo ship. It bought furs in the Arctic.", 0.5),
    ("b2", "Then, in 1931, the ice closed in.", 0.6),
    ("c1", "Planes came and got most of the crew. Fifteen men stayed behind. They built a hut on the ice, to keep an eye on the ship.", 0.5),
    ("c2", "Then a blizzard hit.", 0.8),
    ("c3", "When it cleared, they went outside. No ship.", 0.8),
    ("d1", "They figured it sank.", 0.5),
    ("d2", "It didn't. A few days later, a hunter saw it. Forty-five miles away.", 0.6),
    ("d3", "So they went and got the best furs. And they left it to die. They didn't think it would last the winter.", 0.6),
    ("e1", "It lasted the winter.", 0.7),
    ("e2", "In 1933, an explorer climbed aboard. The ship was rusty. Beat up. And still floating.", 0.5),
    ("e3", "Nobody was steering.", 0.8),
    ("f1", "People kept seeing it. For decades.", 0.6),
    ("f2", "The last time was 1969. It was stuck in the ice again.", 0.7),
    ("g1", "In 2006, Alaska went looking for it. They never found it.", 0.6),
    ("g2", "It's probably at the bottom of the ocean. But that's what they said the first time.", 0.8),
    ("h1", "Anyway. Like and follow. If you see a ship, tell someone.", 1.4),
]
PASSAGES = [[l[0] for l in LINES]]                          # one single read
SAY = {"1931,": "nineteen thirty-one,", "1933,": "nineteen thirty-three,", "1969.": "nineteen sixty-nine.", "2006,": "two thousand six,", "Baychimo.": "Bay-cheemo."}
def say(text):
    for k, v in SAY.items(): text = text.replace(k, v)
    return text
SWAP = {"thirty-eight years": "38 years", "fifteen": "15", "forty-five miles": "45 miles"}      # how the captions write spoken numbers
# The same words, marked with the places where he should take his time. Only the reading uses this; captions follow LINES.
READ = dict(
    b1="It's called the Baychimo. A cargo ship. It bought furs... in the Arctic.",
    b2="Then, in 1931, the ice... closed in.",
    c1="Planes came, and got most of the crew. Fifteen men... stayed behind. They built a hut on the ice... to keep an eye on the ship.",
    c2="Then... a blizzard hit.",
    c3="When it cleared... they went outside. No ship.",
    d2="It didn't. A few days later... a hunter saw it. Forty-five miles away.",
    d3="So they went, and got the best furs. And they left it... to die. They didn't think it would last... the winter.",
    f2="The last time was 1969. It was stuck in the ice... again.",
    g1="In 2006, Alaska went looking for it. They never found it.",
    g2="It's probably... at the bottom of the ocean. But that's what they said... the first time.",
    h1="Anyway. Like and follow. If you see a ship... tell someone.",
)
