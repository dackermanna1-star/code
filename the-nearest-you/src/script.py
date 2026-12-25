"""
THE NEAREST YOU - narration script and timeline source of truth.

Each entry: (id, text, pause_after_seconds)
`text` is what the narrator says. Ids are used to anchor every shot and music cue.
`say` overrides (SAY) hold respellings for the voice model only.
"""

LINES = [
    # ------------------------------------------------------------------ COLD OPEN
    ("k01", "On the morning of the ninth of August, 1945, an aircraft circled the Japanese city of Kokura.", 1.0),
    ("k02", "It made three passes.", 1.1),
    ("k03", "Each time, the man at the bombsight looked down for the place he'd been told to find. And each time, he couldn't see it. There was haze over the city. Some smoke, perhaps, from a fire in the next town. Nobody's entirely sure.", 1.2),
    ("k04", "After the third pass, they gave up on it, and turned south-west.", 3.2),
    ("k05", "Nagasaki was under cloud as well. And then, for a few seconds, it wasn't.", 6.5),
    ("k06", "About seventy thousand people were dead by the end of that year.", 4.0),
    ("k07", "And in Kokura, they got old. They had children, and argued, and moved house. There are people alive this evening, worrying about perfectly ordinary things, who exist because of haze.", 1.8),
    ("k08", "I find it hard to hear that story without thinking about the other one. The one where the air was clear. It almost feels as though it's there. As though it happened, just, not here.", 2.6),
    ("k09", "You'll have a morning like that, somewhere behind you. Nobody told you, because nobody knew.", 1.7),
    ("k10", "So this is about whoever's on the other side of it. Someone with your face, and your childhood, and your handwriting, whose life went the other way.", 1.3),
    ("k11", "I'd like to know if there's any chance at all that they're real.", 8.5),

    # ------------------------------------------------------------------ MARKS
    ("m01", "A question like this attracts a great deal of nonsense. So, before anything else, three marks.", 1.0),
    ("m02", "A full circle, for things that have been measured.", 0.9),
    ("m03", "A half circle, for things that serious people have proposed, and nobody has shown.", 0.9),
    ("m04", "And an empty one, for what's only been imagined.", 1.2),
    ("m05", "They'll be in the corner. We'll need them again at the end.", 5.0),

    # ------------------------------------------------------------------ I. A DIRECTION
    ("d01", "People say another dimension as though it were a place. Somewhere you could arrive.", 0.9),
    ("d02", "But a dimension is only a direction.", 1.3),
    ("d03", "If you want to meet somebody, you need three of them to say where. How far along the street. How far across it. How many floors up. And then a fourth number, so that you both turn up at the same time.", 1.2),
    ("d04", "Four numbers. As far as anyone has been able to measure, that's all there are.", 2.2),
    ("d05", "But there could be more. In 1926, the physicist Oskar Klein worked out that an extra direction might exist at every point in space, and simply be curled up, too small to notice.", 1.1),
    ("d06", "And there's a stranger version, where everything we've ever seen is a kind of sheet, lying in a larger space. In which case, there might be other sheets.", 1.8),
    ("d07", "So people have gone looking. If there were another direction, gravity ought to leak into it. In Seattle, they've spent decades hanging small metal discs a hair's breadth apart, and measuring the pull between them.", 1.0),
    ("d08", "Down to about fifty millionths of a metre, gravity does exactly what Newton said it would. Nothing's leaking.", 2.8),
    ("d10", "Still. Take a closed book. Two pages, pressed flat against each other. Every word is a fraction of a millimetre from a word on the next page, and has no way of finding that out.", 1.4),
    ("d11", "If there were another you, in that sense, they wouldn't be far away. They'd be closer than your own clothes. You would only have to move in a direction that you don't have.", 7.0),

    # ------------------------------------------------------------------ II. A DISTANCE
    ("t01", "There's another way to get a second you, and it needs no new directions. It only needs enough room.", 1.4),
    ("t02", "When we measure the shape of space, it comes out flat, as near as we can tell. And a flat space could simply go on. Nobody knows whether it does.", 1.2),
    ("t03", "But suppose there's no edge, and it's more or less like this the whole way out. Then you run into a problem. There are only so many ways to arrange things.", 1.8),
    ("t04", "Imagine a building. Every window's a room, and every room has been furnished from the same small warehouse. One lamp. One table. Two kinds of chair.", 1.0),
    ("t05", "With ten windows, they could all be different. With ten thousand, they can't be. Somewhere in that building, somebody's sitting in your room.", 2.2),
    ("t06", "Matter works like that. A patch of space, with a certain amount of energy in it, can only be put together in so many ways. The number is grotesque. But it is a number. And if space goes on forever, sooner or later it has to start repeating itself.", 1.5),
    ("t07", "The physicist Max Tegmark once estimated how far you'd have to travel before you came to yourself. The same atoms, in the same order, with the same thought half finished.", 1.2),
    ("t08", "Ten, to the power of ten, to the power of twenty-eight, metres.", 2.6),
    ("t09", "It doesn't sound like much, said out loud. But if you tried to write it down, one digit on every atom in your body, you'd run out of body.", 3.0),
    ("t10", "And that's for an exact copy. The inexact ones are closer.", 1.2),
    ("t11", "There are so many more ways to be nearly you. So on the way out there, you'd pass them first. One who's left-handed. One who never learned to swim. One with a sister. One who's just like you, in every respect, except that they sleep well.", 2.4),
    ("t12", "It's a strange sort of company. You'd have the same memories, and not one of them would be shared. And you'd never meet. Space is stretching. A light switched on here will never be seen there, however long they wait at the window.", 1.6),
    ("t13", "I wouldn't call that another life of yours. It's a coincidence, with your name.", 7.0),

    # ------------------------------------------------------------------ III. A BRANCH
    ("e01", "If you want the one who really was you, who had your mother, and your first day of school, and then turned a different corner, you need another idea. And it starts with something very small.", 1.6),
    ("e02", "Fire a single electron at a wall with two slits in it. It lands on the other side as a dot. One dot, in one place. Then send another. And another.", 4.0),
    ("e03", "That's the pattern a wave makes. And it only makes sense if every one of those electrons, travelling alone, somehow went through both.", 1.6),
    ("e04", "It isn't only electrons, either. The record was set in Vienna, with grains of metal, more than seven thousand atoms in each. Every grain, in two places. That part isn't in dispute.", 1.2),
    ("e05", "Until you look. And then it's in one.", 2.0),
    ("e06", "So what happened to the other one?", 3.0),
    ("e07", "For a generation, the polite answer was that you shouldn't ask. Then, one night in 1954, a student at Princeton, twenty-three years old, after what he later called a slosh or two of sherry, asked.", 1.1),
    ("e08", "His name was Hugh Everett.", 1.8),
    ("e09", "What if nothing happens to it? What if the equations are simply right, and they don't stop when you walk into the room? The electron's in two places. You look at it. And now you're in two places as well. One of you saw it here. One of you saw it there. And each of you is quite certain that only one thing happened.", 2.2),
    ("e10", "He published it in 1957. In a note at the end, he wrote that all of the branches are actual. None any more real than the rest.", 3.2),
    ("e11", "No original, then. No copy. Nobody's the spare.", 2.6),
    ("e12", "I should say what this doesn't mean. It doesn't mean there's a world for every wish. Everett's branches come from atoms, not from making up your mind. And no experiment has ever settled whether he was right.", 1.8),
    ("e13", "But small things don't always stay small. Disturb the air by almost nothing, and within two or three weeks, the clouds are in different places. Nobody knows quite how small the nothing can be.", 2.0),
    ("e14", "So, if he was right, then somewhere there's a ninth of August with a clear sky over Kokura, every bit as solid as this one. And in Nagasaki, that morning, they went on with their day.", 8.0),

    # ------------------------------------------------------------------ IV. THE STRANGER
    ("s01", "So let's allow it. Just for a few minutes. One other you, who parted from this one on some particular day.", 1.4),
    ("s02", "Before that day, there's no difference. I don't mean that you're alike. There's only one of you. One scar on the knee. One name, that only your mother used.", 1.5),
    ("s03", "And then somebody holds a door for a second longer. And there are two.", 3.0),
    ("s04", "For the first hour, nobody could tell you apart. By the evening, one of you has heard a song that the other one hasn't.", 1.3),
    ("s05", "After a year, you laugh at different things. After ten, it's different keys. A different city, maybe. They have a way of making coffee, that they picked up from someone you've never met.", 2.4),
    ("s06", "And that's the part I keep coming back to. Because there's a person in that life. Somebody they'd know by the sound of their feet on the stairs. Somebody they can't imagine the world without.", 1.6),
    ("s07", "And you have never missed them. You can't. You may have stood behind them once, in a queue.", 4.0),
    ("s08", "It goes the other way as well. Whoever you're thinking of now, over there, that's a stranger. A face in a passing train.", 5.0),
    ("s09", "When people study regret, they find that the things we did tend to hurt first. The things we didn't do take longer. And then they stay.", 1.2),
    ("s10", "So when we picture the other one, we nearly always give them the better half. They said it. They went. They stayed. We make them out of whatever we're short of.", 1.8),
    ("s11", "But there's no reason it should be that way round.", 2.4),
    ("s12", "If there's one of you who turned the corner and found their life, there's another who turned it, and didn't see the car. There's one whose phone rang that night.", 2.4),
    ("s13", "There's one who's sitting up late, in a room a lot like yours, trying to picture a version of things where it never happened.", 1.6),
    ("s14", "And they can see it so clearly. The same table. The same light. Somebody moving about in the next room.", 2.0),
    ("s15", "They'd give anything they have to be in it. Just for the one evening.", 3.4),
    ("s16", "You're in it.", 2.2),
    ("s17", "It's this one.", 12.0),

    # ------------------------------------------------------------------ V. EVERETT
    ("h01", "Hugh Everett didn't stay in physics.", 1.2),
    ("h02", "In 1959, he went to Copenhagen, to explain his idea to Niels Bohr. It got him nowhere. One afternoon, at his hotel, over a beer, he took some of the stationery, and worked on something else.", 1.2),
    ("h03", "It was mathematics, for getting the most out of what you have. That became his life. He worked for the Pentagon. Among other things, he calculated how many people would die of fallout.", 1.1),
    ("h04", "He published nothing on quantum theory again.", 2.2),
    ("h05", "At home, he drank, and he smoked, and he didn't say much. In July of 1982, he died in his bed. He was fifty-one.", 1.6),
    ("h06", "It was his son who found him. Mark was a teenager. He put his arms under his father, and lifted him. And he realised it was the only time he could remember touching him.", 3.6),
    ("h09", "Everett had told his wife that he wanted to be thrown out with the rubbish. She kept the ashes in a filing cabinet, in the dining room, for a few years. And then she did as he'd asked.", 4.6),
    ("h07", "I think about that quite a lot. Here's a man who had written down, in the language of physics, that all of it is real. Every branch. Every evening. And if he was right, there's one where he looks up from the table, and says something.", 2.2),
    ("h08", "And it doesn't help. That's the cruel part of the equations. The branches don't touch. Whatever went right over there, none of it can be carried back.", 6.5),

    # ------------------------------------------------------------------ END
    ("z01", "So. Is there another you?", 1.6),
    ("z02", "I don't know. Nobody does. It may be one of those questions that has an answer, and no road to it.", 2.2),
    ("z03", "The one beside you, a direction away. Imagined.", 1.2),
    ("z04", "The one out past everything. Proposed.", 1.2),
    ("z05", "The one who left you, on an ordinary morning, without either of you noticing. Proposed.", 2.6),
    ("z06", "Of everyone you might have been, there's only one who's ever been observed.", 2.6),
    ("z07", "In a room somewhere. With a light on. Somebody next door, perhaps.", 3.0),
    ("z08", "That's the nearest one.", 15.0),
]

