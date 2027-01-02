// The other people on JotJournal: a freshman, a knitter, a sandwich man, somebody who only takes quizzes,
// somebody who is always about to start posting again, and a few who made an account so they could comment.
const quiz = (title, result, pct, text, color, after = '') => `<table width=340 cellpadding=8 cellspacing=0 border=2 bordercolor="${color}" bgcolor="#ffffff"><tr><td align=center bgcolor="${color}"><font face="Arial" size=2 color="#ffffff"><b>${title}</b></font></td></tr><tr><td align=center><font face="Arial" size=5 color="${color}"><b>${result}</b></font><br><font face="Arial" size=1 color="#333333">${pct}</font><br><br><font face="Verdana" size=1 color="#333333">${text}</font><br><br><font face="Arial" size=1><a href="http://www.quizgoblin.com/">Take this quiz at QuizGoblin</a></font></td></tr></table>${after}`;

const matt = {
  nick: 'matt_in_304', name: 'Matt', title: 'dispatches from 304', sub: '(the smell is dale)', loc: 'Northfield State University, United States', born: '1986-07-19', made: '2004-08-28', acct: 'Free Account', layout: 'plain', scheme: 'slate', theme: 'face',
  pics: { default: 'up_frisbee.gif' },
  bio: `18. freshman. undeclared (my mom tells people "pre-something"). i live in room 304 of a building called Lundgren Hall, East, and there is no Lundgren Hall, West. i have asked.`,
  ints: ['free pizza', 'undeclared', 'laundry', 'halo 2', 'napoleon dynamite', 'sleep', 'hot pockets', 'insomnia', 'the public library'],
  friends: ['gloomcookie_', 'modemgirl', 'xx_raventears_xx', 'xo_stargrrl'], of: ['ruth_knits'], comms: ['question_a_day'], addsBack: 3,
  replies: ['hey someone who is not my mom', 'i read this out loud to dale. dale says hi. dale is asleep but he said it', '%n you get it', 'i should be studying but yes'],
  entries: [
{ id: 41870, d: '2004-11-18 03:40', s: 'does anyone know what a linked list is', m: 'anxious', mu: 'dale\'s computer, which has been saying "You have mail" since october', b: `the CS101 midterm is at 9:30 and i've been up since 9:30, so that's symmetrical at least.

dr. kessler (<a href="http://www.cs.northfield-state.edu/~mkessler/">his page</a>, look at it, it's like a page from the bible) does not curve. someone asked. he said "The line is the line." somebody else asked would it be open book and he said "Which book?" and nobody knew what he meant, and he kept waiting, like he was really asking.

i went to his office hours on tuesday, i was the only one there. he was eating an orange. i said i don't think i'm cut out for this and he looked at my program for about four years and said "It works." i said yeah but it's ugly. he said "I did not say it was not ugly." then he gave me some of the orange.

i've decided that was encouraging. going to go memorize what a pointer is`,
  c: [
    ['modemgirl', '2004-11-18 03:52', 'a linked list is a scavenger hunt where every clue just says where the next clue is', [['matt_in_304', '2004-11-18 03:55', 'WHY IS THAT NOT IN THE BOOK', [['modemgirl', '2004-11-18 03:56', 'which book?']]]]],
    ['matt_in_304', '2004-11-18 12:10', 'it was on there. i wrote "scavenger hunt." i\'ll let you know'],
    ['ruth_knits', '2004-11-18 08:02', 'Eat an egg before the test']
  ] },
{ id: 41688, d: '2004-11-11 15:15', s: 'the floor has gone dark', m: 'lonely', mu: 'explosions', b: `halo 2 came out tuesday. nobody on my floor has been outside in two days. somebody ran a cable out of the window of 306 and down and back in the window of 206. there are 16 guys and 4 TVs and it smells like a hamster had a birthday.

i'm not even good at it. i get shot by a guy named Trevor who i know is failing bio. but at 2am they ordered pizzas and i got sent down to meet the guy and when i came back up with nine pizzas the whole lounge cheered. i've never been cheered before. i took kind of the long way around the room.`,
  c: [
    ['FragMaster_Pete', '2004-11-11 18:00', 'sorting your LAN by floor is smart actually. watch the cable length over 300ft'],
    ['gloomcookie_', '2004-11-11 23:40', 'I\'d have taken the long way too.']
  ] },
{ id: 41012, d: '2004-10-17 23:30', s: 'laundry, an update', m: 'accomplished', mu: 'spin cycle', b: `i did it. 7 weeks. i ran out on thursday and wore swim trunks to philosophy.

things i didn't know: 1. it costs money. 2. they don't give you the soap. 3. if you leave it in there a person takes it out and puts it on top of the machine, wet, and folds it?? somebody folded my stuff. like they folded my swim trunks. i don't know who and i've been looking at everybody in the dining hall like "was it you"

everything that was white is now a kind of skin color. mom if you're reading this it's fine`,
  c: [
    ['ruth_knits', '2004-10-18 07:55', 'Cold water for the red one... and say thank you to whoever it was by doing it for the next one. That is how it used to go anyway', [['matt_in_304', '2004-10-21 22:12', 'ok so i folded a guy\'s towels tonight and he came in while i was doing it. it was SO awkward ruth']]],
    ['', '2004-10-19 09:30', 'Matthew it is your mother. What red one.']
  ] },
{ id: 40519, d: '2004-09-23 02:10', s: 'dale (a portrait)', m: 'awake', mu: 'dale', b: `facts about my roommate dale:

- he's from a town with one stoplight and he has a picture of it. of the stoplight
- he eats cereal out of a frisbee. not because we don't have bowls. we have bowls. he says the frisbee has "better geometry"
- he sets his alarm for 5am, and when it goes off he says "no" in a totally normal voice, and hits it, and then does that every 9 minutes until 11
- he knows the names of all the janitors
- last week i was kind of having a bad night, i hadn't said anything about it, and dale sat up in the dark and said "you want to go look at the cows." there are ag school cows. it's a 25 minute walk. it was 1am. we went and looked at the cows

they were just standing around. it helped a lot, i don't know why, i guess they weren't doing anything either`,
  c: [
    ['gloomcookie_', '2004-09-23 02:40', 'Please keep Dale.'],
    ['xo_stargrrl', '2004-09-23 16:10', 'i want to go look at the cows'],
    ['ruth_knits', '2004-09-23 08:15', 'Cows are very good for that']
  ] },
{ id: 39935, d: '2004-08-30 23:55', s: 'first post from college', m: 'nervous', mu: 'somebody\'s acoustic guitar in the hall. same guy. same song', b: `so this is college. they gave me a bag with a mug in it and a thing for hanging my key on and a pamphlet about drinking that had a cartoon fish on it.

my parents dropped me off and my mom made the bed. i said mom i can do it and she said i know. then my dad checked the window to see if it locked, and then he checked it again. then they had to go because the lot was 20 minutes only, and i stood up here and watched them look for the car. it was right in front of them. they were both just standing next to it looking for it

there's an orientation luau`,
  c: [
    ['', '2004-08-31 20:12', 'We saw it. Love, Dad']
  ] },
  ],
};

