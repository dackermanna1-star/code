"""Narration script. (id, spoken text, pause after in seconds)"""
TITLE, FILE = "THE FOURTH DIRECTION", "TheFourthDirection"
SCENES = ("k1_open", "k2_flat", "k3_one", "k4_knot", "k5_leak", "k6_hole", "k7_end")
LINES = [
    # ---------------------------------------------------------------- cold open
    ("a1", "Point up.", 0.9),
    ("a2", "Now point left. And now, straight ahead.", 1.0),
    ("a3", "Every place you've ever been is some mixture of those three. Up. Left. Ahead. There isn't anywhere else to point.", 1.1),
    ("a4", "But suppose there were. One more direction. Right next to everything, and closer than your own skin.", 1.0),
    ("a5", "And suppose that somebody was standing there.", 1.6),
    ("a6", "Looking at you.", 9.0),                                                         # title card
    # ---------------------------------------------------------------- flat world
    ("b1", "To see how that could work, we need somebody simpler than us.", 0.9),
    ("b2", "This is a square. He lives in a flat world, like a drawing on a sheet of paper. He can go left and right, and up and down. And that's all there is.", 0.9),
    ("b3", "He isn't my idea. An English schoolmaster named Edwin Abbott came up with him, in 1884.", 1.1),
    ("b4", "In a flat world, a line is a wall. So when the square wants some privacy, he goes into his house, and he closes the door.", 1.0),
    ("b5", "And you can still see him. You can see him, and every room of his house, and everything in his cupboards, all at once. You can even see inside of him.", 1.1),
    ("b6", "You haven't opened anything. You're just looking from a direction that he doesn't know about.", 1.5),
    ("b7", "Now, touch his world with one finger.", 1.4),
    ("b8", "He doesn't see a hand. He sees a circle, coming out of nowhere, inside a locked room. It grows. It hangs there. And then it shrinks to a point, and it's gone.", 1.1),
    ("b9", "He'd tell everyone he knows. And nobody would believe him.", 5.5),                # chapter: one more
    # ---------------------------------------------------------------- one dimension up
    ("c1", "Now move everything up by one.", 1.2),
    ("c2", "To somebody with four dimensions, we are the drawing.", 1.6),
    ("c3", "Your front door wouldn't matter. Neither would walls, or safes, or skin. They could see your whole house at once. Every room. Every drawer. The inside of every drawer.", 1.0),
    ("c4", "They'd see your face, and the back of your head, and your heart beating. All at the same time, from one place.", 1.3),
    ("c5", "And if one of them ever reached in, you wouldn't see an alien. You'd see a slice of one.", 1.1),
    ("c6", "A sphere, hanging in the middle of your kitchen. No. Five spheres. Fingertips. They'd swell, and run together into something bigger. And then they'd shrink away to nothing.", 1.5),
    ("c7", "They could take a coin out of a sealed box. They could take out your appendix, and never touch your skin.", 1.2),
    ("c8", "And if they picked you up, and turned you over, and put you back... you'd be your own mirror image. Your heart would be on the right. Every sign you read would be backwards.", 0.9),
    ("c9", "And then, you'd probably starve. Because the molecules in your food are left-handed, or right-handed. And so were you. Now, almost nothing fits.", 2.0),
    # ---------------------------------------------------------------- the knot
    ("d1", "People have been thinking about this for a surprisingly long time.", 0.9),
    ("d2", "In the 1880s, a mathematician named Charles Howard Hinton tried to teach himself to see in four dimensions, using a set of little coloured cubes. He gave us the word tesseract. And he named the two missing directions. Ana. And kata.", 1.3),
    ("d3", "But in Leipzig, there was an astronomer who went one step further. Karl Zöllner thought that somebody was already there.", 1.2),
    ("d4", "In December of 1877, he sat down with a famous medium, and a loop of cord, with its two ends sealed together. You can't tie a knot in a loop like that. Not with three dimensions. But if you had a fourth, it would be easy.", 1.0),
    ("d5", "And when he looked down, there were four knots in it.", 2.0),
    ("d6", "Sadly, the medium was a fraud. A court in London had convicted him the year before. He got off on a technicality, and he left the country.", 1.1),
    ("d7", "But the mathematics is real. In four dimensions, no knot can hold. Every single one of them would just slip open.", 5.5),   # chapter: evidence
    # ---------------------------------------------------------------- the leak
    ("e1", "So how would you find out, if there really was another direction?", 1.0),
    ("e2", "You'd look for something that leaks.", 1.2),
    ("e3", "Gravity gets weaker, as it spreads out. Go twice as far away, and it's four times weaker. But give it one more dimension to spread into, and it would be eight times weaker.", 1.0),
    ("e4", "And that would ruin everything. With gravity like that, there are no stable orbits. The Earth would fall into the sun, or drift away into the dark. Even atoms wouldn't hold together.", 1.1),
    ("e5", "So whatever is out there, gravity doesn't seem to have noticed. And we've checked. In Seattle, physicists measured gravity across a gap that's thinner than a human hair. It behaved perfectly.", 1.0),
    ("e6", "In 2017, we saw two dead stars collide, a hundred and thirty million light years away. If any of that gravity had leaked out along the way, it would have reached us too faint.", 0.9),
    ("e7", "It didn't. Three dimensions. Every time.", 2.4),
    # ---------------------------------------------------------------- the loophole
    ("f1", "But there is a loophole.", 1.1),
    ("f2", "In the late 1990s, physicists worked out that our whole universe could be a kind of sheet, floating in a larger space. Everything you're made of is stuck to it. Even light is stuck to it.", 1.0),
    ("f3", "Nobody has found any sign that it's true. But nobody has managed to rule it out.", 1.3),
    ("f4", "And if it is true, there could be somebody next to you right now. Less than a hair's width away. In a direction that you can't turn your head to face.", 1.8),
    ("f5", "But here's the part that I find almost sad.", 1.0),
    ("f6", "If light can't leave, then they can't see us. Every city, every sunset, every face. All of it would be completely dark.", 1.2),
    ("f7", "The only thing that gets through is gravity. So the only thing they'd ever know about you... is your weight.", 1.8),
    ("f8", "The Earth would be one long, slow pull. A mountain would be a murmur. And you'd be the faintest thing in the world. A tiny heaviness, that gets up every morning, and moves around for a while, and lies back down.", 1.8),
    ("f9", "They wouldn't be watching us. They'd be leaning in, and listening.", 5.5),            # chapter: silence
    # ---------------------------------------------------------------- the silence
    ("g1", "But let's say that they can see us. Why wouldn't they say something?", 1.0),
    ("g2", "In 1973, an astronomer named John Ball suggested that somebody might know all about us, and have decided to leave us alone. He called it the zoo hypothesis.", 1.0),
    ("g3", "It's a hard idea to test. If they don't want to be found, then finding nothing is exactly what you'd expect.", 1.2),
    ("g4", "Which is also what you'd expect, if nobody was there.", 2.2),
    ("g5", "Or maybe it's simpler than that. When was the last time that you tried to talk to a drawing?", 3.0),
    # ---------------------------------------------------------------- ending
    ("h1", "Because there is one flat world, that I know for certain is being watched.", 1.4),
    ("h2", "The people in it have a width, and a height, and nothing else. They have houses. They have dogs. They look up at the sky at night, and they wonder if they're alone.", 1.4),
    ("h3", "And somebody is looking at them, right now. Through every wall. From a direction that they could never point to. And not saying a word.", 2.4),
    ("h4", "It's you.", 3.4),
    ("h5", "You've been here the whole time.", 2.6),
    ("h6", "They can't hear you, of course. And nobody would believe them.", 1.4),
    ("h7", "But if one of them ever looks straight at you... wave.", 24.0),
]
# lines that are spoken in one go, so the intonation carries from one to the next
PASSAGES = [p.split() for p in ("a1 a2 a3|a4 a5 a6|b1 b2 b3|b4 b5 b6|b7 b8 b9|c1 c2 c3|c4 c5|c6 c7|c8 c9|d1 d2|d3 d4 d5|d6 d7|e1 e2 e3|e4|e5|e6 e7|f1 f2 f3|f4|f5 f6 f7|f8 f9|g1 g2|g3 g4 g5|h1 h2|h3 h4 h5|h6 h7").split("|")]
assert [i for p in PASSAGES for i in p] == [l[0] for l in LINES]
SAY = {"Ana. And kata.": "Anna. And kah-tah.", "Zöllner": "Tserlner"}
def say(text):
    for k, v in SAY.items(): text = text.replace(k, v)
    return text
if __name__ == "__main__":
    n = sum(len(l[1].split()) for l in LINES); print(len(LINES), "lines", len(PASSAGES), "passages", n, "words, pauses", round(sum(l[2] for l in LINES), 1), "s; est", round(n / 150 + sum(l[2] for l in LINES) / 60, 1), "min")
