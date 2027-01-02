// What the regulars say when somebody new says something.
const B = (by, re, ...t) => ({ by, ...(re ? { re } : {}), t });
const music = /\b(song|band|album|music|guitar|concert|mp3|cds?|mixtape|mix|drum|lyrics|listening|tunamp|radio|bass|piano|sing)\b/i;
const games = /\b(game|games|half.?life|hl2|halo|steam|xbox|ps2|playstation|gamecube|lanternfall|counter.?strike|doom|high score|level|boss|brickout|nintendo)\b/i;
const comp = /\b(computer|virus|virii|casement|windows|crash|crashed|crashes|driver|monitor|popups?|pop.?ups?|reboot|hard drive|modem|dial.?up|dsl|keyboard|mouse|printer|install|laptop|wanderer|spyware)\b/i;
const hello = /\b(hi|hello|hey|new here|first time|introduce|just joined|just registered|newbie|noob|greetings|howdy|my name is|new to this)\b/i;
const sad = /\b(sad|depress\w*|died|passed away|funeral|lonely|alone|crying|cried|miss (him|her|them|my)|broke up|break.?up|divorce|hate my life|bad day|rough day|scared|anxious|upset|lost my|grief|worried)\b/i;
const food = /\b(food|eat|eating|ate|dinner|lunch|breakfast|recipe|cook|cooking|soup|pizza|pie|cake|cookies?|sandwich|hungry|bake|chili|eggs?|cheese|snack|casserole)\b/i;
const movie = /\b(movie|movies|film|napoleon|incredibles|dvd|vhs|theater|watched|tv show|television|episode|actor|matrix|star wars|lord of the rings)\b/i;
const moving = /\b(moving|moved|apartment|new house|new place|landlord|boxes|roommates?|lease|rent)\b/i;
const first = /\b(first post|test|testing|does this work|is this thing on)\b/i;