const ruth = {
  nick: 'ruth_knits', name: 'Ruth', title: 'Ruth\'s Knitting', sub: 'and other things', loc: 'Moose Jaw, Saskatchewan, Canada', born: '1930-04-04', made: '2003-12-27', acct: 'Paid Account (my grandson did it)', layout: 'sidebar', scheme: 'sage', theme: 'face',
  pics: { default: 'up_yarn.gif' },
  bio: `I am 74. My grandson Kevin set this up at Christmas so I would "have an outlet." I had outlets. I have been knitting since 1936.

I do mitts for the school, caps for the hospital, and anything you want if you send the wool.

If I have written something on your page and I don't know you, that is because I press the button that says Random.`,
  ints: ['knitting', 'mittens', 'the cbc', 'rhubarb', 'curling', 'rain', 'other people\'s news', 'soup', 'cats'],
  friends: ['gloomcookie_', 'matt_in_304', 'xo_stargrrl', 'quizzerella', 'lous_subs'], of: [], comms: ['question_a_day'], addsBack: 2,
  replies: ['Thank you dear... are you warm enough', 'I wrote your name on the pad by the phone so I will know you next time, %n', 'Well that is very kind. Kevin said nobody would read it', 'I don\'t follow all of that but I am glad you came by', 'What size are your hands'],
  entries: [
{ id: 41745, d: '2004-11-14 10:20', s: 'Cold now', m: 'busy', mu: 'The radio', b: `Minus nineteen with the wind. I have 31 pair done for the school and the secretary says 40... She says that every year they come in October with mitts and by December they have one each. I said then why don't we give out three. She said "Ruth." But I have started doing it. Every pair now has a spare. They are all the same hand if you knit them plain so it doesn't matter which one you lose.

I have been thinking about the man in Portland with the coat, that Mim writes about. I believe I will do him a scarf. She can say it was left in the store.

Kevin is coming at 4 to put in memory. I told him mine was fine`,
  c: [
    ['gloomcookie_', '2004-11-14 13:00', 'Ruth. I don\'t know what to say. Gray? He has a gray look.', [['ruth_knits', '2004-11-14 15:30', 'I thought brown. A man with a camel coat has had grey given to him all his life']]],
    ['glove_gary', '2004-11-14 20:10', 'The spare is an excellent idea. I would be out of business in ten years and I would not mind.']
  ] },
{ id: 41060, d: '2004-10-19 09:05', s: 'A reply from Duluth', m: 'amused', mu: 'Curling', b: `You will remember I read about <a href="http://www.geoplots.com/MuseumMile/Annex/88/">the gentleman with the gloves</a>, the bus driver... I looked at all of them over about a week and I got to No. 212 which is a child's red mitten from a playground fence and it bothered me. So I knit the other one. It is a very ordinary pattern, I've done it a thousand times. I worked out the gauge from the quarter he puts in the picture.

I sent it to him with a note. He wrote back so politely... two pages. He said that it is a perfect match and that it is the finest thing anyone has sent him. And he said he could not put it with the other one, because then No. 212 would not be lost any more and it would have to leave the Archive.

So he has it in a separate drawer. He says that he looks at it on his lunch.

I think that is the right answer but I was cross about it until about suppertime.`,
  c: [
    ['gloomcookie_', '2004-10-19 23:50', 'I have read this four times.'],
    ['quietkate', '2004-10-20 06:00', 'Cross until suppertime is about right.'],
    ['glove_gary', '2004-10-20 18:30', 'It is still there. It is a very good mitten, Mrs. R.']
  ] },
{ id: 39460, d: '2004-08-05 14:00', s: 'FROGGED IT', m: 'cross', mu: '', b: `The whole left sleeve. Eleven inches. I had been watching the swimming and not counting.

Frogging is when you rip it out. Rip it, rip it... like a frog. I did not make that up. I would have made up a better one`,
  c: [
    ['marge_in_tulsa', '2004-08-05 18:22', 'OH NO RUTH... I DID THAT WITH A QUILT ONCE AND HAD TO GO SIT IN THE CAR... MARGE', [['ruth_knits', '2004-08-05 19:00', 'The car is a good idea Marge']]]
  ] },
{ id: 38010, d: '2004-06-02 08:40', s: 'Rhubarb', m: 'content', mu: 'Birds', b: `Too much of it again. I have put a box at the end of the drive that says FREE and now there is more in it than when I started... somebody has put theirs in with mine.`,
  c: [
    ['quietkate', '2004-06-02 09:10', 'Same thing happens here with zucchini. You have to lock your car in August.'],
    ['BobHenderson', '2004-06-02 12:20', 'I guess you could say the neighborhood is going to pie! Ha ha. -Bob H.']
  ] },
{ id: 36400, d: '2004-03-06 19:15', s: 'My brother\'s hat', m: 'thoughtful', mu: 'Nothing on', b: `Somebody brought a hat to the church hall for the sale and it was one of mine. Navy, with the cable. I knew it before I turned it over. I made it in 1951 for my brother Arne to take to Halifax.

I don't know where it has been. He hasn't needed it since 1984. It has been washed a good many times by somebody who knew how, in cool water. There was a name tape in it, a name I don't know, a boy's.

It was marked fifty cents. I stood there with the fifty cents in my hand... and then a young fellow came along and tried it on and looked at himself in the window. He had terrible ears. It covered them right up.

So I let him have it. I didn't say anything. I put my fifty cents in the tin anyway`,
  c: [
    ['gloomcookie_', '2004-03-20 10:20', 'I came over because of your comment about my brother. I\'m so glad you press Random.'],
    ['tomasz_w', '2004-03-21 18:40', 'Thank you for this.'],
    ['', '2004-04-11 12:30', 'GRANDMA this is so good. why didn\'t you tell me this. - Kevin', [['ruth_knits', '2004-04-11 13:00', 'You were doing the modem']]]
  ] },
{ id: 35520, d: '2003-12-27 15:30', s: 'Test', m: 'okay', mu: 'What music', b: `Kevin says to write something. It is Saturday. There is soup.`,
  c: [
    ['', '2003-12-27 15:32', 'this is a comment! see? it goes under. - kevin', [['ruth_knits', '2003-12-27 15:40', 'I am sitting right here']]]
  ] },
  ],
};

