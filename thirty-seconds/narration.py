"""Narration for THIRTY SECONDS.

Each beat is (id, text, pause_after_seconds). Beats are recorded separately and
laid end to end by timeline.py; pauses are part of the writing.
"""

BEATS = [
# ---------------------------------------------------------------- cold open
("c1", "In thirty seconds, this glass is going to fall.", 2.4),
("c2", "You don't have to do anything about it. It isn't your glass.", 2.0),
("c3", "But notice what's happened. A moment ago, this was just a kitchen. Now it's a kitchen with a future in it.", 1.8),
("c4", "And you can't really look at anything else.", 0.0),   # glass falls at c1 + 30 s
("c5", "So. What if that never stopped? What if you could always see thirty seconds into the future?", 6.0),

# ---------------------------------------------------------------- discovery
("d1", "It probably wouldn't feel like a power. Not at first. I think it would feel like a mistake.", 1.3),
("d2", "You're standing at the sink, and you hear the phone ring. So you turn around. And it isn't ringing.", 1.4),
("d3", "You dry your hands. You feel a bit foolish. And then... it rings.", 2.0),
("d4", "The first time, you'd have forgotten it by lunch. By the third or the fourth, you'd think you were ill.", 0.8),
("d5", "So you'd do what people have always done, when they stop trusting their own heads. You'd write things down.", 1.0),
("d6", "A dog barks, twice. The kettle clicks off. A woman in a green coat drops her keys.", 1.1),
("d7", "And you'd sit there with a watch and a pen, and watch them come true. One after another. Always with the same delay.", 0.9),
("d8", "Thirty seconds. Never twenty-nine. Never thirty-one.", 3.2),

# ---------------------------------------------------------------- physics
("p1", "Now, I should be honest with you. As far as anyone knows, this can't happen.", 1.0),
("p2", "Nothing we've ever measured carries news from the future into the past. Light is the fastest messenger there is. In thirty seconds it covers nine million kilometres. And everything it brings you is old.", 0.9),
("p3", "The Moon you see is a little over a second out of date. The Sun, about eight minutes.", 1.1),
("p4", "Even the room you're sitting in is late. Your brain needs something like a tenth of a second to put a moment together. You've never actually seen the present. Nobody has.", 1.2),
("p5", "So the brain cheats. It guesses. When you catch a ball, your hand goes to where the ball is going to be. You've lived a few tenths of a second ahead of yourself, your whole life.", 1.0),
("p6", "All we're doing... is turning that up.", 1.8),
("p7", "So, the rules. You see and hear whatever you're going to see and hear, thirty seconds from now. You can't switch it off. It lies across the present, very faintly, like a reflection in a window.", 1.1),
("p8", "Actually, look. That's this film, thirty seconds from now.", 5.0),

# ---------------------------------------------------------------- the test
("t1", "I think the next thing anyone would do... is try to break it.", 1.0),
("t2", "You sit down at a table. You decide that in half a minute, you'll raise one of your hands. And you look ahead, to see which.", 1.2),
("t3", "It's the left.", 1.7),
("t4", "So you raise the right.", 2.8),
("t5", "It's such a small thing to do. And it's very hard to say what just happened. Because if you saw the future, you couldn't have changed it. And if you changed it, then... what was it that you saw?", 1.6),
("t6", "Imagine a little machine, with one lamp on it, and one rule. Look at what you're about to do, and do the opposite.", 0.9),
("t7", "If it sees the lamp lit, it leaves it dark. If it sees it dark, it lights it. There is no prediction you could ever show that machine, that would turn out to be true.", 1.0),
("t8", "That isn't a problem with physics. It's just logic. And you are perfectly capable of being that machine.", 1.6),
("t9", "So there are really only two ways that this could work.", 0.9),
("t10", "In the first, the future you see is fixed. Whatever you saw is what happens, and your reaction to it was part of the picture all along.", 0.8),
("t11", "Physicists have taken this quite seriously. In the early nineties, a few of them worked out what would happen if a billiard ball fell through a wormhole, came out in its own past, and hit its younger self.", 0.6),
("t12", "And the sums kept giving the same kind of answer. The ball nudges itself onto exactly the path that leads to the nudge. No paradox. Just a very tidy trap.", 0.9),
("t13", "Let's call that one the rail.", 1.5),
("t14", "In the second, what you see is only where things are heading. It's what would have happened if you hadn't looked. And the moment you act on it, it's gone, and there's a new one in its place.", 0.8),
("t15", "Let's call that the window.", 1.5),
("t16", "On the rail, you could never have raised the other hand. Somebody would have knocked at the door. Or, and this is the one that bothers me... you'd simply have found that you didn't want to.", 1.6),
("t17", "We'll come back to the rail. For now, let's be kind. Let's give you the window.", 3.2),

# ---------------------------------------------------------------- powers
("w1", "And for about a fortnight... it's wonderful.", 1.3),
("w2", "You never burn the toast. You never miss a lift. You put your umbrella up, and people look at you, and then it rains.", 1.0),
("w3", "You get very good at conversation. You know which joke lands, because you've already heard them laugh.", 1.1),
("w4", "In goal, you'd be a strange sort of genius. A penalty can reach the net in about half a second, so goalkeepers have to guess. You wouldn't.", 0.8),
("w5", "Although, if you lean too early, the striker sees you lean, and puts it somewhere else. So you'd have to learn to know... and stand perfectly still.", 1.2),
("w6", "And on a stock market, where thirty seconds is practically a geological era, you'd simply get rich. Until your own money started moving the price. And then the future you saw is one you've already spoiled.", 1.6),
("w7", "And then there's the first time that it really matters.", 1.5),
("w8", "You're on a motorway, at night, doing seventy. The road's empty. And over the top of that empty road, very faintly, there are brake lights. And a lorry, on its side, across all three lanes.", 1.1),
("w9", "At seventy miles an hour, thirty seconds is almost a kilometre. Most people would have had about two.", 1.2),
("w10", "You just ease off. You pull over, and you put your hazard lights on. And behind you, one by one, the other cars start to slow down.", 1.8),
("w11", "Up ahead there's a lorry on its side, and nobody hits it. No one will ever know what it was going to be. Except for one person, on the hard shoulder, who can't explain why their hands are shaking.", 3.8),

# ---------------------------------------------------------------- limits
("l1", "So does that make you invincible?", 1.3),
("l2", "Against some things, very nearly. Anything that needs you to be in one exact place, at one exact moment, has already lost.", 1.0),
("l3", "But most of what ends a life doesn't work like that.", 1.1),
("l4", "Think of every danger as a corridor, with doors along it. Each door is a way out. And as you walk, one at a time, they close.", 0.9),
("l5", "With a falling branch, the last door closes about a second before the end. Thirty seconds is plenty. On an aeroplane that's coming apart, the last door closed at the departure gate. And with a clot, or a tumour, it may have closed months ago. On an ordinary afternoon. Without making a sound.", 1.4),
("l6", "For those, the gift only does one thing. It lets you watch.", 2.4),
("l7", "We do know a little about what people do with thirty seconds, because some of them have been given it.", 0.8),
("l8", "In Japan, when a big earthquake begins, sensors near the fault catch the first faint tremor, and send a warning out ahead of the worst of it. Every phone goes off at once. You might get a few seconds. You might get thirty.", 1.0),
("l9", "When researchers asked people what they'd done with that time, most of them had stood still. They said they were preparing themselves. Mentally.", 1.2),
("l10", "I don't think that's foolish. Thirty seconds is long enough to know. And quite often, it isn't long enough to do.", 1.7),
("l11", "And you'd have to remember it. Whatever you see now, you have to hold on to, until the world catches up. And all that time, more of it keeps arriving.", 0.9),
("l12", "In the nineteen fifties, two psychologists gave people three letters to remember, and then kept them busy, counting backwards. After eighteen seconds, about nine times in ten, the letters had gone.", 1.1),
("l13", "So quite a lot of the time, the future would turn up... and you'd have already forgotten it.", 3.0),

# ---------------------------------------------------------------- relay
("r1", "And then, one night, you'd notice something. This is the part I find hard to put down.", 1.1),
("r2", "Thirty seconds from now, there's a version of you who can also see thirty seconds ahead.", 1.5),
("r3", "So you start carrying a card. You look into the window, and there you are, holding it up. And written on it is whatever you could see, thirty seconds after that. Which is somebody, holding up a card.", 1.2),
("r4", "A minute. Two minutes. An hour.", 1.1),
("r5", "Two thousand, eight hundred and eighty of you, standing in a line, passing back a note from tomorrow.", 1.8),
("r6", "It very nearly works. But if you copy the card correctly ninety-nine times out of a hundred, the chance of the message surviving a whole day is worse than one in a trillion.", 0.9),
("r7", "What reaches you isn't tomorrow. It's noise, in your own handwriting.", 1.5),
("r8", "And if it did get through? You'd read it, and you'd act on it. And two thousand, eight hundred and eighty people... would never have existed.", 4.0),

# ---------------------------------------------------------------- psyche
("y1", "It's been a few months now. You've stopped telling people about it.", 1.3),
("y2", "When two people talk, the gap between one voice and the next is about a fifth of a second. That's faster than you can think of something to say. It only works because each of you is already guessing how the other one's sentence will end.", 0.8),
("y3", "Two people, leaning into the same small piece of future. It's quite an intimate thing, really.", 1.4),
("y4", "And you don't lean any more. You've already been. You laugh, on your own, in the quiet before the joke. And when everybody else laughs, you have to do it again.", 1.8),
("y5", "When something nice happens, and you didn't see it coming, certain cells, deep in the brain, fire. But when you knew it was coming, they hardly make a sound. They went off at the first sign of it.", 1.0),
("y6", "So the joy doesn't vanish. It just moves. It turns up thirty seconds early, while you're on your own. And then the moment itself arrives. The goal, the punchline, the kiss. And you're standing in it, like somebody who's read the last page.", 1.6),
("y7", "It's a bit like why you can't tickle yourself. Your brain predicts the touch, and quietly turns it down.", 1.0),
("y8", "Now imagine the whole world, turned down like that. As if everything that ever touched you... was your own hand.", 3.0),
("y9", "And then there's the dread.", 1.1),
("y10", "In one experiment, people waiting for an electric shock were offered a choice. A small one later, or a bigger one now. And more than a quarter of them kept choosing the bigger one. Just to get the waiting over with.", 1.2),
("y11", "The longest that anybody had to wait... was twenty-seven seconds.", 1.4),
("y12", "You live there.", 2.4),
("y13", "You stand at the kerb, trying on one future, and then another. If I step out now. If I wait. If I say it kindly. If I don't say it at all. Every intention shows you how it ends. So you stop doing things... and you start proofreading them.", 3.6),

# ---------------------------------------------------------------- the question
("q1", "One evening, you're sitting across the table from somebody you love. And you decide to ask them a question. I think you probably know the one.", 1.4),
("q2", "You get as far as meaning it.", 1.5),
("q3", "And in the window, you watch them hear it. You see their face, before they've had time to arrange it.", 2.0),
("q4", "And now you know.", 2.4),
("q5", "So you don't ask. You say, it's nothing. And they go back to their book.", 2.0),
("q6", "They never answered you. In this world, they were never even asked. And you'll carry what they said for years, across a table, from someone who has no idea that anything happened.", 4.6),

# ---------------------------------------------------------------- the room
("h1", "And then, one day, there's a hospital room. There was always going to be a hospital room.", 1.7),
("h2", "The doors closed a long time ago. There's only the sound of somebody breathing. And in the window... the sound stops.", 2.6),
("h3", "Everyone else in the room has thirty seconds more than you do.", 2.0),
("h4", "You could spend them grieving early. You've had the practice.", 1.5),
("h5", "Or you could take their hand, and say whatever it is that's left to say. And stay, for all of it. For twenty-nine. And twenty-eight. And twenty-seven.", 4.0),
("h6", "I think it's the one time it would ever really have been a gift. And it wouldn't have saved anyone. It would only have told you... to pay attention.", 4.6),

# ---------------------------------------------------------------- freedom
("f1", "I said we'd come back to the rail.", 1.2),
("f2", "Because there's a question underneath all of this. Whether knowing what comes next would make you more free, or less.", 1.4),
("f3", "On the rail, you have the truth, and you can't touch it. You watch your own hand go up. You aren't so much living your life, as keeping an appointment with it.", 1.4),
("f4", "At the window, you can change whatever you like. But then what you saw was never the future. It was a guess. A very, very good guess.", 1.4),
("f5", "You can have the truth, or you can have the choice. There's no version of this where somebody gets both.", 2.2),
("f6", "There's something odd about making up your mind. You can only do it while you don't know the answer. If you already knew what you were going to choose, there'd be nothing left to do but wait.", 1.3),
("f7", "So that blank space in front of you, the part you can't see into. That isn't a flaw in the design. It's the only place, in the whole of time, where there's any room for you.", 4.2),

# ---------------------------------------------------------------- close
("e1", "I don't want to pretend that it's comfortable. Give people a fifty-fifty chance of pain, and they find it more stressful than knowing for certain that it's coming. Not knowing hurts. It's the test result. It's the phone that hasn't rung.", 1.5),
("e2", "But it's also every song, the first time you heard it. It's the half second before somebody laughs. It's everyone you haven't met.", 1.2),
("e3", "It's all the same dark. Good things come out of it, too.", 2.2),
("e4", "And you do already have this gift, you know. A very small one. Enough to catch a ball. Enough to finish somebody else's sentence. Just enough future to reach out towards things... and not enough to spoil them.", 1.7),
("e5", "I think that might be the right amount.", 4.2),

# ---------------------------------------------------------------- last thirty seconds
("z1", "There are thirty seconds left of this film.", 1.6),
("z2", "So, for once, you can see a little way ahead. This music will end. That light will go out.", 2.2),
("z3", "What you don't know, is what happens after that.", 2.4),
("z4", "Nobody does.", 0.0),                                  # film ends at z1 + 30 s
]

if __name__ == "__main__":
    w = sum(len(t.split()) for _, t, _ in BEATS)
    print(len(BEATS), "beats", w, "words", round(sum(p for *_, p in BEATS)), "s of pauses")
    for wpm in (135, 145, 155):
        print(wpm, "wpm ->", round(w / wpm + (sum(p for *_, p in BEATS) + 40) / 60, 1), "min")