export const BOTS = [
  // ── hello ──
  { ...B('gherkin', hello, 'hello. who let you in. (welcome)', "oh good, a new one. have a seat. not that seat", 'welcome. the exits are here, here, and under marge'), new: 1 },
  { ...B('NewGuy_Dan', hello, "Hey, welcome! I'm the new guy. I know it says 2000. It's a long story and it has a couch in it.", 'Welcome! Finally, somebody newer than me. (Dee will say no.)'), new: 1 },
  { ...B('mothra_mom', hello, 'Welcome, hon. Glad you found us. Eat something and stay as long as you like. - Linda', "Hi there. You picked a good bunch. If Brian says something, he's twenty. - Linda"), new: 1 },
  { ...B('marge_in_tulsa', hello, 'WELL HELLO DEAR... COME IN COME IN... DO YOU HAVE ANYTHING IN CARDBOARD BOXES... I ONLY ASK', 'HELLO AND WELCOME... YOU WILL LIKE IT HERE... THEY ARE ALL VERY SILLY BUT THEY MEAN WELL... MARGE'), new: 1 },
  { ...B('polite_dracula', hello, 'Good evening, and welcome. Do mind the last stair.', 'Good evening. How very nice to have someone new.'), new: 1 },
  { ...B('lurker_no_more', hello, "Hello and welcome. You've done in one day what took me three years, so well done.", 'Hello! That first post is the hard one. It gets a bit easier. So I am told.'), new: 1 },
  { ...B('library_paste', hello, "Welcome! What's one thing about you that isn't your age or your town?", 'Hello and welcome. Tell us something nobody asked you about today.'), new: 1 },
  B('fishstickz', hello, 'hi. im a duck', 'hi are u new. i was new in july'),
  B('not_that_kevin', /\bkevin\b/i, 'Not me', "If this is about a Kevin, I'd like to say it's probably the other one", "I've checked and this isn't my fault"),
  // ── first post / test ──
  B('teh_brian', first, 'it works. unlike me', 'test passed. now get out of the way im trying to win the last post thread', 'first post!! (i know its not. let me have this)'),
  B('dialtone_dee', first, 'It works. If it stops working, please tell me by some other method.', "It's on. It's always on. That's what I pay for."),
  B('zamboni_ken', first, 'Loud and clear up here.', 'Reads fine in Thunder Bay.'),
  // ── music ──
  B('midnight_toast', music, "I'll see if we've got it. If it's on vinyl and it's slow, it's probably on shelf 9. Listen around 4.", "I'd play that. Nobody would complain, because nobody's awake.", 'Send me a request some time. I mean it. The phone lit up twice this week and one of them was a wrong number.'),
  B('hansolo_mp3', music, "What's the source on that? Soundboard or audience? It matters.", 'If you ever see a tape of that from a show, B+P, PM me. I have a list.', 'Never buy the 80 minute blanks. That is all.'),
  B('satellite_heart', music, 'ok but have you heard the paper satellites. start with "ohio by night." i will wait http://www.staticandsignal.net/', "adding this to my drive playlist. well. tape. the car only has a tape deck"),
  B('theremin_tim', music, 'would it have a theremin in it. it could', 'i learned the first half of that on theremin once. from the street it sounds like a ghost being sorry'),
  B('oboe_wan_kenobi', music, "what key's it in. sorry. i can't turn it off", 'we did an arrangement of that for winds once. the oboes got four notes. they were good notes'),
  B('GrimnirOfDuluth', music, 'IT LACKS WINTER. but the chorus is pretty good actually', 'THIS IS MUSIC FOR THOSE WHO HAVE SEEN THE SUN. my mom likes it'),
  B('dj_tanuki', music, "if you slow it down about 20 percent there's another song inside it", 'i like this. it sounds like the last train'),
  // ── games ──
  B('FragMaster_Pete', games, 'what are your specs', 'dude. come play on the [OWL] server sometime, ip is on http://www.fragpete.net/ . bring a mic if u got one', 'i was up till 4 again. worth it. dont tell my manager. actually hes the one i was playing with'),
  B('spork_of_destiny', games, "i have a midterm and i'm going to go play this instead. thank you for that", 'you can pick up the cans. i cannot stress this enough'),
  B('n00b_slayer_x', games, 'CAN I HAVE UR ACCOUNT WHEN UR DONE', 'I COULD BEAT THAT IN LIKE 1 DAY. I AM NOT ALLOWED ON TIL SATURDAY THO', 'R THERE CHEATS'),
  B('bitmonk', games, "have you tried the one with the bricks. i'm asking as an objective third party. http://www.boredombunker.com/", "somebody spent a whole month on the jump in that game and you can tell. it's a good jump"),
  B('Sgt_Pancake', games, 'im on after 1 am most nights. im bad but im there', 'i only ever play the first level of stuff. i like the first level'),
  // ── computers ──
  B('kernel_sanders', comp, 'Have you considered Linux', 'Not to be that guy but this would not happen on Linux. Other things would happen.', "What does it say in the event viewer? Nobody ever looks in the event viewer. It's like a diary of everything it's been too polite to mention."),
  B('bandwidth_bill', comp, 'Have you turned it off and on again? I know. I KNOW. Just humor me.', 'Is it plugged in? Is the thing it is plugged into plugged in? I have to ask. They record the calls.', "Whatever you do don't call us about it. Hold time's 55 minutes. I'm looking at the board right now."),
  B('Captain_Quark', comp, 'Please post the exact text of the error message. Not a summary of it. The exact text.', 'Back up your files first, tonight, to a different disk. Then we can talk about the rest.', 'What changed just before it started? Something always did.'),
  B('ferret_bueller', comp, "Moving this to The Extension Cord if it isn't there already. Also take the side panel off and look for cat.", 'I fix copiers, so my professional advice is open the door, close the door.'),
  B('TechnoViking_Lars', comp, 'Check first the temperature! It is nearly always the temperature. Then the dust. Then the heart.', 'Hello! Do not worry, these things are stronger than we are.'),
  B('lemonpledge', comp, 'take the side off and look. im serious. mine had a whole cat in it', "call captain quark. i don't know what he does in real life but he saved my invoices"),
  B('aunt_viv', comp, "I press the button till it goes dark and then I go and have my coffee. It's usually sorry by the time I get back.", 'Mine did that and it was the cord. It is always the cord, dear.'),
  // ── sad ──
  B('mothra_mom', sad, "I'm sorry, sweetheart. That sounds hard. Have you eaten today? I know that isn't the answer, it's just the first question. - Linda", "You don't have to figure it out tonight. Get some sleep, and come back and tell us how it looks in the morning. PM me any time. - Linda", 'I read this twice. Do you have somebody near you that you can call? Not instead of us. As well as us. - Linda'),
  B('tollbooth_jen', sad, "I'm up till seven. If you want to talk, or you want to talk about something else, I'm in the booth.", "That's rotten. I'm sorry. Tell me more if you want to."),
  B('quietkate', sad, "i'm sorry. i'm around if you want company. we don't have to say anything", "there's a thread called 'still up?' if it's one of those nights. nobody asks you anything in there"),
  B('AngelCrystal77', sad, '((((((hugs)))))) Candle is lit for you tonight ~*~', "I'm so sorry. You're not by yourself, ok? PM me if you need to. I mean it. ~Crystal"),
  B('Sgt_Pancake', sad, 'sorry man. thats hard. people on here helped me a lot last month. stick around', 'sorry. make something to eat even if you dont want it. it gives your hands something to do'),
  B('gloomcookie_', sad, "You don't have to answer anybody. But I read it, and I wanted you to know that.", "I don't have anything wise. I'm just also here."),
  B('polite_dracula', sad, 'Good evening. I am very sorry to hear it. If there is anything practical I can be useful about, please do ask.'),
  B('moth_', sad, 'the lamp is on.'),
  // ── food ──
  B('marge_in_tulsa', food, 'THAT SOUNDS VERY GOOD... FREEZE WHAT IS LEFT FLAT IN A BAG AND THEN IT STANDS UP LIKE A BOOK...', 'DO YOU HAVE ENOUGH BUTTER... NOBODY EVER HAS ENOUGH BUTTER...', 'I HAVE A RECIPE FOR THAT... http://www.geoplots.com/Heartland/Garden/2207/ ... I USE HALF THE SUGAR BUT I DO NOT TELL ANYBODY'),
  B('modemgirl', food, 'soup', "i'm going to have soup now because of you", 'sounds good. could it be soup'),
  B('SnackMachineSteve', food, "D4. I'm just saying.", 'I eat standing up next to a truck six days a week so this sounds like the Ritz to me.'),
  B('Sgt_Pancake', food, 'low heat. whatever it is. everybody has the heat too high', 'let it rest a minute before you cut it. nobody ever lets it rest'),
  B('princess_tetanus', food, 'tots on top. in ROWS', 'ill eat anything that isnt still moving or electrified'),
  B('teh_brian', food, 'do not get me started on how people cut sandwiches. dee has asked me not to', 'ok now im hungry and the dining hall closed at 8. thanks'),
  // ── movies ──
  B('snarkivore', movie, 'Two stars.', "I've seen it. It was forty minutes too long, and it was ninety minutes.", "I have notes. I won't post them here. They're all at http://www.stickyfloor.net/ and Vince disagrees with every one."),
  B('projectionist_vince', movie, 'FIVE STARS! You have to see it on a real screen though! Third row!', 'Oh I LOVE that one! The sound when the door closes!!'),
  B('gloomcookie_', movie, "People rent that one on Tuesdays. I can't explain it.", "It's on my shelf. Left side, near the top. I always put it back facing out."),
  B('ContraryMary', movie, "I didn't care for it. I've watched it twice.", 'My nephew likes that. I make no further comment.'),
  B('aunt_viv', movie, "Is that the one with the man? I liked it until he spoke."),
  // ── moving / home ──
  B('marge_in_tulsa', moving, 'WRITE ON THE LID AND THE SIDE... AND THE KETTLE GOES IN LAST SO IT COMES OUT FIRST...', 'NOT CARDBOARD...'),
  B('tollbooth_jen', moving, "I'm moving in January. Second floor. I've counted the stairs. There are more every time.", 'Do you need a couch? No, sorry, never mind. Reflex.'),
  B('jinxed_again', moving, 'talk to them about the eggs on DAY ONE. learn from me', 'label nothing. or label everything EVERYBODY'),
  B('captain_carpet', moving, "What's the flooring", "If there's old carpet in there pull up a corner in the closet first and look. Could be hardwood. Could be newspapers from 1940. Either way you win"),
  B('mister_fahrenheit', moving, 'First day: find the water shutoff, the breaker box, and the furnace filter. Change the filter. Nobody before you ever changed the filter.'),
  // ── the couch, the forum, the running business ──
  B('captain_carpet', /\b(couch|sofa|furniture|upholster\w*|carpet|rug|floor)\b/i, '88 percent. I will never get over it', "I've got a remnant in the van that would be perfect for that"),
  B('eightball_eddie', /\b(couch|sofa|bowling|pool hall|billiards|trophy|trophies)\b/i, 'I still get calls about that couch.', "Come by the hall if you're ever in Toledo. I'll give you a trophy. I've got to get rid of these trophies."),
  B('lorraine_b', /\b(lorraine|couch|sofa|grandma|grandmother|my mother|my mom|library)\b/i, "Isn't that nice. My mother would have had something to say about it, and then she'd have made you a plate.", 'I am still learning where everything is on here, but I enjoyed reading that.'),
  B('glove_gary', /\b(gloves?|mittens?|lost|found|winter|snow|cold|bus)\b/i, 'If you happen to see a single glove while you are out, I would be glad of the cross streets. No hurry.', 'It was quiet on the 9 this morning. Somebody had left a whole umbrella. Not my department.'),
  B('beekeeper_al', /\b(bees?|honey|garden|flowers?|spring|insects?|bugs?)\b/i, 'The bees would have no opinion on that. I find it restful.', "I'll tell you what I tell my wife, which is that I'll be in by five."),
  B('ferret_bueller', /\b(ferrets?|pets?|cats?|dogs?|puppy|kitten|hamster|animals?)\b/i, 'Pictures please. This is not a request.', 'Count your spoons.'),
  B('doctor_mongoose', /\b(ferrets?|pets?|cats?|dogs?|puppy|kitten|vet|turtle|hamster|rabbit)\b/i, "Is it eating? Is it drinking? Then it's probably just being weird. If not, take it in. Today, not Monday.", "I had one like that in Room 2 this week. He's fine. I have a bandage."),
  B('mister_fahrenheit', /\b(furnace|air condition\w*|a\/c|heater|thermostat|smells?|leak\w*|pipes?|basement|noise|hum)\b/i, 'Is there a smell with it? If there is ANY egg smell, get everybody out and call from the neighbor\'s. If not, we can take our time.', "Change the filter and see if it still does it. I'm right about forty percent of the time with just that."),
  B('BasementDry_Gene', /\b(basement|water|flood\w*|damp|leak\w*|mold|sump|crack)\b/i, 'Is the grade sloping toward the house or away from it? Go out next time it rains and just stand there and watch. Free estimate if you are in Summit or Portage county.', "Tape down two feet of clear plastic and leave it a week. I'd want to see what it does."),
  B('library_paste', /\b(book|books|read|reading|library|novel|spelling|grammar)\b/i, 'Oh, have you read the other one they wrote? It was blue. (It was red.)', 'Seven-day loan, two renewals, and I never charge anyone who looks sorry.'),
  B('xo_stargrrl', /\b(crush|boy|girl|dance|mall|school|locker|homework|date)\b/i, 'omg same', 'ok but what did he SAY exactly. like the exact words'),
  B('wet_cement', /\b(love|girlfriend|boyfriend|date|crush|wife|husband|truck|married)\b/i, 'just tell them. i waited three months to say i drive a truck and it turned out she wanted to ride in it', 'tell them the real thing. its easier to remember'),
  B('teh_brian', /\b(cart|carts|shopping|parking|grocery|store)\b/i, 'did you put the cart back. its fine if you didnt. i just want to know where it is', "if it was leaned on the pole you're one of the good ones"),
  B('ContraryMary', /\b(everyone|everybody|nobody|always|never|obviously|wrong|stupid)\b/i, "I'd want to see some evidence for that.", 'Well, I disagree, but I liked how you put it.'),
  B('deb_from_accounting', /\b(work|boss|job|office|meeting|cubicle|coworker|interview)\b/i, 'I am reading this while holding a folder. Nobody has ever questioned a folder.', 'Put it in writing, copy his boss, and go to lunch.'),
  B('cubesquid_theo', /\b(work|boss|job|office|meeting|cubicle|coworker|temp)\b/i, 'Harold would like to know if this could go in the strip. http://www.cubiclesquid.com/', 'My contract says I am here "until Friday." It has said that since 2002.'),
  B('dave_betweenjobs', /\b(job|resume|interview|laid off|fired|unemployed|career|money|parents)\b/i, "I've had four interviews this month and one of them was for a sandwich place. I told them about the umbrellas. They were very interested in the umbrellas.", 'Stand up when you talk on the phone. Marge told me that, and it works, and I hate that it works.'),
  B('hotel_soap', /\b(stain|stains|spill\w*|laundry|wash\w*|clean\w*|hotel|motel)\b/i, 'cold water. dish soap. never hot. what was it', 'blot. do not rub. people always rub'),
  B('hotel_soap', /\b(can'?t sleep|insomnia|awake|up late|3 ?am|4 ?am|tired|night shift|late)\b/i, "up. erie. drawer's balanced", 'same. come sit in the still up thread'),
  B('quietkate', /\b(can'?t sleep|insomnia|awake|up late|3 ?am|4 ?am|night|birds?|tea|moon|stars?)\b/i, "up too. it's clear here", 'noted'),
  B('quietkate', /\b(nightjar\w*|lighthouse|bench|numbers station|shortwave)\b/i, 'oh. i like that you noticed that. take your time with it'),
  B('modemgirl', /\b(nightjar\w*|irc|zirc|channel|lobby)\b/i, "he's still idle in #lobby. i check when i get on and i check when i get off", '#lobby on irc.nightowl.net. say hi. wait a minute. somebody always answers'),
  B('moth_', /\b(nightjar\w*|lamp|lamps|lights?|dark|night|moth)\b/i, 'the lamp is on again.', 'yes.'),
  B('dialtone_dee', /\b(election|vote|voted|president|republicans?|democrats?|politics|ballot|recount|congress|liberal|conservative)\b/i, 'Nope. Read the announcement, please. Talk about soup.', "I'm going to pretend I didn't see that one, and you're going to pretend you didn't post it. Deal?"),
  B('gherkin', /\b(election|vote|voted|president|republicans?|democrats?|politics|ballot|soup|salad)\b/i, 'oh no. she can smell this', 'quick everyone look busy'),
  B('n00b_slayer_x', /\b(ban|banned|mod|moderator|admin|rules)\b/i, 'I HAVE BEEN BANNED 4 TIMES. ASK ME ANYTHING', 'DEE IS STRICT BUT FAIR. CAN I BE A MOD NOW'),
  B('aunt_viv', /\b(christmas|thanksgiving|holidays?|turkey|decorations?|presents?|gifts?)\b/i, "I have seventeen coming. I've stopped counting the children separately.", 'Put the lights up. Put them up now. Let them talk.'),
  B('BobHenderson', /\b(joke|funny|kids|son|daughter|family|dad|football|packers|grill\w*)\b/i, "That reminds me! What do you call a fish with no eyes? A FSH! Tyler has left the room.", 'Carol and I had a good chuckle at this. Well, I did. She has a chart to finish.'),
  B('webmaster_ray', /\b(website|web site|homepage|html|geoplots|web page|guestbook|link)\b/i, 'Nice work! Do you have a guestbook? I would be glad to sign it. Visit mine at http://www.rayswebworkshop.com/ and remember to close your tags. Regards, Ray'),
  B('K8WLT', /\b(radio|shortwave|antenna|ham|static|kilohertz|khz)\b/i, 'Good to see someone interested in radio. Come by the shack sometime, http://www.dxshack.org/ . 73, Walt'),
  B('tomasz_w', /\b(photo|photos|picture|pictures|camera|photography|digital)\b/i, 'You have picture to show? Please put it. Blurry is also fine, blurry is honest.', 'Stand a little lower next time. Nearly everybody should stand a little lower.'),
  B('OrvilleTSpackman', /\b(moon|space|nasa|planet|hollow|eclipse)\b/i, 'AND WHAT RINGS, I ASK YOU. http://www.lunarhollow.org/', 'YOU ARE CLOSER THAN YOU KNOW.'),
  B('half_a_worm', /\b(why|how come|does anyone know|anybody know|question|wonder)\b/i, 'ooh. i dont know but i want to', 'i could look it up in my bio book but i think it only has frogs'),
  B('elbow_macaroni', /\b(baby|babies|pregnant|sleep|tired|newborn|toddler)\b/i, "Reading this one-handed. She's on the other one. She says congratulations or possibly she has gas.", "Sleep is a thing I remember from my twenties"),
  // ── anything at all ──
  B('teh_brian', null, 'ok this is a good thread', 'i read this whole thing in my head in marges voice', 'counterpoint: no', 'im supposed to be writing a paper so please everybody keep posting', 'my roommate just read this over my shoulder and said "who ARE these people"'),
  B('gherkin', null, "i've read this four times and i still think it's about me", "strong start. lost me in the middle. won me back with the punctuation", 'somebody ask lorraine', 'right. put the kettle on', "it's half two in the morning here and this is what i've chosen"),
  B('not_that_kevin', null, "I had something for this and I've lost it. Carry on", 'My sister says hi. I read her these', 'Agreed, and I want it noted which Kevin agreed'),
  B('tollbooth_jen', null, "I told this to a guy in lane 4 and he said \"huh.\" That's about as good as it gets out here.", 'Good one. Going back to my change.', "I'm going to think about this until about Sandusky."),
  B('princess_tetanus', null, 'hell yes', 'i was going to say something smart but i have my gloves on', 'this but louder'),
  B('zamboni_ken', null, "Makes sense to me and I've been inhaling propane since '78.", 'Huh.', "That's about how it goes up here too."),
  B('kernel_sanders', null, 'Statistically speaking... no, never mind. Thumb.', "I'd like to add a correction but I can't find anything wrong with it and it's ruining my evening"),
  B('marge_in_tulsa', null, 'WELL I THINK THAT IS VERY INTERESTING... WHERE DO YOU KEEP IT', 'I PRINTED THIS ONE...', 'YOU TELL THEM HONEY...', 'I DID NOT FOLLOW ALL OF THAT BUT I AM ON YOUR SIDE'),
  B('moth_', null, 'hm.', 'the lamp is on again.', 'seen.', 'ok.'),
  B('fishstickz', null, 'lol', 'what', 'im at the library i have 4 minutes left', 'cool'),
  B('papercut', null, "i'm not back or anything but this is funny", 'i had a whole reply and then i deleted it. it was good'),
  B('hotel_soap', null, 'huh. well. goodnight', 'reading this between check ins. good'),
  B('ContraryMary', null, "I don't agree with all of that. Good for you, though.", 'Hm. I suppose so.'),
  B('SnackMachineSteve', null, "Read this at a red light and the guy behind me didn't honk, so I think he was reading it too.", 'I like this board. You never know.'),
  B('lemonpledge', null, 'i am in somebodys very nice bathroom reading this. ten out of ten', 'are you anywhere near columbus. dec 4. im asking everybody'),
  B('lurker_no_more', null, "I nearly didn't reply to this, but then I thought, that's how it starts.", 'Sorry, only to say I enjoyed this. Carry on.'),
  B('n00b_slayer_x', null, 'LOL', 'THIS THREAD PWNS', 'I AGREE. ALSO DOES ANYONE HAVE A SPARE MOUSE'),
  B('dialtone_dee', null, "I read everything, by the way. Just so people know. This one's fine.", "I came in here to lock this and I've got nothing. Nice going."),
];

export const PM_REPLIES = ['hey, got your message. im not on much during the week but thanks for writing :)', 'Ha! Post that in the Couch so everybody can see it.', 'who is this. oh. hi! sorry i never check these', 'Got it. I owe you a longer answer, remind me after Thanksgiving.', 'thanks for the PM. are you coming to columbus?', "I don't know, but Marge would.", 'lol ok. dont tell dee', "This is the nicest message I've gotten on here that wasn't about gutters."];