const lou = {
  nick: 'lous_subs', name: 'Lou', title: 'LOU\'S SUBS (Steamtown, Lower Level, by escalator)', sub: 'Notebook', loc: 'Scranton, Pennsylvania', born: '1943-02-11', made: '2004-05-03', acct: 'Free Account', layout: 'plain', scheme: 'butcher', theme: 'face',
  pics: { default: 'up_sub.gif' },
  bio: `Lou's Subs. Open 10 to 9, Sun 12 to 5. Since 1978.

My daughter Angela put me on here because I kept losing the notebook. This is the notebook. If you are reading it I guess that's okay`,
  ints: ['ham', 'provolone', 'turkey', 'the eagles', 'sharpening', 'getting up early'],
  friends: ['gloomcookie_', 'ruth_knits', 'xx_raventears_xx'], of: [], comms: [], addsBack: 1,
  replies: ['Thanks. We close at 9', 'Okay', '%n. Come in, I\'ll make you something', 'Who is this', 'Angela says I should say thank you. Thank you'],
  entries: [
{ id: 41851, d: '2004-11-17 20:55', s: 'Wed', m: 'hungry', mu: 'The fan', b: `Turkey 38 lb. OK thru Sat.
Out of: banana peppers, 12" paper.
Slicer making the noise. Oil it.
Ralph didn't come.`,
  c: [
    ['modemgirl', '2004-11-18 01:10', 'ralph come on', [['lous_subs', '2004-11-18 09:58', 'He called. It\'s his knee']]],
    ['matt_in_304', '2004-11-18 13:00', 'i check this every day. i live 400 miles from this sandwich shop']
  ] },
{ id: 41720, d: '2004-11-13 21:10', s: 'Sat', m: 'tired', mu: 'Mall music', b: `Sold out of roast beef by 2. Order MORE for Xmas. Last yr did 60 lb week of the 20th.
Girl from the pretzel place came down on break. Black fingernails. Ham, no cheese, extra pickle. Paid exact change. Was writing something on the bag. Said "don't look" so I didn't look.
Good tipper for what they pay them.`,
  c: [
    ['gloomcookie_', '2004-11-13 23:50', 'Lou, you\'re a good man.'],
    ['', '2004-11-14 10:30', 'Daddy people are READING this - Ang', [['lous_subs', '2004-11-14 11:58', 'I know. Fella in Norway ordered a meatball. I told him it won\'t travel']]]
  ] },
{ id: 41350, d: '2004-11-02 21:00', s: 'Tues', m: 'busy', mu: '', b: `Busy. Everybody was talking. I said in here it's sandwiches.
Lettuce went up AGAIN.
Call about the drain.`, c: [] },
{ id: 40790, d: '2004-10-06 21:02', s: 'Wed', m: 'okay', mu: '', b: `Drain man came. $85. It was a fork.
Ralph here 11:30 to 1:45. Talked about his boat.
He doesn't have a boat. He's been talking about the boat since 1991.`,
  c: [ ['ruth_knits', '2004-10-07 08:00', 'They all have a boat dear'] ] },
{ id: 40090, d: '2004-09-05 17:20', s: 'Sun', m: 'thoughtful', mu: 'Ball game', b: `Slow. Did the knives.
Fella came in with his boy and ordered two 6 inch and then he counted what he had and said make it one. I made it a 12. I said the bread only comes that way today.
Don't tell Angela, she does the books.`,
  c: [
    ['', '2004-09-06 09:15', 'I do the books Daddy. It\'s fine. - Ang'],
    ['quietkate', '2004-09-06 06:30', 'I\'m so happy I found this journal.']
  ] },
{ id: 39280, d: '2004-07-26 21:05', s: 'Mon', m: 'hot', mu: 'Compressor', b: `91 in the back. Walk-in running all day, don't open it if you don't need to (Denny).
Mayo 2 cases.
Denny quit. Denny came back.`, c: [ ['sk8rkyle', '2004-07-27 12:00', 'lol denny'] ] },
{ id: 38340, d: '2004-06-17 21:00', s: 'Thurs', m: 'okay', mu: '', b: `New girl at the pretzels sits by the fire exit on her break all by herself in a cape. It's a hundred degrees. Brought her up some of the half sours.
She said thank you like I handed her a summons.
Good kid.`, c: [] },
{ id: 37400, d: '2004-05-03 21:30', s: 'Mon', m: 'confused', mu: 'What is this for', b: `Angela set up. Trying it.
Ham 20
Prov 15
Rolls 12 dz
OK it works`, c: [
    ['', '2004-05-03 21:35', 'Yay Daddy!!! - Ang']
  ] },
  ],
};

