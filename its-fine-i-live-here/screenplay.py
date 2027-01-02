"""
IT'S FINE, I LIVE HERE - a monologue.

Each entry in LINES is one spoken take:  (id, voice direction, text, pause after in seconds)

Inline cues in the text are picture cuts. They fire on the word that follows them:
    {h:pose}   swap to a drawing of Red in front of the current backdrop
    {i:plate}  cut to a full illustration
    {bg:name}  change the backdrop she is standing in front of
"""

TITLE = "It's Fine, I Live Here"

LINES = [
# ───────────────────────────── 1. THE PIGEON
("a01", "dry, tired, casually starting a story to a friend",
 "{bg:corner}{h:coffee}Okay. So this morning, I'm standing on the corner, waiting for the light. {h:deadpan}Which, already, tourist behavior. {h:shrug}I was tired.", 0.45),
("a02", "amused, setting up a story",
 "{h:thumb_side}And there's a man next to me. {i:pigeon_man}Beautiful suit. Like, a suit that has its own lawyer. And on his shoulder... there's a pigeon.", 0.6),
("a03", "hushed, deadpan",
 "{h:side_eye}And I look at him. {h:brow}And he looks at me. {i:pigeon_dont}And he goes, \"Don't.\"", 0.9),
("a04", "laughing, can't believe it",
 "{h:laugh}Just, \"Don't!\" {i:pigeon_cross}And the light changes, and the two of them cross the street.", 0.5),
("a05", "matter of fact, wry",
 "{h:shrug}And that was it. {h:coffee}That was eight forty in the morning. I hadn't even had my coffee.", 0.8),
("a06", "conversational, thinking out loud",
 "{h:neutral}And people back home always ask me, {h:mock}so what's it like? Living in New York? {h:look_away}And I never know what to say. {h:lean_in}Because the honest answer is... that. It's that. {h:hands_up}All day long. {h:deadpan}And it costs me twenty nine hundred dollars a month.", 1.0),
("TITLE", "", "{i:title}", 4.2),

# ───────────────────────────── 2. THE APARTMENT
("b01", "sarcastic, dry",
 "{bg:apartment}{h:neutral}So, let's talk about the apartment. {h:air_quotes}The listing said, cozy, sun-drenched one bedroom. {h:deadpan}It's one room. {h:shrug}The bedroom is more of a... concept.", 0.6),
("b02", "dry, confiding",
 "{h:explain}The sun comes in at two fifteen, {i:toaster_sun}hits the toaster, and leaves. Eleven minutes. I've timed it. I've stood there. Like a lizard.", 0.7),
("b03", "amused, insisting",
 "{h:smirk}I can fry an egg without getting out of bed. {h:laugh_cover}And people laugh, and I'm like, {i:egg_bed}no, no, that's not a joke. That's the floor plan.", 0.7),
("b04", "exasperated, funny",
 "{h:finger_up}And you don't control the heat. Nobody controls the heat. There's a man named Sal, in theory. {i:radiator}And at four in the morning the pipes start banging, like somebody's trapped down there, and he's got notes.", 0.7),
("b05", "gossipy, then curious",
 "{h:look_up}I've got a neighbor upstairs I've never met, but I'm pretty sure he bowls. {h:thumb_side}And across the airshaft, there's a woman who plays the cello. {h:count}The same eight bars. Three years. The same eight bars.", 0.6),
("b06", "softer, warm, genuinely moved",
 "{i:cello_window}And one night last winter, she finally got it. All the way through. {h:wide_eyes}And I swear to God, {i:airshaft_clap}somebody across the way started clapping. And then somebody else. And then I'm clapping. {h:laugh}I was in a towel!", 0.7),
("b07", "quiet, fond",
 "{h:soft_smile}So, you know. I complain about the walls being thin. {h:look_away}But.", 0.9),
("b08", "ranting, comic timing",
 "{h:count}And to get this apartment, by the way? Tax returns. Letter from my boss. Forty times the rent in income. {i:stairs_line}There were thirty people in line on the stairs. One girl brought muffins.", 0.5),
("b09", "deadpan, bitter, then regretful",
 "{h:annoyed}I hated her so much.", 0.8),
("b10", "small, regretful",
 "{h:cu_sad}I should've brought muffins.", 1.1),

# ───────────────────────────── 3. THE TRAIN
("c01", "energetic, observational",
 "{bg:platform}{h:neutral}And then there's the train. {h:explain}Everybody's on the train. {i:subway_car}You got a guy in finance, you got a nurse coming off a double, you got a kid doing his homework on his knees.", 0.4),
("c02", "impressed, awestruck",
 "{i:eyeliner}You got a woman putting on liquid eyeliner. On the Q. Over the bridge. While it's moving. {h:excited}And it's perfect! {h:point_viewer}That's surgery. She should be operating on people.", 0.7),
("c03", "conspiratorial, mock serious",
 "{h:lean_in}And there's rules. Nobody tells you the rules. {h:finger_up}Like, if it's rush hour, and every car is packed, {i:empty_car}and one car is empty? {h:palms_out}You do not get in that car.", 0.5),
("c04", "deadpan, ominous, funny",
 "{h:cu_serious}You don't ask why. You don't investigate. That car is empty for a reason, {h:smirk}and the reason is gonna be with you all day.", 0.7),
("c05", "quick, dry",
 "{h:mimic_yell}And if somebody yells, \"It's showtime!\" {i:showtime}You protect your face.", 0.8),
("c06", "disgusted and amused",
 "{h:exhausted}And it's late. And it's loud. And in August, the platform... {h:disgust}have you ever been inside somebody's mouth? {h:laugh}It's that.", 0.6),
("c07", "exasperated, building to a punchline",
 "{h:hands_up}And then the announcement comes on, and it's the most important information of your life, {h:deadpan}and it sounds like a man eating a sandwich in a hurricane.", 1.2),

# ───────────────────────────── 4. RAYMOND
("d01", "quieter, more serious, careful",
 "{bg:evening}{h:hair}Okay. So, here's the part people get weird about.", 0.6),
("d02", "honest, sober, low",
 "{h:serious}There's a lot of people here in real trouble. And you see it. You don't see it on the news. You see it on the way to get a bagel.", 0.6),
("d03", "sober, plain, unhurried",
 "{i:grate}There's people sleeping on the grates, because the steam's warm. {i:corner_lean}There's somebody folded in half on the corner, still standing, just gone, in the middle of a Tuesday. {i:playground}There's needles in the little park where the kids go.", 0.8),
("d04", "honest, a little defensive",
 "{h:hug_self}And some of it's scary. I'm not gonna lie to you and be cool about it. {h:cu_serious}I've been followed. I've switched cars. {h:explain}I've been screamed at by a guy who was, I think, screaming at somebody who wasn't me.", 0.6),
("d05", "amused, self-mocking",
 "{h:thumb_side}I had a man follow me two blocks asking for a dollar. And I finally give him the dollar, and he looks at it, and he goes, {h:mock}\"That's it?\" {h:laugh_cover}And I said sorry! I apologized!", 0.9),
("d06", "softening, thoughtful",
 "{h:look_away}But then... there's this guy outside my station. {i:raymond_far}His name's Raymond. I walked past him for about a year before I knew that. {h:phone_face}A whole year, I did the face. You know the face. The, oh, I suddenly have a very important text, face.", 0.7),
("d07", "storytelling, gently amused",
 "{h:neutral}And one morning it's pouring, {i:umbrella}and I'm fighting with my umbrella, and I'm losing. And he goes, {i:raymond_cu}\"Red. Turn it into the wind.\"", 0.7),
("d08", "surprised, warm",
 "{h:wide_eyes}And it works! {h:soft_smile}And he goes, {i:raymond_cu}\"Thirty years in roofing.\"", 0.9),
("d09", "quiet, serious, slow",
 "{h:cu_serious}Thirty years in roofing. {h:count}And then he fell. And then there was the back, and then there were the pills, and then there weren't any pills. {h:look_down}And then there was the other thing.", 0.8),
("d10", "quiet, plain, emotional underneath",
 "{h:serious}And that's it. That's the whole story. It's, like, four steps. {h:cu_sad}It's not a different kind of person. It's four steps.", 1.1),
("d11", "honest, subdued",
 "{h:shrug}And I don't have a nice ending for that. {i:raymond_empty}Some weeks he's there, and some weeks he's not. And when he's not, I feel sick until he is.", 0.6),
("d12", "small, tender, a little joke",
 "{h:hands_pockets}I don't fix anything. I bring him a coffee. {i:raymond_coffee}He takes five sugars. {h:smirk}Which, I do have thoughts about.", 0.9),
("d13", "low, confessional, serious",
 "{h:cu_serious}But the thing that scares me, more than any guy yelling? {h:serious}Is how good you get at not looking. {h:look_away}And you have to, a little. Or you'd never get to work.", 0.6),
("d14", "very quiet, intimate",
 "{h:look_down}But you gotta watch it. Because one day you step around somebody like he's a puddle. {h:cu_sad}And you're thinking about lunch.", 1.6),

# ───────────────────────────── 5. NINE MINUTES
("e01", "picking back up, dry disbelief",
 "{bg:avenue}{h:neutral}And then you walk, like, nine minutes. {h:brow}Nine. {i:handbag}And there's a store that sells one handbag. One. In a room the size of my building.", 0.5),
("e02", "deadpan",
 "{h:annoyed}It has its own lighting. {h:deadpan}The handbag has better light than I do.", 0.8),
("e03", "observational, rolling",
 "{h:explain}And that's the thing I can't explain to people. It's all on top of each other. {i:storefronts}There's a fourteen dollar juice place next to a check cashing place, and there's a line at both. {i:doorman}There's a doorman holding an umbrella over a dog.", 0.5),
("e04", "fast, then sheepish",
 "{i:delivery}There's a delivery guy going the wrong way up the avenue, in the sleet, with somebody's pad thai, because somebody... {h:guilty}okay, me... didn't feel like putting on pants.", 0.8),
("e05", "playful, rhythmic list",
 "{i:crowd}You got the tourists, looking up. You got the commuters, looking down. And you got the artists, looking... {h:smirk}for a roommate.", 0.7),
("e06", "warm, affectionate, building",
 "{h:explain}And everybody's mad, and everybody's in the way. {h:finger_up}But if you drop your groceries? {i:oranges}Four strangers will stop, pick up every single orange, and insult you while they do it. {h:mock}\"What'd you buy so many oranges for?\"", 0.6),
("e07", "warm, fond",
 "{h:hands_chest}That's love. {h:soft_smile}That's what it sounds like here.", 1.2),

# ───────────────────────────── 6. A DOOR MARKED NO
("f01", "lighting up, excited",
 "{bg:mural}{h:excited}And the art. Oh my God. Okay. {h:lean_in}So I go to this thing in a basement in Bushwick, under a place that fixes transmissions. {i:door_no}You go in through a door that just says, \"No.\"", 0.5),
("f02", "deadpan",
 "{h:brow}Just, \"No.\"", 0.6),
("f03", "storytelling, skeptical then sincere",
 "{i:basement}And there's sixty people down there, and a woman with a saxophone and, like... a box fan? {h:arms_crossed}And I'm thinking, all right, I'll give this ten minutes.", 0.7),
("f04", "laughing at herself, moved",
 "{h:teary}And forty minutes later, I'm crying. At a fan! {h:laugh}I can't tell you what happened. {h:soft_smile}I just know I went back up those stairs different.", 0.6),
("f05", "delighted, emphatic",
 "{h:hands_up}And that's a Wednesday! You can do that on a Wednesday! {i:museum}You can go stand in front of a Van Gogh on your lunch break, next to a guy who's secretly eating almonds.", 0.6),
("f06", "admiring, building to a punchline",
 "{h:explain}There's this woman on my block, she's gotta be eighty. {i:leopard}Leopard coat, pink hat, sneakers, and she walks like there's a runway under her. {h:hands_chest}And I said to her, I love your coat. {h:proud}And she goes, \"I know.\"", 0.9),
("f07", "quiet delight",
 "{h:smirk}\"I know.\" {h:think_up}I think about that once a week. {h:point_viewer}That's who I wanna be.", 0.8),
("f08", "amused, painting a picture",
 "{h:thumb_side}And even the walls. Somebody painted this whole mural by me, took 'em a month. {i:mural_wall}Two days later, somebody tagged it. Then somebody drew a heart around the tag. And then somebody put up a poster for a lost parrot.", 0.5),
("f09", "fond",
 "{h:soft_smile}It's like the whole city's one long argument, and everybody's got a marker.", 0.8),
("f10", "hushed, full of wonder",
 "{h:look_up}And you gotta remember to look up. {i:stone_faces}Because right over the vape store, there's this row of stone faces. And a hundred years ago, some guy hung off a scaffold, and gave every one of them a different nose.", 0.6),
("f11", "tender, quiet",
 "{h:hands_chest}For who? For nobody. {h:cu_soft}For you. If you look up.", 1.3),

# ───────────────────────────── 7. THREE A.M.
("g01", "low, late night, amused",
 "{bg:night}{h:hands_pockets}And it never stops. {h:lean_in}It's three in the morning, I can't sleep, I put a coat on over my pajamas, {i:bodega_out}and I go to the bodega. {h:wide_eyes}And it's full!", 0.5),
("g02", "observational, delighted",
 "{i:drag_queens}There's two drag queens splitting a bacon, egg and cheese, heartbroken about something. {i:lemon}There's a guy buying one lemon. {h:hands_up}Who needs one lemon at three A.M.? {h:smirk}I wanted to follow him home.", 0.6),
("g03", "deadpan",
 "{i:cat}There's a cat, asleep on the bread. And nobody says anything, {h:shrug}because the cat works there.", 0.8),
("g04", "storytelling, quietening",
 "{i:hamid}And Hamid's behind the counter, and he doesn't even look up. And he goes, \"You're not sleeping again.\"", 0.8),
("g05", "voice catching, vulnerable",
 "{h:cu_soft}And I almost lost it. {h:look_down}Because I'm eight hundred miles from my mother, and the guy at the deli knows I'm not sleeping.", 1.0),
("g06", "quiet, lonely, honest",
 "{h:serious}That's the thing nobody tells you. You can be so lonely here. {i:lonely_window}You can go a whole weekend and not say one word out loud, with eight million people on the other side of the wall.", 0.7),
("g07", "soft, warm",
 "{h:soft_smile}And then somebody hands you a tea {i:tea}that you didn't order.", 1.4),

# ───────────────────────────── 8. THE COW
("h01", "exhausted, honest",
 "{bg:street_noise}{h:exhausted}But I'm tired. {h:hair}I get so tired. Everything's a fight. Laundry's a fight. {i:laundry}I carry it four blocks, in the rain, like a body.", 0.6),
("h02", "wry, weary",
 "{h:annoyed}You say, how are you, and people say, {h:mock}\"Busy.\" {h:deadpan}Like it's a feeling.", 0.7),
("h03", "building frustration, comic rant",
 "{h:count}And about every six weeks, I hit the wall. {i:jackhammer}There's a jackhammer, there's a siren, there's something dripping on me. {h:look_up}There's always something dripping, and it's never raining. {h:hands_up}And I go, that's it! I'm out!", 0.5),
("h04", "dreamy, determined, funny",
 "{h:think_up}I'm gonna go live somewhere with a porch. I'm gonna have a dishwasher. {i:cow}I'm gonna know a cow.", 0.9),
("h05", "calm, then uneasy",
 "{h:palms_out}And I did it! I went upstate. My friend has a house, and it's gorgeous, it's all trees. {i:upstate_bed}And I'm lying there, first night, in the perfect dark, and I'm thinking... what was that?", 1.0),
("h06", "deadpan, hushed",
 "{h:cu_wide}It was nothing. {h:deadpan}That was the problem. It was nothing.", 0.8),
("h07", "self-mocking, laughing",
 "{h:explain}I made it two days. On the third day I drove forty minutes for a bad bagel. And I told the guy it was a bad bagel, {i:bagel_guy}and he was so hurt. {h:laugh}I can't live with those people! They're too nice! {h:smirk}I'd kill them.", 1.2),

# ───────────────────────────── 9. THE BRIDGE
("i01", "quiet, tender, slow",
 "{bg:rooftop}{h:soft_smile}So you come back. {i:bridge_train}And the train's going over the bridge, and it's that hour when everything's kinda blue, and all the windows are coming on.", 0.7),
("i02", "quiet, knowing",
 "{h:look_away}And you know better. You know what's down there. {h:smirk}You know what it smells like. {h:serious}You know what it costs.", 0.7),
("i03", "tender, intimate",
 "{i:windows}But every one of those windows is somebody. Somebody's burning rice. Somebody's getting dumped. Somebody's playing the same eight bars.", 0.9),
("i04", "overcome, affectionate, laughing softly",
 "{h:hands_chest}And I get this feeling in my chest, like... {h:teary}ugh. There you are. {h:laugh_cover}You jerk.", 1.0),
("i05", "quiet, honest, clear-eyed",
 "{h:cu_soft}And it's not that it loves you back. It doesn't. {h:shrug}It doesn't know you're here. {h:look_away}But every once in a while, it kinda looks up. And it goes, {i:raymond_cu}\"Red. Turn it into the wind.\"", 1.8),
("i06", "light, done, casual",
 "{h:neutral}So. {h:soft_smile}That's what it's like.", 1.1),
("i07", "distracted, lowering her voice, stunned",
 "{h:look_off}Oh my God. {h:point_off}That's him. That's the guy.", 0.9),
("i08", "whispering, delighted",
 "{h:cu_wide}There's two pigeons now.", 0.5),
("END", "", "{i:two_pigeons}", 3.4),
("CARD", "", "{i:endcard}", 4.5),
]

if __name__ == "__main__":
    import re, collections
    c = collections.Counter(); words = 0
    for _id, style, text, gap in LINES:
        c.update(re.findall(r"\{(\w+:\w+)\}", text))
        words += len(re.sub(r"\{.*?\}", " ", text).split())
    print("words", words, "pauses %.0fs" % sum(l[3] for l in LINES), "cuts", sum(c.values()))
    for k in ("h", "i", "bg"):
        names = sorted(x[len(k)+1:] for x in c if x.startswith(k + ":"))
        print(k, len(names), " ".join(f"{n}x{c[k+':'+n]}" for n in names))