# Phrasing for the voice model only (never for subtitles): the same words, with more room between them.
SAY = {
    "k02": "It made... three passes.",
    "k04": "After the third pass... they gave up on it, and turned south-west.",
    "k06": "About seventy thousand people... were dead, by the end of that year.",
    "k11": "I'd like to know... if there's any chance at all, that they're real.",
    "m05": "They'll be in the corner... We'll need them again, at the end.",
    "d01": "People say, another dimension... as though it were a place. Somewhere, you could arrive.",
    "d03": "If you want to meet somebody, you need three of them, to say where... How far along the street... How far across it... How many floors up... And then a fourth number, so that you both turn up, at the same time.",
    "d11": "If there were another you, in that sense... they wouldn't be far away. They'd be closer, than your own clothes... You would only have to move, in a direction, that you don't have.",
    "t01": "There's another way, to get a second you... and it needs no new directions. It only needs, enough room.",
    "t02": "When we measure the shape of space, it comes out flat, as near as we can tell... And a flat space could simply, go on... Nobody knows, whether it does.",
    "t09": "It doesn't sound like much, said out loud... But if you tried to write it down, one digit, on every atom in your body... you'd run out of body.",
    "t13": "I wouldn't call that, another life of yours... It's a coincidence... with your name.",
    "e01": "If you want the one who really was you... who had your mother, and your first day of school... and then turned a different corner... you need another idea. And it starts, with something very small.",
    "e05": "Until you look... And then, it's in one.",
    "e06": "So... what happened, to the other one?",
    "e08": "His name... was Hugh Everett.",
    "e09": "What if nothing happens to it? What if the equations are simply right... and they don't stop, when you walk into the room? The electron's in two places... You look at it... And now, you're in two places as well... One of you, saw it here... One of you, saw it there... And each of you is quite certain, that only one thing happened.",
    "s03": "And then somebody holds a door... for a second longer... And there are two.",
    "s04": "For the first hour, nobody could tell you apart... By the evening, one of you has heard a song... that the other one hasn't.",
    "s06": "And that's the part, I keep coming back to... Because there's a person, in that life. Somebody they'd know, by the sound of their feet on the stairs... Somebody they can't imagine the world without.",
    "s07": "And you have never missed them... You can't. You may have stood behind them once... in a queue.",
    "s08": "It goes the other way, as well. Whoever you're thinking of now... over there, that's a stranger... A face, in a passing train.",
    "s09": "When people study regret... they find that the things we did, tend to hurt first... The things we didn't do, take longer... And then they stay.",
    "s11": "But there's no reason... it should be that way round.",
    "s13": "There's one who's sitting up late, in a room a lot like yours... trying to picture a version of things, where it never happened.",
    "s15": "They'd give anything they have, to be in it... Just for the one evening.",
    "s16": "You're... in it.",
    "s17": "It's... this one.",
    "h01": "Hugh Everett... didn't stay in physics.",
    "h04": "He published nothing, on quantum theory... again.",
    "h06": "It was his son, who found him... Mark was a teenager. He put his arms, under his father... and lifted him... And he realised, it was the only time he could remember, touching him.",
    "h09": "Everett had told his wife, that he wanted to be thrown out, with the rubbish... She kept the ashes in a filing cabinet, in the dining room... for a few years. And then... she did, as he'd asked.",
    "h07": "I think about that, quite a lot... Here's a man who had written down, in the language of physics, that all of it is real... Every branch... Every evening... And if he was right, there's one, where he looks up from the table... and says something.",
    "s12": "If there's one of you who turned the corner, and found their life... there's another who turned it, and didn't see the car... There's one, whose phone rang... that night.",
    "h08": "And it doesn't help... That's the cruel part of the equations. The branches don't touch... Whatever went right, over there... none of it, can be carried back.",
    "z01": "So... Is there, another you?",
    "z02": "I don't know... Nobody does. It may be one of those questions, that has an answer... and no road to it.",
    "z06": "Of everyone you might have been... there's only one, who's ever been observed.",
    "z07": "In a room, somewhere... With a light on... Somebody next door, perhaps.",
    "z08": "That's... the nearest one.",
}

CHAPTERS = {"k01": "Kokura", "m01": "Three marks", "d01": "I. A direction", "t01": "II. A distance",
            "e01": "III. A branch", "s01": "IV. The stranger", "h01": "V. Everett", "z01": "The nearest one"}

if __name__ == "__main__":
    n = sum(len(t.split()) for _, t, _ in LINES)
    p = sum(x[2] for x in LINES)
    print(len(LINES), "lines", n, "words", round(p), "s pauses",
          "| est. minutes @125wpm:", round(n / 125 + p / 60, 1), "@110wpm:", round(n / 110 + p / 60, 1))