const quizz = {
  nick: 'quizzerella', name: 'D.', title: 'i took a quiz', sub: '', loc: 'Ohio, United States', born: '1977-12-02', made: '2003-09-14', acct: 'Free Account', layout: 'boxes', scheme: 'lime', theme: 'face',
  pics: { default: 'up_quiz.gif' },
  bio: `I just like the quizzes.`,
  ints: ['quizzes', 'results', 'toast'], friends: ['ruth_knits', 'pixie_kay'], of: [], comms: [], addsBack: 30,
  replies: ['lol. which one did you get?', 'I got that one too the first time', '%n take it again and say "sometimes" for number 4', ':)'],
  entries: [
{ id: 41715, d: '2004-11-13 12:02', s: 'I took this one in January too', m: 'okay', mu: '', b: quiz('Which Kitchen Appliance Are You?', 'GAS STOVE', '88% match', 'You heat up fast and you know how to cook for more than one! People gather around you. Just don\'t leave yourself unattended!', '#c04000'),
  c: [ ['ruth_knits', '2004-11-13 15:10', 'I think that is right. I have had gas since 1958'], ['', '2004-11-13 18:20', 'you were a toaster!!!', [['quizzerella', '2004-11-13 18:25', 'I know :)']]] ] },
{ id: 41170, d: '2004-10-28 22:15', s: '(no subject)', m: 'amused', mu: '', b: quiz('Are You Ready To Date Again?', 'ALMOST', '71% ready', 'You still have one of his sweatshirts, don\'t you! That\'s okay. Maybe wear it to paint something.', '#a02080'), c: [] },
{ id: 40777, d: '2004-10-05 21:40', s: '(no subject)', m: 'giggly', mu: '', b: quiz('What Color Should You Paint Your Kitchen?', 'YELLOW', '93% match', 'You\'ve been saying yellow since you were nine. What are you waiting for?', '#c09000', '<br>(I did it. It took 2 coats.)'),
  c: [ ['pixie_kay', '2004-10-06 16:00', 'what shade'], ['quizzerella', '2004-10-06 19:00', '"Banana Boat"'] ] },
{ id: 40290, d: '2004-09-12 20:30', s: '(no subject)', m: 'surprised', mu: '', b: quiz('What\'s Your Dance Style?', 'KITCHEN', '100% match', 'You dance in your socks with the radio on and you stop when somebody comes in. But nobody is coming in!', '#2060c0'), c: [] },
{ id: 39588, d: '2004-08-15 23:10', s: '(no subject)', m: 'proud', mu: '', b: quiz('How Long Could You Survive Alone In The Wilderness?', '9 DAYS', 'better than 34% of people', 'You\'d make a fire, but you\'d talk to it.', '#206020', '<br>(It has been 46.)'), c: [ ['ruth_knits', '2004-08-16 08:00', 'Good for you dear']] },
{ id: 39177, d: '2004-07-21 19:30', s: '(no subject)', m: 'blah', mu: '', b: quiz('Which Soup Are You?', 'TOMATO', '79% match', 'Simple and comforting! Makes two servings.', '#c02020'), c: [] },
{ id: 38670, d: '2004-06-30 23:45', s: '(no subject)', m: 'nervous', mu: '', b: quiz('What Should Your Dream Apartment Have?', 'A DOOR THAT LOCKS', '97% match', 'You don\'t need a hot tub! You want a window over the sink and a place to put your keys.', '#404080'), c: [] },
{ id: 38142, d: '2004-06-08 21:05', s: '(no subject)', m: 'numb', mu: '', b: quiz('Who Gets The Couch?', 'HIM', '100%', 'Let him have it. It was ugly. You can sit on the floor for a while, it\'s good for your back.', '#804020'), c: [ ['', '2004-06-09 08:00', 'D call me', []] ] },
{ id: 37720, d: '2004-05-20 22:30', s: '(no subject)', m: 'quiet', mu: '', b: quiz('Which Houseplant Are You?', 'SPIDER PLANT', '84% match', 'Hard to kill! You do better after you\'ve been moved.', '#308030'), c: [] },
{ id: 36830, d: '2004-04-03 00:12', s: 'took it again', m: 'blah', mu: '', b: quiz('Is He Listening To You?', '14%', '', 'He heard "dinner."', '#606060'), c: [] },
{ id: 36822, d: '2004-04-02 23:58', s: '(no subject)', m: 'blah', mu: '', b: quiz('Is He Listening To You?', '12%', '', 'He heard "dinner."', '#606060'), c: [] },
{ id: 36035, d: '2004-02-14 21:20', s: '(no subject)', m: 'okay', mu: '', b: quiz('How Strong Is Your Relationship?', 'CARD TABLE', '61% sturdy', 'It holds things up fine as long as nobody leans on it!', '#c02060'), c: [] },
{ id: 35640, d: '2004-01-11 14:00', s: '(no subject)', m: 'okay', mu: '', b: quiz('Which Kitchen Appliance Are You?', 'TOASTER', '90% match', 'You\'re useful, you\'re quiet, and you only do one thing at a time. You might not get noticed until you\'re broken!', '#c04000'), c: [] },
  ],
};

