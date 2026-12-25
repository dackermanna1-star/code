"""THE LONG QUIET - narration.

Chapters are (key, title or None, lead_in_seconds, [beats]).
Every beat is (id, text, pause_after_seconds). `text` is what the subtitles show.
SPOKEN holds the replacements applied before text reaches the voice model (numbers, names).
"""

SPOKEN = [
    ("December of 1990", "December of nineteen ninety"), ("in 1990", "in nineteen ninety"),
    ("around 1950", "around nineteen fifty"), ("In 1963", "In nineteen sixty-three"),
    ("In 2013", "In twenty thirteen"), ("November of 2026", "November of twenty twenty-six"),
    ("since 1960", "since nineteen sixty"), ("August, 1977", "August, nineteen seventy-seven"),
    ("in 2018", "in twenty eighteen"), ("In 1967", "In nineteen sixty-seven"),
    ("By 2003", "By two thousand and three"), ("Voyager 1", "Voyager One"),
    ("LGM", "L, G, M"), ("Apkallu", "Apkaloo"), ("Merer", "Merrer"), ("Ehman", "Eyman"),
]

CHAPTERS = [
("open", None, 7.0, [
 ("open1", "In December of 1990, a spacecraft found life on another world.", 2.4),
 ("open2", "It was on its way to Jupiter, and it had to borrow some speed, from a planet that happened to be in the right place.", 0.9),
 ("open3", "As it went past, its instruments were switched on, and pointed down.", 1.6),
 ("open4", "They found oxygen, far more than rock and sunlight could explain. They found methane, which oxygen destroys, so something must have been replacing it. Over the land, there was a pigment that absorbed red light, and matched no known mineral.", 1.1),
 ("open5", "And there was radio. Narrow. Modulated. Stopping, and starting.", 2.8),
 ("open6", "The results were published in Nature. The planet was Earth.", 2.0),
 ("open7", "It had been Carl Sagan's idea. A control experiment. Before looking for life anywhere else, it seemed worth checking, once, that we could find it here.", 1.2),
 ("open8", "That was more than thirty years ago. We've looked at a great many worlds since then.", 1.2),
 ("open9", "It's still the only time it's worked.", 9.0),
]),

("arith", "The Arithmetic", 4.0, [
 ("arith1", "Some of what follows has been measured. Some of it has only been argued, by people who may well be right. And some of it has been imagined. I'll try to keep them apart.", 2.6),
 ("arith2", "One summer, around 1950, four physicists were walking to lunch at Los Alamos, joking about flying saucers. The talk moved on. And then, out of nowhere, Enrico Fermi said: where is everybody?", 1.5),
 ("arith3", "They laughed. But they knew what he meant.", 1.5),
 ("arith4", "The galaxy is about a hundred thousand light years across. Suppose someone crosses it slowly, at one percent of the speed of light. The journey takes ten million years.", 0.9),
 ("arith5", "That sounds like a long time. But the galaxy is about thirteen billion years old. Squeeze its whole history into a single day, and the crossing takes just over a minute.", 1.8),
 ("arith6", "There have been a great many minutes.", 2.2),
 ("arith7", "By one estimate, it holds three hundred million worlds that are roughly the size of the Earth, and roughly the right distance from a star like ours. Many had a head start of billions of years.", 1.0),
 ("arith8", "So something ought to be visible by now. A signal. A structure. A piece of litter.", 1.3),
 ("arith9", "There's nothing. Or nothing we've recognised.", 3.2),
]),

("visit", "Visitors", 3.8, [
 ("visit1", "The first possibility is that they came, and we forgot.", 1.2),
 ("visit2", "The idea has a poor reputation, but it had a respectable start. In 1963, in a scientific journal, Carl Sagan worked out that if travel between the stars was possible, the Earth had probably been visited. Perhaps ten thousand times.", 0.9),
 ("visit3", "He even named a legend worth looking into: the Babylonian Apkallu, part man and part fish, who came out of the sea, and taught people how to live in cities.", 1.0),
 ("visit4", "But a legend, he said, might never be enough. Years later he made a phrase famous: extraordinary claims require extraordinary evidence. He'd made one of the claims himself.", 1.6),
 ("visit6", "As for the pyramids, we have the paperwork. In 2013, archaeologists found the logbook of a man named Merer, who spent one summer, about four and a half thousand years ago, moving limestone to Giza. There are no visitors in it. It's mostly about boats.", 2.2),
 ("visit7", "So there's no good evidence that anyone has ever been here. What's less simple is how little that tells us.", 1.0),
 ("visit8", "The oldest large piece of open ground on Earth is less than two million years old. If someone landed a hundred million years ago, stayed for a century, and left, we might never know.", 1.5),
 ("visit9", "Sagan had thought of that too. If they'd left anything behind, he wrote, it might be on the Moon, where nothing wears away. Probably on the far side. When we had the photographs, someone should look.", 1.4),
 ("visit10", "We have the photographs now. They're sharp enough to show the trails the astronauts left.", 1.4),
 ("visit11", "So far, all of them are ours.", 3.4),
]),

("window", "A Lit Window", 3.8, [
 ("window1", "Turn it round, then. Perhaps they never needed to come.", 1.0),
 ("window2", "Our oldest broadcasts have travelled about a hundred light years. Against the whole galaxy, that's this.", 3.0),
 ("window3", "But the Earth was visible long before that. There's been oxygen in this atmosphere for more than two billion years. To anyone with a good enough telescope, it's a lamp left on in a window.", 2.0),
 ("window4", "Some seventeen hundred nearby stars have been in the right place to notice us, in the last five thousand years, as a small, regular dimming of the Sun.", 1.3),
 ("window7", "But light is slow. From four and a half thousand light years away, they'd be watching the pyramids go up. They'd be in a better position than we are to settle the argument.", 1.5),
 ("window8", "And from most of the galaxy, they'd be looking at forests. An unremarkable planet, with something green growing on it, and nobody home.", 1.8),
 ("window9", "Unless someone noticed the forests a long time ago. And sent something slow, to wait.", 3.4),
]),

("under", "Underfoot", 3.8, [
 ("under1", "Suppose they do know. It's natural to ask what they'd want. It may be more honest to ask whether they'd care.", 1.7),
 ("under2", "Along the coast of southern Europe, there's a civilisation, of a sort. It runs for some six thousand kilometres, from Italy, round Gibraltar, to the Atlantic, and it has billions of citizens. Take one from the Italian end, set it down at the Spanish end, and it's treated as family.", 1.2),
 ("under3", "They're ants. It's a single colony. And most of the people who live on top of it have no idea that it's there.", 1.7),
 ("under4", "We aren't hiding from them. We've built motorways across their cities, and if you'd asked the engineers why, they wouldn't have understood the question.", 1.6),
 ("under5", "It's been suggested that this is our position too. That something has noticed us, the way you notice ants, with about as much interest as the situation deserves.", 1.8),
 ("under6", "And we might not be able to tell. An ant can walk across a printed page. It can feel the ink. Given time, it could map every letter. What it can't do is suspect that there's something there to read.", 3.0),
 ("under7", "There are people who study ants, of course. It's a comforting thought, until you remember the pins.", 5.0),
]),

("narrow", "The Narrow Places", 3.8, [
 ("narrow1", "There's a much simpler explanation. There might not be anyone.", 1.6),
 ("narrow2", "Life started early here, at least three and a half billion years ago. If it happened quickly, perhaps it happens easily.", 0.9),
 ("narrow3", "But then, for something like two billion years, there was very little to see. Until one cell swallowed another, and didn't digest it. Every animal, and every tree, descends from that one accident.", 1.2),
 ("narrow4", "As far as we can tell, it only worked once. We don't know if that was luck.", 1.7),
 ("narrow6", "Most of the liquid water we know about, beyond the Earth, is in dark oceans, under kilometres of ice. If there are minds in a place like that, they could have a whole history, and no word for sky.", 2.4),
 ("narrow7", "The economist Robin Hanson put it this way. Somewhere between dead rock, and a civilisation that fills the galaxy, there must be at least one step that almost nothing survives. He called it the Great Filter.", 1.2),
 ("narrow8", "If it's behind us, then we were lucky, and we're probably alone. If it's ahead of us, then it's still coming.", 2.0),
 ("narrow9", "Which is why some people hope we find nothing on Mars. Not a fossil. Not a cell. Every living thing we find out there makes the early steps look easier. And moves the filter a little closer to us.", 3.4),
]),

("paper", "Paper in the Desert", 3.8, [
 ("paper1", "Five years before that lunch, Enrico Fermi stood in the desert, with some scraps of paper in his hand. There was a light. And when the blast reached him, he let the paper fall, and measured how far it was carried. From that, he worked out the strength of the first atomic bomb.", 0.9),
 ("paper2", "Ten thousand tons, he said. It was more than double that.", 1.8),
 ("paper3", "So the man who asked where everybody was, had already helped to build one of the answers.", 3.0),
 ("paper4", "It doesn't have to be a war. Suppose a civilisation simply keeps growing. Clean energy, and just one percent more of it each year. In the end, all of it turns to heat. In one model, the planet becomes unliveable within a thousand years.", 1.2),
 ("paper5", "There's no villain in that. Only a number that went up.", 2.0),
 ("paper6", "We don't know how long a civilisation lasts. We have one example, and it isn't finished. But say it's ten thousand years. In the life of the galaxy, that's a match being struck.", 1.2),
 ("paper7", "You could have a million of them, scattered across ten billion years. And on average, at any given moment, there would be one.", 3.2),
 ("paper8", "One light. Looking out. Wondering where everybody was.", 4.2),
]),

("sand", "Grains of Sand", 3.8, [
 ("sand1", "Or perhaps they do last. Perhaps they're just too far away.", 1.4),
 ("sand2", "In November of 2026, after forty-nine years, Voyager 1 became the first thing we've ever made to travel one light day. The nearest star is more than four light years off. At that speed, it would take over seventy thousand years.", 1.6),
 ("sand3", "Let the Sun be a grain of sand, one millimetre wide. The Earth is a speck of dust, ten centimetres away. The next grain of sand is in another town, nearly thirty kilometres down the road.", 1.7),
 ("sand4", "And that's what a galaxy is. Grains of sand, thirty kilometres apart, in the dark.", 2.6),
 ("sand5", "As far as anyone knows, nothing crosses that faster than light. There are equations that offer a way round it, using a kind of matter that nobody has ever found.", 1.4),
 ("sand6", "And if it holds, it holds for everyone. However old. However clever. You could send a question to the centre of the galaxy. The answer would arrive, at the earliest, in about fifty-two thousand years.", 1.8),
 ("sand7", "Perhaps every civilisation that survives ends up the same way. Very old, and very wise, and by itself, around one star.", 1.7),
 ("sand8", "But distance only explains why nobody has come. It doesn't explain why nobody can be heard.", 3.2),
]),

("tub", "A Small Amount of Water", 3.8, [
 ("tub1", "We've been listening since 1960.", 0.9),
 ("tub2", "Once, we may have heard something. On the fifteenth of August, 1977, a telescope in Ohio picked up a strong, narrow signal. It lasted for the seventy-two seconds that the telescope was pointing at it. An astronomer named Jerry Ehman circled it on the printout, and wrote one word in the margin.", 2.4),
 ("tub3", "It's never been heard again. It may only have been a cloud of hydrogen.", 1.5),
 ("tub4", "But in 2018, three astronomers worked out how much we've actually searched. If everything there is to listen to were all the water in the Earth's oceans, then so far, we've checked about one hot tub.", 2.0),
 ("tub5", "So perhaps it's early. Or perhaps everyone is listening, and nobody is talking, because each of them has decided that it might be wiser not to go first.", 2.2),
 ("tub6", "And then there's the explanation I find hardest to argue with. The same year, three researchers in Oxford did the numbers again, but honestly, admitting how little we know. The paradox disappeared. There was a better than even chance that we're alone in the galaxy. And a fair chance that we're alone in everything we can see.", 2.0),
 ("tub7", "If that's right, then the silence was never a mystery. It's what an empty house sounds like.", 4.2),
]),

("catalogue", "The Catalogue", 3.8, [
 ("cat1", "There's one more possibility. Its disadvantage is that it can't be tested.", 1.4),
 ("cat2", "In 1967, a student at Cambridge called Jocelyn Bell noticed a pulse in her data. Every one and a third seconds, as steady as a clock. Not entirely seriously, it was labelled LGM. Little green men.", 1.3),
 ("cat3", "It was a dead star, spinning. We're quite good at catching that mistake now.", 1.6),
 ("cat4", "But there's another mistake, that goes the other way. And I don't know how we'd catch it.", 2.0),
 ("cat5", "Suppose that something out there is old, and very large, and has no more use for radio than we have for smoke signals. It might look like a star that flickers, for no clear reason. Or a little more heat than there ought to be. Or a rule that the universe just seems to follow.", 1.5),
 ("cat6", "And we'd do what we always do. We'd describe it, carefully. We'd give it a number. And we'd put it in the catalogue.", 2.8),
 ("cat8", "None of this is evidence. A universe full of minds that we can't detect, and a universe with none at all, would look exactly the same from here. That's a good reason to ignore the idea. It may also be the worst thing about it.", 4.2),
]),

("control", "The Control", 4.2, [
 ("ctrl1", "So there isn't one silence. There are several, and they all sound the same. Nobody was ever there. Or they were, and they've gone. Or they're too far away for it to matter. Or they know about us already, and there's nothing they want to say.", 2.8),
 ("ctrl2", "The spacecraft that found life in 1990 was called Galileo. It did reach Jupiter, and it worked there for almost eight years. On one of the moons, Europa, under the ice, it found the signs of an ocean.", 1.6),
 ("ctrl3", "By 2003, it was running out of fuel. Left alone, it might one day have drifted into that moon, and carried something with it, from home. So on the twenty-first of September, it was steered into Jupiter, at forty-eight kilometres a second, and destroyed.", 2.2),
 ("ctrl4", "It was done in case there was something alive down there. There was only a chance, and nobody could say how large. It would have been something small, most likely. Something that would never know that we'd been there, or that there had been anything to decide.", 2.2),
 ("ctrl5", "We had never met anyone. We stepped around them anyway.", 4.2),
 ("ctrl6", "I don't know if anyone has ever done the same for us.", 7.5),
 ("ctrl7", "Tonight, from the dark side of the Earth, the signal is still going out. Narrow. Modulated. Stopping, and starting.", 3.4),
 ("ctrl8", "It's the only one we've ever found.", 11.0),
]),
]


def spoken(text):
    for a, b in SPOKEN:
        text = text.replace(a, b)
    return text


if __name__ == "__main__":
    n = p = 0
    for key, title, lead, beats in CHAPTERS:
        w = sum(len(b[1].split()) for b in beats)
        s = lead + sum(b[2] for b in beats)
        n += w; p += s
        print(f"{key:10s} {str(title):24s} {w:4d} words  {s:5.1f}s pauses")
    print(f"total {n} words, {p:.0f}s of pauses -> {n/150 + p/60:.1f} min at 150 wpm, {n/160 + p/60:.1f} at 160")