const percy = {
  nick: 'sir_percival_79', name: 'Percival (not my real name)', title: 'The Grail Journal', sub: 'thoughts, reviews, and my novel-in-progress', loc: 'Muncie, Indiana', born: '1979-08-08', made: '2002-01-02', acct: 'Free Account', layout: 'novel', scheme: 'parchment', theme: 'face',
  pics: { default: 'up_quill.gif' },
  bio: `Welcome to my journal! Here I will be posting DAILY about writing, medieval history, and the progress of my novel, <i>The Thirteenth Chalice</i> (fantasy, planned as 5 books). Check back often!`,
  ints: ['writing', 'medieval history', 'my novel', 'discipline', 'arthurian legend', 'books'], friends: [], of: [], comms: [], addsBack: 9999,
  replies: [],
  entries: [
{ id: 27711, d: '2003-03-09 20:14', s: 'I\'m back!!', m: 'determined', mu: 'something with lutes', b: `Wow, I can't believe it's been nine months since I posted! Sorry to everyone who has been checking. Things have been crazy. I changed departments at work and my computer had a problem with the fan.

BUT. I have been doing a LOT of thinking about the novel. I've decided to start over from a different point of view (the horse). I've got a new notebook and a new schedule, and starting tomorrow I'm going to be posting EVERY DAY, even if it's just a few lines. No more excuses! I've put a sticky note on the monitor.

See you all tomorrow.`,
  c: [
    ['', '2003-06-20 15:00', 'hi, did you post the horse one yet?'],
    ['gloomcookie_', '2004-08-25 03:50', 'I was reading very old journals tonight and I\'d like to read the horse.'],
    ['moth_', '2004-08-25 04:10', 'the sticky note is still there']
  ] },
{ id: 19204, d: '2002-06-11 21:30', s: 'A quick apology', m: 'guilty', mu: 'none', b: `Hi everyone. I know I said that I'd post the first chapter last month. It's basically done. I just want to fix the beginning, and the map needs to be redone because of a problem with the river (it went uphill).

I'll have it up this weekend for sure. Thank you for your patience!`,
  c: [ ['webmaster_ray', '2002-06-30 10:10', 'Looking forward to it! Keep up the good work! Regards, Ray'] ] },
{ id: 12077, d: '2002-02-20 19:02', s: 'Sorry for the silence', m: 'busy', mu: 'rain sounds CD', b: `Been under the weather, so no posts since the first one. But I'm better now and the writing is going really well (I have named all of the horses).

Posts should be much more regular from here on.`, c: [] },
{ id: 10233, d: '2002-01-02 00:40', s: 'In the beginning...', m: 'excited', mu: 'monks', b: `Happy New Year! This is the first post of what is going to be a daily journal. My resolution for 2002 is to write at least one page of my novel every single day and share it here.

I'm too tired tonight because of the party, so I will start tomorrow with the Prologue.`, c: [] },
  ],
};

// ── people who mostly comment ──
const light = [
  { nick: 'modemgirl', name: 'Priya', title: 'sleep is for the week', sub: '', loc: 'Toronto, Ontario, Canada', born: '1980-06-17', made: '2001-10-05', layout: 'terminal', scheme: 'green', theme: 'face', bio: `i break software for a living. i'm on irc.nightowl.net most nights. i make soup about it.`, ints: ['irc', 'soup', 'insomnia', 'night', 'bad horror movies', 'infomercials'], friends: ['gloomcookie_', 'moth_', 'quietkate', 'matt_in_304', 'lous_subs'], comms: ['question_a_day'], addsBack: 5,
    replies: ['ha. are you up too', '%n you should come on irc. it\'s quiet but it\'s a good quiet', 'soup update: there is soup', 'yes!!'],
    entries: [
      { id: 41822, d: '2004-11-17 04:44', s: 'lentil', m: 'awake', mu: 'the radiator', b: `bug #2214: if you open the calendar and hold down the right arrow it goes to the year 9999 and stops. i held it for eleven minutes to find out. december 31, 9999 is a friday. i logged it as "minor"

soup: lentil. the secret is you have to start it before you're hungry, which i have never once managed`, c: [['gloomcookie_', '2004-11-17 10:20', 'At least we get the weekend.'], ['moth_', '2004-11-17 04:50', 'friday']] },
      { id: 39966, d: '2004-09-01 05:10', s: 'somebody asked', m: 'thoughtful', mu: '', b: `people ask me why i leave his name in the channel. the bot holds it. i could drop it, it'd take one line

it's not hurting anything`, c: [['quietkate', '2004-09-01 05:30', 'Thank you.'], ['tomasz_w', '2004-09-01 07:12', 'Please leave it.']] },
      { id: 37911, d: '2004-05-27 03:05', s: 'leek & potato', m: 'hungry', mu: 'a fan', b: `upstairs neighbor dropped something at 2:58 that rolled. it rolled the entire length of the apartment. i followed it from underneath. it was round and heavy and then it stopped and nobody picked it up

i have been sitting here with a spoon`, c: [['gloomcookie_', '2004-05-27 03:10', 'Bowling ball. Or a head.', [['modemgirl', '2004-05-27 03:11', 'too regular for a head']]]] },
    ] },
  { nick: 'moth_', name: '', title: 'moth_', sub: '', loc: '', born: '', made: '2002-09-09', layout: 'terminal', scheme: 'amber', theme: 'face', bio: ``, ints: ['lamps'], friends: ['quietkate', 'modemgirl', 'gloomcookie_'], comms: [], addsBack: 9999, replies: [], nopic: 0,
    entries: [
      { id: 41800, d: '2004-11-15 03:15', s: '', m: '', mu: '', b: `the lamp is on again.`, c: [] },
      { id: 41099, d: '2004-10-24 03:15', s: '', m: '', mu: '', b: `somebody left the hall one burning. i didn't touch it.`, c: [] },
      { id: 40199, d: '2004-09-09 03:15', s: '', m: '', mu: '', b: `three tonight. usually there are two.`, c: [['modemgirl', '2004-09-09 03:20', 'three what', []]] },
      { id: 38800, d: '2004-07-06 03:15', s: '', m: '', mu: '', b: `too warm for it but it was on.`, c: [] },
      { id: 36030, d: '2004-02-14 03:15', s: '', m: '', mu: '', b: `a year. it's on.`, c: [['quietkate', '2004-02-14 05:50', 'I saw. Mine too.', []]] },
      { id: 27000, d: '2003-02-15 03:15', s: '', m: '', mu: '', b: `i'll leave it on, then.`, c: [] },
    ] },
  { nick: 'quietkate', name: 'Kate', title: 'small birds', sub: 'Halifax, mostly the window', loc: 'Halifax, Nova Scotia, Canada', born: '1979-03-30', made: '2002-04-18', layout: 'novel', scheme: 'mist', theme: 'face', bio: `Birds and tea. I read more than I write. If you leave your porch light on for no reason I probably think well of you.`, ints: ['birds', 'tea', 'rain', 'night', 'shortwave', 'the public library'], friends: ['gloomcookie_', 'modemgirl', 'moth_', 'lous_subs'], comms: [], addsBack: 9999,
    replies: ['Thank you for stopping by. There\'s a junco on the rail as I type this.', 'Good morning, %n. Or whatever it is there.', 'I liked reading that.', 'That\'s very kind. The kettle just went.'],
    entries: [
      { id: 41260, d: '2004-10-31 05:45', s: 'extra hour', m: 'quiet', mu: '', b: `The clocks went back. The chickadees came at their usual time, which was an hour early, and sat in a row along the clothesline and looked at me.

I had an email from Molly. She's all right. The ground's still moving a little, she says, like a boat that's tied up. I read it to the birds.`, c: [['gloomcookie_', '2004-10-31 13:30', 'I\'d like to be looked at by a row of chickadees.']] },
      { id: 36033, d: '2004-02-14 04:20', s: 'a year', sec: 2, m: '', mu: '', b: ``, c: [] },
      { id: 34001, d: '2003-10-05 08:12', s: 'after the storm', m: 'sad', mu: 'chainsaws', b: `A week since the hurricane. They won't let us into Point Pleasant but you can see from the road. All the big ones are lying down the same way, as if they'd been combed.

The crows don't know where to go at night. They come over at dusk in the hundreds like always and circle the place where the trees were. Then they go along the whole peninsula looking. Last night they tried the parking lot at the mall.

We've still no power on my street. Somebody has put a lantern in every second window.`, c: [['modemgirl', '2003-10-05 22:00', 'i can\'t stop thinking about the crows'], ['moth_', '2003-10-06 03:15', 'every second window']] },
    ] },
  { nick: 'tomasz_w', name: 'Tomasz', title: 'tomasz_w', sub: '', loc: 'Chicago, Illinois', born: '1977-01-12', made: '2003-05-20', layout: 'plain', scheme: 'gray', theme: 'face', bio: `The photographs are at <a href="http://www.tomaszwieczorek.com/">the other place</a>. This is for comments and for when I can not sleep.`, ints: ['photography', 'night buses', 'jazz', 'insomnia', 'vhs'], friends: ['gloomcookie_', 'quietkate', 'modemgirl', 'ruth_knits'], comms: [], addsBack: 20,
    replies: ['Thank you. It is kind.', 'I agree with this.', 'Yes, %n. I think so too.', 'Dziekuje. I will look at yours.'],
    entries: [
      { id: 41300, d: '2004-11-01 23:10', s: 'Wszystkich Swietych', m: 'nostalgic', mu: 'Komeda', b: `Today in Poland everybody goes to the cemetery with candles in small glass. In evening you can see it from the train, whole hill is orange. Nobody thinks that it is strange or sad. People bring sandwiches.

Here it is Monday. I bought one candle in the grocery, it is for some saint and smells like vanilla. I put it in the window of the lab and my manager asked me who died. I said, well, everybody.`, c: [['gloomcookie_', '2004-11-01 23:50', '"Well, everybody." I\'m going to be thinking about that at work.'], ['ruth_knits', '2004-11-02 08:10', 'We took sandwiches too... my mother did. Egg']] },
    ] },
  { nick: 'joshh_182', name: 'josh', title: 'josh', sub: '', loc: 'Mapleton, Ohio', born: '1988-05-01', made: '2004-07-01', layout: 'plain', scheme: 'gray', theme: 'face', bio: `kaylee made this. i play in <a href="http://www.mp3shack.com/artists/curb-appeal">curb appeal</a>`, ints: ['guitar', 'skating', 'sleeping'], friends: ['pixie_kay', 'sk8rkyle'], comms: [], addsBack: 60, replies: ['cool', 'thx', 'yo %n', 'come to the show'],
    entries: [
      { id: 41700, d: '2004-11-12 20:15', s: 'show', m: 'okay', mu: 'us', b: `nov 27 vfw hall. we go on at 7:15. its 4 songs. one of them is mailbox baseball. one of them is mailbox baseball but slow`, c: [['sk8rkyle', '2004-11-12 20:30', 'we have 3 songs', [['joshh_182', '2004-11-12 20:31', 'i wrote one', [['xo_stargrrl', '2004-11-13 10:00', 'whats it about', [['joshh_182', '2004-11-13 14:20', 'a car']]]]]]]] },
      { id: 38701, d: '2004-07-01 15:00', s: 'hi', m: 'tired', mu: '', b: `kaylee made me this. bye`, c: [['pixie_kay', '2004-07-01 15:02', 'u have 2 write MORE']] },
    ] },
  { nick: 'sk8rkyle', name: 'KYLE', title: 'kyles thing', sub: '', loc: 'Mapleton, Ohio', born: '1988-09-09', made: '2004-07-02', layout: 'boxes', scheme: 'fire', theme: 'face', bio: `drums. wheels. broke my wrist at the LIBRARY ask me how. no dont`, ints: ['skating', 'drums', 'napoleon dynamite', 'free pizza'], friends: ['joshh_182', 'xo_stargrrl', 'pixie_kay'], comms: [], addsBack: 2, replies: ['lol', 'DUDE', 'yes %n yes', 'who are u. doesnt matter. hi'],
    entries: [
      { id: 41415, d: '2004-11-04 21:20', s: 'banned', m: 'giggly', mu: '', b: `banned from the library till thanksgiving. its ok i wasnt gonna go`, c: [['xo_stargrrl', '2004-11-04 21:30', 'u have a PAPER due']] },
      { id: 39110, d: '2004-07-18 22:00', s: 'new trick', m: 'sore', mu: '', b: `tried to ollie moms recycling bin. got over it. didnt get over the other recycling bin`, c: [['joshh_182', '2004-07-18 22:10', 'i have it on tape']] },
      { id: 38710, d: '2004-07-02 11:00', s: 'FIRST', m: 'hyper', mu: '', b: `first`, c: [] },
    ] },
  { nick: 'webmaster_ray', name: 'Ray Dufresne', title: 'Ray\'s Journal', sub: '', loc: 'Moncton, New Brunswick, Canada', born: '1946-02-02', made: '2002-05-12', layout: 'plain', scheme: 'sage', theme: 'face', bio: `Hello! I am retired from Canada Post. My web site is <a href="http://www.rayswebworkshop.com/">Ray's Web Workshop</a>. I made this journal to see how it works. Regards, Ray`, ints: ['html', 'curling', 'my wife doreen', 'woodworking', 'helping'], friends: ['pixie_kay', 'xo_stargrrl', 'sir_percival_79'], comms: [], addsBack: 1, replies: ['Thank you for visiting %n! Visit mine! - Ray', 'Hello and thank you for writing! Regards, Ray', 'Very good point. Keep up the good work! - Ray', 'Doreen says hello also.'],
    entries: [
      { id: 18230, d: '2002-05-12 10:00', s: 'Test', m: 'okay', mu: 'Doreen is vacuuming', b: `This is a test of the journal. It appears to work.

Regards,
Ray`, c: [['', '2002-05-12 10:04', 'It works! Regards, Ray'], ['moth_', '2003-04-01 03:15', 'received'], ['pixie_kay', '2004-10-10 15:50', 'RAY U HAVE A JOURNAL'], ['marge_in_tulsa', '2004-03-02 11:30', 'HELLO RAY... IS THIS THE SAME RAY... MARGE', [['webmaster_ray', '2004-03-02 13:00', 'Yes, hello Marge! Regards, Ray']]]] },
    ] },
  { nick: 'satellite_heart', name: 'Jenna', title: 'between stations', sub: 'real life goes here, band stuff goes on the site', loc: 'Columbus, Ohio', born: '1985-08-25', made: '2002-11-02', layout: 'sidebar', scheme: 'dusk', theme: 'heart', bio: `OSU sophomore. i run <a href="http://www.staticandsignal.net/">Static & Signal</a>. i have a color-coded binder. i know.`, ints: ['the paper satellites', 'static weather', 'binders', 'road trips', 'rain', 'payphones'], friends: ['xo_stargrrl', 'pixie_kay'], comms: ['papersats'], addsBack: 3, replies: ['hi %n!! are you on the tagboard?', 'aw thank you', 'i needed that today honestly', ':) :) :)'],
    entries: [
      { id: 41544, d: '2004-11-07 02:30', s: 'drove home from the cleveland show', m: 'loved', mu: 'nothing, my ears are full', b: `my roommate asked why i've seen the same band 19 times. i said it's not the same 19 times. she said "the songs are though" and ok, yes

but tonight they did Payphone last, and bear stopped drumming halfway and just let the room do it. 200 people clapping in time at a place with a broken heater. and there was this dad there, like a real dad, with a jacket, who didn't know any of the words and was clapping the hardest

i have a paper due monday on soil`, c: [['xo_stargrrl', '2004-11-07 12:00', 'IM SO JEALOUS i could eat my own hand'], ['hansolo_mp3', '2004-11-07 14:00', 'you get a tape of this? B+P, have Dayton 3/03 to trade', [['satellite_heart', '2004-11-07 15:10', 'rick it\'s my JOURNAL']]]] },
    ] },
  { nick: 'n00b_slayer_x', name: 'KEVIN', title: 'N00B SLAYER HQ', sub: 'NO GIRLS (exept my mom she pays)', loc: '', born: '1991-04-20', made: '2004-10-20', layout: 'boxes', scheme: 'fire', theme: 'face', bio: `I GOT BANED FROM THE OTHER PLACE SO NOW IM HERE`, ints: ['pwning', 'halo 2', 'free stuff'], friends: [], comms: [], addsBack: 1, replies: ['LOL', '%n GIVE ME UR PASSWORD JK (unless)', 'PWNED', 'DO U HAVE HALO'],
    entries: [
      { id: 41095, d: '2004-10-20 16:20', s: 'HOW DO U GET A PAID ACOUNT', m: 'hyper', mu: 'MY MOM YELLING', b: `DOES ANY1 HAVE ONE I CAN HAVE

ALSO IS THIS WERE U DO THE BLOGING`, c: [['ruth_knits', '2004-10-21 08:20', 'I have one dear but I am using it'], ['pixie_kay', '2004-10-21 15:00', 'no', [['n00b_slayer_x', '2004-10-21 15:02', 'OK']]]] },
    ] },
  { nick: 'angelcrystal77', show: 'AngelCrystal77', name: '~*Crystal*~', title: '~ Angel Whispers ~', sub: 'you are loved today', loc: 'Boise, Idaho', born: '1977-07-07', made: '2003-01-15', layout: 'boxes', scheme: 'sky', theme: 'heart', bio: `Mommy to 2 little blessings with one on the way!! My site is <a href="http://www.geoplots.com/Cloudland/Halo/7777/">Heavenly Haven</a>.`, ints: ['angels', 'candles', 'poetry', 'babies', 'coupons'], friends: ['xo_stargrrl', 'xx_raventears_xx'], comms: ['question_a_day'], addsBack: 1, replies: ['God Bless you %n!! ~Crystal~', 'What a sweet thing to say!', 'I lit a candle for you today', 'Hugs!!!'],
    entries: [
      { id: 40600, d: '2004-09-27 13:30', s: 'nap time so I have 20 minutes', m: 'tired', mu: 'the baby monitor', b: `I had a whole poem planned but I am just going to sit here.

The dryer is going and nobody needs anything. I can see the top of the fence and there is one leaf going along it like its on an errand.

Ok thats my 20 minutes!! Love and Light ~Crystal~`, c: [['gloomcookie_', '2004-09-27 23:10', 'I think that was the poem.', [['angelcrystal77', '2004-09-28 09:00', 'Oh!! :)']]], ['xx_raventears_xx', '2004-09-28 01:00', '...this is good']] },
    ] },
  { nick: 'snarkivore', name: 'Beth', title: 'I only made this to comment', sub: '', loc: 'Austin, Texas', born: '1973-01-31', made: '2004-02-18', layout: 'plain', scheme: 'gray', theme: 'face', bio: `The reviews are at <a href="http://www.stickyfloor.net/">Sticky Floor</a>. There will never be anything here. Stop checking, Vince.`, ints: ['movies', 'complaining about movies', 'bad horror movies'], friends: ['gloomcookie_'], comms: [], entries: [], replies: [] },
  { nick: 'projectionist_vince', name: 'Vince', title: 'Beth said there would be something here', sub: '', loc: 'Austin, Texas', born: '1966-06-06', made: '2004-02-18', layout: 'plain', scheme: 'gray', theme: 'face', bio: `<a href="http://www.stickyfloor.net/">Sticky Floor</a>. I check Beth's every day. Nothing yet.`, ints: ['35mm', 'popcorn science', 'vhs', 'bad horror movies'], friends: ['gloomcookie_', 'snarkivore'], comms: [], entries: [], replies: [] },
];
export default [matt, ruth, lou, quizz, percy, ...light];
