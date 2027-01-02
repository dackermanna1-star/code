// www.papersatellites.com — the band's own site. Kept up by Tess, mostly from motel phone lines.
import { db, esc, now, fmt, comments, user, ringUrl, b88 } from '../../net/server.js';

// ── words (also read by the fansite) ─────────────────────────────────────────
export const SONGS = [
  { id: 'static-cling', t: 'Static Cling', on: 'Static Weather (2003)', by: 'Reyes', len: '3:02', mp3: 1, note: 'Owen: Third verse was written on the back of a dryer sheet box. I still have it.', w: `You pulled your sweater off in the dark
and every inch of wool let go a spark
a little blue city for a second and a half
then your hair stood up and we tried not to laugh

The dryer in the basement ate a quarter and a sock
your mother's on the phone and there's a towel on the clock
and I've got somewhere else I'm meant to be
and your whole coat is stuck to me

It's only static cling
it isn't anything
it's just the carpet and the winter and the hour that it's got to
It's only static cling
but don't touch anything
'cause I'd like to stay connected if you're not about to not to

I walked home with a dryer sheet stuck to my sleeve
past the man with the ladder taking down the wreaths
I wore it for nine blocks like a flag
with my heart in the bottom of a paper bag

And everybody's antenna is bent
and nobody says what nobody meant
and I shuffled my feet all the way to your door
so I'd have something to give you` },
  { id: 'kite-weather', t: 'Kite Weather', on: 'Static Weather (2003)', by: 'Reyes / Lindqvist', len: '3:41', mp3: 1, note: 'Tess: There is a real kite. It is on Harlan Street in Mapleton and as of last week it is still up there. It was red.', w: `There's a kite on the wire over Harlan Street
it's been there since April, it's been there for weeks
The man from the power company said
leave it alone and it'll come down when it's ready
leave it alone

You said it was kite weather
I said it was only wind
You said it was kite weather
like a thing that we could win
So I let out all the string I had
I let out all the string I had
It wasn't enough
and it wasn't bad

My brother built his from the Sunday news
with the funnies for a tail and the want ads for the glue
It went up like a rumor and it stayed up like a debt
and I don't believe it's landed yet

And from up there I bet it all looks tied together
the river and the Kroger and the road
and from up there I bet it's always better weather
and nobody's hands get cold

You said it was kite weather
I said you'd better come in
You said it was kite weather
and you let out the string` },
  { id: 'ohio-by-night', t: 'Ohio by Night', on: 'Static Weather (2003), Payphone EP (2001)', by: 'Reyes', len: '4:18', mp3: 1, note: 'Owen: It is about driving home.', w: `Exit signs for towns that are only an exit sign
a water tower saying some class of '89
and the corn has its back turned and the radio's Detroit
then it's preaching, then it's ball scores, then it's only noise

Ohio by night
you're prettier when nobody's looking
Ohio by night
with your one porch light
and somebody's something cooking
I've said a couple things about you in the day
Ohio, it's all right
I only meant to drive a while
I never meant to get away

There's a truck stop after Lima with a claw machine
and a bear in the corner that nobody's seen
I put four dollars in for you at two a.m.
and I nearly had it
and I nearly had it
and I nearly had it then

Ohio by night
with your good side to the highway
Ohio by night
with the grain bins lit
like somebody's birthday
I've said a couple things I'd like to take away
Ohio, it's all right
I only meant to drive a while` },
  { id: 'long-way-to-xenia', t: 'The Long Way to Xenia', on: 'Static Weather (2003)', by: 'Lindqvist', len: '2:36', note: 'Tess sings this one. Bear: She would like it known the boyfriend is a composite.', w: `We could've been there by eleven if you'd let me hold the map
we could've been there by a quarter to if you'd let me hold the wheel
We've been past this same Dairy Dream three times and I have asked you
if you know where we are going, and you tell me how you feel

And it's the long way to Xenia
it's the long way around
it's through Clifton and through Yellow Springs
and your old girlfriend's side of town
It's twenty minutes by the bypass
and you're crying at a sign
It's the long way to Xenia
and I don't mind

I had an aunt who got to heaven on the 42
she said the trick is keep the quarry on your right
You could've asked that man, you could've asked that lady with the schnauzer
you could ask me what I'm thinking, you could turn on the headlights

And it's the long way to Xenia
there's a river on the road
and the wedding's half over
and there's a casserole I'm holding
It's the long way to Xenia
we'll be there by and by
they'll be stacking up the chairs, love
and we'll have had the nicer drive` },
  { id: 'payphone', t: 'Payphone', on: 'Payphone EP (2001), re-recorded for Static Weather (2003)', by: 'Reyes', len: '3:27', mp3: 1, note: 'Bear: The coin sound at the start of the EP version is 35 actual cents. We did eleven takes. That is $3.85 we never got back from the phone company.', w: `I've got thirty-five cents and a number on my hand
it's raining on the Clark station, I hope you understand
I'm not calling to say anything, I'm calling 'cause it rings
there's a light on in your kitchen and I'm fond of kitchen things

And you say hello
and you say hello
and you say who is this
and I say I don't know

The last payphone in the county's by the laundromat on Third
somebody scratched a heart in it, somebody scratched a word
It eats your change, it smells like smoke, the book's been gone for years
I've got one on the wall at home
I like the one that's here

And you say hello
and you say hello
and you say is it raining there
and I say I don't know

Please deposit thirty-five cents
for the next three minutes
Please deposit thirty-five cents
for the next three minutes
Please
Please` },
  { id: 'snow-day', t: 'Snow Day', on: 'Static Weather (2003)', by: 'Reyes', len: '4:02', mp3: 1, note: 'Nadia: The chords in the last part are my only contribution to this one and they are the only thing I have ever written that my father hums.', w: `The man on the radio is reading out the schools
Ansonia, Arcanum, closed, closed
and I'm on the kitchen floor in my brother's long johns
with my eyes shut and my fingers and my toes
Greenville, Huber Heights, closed, closed
Mad River
Madison
and Mapleton

And nobody owes anybody anything
and nobody owes anybody anything
until tomorrow

I'm twenty-seven years old and I still wake up
when the light comes in too white
and the street's got its hand over its mouth
I still lie there and I listen for it
I still lie there and I listen for it

Somebody read me the name of my town
somebody read me the name of my town
and tell me I can stay

And nobody owes anybody anything
and nobody owes anybody anything
and nobody owes anybody anything
until tomorrow` },
  { id: 'nadias-waltz', t: "Nadia's Waltz", on: 'Static Weather (2003)', by: 'Osman', len: '2:10', note: 'Owen: I tried to put words on this for a month. Nadia let me. Then she asked me to stop.', w: `(There are no words to this one.)` },
  { id: 'goodnight-mapleton', t: 'Goodnight Mapleton', on: 'Static Weather (2003)', by: 'Reyes', len: '3:55', note: 'Owen: I grew up there till I was nine. People ask who the man with the tower is. He knows who he is.', w: `Goodnight to the hardware, goodnight to the bank
goodnight to the name on the side of the tank
goodnight to the sign at the V.F.W.
that says FISH FRI and hasn't since spring

Goodnight to the dog who gets mad at the train
goodnight to the train
goodnight to the girl on the library stairs
who's got nowhere to be and is happy to be there

Goodnight to the man with the tower in the yard
who talks to Brazil when the weather's not hard
goodnight to whoever he's hoping to hear
goodnight to the hiss in his ear

Goodnight to the river that's only a creek
goodnight to the clock that's been wrong for a week
I'd fix it myself but I don't live here now
I'd fix it myself but I don't know how

Goodnight to the lights going out on the square
one and then one and then one and then there
No, leave that one on
no, leave that one on
I'll get it` },
  { id: 'area-code', t: 'Area Code', on: 'Payphone EP (2001)', by: 'Reyes', len: '2:48', note: '', w: `You wrote your number on my hand with the new area code
like you'd already packed the car and been six months on the road
and I said that's a funny one, and you said it's for the best
and I didn't wash that hand until I knew it like the rest

It's ten more digits than I had to dial before
it's three more numbers and it's one more door
and it's long distance now
it's long distance now
it was always long distance
we just didn't get the bill

And they split the map in pieces when they ran out of our names
and you got the half with the ocean in it and I got the half with the trains` },
  { id: 'rust-belt-valentine', t: 'Rust Belt Valentine', on: 'Payphone EP (2001)', by: 'Reyes / Coyle', len: '2:31', note: 'Bear: I wrote the line about nine pounds. That is my whole contribution to literature and I will be taking questions.', w: `I got you a heart from the foundry floor
it's iron, it weighs about nine pounds or more
I know that you wanted the chocolate kind
but this one'll be here
this one'll be here when they've shut down the line

Be my rust belt valentine
be my second-shift sunshine
you can use it for a doorstop
you can use it for a sign
but don't put it on a necklace
'cause it'll break your neck this time

I had them engrave it, they can't spell your name
I said it was perfect, I paid all the same
I know that you wanted to go to a show
but the car's in the driveway
and the battery's in the kitchen and there's four feet of snow` },
  { id: 'second-shift', t: 'Second Shift', on: 'Payphone EP (2001)', by: 'Lindqvist / Reyes', len: '3:36', note: 'Tess: For my dad, who has heard it once and said "huh" and then went out and washed my car.', w: `My dad gets home at a quarter past midnight
takes off his boots so he won't wake the stairs
eats what she left him beneath the stove light
and reads the whole paper to nobody there

And I know what the weather was, I know who won
I know that they're putting the plant in Mexico
I know 'cause I'm sitting at the top of the steps
and he knows, and he reads it out slow

Second shift, second shift
you get the half of the day that they've finished with
second shift, second shift
he reads me the funnies, he does the dog's voice
he's doing the dog's voice alone in the kitchen
he's doing it over, he's doing it well` },
];
const song = id => SONGS.find(s => s.id === id);

// ── shows ────────────────────────────────────────────────────────────────────
const D = (m, d) => new Date(2004, m - 1, d, 23, 59);
export const TOUR = [
  [9, 24, 'Dayton, OH', 'Canal Room', 'The Dial Tones', 'The start. Bear dropped a cymbal stand on his own foot during load-IN.'],
  [9, 25, 'Columbus, OH', 'High Street Annex', 'Lake Effect', ''],
  [10, 1, 'Cincinnati, OH', 'Sub Floor', 'Municipal Pool', 'Ceiling is six foot two. Owen is six foot three.'],
  [10, 2, 'Louisville, KY', 'Barret Hall', '', ''],
  [10, 3, 'Bloomington, IN', 'The Laundry', '', 'It used to be a laundromat. We played Static Cling twice.'],
  [10, 5, 'Chicago, IL', 'Logan Lanes', 'Roman Candle Accident', 'Bowling alley. People bowled.'],
  [10, 6, 'Madison, WI', 'Cafe Umlaut', '', ''],
  [10, 8, 'Minneapolis, MN', 'Cedar Basement', 'Lake Effect', ''],
  [10, 9, 'Duluth, MN', 'The Anchor Room', 'M&Ouml;RKFJORD', 'See diary. Please see diary.'],
  [10, 12, 'Iowa City, IA', "Gus's", '', ''],
  [10, 13, 'Omaha, NE', 'Dodge Street Union Hall', '', ''],
  [10, 14, 'Lincoln, NE', 'O Street Pub', '', ''],
  [10, 15, 'Lawrence, KS', 'Mass. St. Cellar', '', ''],
  [10, 16, 'Columbia, MO', 'The Shoe Factory', 'Hollis &amp; the Understudies', ''],
  [10, 19, 'Terre Haute, IN', 'Wabash Ave. Hall', '', '<font color="#a02000">CANCELLED. Van. Sorry. We will come back.</font>'],
  [10, 29, 'Pittsburgh, PA', 'The Slovak Club', '', ''],
  [10, 30, 'Cleveland, OH', 'The Euclid', 'The Dial Tones', 'Halloween show. We came as each other.'],
  [11, 1, 'Buffalo, NY', 'Allen Street Hall', '', ''],
  [11, 3, 'Northampton, MA', 'Pleasant Street Grange', '', ''],
  [11, 4, 'Allston, MA', "O'Leary's Basement", '', ''],
  [11, 6, 'Brooklyn, NY', 'Kent Ave. Loft', 'Tall Ships of Industry', 'Six flights, no elevator, one organ.'],
  [11, 7, 'Philadelphia, PA', 'the church basement on 22nd', '', ''],
  [11, 9, 'Baltimore, MD', 'Hampden Hall', '', ''],
  [11, 10, 'Charlottesville, VA', 'The Garage on 2nd', '', 'An actual garage. We felt at home.'],
  [11, 12, 'Athens, OH', 'Court Street Cellar', '', ''],
  [11, 13, 'Columbus, OH', 'High Street Annex', 'Hollis &amp; the Understudies', 'Sold out! (220.) Thank you.'],
  [11, 19, 'Yellow Springs, OH', 'The Grange', '', '8 pm, all ages, $6. Bring a sweater, there is one heater and Nadia gets it.'],
  [11, 20, 'Bowling Green, OH', 'Wooster Street Bar', 'Black Ice Advisory', '9 pm, 18+, $6'],
  [11, 27, 'Mapleton, OH', 'VFW Post 6511 Hall', 'Curb Appeal', '<b>ALL AGES.</b> Doors 6, music 7, done by 10 because of church. $5, or $4 and a can of food. Park at the Lutheran lot.'],
  [12, 4, 'Indianapolis, IN', 'Fountain Square Elks', '', '8 pm, all ages, $7'],
  [12, 11, 'Kent, OH', 'Water Street Tavern', '', '9 pm, 18+, $6'],
  [12, 17, 'Dayton, OH', 'Canal Room', 'everybody', 'Tin Robot Holiday Show. Gil will wear the sweater.'],
].map(([m, d, city, venue, w, note]) => ({ m, d, date: D(m, d), city, venue, w, note }));
const nextShow = () => TOUR.find(t => t.date >= now() && !/CANCELLED/.test(t.note));

// ── news ─────────────────────────────────────────────────────────────────────
const NEWS = [
  ['11.17.04', 'Mapleton', 'owen', `November 27. VFW hall, Mapleton. I have been asking for this one since the record came out.<p>Opening is <a href="http://www.mp3shack.com/artists/curb-appeal">Curb Appeal</a>, who are from there. They sent a CD-R with one song on it. It's a good song.<p>It's all ages. Bring your folks.`],
  ['11.15.04', 'we are in our own beds', 'tess', `Leg two is over. 11 shows, 3,140 miles, one parking ticket (Brooklyn), one proposal (Athens, not to us, she said yes, it was during Rust Belt Valentine which, okay).<p>I have put all the <a href="tour.html">remaining dates</a> up. Yellow Springs is this Friday and Bowling Green is Saturday and then it's Thanksgiving and then it is Mapleton.<p>T-shirts: we are out of brown in M. I ordered more. They will be here by Mapleton or I will have words with a man named Curt.`],
  ['11.14.04', 'a correction', 'nadia', `A few people wrote to ask if the announcement I made in Columbus meant that we are breaking up. I said "this is the last one" and I meant that it was the last song. I am sorry. I will use more words in the future.<p>We are not breaking up. We have a practice on Tuesday.`],
  ['10.24.04', 'denise is ok', 'bear', `UPDATE FOR EVERYBODY WHO SENT KIND EMAILS ABOUT THE VAN: She is fixed. It was the water pump and also the thing the water pump is bolted to and also, unrelated, a nest. The man in Effingham was named Duane and he charged us $340 and two t-shirts and he would not let us pay for lunch. If you are ever broken down in Effingham Illinois ask for Duane.<p>To the lady who mailed us a St. Christopher medal: it is on the dashboard, next to the other three.`],
  ['10.01.04', 'split single', 'tess', `The split 7" with <a href="http://www.tinrobotrecords.com/">The Dial Tones</a> is at the merch table and nowhere else until the tour is over. We do Robot Prom. They do Kite Weather. Theirs is better and we have told them so. 500 copies, covers are kraft paper and potato stamp, and yes we stamped every one, and yes that's why some of the satellites are upside down.`],
  ['09.20.04', 'tour', 'owen', `Starts Friday.`],
  ['09.16.04', 'one year', 'nadia', `Static Weather came out one year ago today. Gil says it has sold 4,212 copies, which is more people than were in my high school, my brother's high school, and the town where my mother was born, added together. I did that math on a napkin and I have kept it.<p>Thank you for listening to it.`],
  ['08.30.04', 'website!!!', 'tess', `I finally redid the website. I used a book from the library and the book is overdue. There's a first page with satellites that fly around. Owen says it's "a lot" but he also says that about cereal. If it makes your computer sad there is a link at the bottom that skips it.<p>If something is broken please tell me and not Bear. Bear will just tell you it is supposed to do that.`],
  ['06.11.04', 'answers to the question', 'bear', `No, we have not signed to a major label. No, we have not been offered a hundred thousand dollars. A man did buy us a very large plate of ribs in Columbus and say the word "synergy" and we ate the ribs and went home.`],
  ['03.14.04', 'photographs', 'nadia', `I have put up some <a href="photos.html">photographs</a>. There are no pictures of us in them, because we look at each other all day.`],
  ['01.27.04', 'snow day', 'owen', `Dayton show moved to Friday. You know why. Go outside.`],
  ['12.02.03', 'radio', 'tess', `The college stations have been so nice to us. WOXO in Oxford has had Kite Weather at number 2 for three weeks behind a band that is, and I checked, two men and a dehumidifier.`],
  ['09.16.03', 'it is out', 'owen', `Static Weather. Eight songs. <a href="http://www.tinrobotrecords.com/">Tin Robot</a>. Let it play all the way to the end.`],
  ['05.02.03', 'garage', 'bear', `We're making the record in a garage in Mapleton that belongs to Gil's uncle. It has a lathe, a wood stove, eleven hundred coffee cans of screws, and about four radios going at once. The uncle brings us sandwiches at noon whether we are in the middle of a take or not. There is a take of Payphone where you can hear him say "egg salad." We are fighting Gil to keep it.`],
  ['02.08.03', 'hello', 'nadia', `My name is Nadia. I play the organ and the piano and now I am in this band. I answered a card on a board at the music store. The card said KEYS? and nothing else, so I thought somebody had lost some keys. I called to be helpful.`],
  ['11.09.01', 'payphone', 'bear', `The EP is out and you can get it at the record store on Brown Street and out of the back of our van and as far as we know that is the complete list.`],
];

// ── tour diary ───────────────────────────────────────────────────────────────
const DIARY = [
  { id: 'columbus2', d: 'November 14', place: 'Columbus, then home', by: 'tess', img: 'hands', cap: 'columbus. photo by somebody nice who handed the camera back', t: `Last night of the leg. The Annex holds 220 and they had to stop letting people in, which has never happened to us, and I felt terrible for the ones on the sidewalk so Owen and I went out the side door before the set and played two songs to about fifteen people next to a dumpster. One of them was holding a burrito the entire time. He did not take one bite. I think about that.<p>Jenna from <a href="http://www.staticandsignal.net/">Static &amp; Signal</a> was there. It was her thirty-first show. We have a deal that at fifty she gets to pick the setlist, and I don't think she knows we're serious.<p>Nadia accidentally broke up the band from the stage. Nadia has un-broken-up the band.<p>Drove home at 2. 70 West, nobody on it. Bear asleep with his boots on the amp. Owen put the window down an inch at New Paris even though it's the wrong direction and we'd missed the exit, and nobody said anything, and we just went up and turned around at the Indiana line and came back. That's the whole entry. It was nice.` },
  { id: 'athens', d: 'November 12', place: 'Athens, Ohio', by: 'bear', img: 'steps', cap: 'load-in. there are 31 of these. i counted going down and i counted going up', t: `TODAY'S LESSON: there is no such thing as a cellar with an elevator.<p>A guy asked us before the set if he could propose to his girlfriend during Ohio by Night. We said absolutely. He then got nervous and went to the bathroom and MISSED Ohio by Night. So he comes back up front, and we're already in Rust Belt Valentine, and he looks at me, and I look at him, and I nod, like a coach. And he gets down on one knee during the line about the nine pound iron heart that will break your neck.<p>SHE SAID YES ANYWAY. That's how you know.<p>Gave them a free shirt. One shirt. They have to work it out.` },
  { id: 'baltimore', d: 'November 9', place: 'Baltimore', by: 'nadia', img: 'rain', cap: 'waiting for the man with the key', t: `It rained. The man with the key to the hall was forty minutes late because he was at a parent-teacher conference, and he told us all about it while we carried things. His son is good at reading and talks too much. I said that I had the opposite report.<p>About sixty people came. A woman named Dee told us that she runs a website called <a href="http://www.thebasementboards.com/">The Basement</a> and that there is a discussion there about whether our song Payphone is about a real person. She said it has been going for eleven pages. I asked what the answer was and she said, "Oh, honey, nobody's asking."<p>I played the waltz last, by itself, because Bear's snare had broken. It was very quiet. I could hear the ice machine in the hallway. I have decided that the ice machine was in the right key.` },
  { id: 'brooklyn', d: 'November 7', place: 'Brooklyn &rarr; Philadelphia', by: 'bear', img: 'bridge', cap: 'i took this hanging out the window and tess had me by the belt', t: `SIX. FLIGHTS. I want you to picture the organ. The organ is 190 pounds. I want you to picture me under the organ. I want you to picture a man in a very small scarf coming DOWN the stairs saying "oh are you guys the band? that's so funny."<p>It is not that funny.<p>Show was great though. 140 people in somebody's actual apartment. His toothbrush was right there. I looked at it between songs.<p>We slept at Tess's cousin's place in Queens, six of us on a floor with a parrot. The parrot knows one word and the word is "Gary." Nobody in the family is named Gary. They got the parrot used.` },
  { id: 'northampton', d: 'November 3', place: 'Northampton, Massachusetts', by: 'owen', img: 'coffee', cap: '', t: `Good soup. Good room. People sang Snow Day. Cold.` },
  { id: 'cleveland', d: 'October 30', place: 'Cleveland', by: 'tess', img: 'stage2', cap: 'this is from chicago. nobody took a picture in cleveland because we all had our hands full', t: `For Halloween we went on as each other. We drew names out of Bear's hat.<p>I was Owen. I stood very still, I looked at a spot above the exit sign, and between songs I said "thanks" and nothing else. I got a bigger laugh than I have ever gotten as me.<p>Owen was Bear. He bought a fake beard at a drugstore in Medina and he would not stop talking. He told a six-minute story about a raccoon. I've known him since 1998 and I've never heard him talk for six minutes. It was a good story! Bear, who was Nadia, sat with perfect posture the entire night and is now very sore.<p>Nadia was me. She wrote a set list in three colors of pen, told everyone to hydrate, and then apologized to the sound man. I feel seen and I do not care for it.` },
  { id: 'effingham', d: 'October 18', place: 'Effingham, Illinois. Against our will', by: 'bear', img: 'truck', cap: "not denise. this was parked at duane's. i asked if we could trade", t: `So we're doing 60 on I-70 and Denise makes a noise. You know the noise a person makes when they sit down after Thanksgiving? That. And then a smell, and then a cloud, and then we were a house.<p>Tow truck guy is named Lyle. Lyle rides up front with Owen and they do not say one single word to each other for eleven miles and at the end Lyle says "good talk" and MEANS IT.<p>There is a nest in the engine. An entire nest. With a french fry in it. Duane (mechanic, prince among men) holds it up with two fingers and says "you folks had company."<p>We have been in the Budget-Rite for two nights. There is an ice machine and a pool with a tarp on it. Nadia is reading a 600 page book about the plague. Tess has organized all the cables by length and is now starting to look at me.<p>Terre Haute, we are sorry. You would have been great. We can feel it.` },
  { id: 'lawrence', d: 'October 15', place: 'Lawrence, Kansas', by: 'nadia', img: 'field', cap: 'between lincoln and lawrence, morning', t: `There was fog this morning and then hay, and then fog again with hay in it. I asked Owen to stop the van so I could take a picture. He stopped for twenty minutes. He likes a field.<p>I've been keeping a list of things people have said to us at the table where we sell the records. Tonight: "My dad would like this, he doesn't like music." Also: "I drove from Wichita." Also a boy who bought the record with coins, and counted them twice, and then asked me if I would write down the chords for the waltz. I wrote them on his hand, because he asked me to, and because neither of us had paper.<p>I hope he didn't wash it before he got home.` },
  { id: 'duluth', d: 'October 9', place: 'Duluth, Minnesota', by: 'bear', img: 'duluth', cap: 'lake superior. owen stood here for an hour', t: `OK. I need everybody to sit down.<p>We get to the Anchor Room and the guy says the opener's already loaded in, they're a local band, they're called <a href="http://www.morkfjord.com/">M&Ouml;RKFJORD</a>. I said oh neat is that like a folk thing. He said "you could say that."<p>It is NOT a folk thing. It's three very large men in black and white face paint. There's a goat skull on the amp. There's a fog machine the size of a dishwasher. The singer, whose name is <i>Grimnir</i>, looks me dead in the eye and says in this voice like a garbage disposal: "WE ARE THE FROST THAT DEVOURS. do you guys need help with your stuff?"<p>And then they helped us with our stuff. All of it. In the makeup. Grimnir carried the organ <b>by himself.</b><p>They play and it's the loudest thing I've ever heard, my pants moved. There's a song about a snowplow. At the end Grimnir screams "THE SUN IS DEAD" and then says "please stick around for the other guys they drove all the way from Ohio."<p>Afterward his mother fed us. She'd brought a tater tot hotdish to the venue, in a quilted carrier. She told me I was too thin. I have never once in my life been told I'm too thin. I would die for this woman. The bass player looked at Owen's teeth and told him he's grinding.<p>Best night of the tour. I have their shirt. I can't read it.` },
  { id: 'chicago', d: 'October 5', place: 'Chicago', by: 'owen', img: 'chicago', cap: 'chicago', t: `Played in a bowling alley. Somebody got a strike on the last note of Payphone. Could not have planned it.<p>Walked to the lake after.` },
  { id: 'bloomington', d: 'October 3', place: 'Bloomington, Indiana', by: 'tess', img: 'shop', cap: 'the store in louisville where bear is no longer allowed to "just try one"', t: `The Laundry is a venue that used to be a laundromat. They kept four of the dryers for atmosphere and one of them works, and the whole band did a load during sound check. We went on warm. I recommend it.<p>Played Static Cling twice because it seemed rude not to.<p>A note to whoever left a mix CD on the windshield: thank you. There's no name on it. Track 4 is so good that we've had a full argument about what language it's in. If it was you please write in, we need to know and Nadia has five dollars on Finnish.` },
  { id: 'dayton', d: 'September 24', place: 'Dayton', by: 'bear', img: 'van1', cap: 'denise, mile 88,140. tess took this leaning out of her brothers car', t: `First night of tour! At home! Slept in my own bed after, which is cheating!<p>Inventory of Denise as of this morning: 4 people, 1 organ, 2 amps, 1 drum kit, 1 box of records, 2 boxes of shirts, 1 milk crate of cables (Tess's system. do not touch), 3 St. Christophers, 1 plastic horse, 1 smell.<p>The smell is new. We are calling it a fifth member. It can have my percentage.` },
];
const ENT = id => DIARY.findIndex(e => e.id === id);

// ── photographs ──────────────────────────────────────────────────────────────
const ALBUMS = {
  road: { t: 'fall, from the window', by: 'mostly nadia', p: [['van1', 'Denise, from the other car. We are not lost. It only looks like that.'], ['van2', 'Owen has never once used the mirror.'], ['road1', 'Wisconsin, early. Bear was asleep for this.'], ['field', 'Nebraska or Kansas. We disagreed.'], ['motel', 'It said VACANCY. It was telling the truth.'], ['truck', "Duane's lot, Effingham. Not ours. Bear sat in it for an hour."], ['diner', 'The only table open. We were the only people not looking at a newspaper.'], ['rain', 'Buffalo, two hours before a show.'], ['coffee', 'The Grange in Northampton gives you your own cup.'], ['bridge', 'Bear, out the window, held by Tess.']] },
  rooms: { t: 'rooms', by: 'whoever had the camera', p: [['stage1', 'Dayton, last winter. We asked the light man for "less" and he heard "one."'], ['stage2', 'Chicago. Everyone is between the bowling.'], ['hands', 'Columbus, the 13th. These are your hands.'], ['guitar', "Owen's tuning pegs. One of them is from a different guitar."], ['keys', "My hands, in my parents' living room. My mother took it, to prove that I practice."], ['shop', 'Louisville. Looking is free.'], ['lights', 'The street behind the Canal Room, July. We had just come offstage.'], ['duluth', 'Lake Superior. This counts as a room.'], ['chicago', "Owen's walk."]] },
  record: { t: 'making static weather', by: 'tess & gil', p: [['garage', "The north wall of Walt's garage. He can find any one of these in the dark. We tested him."], ['tools', 'Percussion.'], ['chair', 'Where Gil sat for five weeks. He says the chair won.'], ['window', "The vocal booth was the spot by this window because that's where the blankets reached."], ['table', 'First test pressing. Nobody breathed.'], ['steps', 'Going home, last day.']] },
  snow: { t: 'snow day', by: 'owen', p: [['snow1', 'The road the van could not get up.'], ['snow2', 'Behind my grandmother\'s. January 26.'], ['snow3', 'Next morning.'], ['wires', 'Later. March. The kite is not in this one, people keep asking.']] },
};

// ── things for sale ──────────────────────────────────────────────────────────
const ITEMS = [
  ['cd1', 'Static Weather, CD', 10, 'cov_static_s.jpg', 'Eight songs and then wait.'],
  ['lp1', 'Static Weather, LP', 12, 'cov_static_s.jpg', 'Black vinyl, 180 of them left. The sleeve has a fold-out paper satellite. Adults have been injured.'],
  ['ep1', 'Payphone, CD EP', 5, 'cov_payphone_s.jpg', 'Five songs. Fourth pressing. This one has the barcode on the right way.'],
  ['sp1', 'Split 7" with The Dial Tones', 4, 'cov_split_s.jpg', 'TOUR ONLY until December 18. If you order it we will hold it and mail it on the 18th.'],
  ['ts1', 'T-shirt, brown, satellite', 12, 'm_shirt1.gif', 'S, L, XL. (M is coming. Blame Curt.)'],
  ['ts2', 'T-shirt, sage, "I SAW DENISE BREAK DOWN"', 12, 'm_shirt2.gif', 'S, M, L, XL. Honor system.'],
  ['pin', 'Pins, set of 4', 3, 'm_pins.gif', 'Made by Nadia on a machine she is a little too fond of.'],
  ['pos', 'Mapleton show poster', 5, 'm_poster.jpg', 'Two colors on a grocery bag, more or less. 60 printed. Folded, not rolled, tubes are expensive.'],
];

const ask = comments('papersats-ask', [
  { name: 'kristen', from: 'Toledo', date: 'Nov 15, 2004', msg: 'bear, what do you eat on tour', reply: 'Gas station hard boiled eggs. Everyone else in the van has asked me to stop and I have considered their feelings.' },
  { name: 'xo_stargrrl', from: 'mapleton!!!!', date: 'Nov 14, 2004', msg: 'OMG is it true ur playing the VFW?? thats like 4 blocks from my HOUSE. is it really all ages like REALLY', reply: 'Really. Ages zero to VFW. Bring a can of something. Not pumpkin, we got a lot of pumpkin.' },
  { name: 'Marcus', from: 'Dayton', date: 'Nov 11, 2004', msg: 'what kind of drum heads do you use', reply: 'The ones that are on there.' },
  { name: 'joshh_182', from: 'mapleton', date: 'Nov 10, 2004', msg: 'do we need to bring our own drums', reply: 'Use mine. Tell your guy the left crash has a crack in it and that it is load bearing. See you the 27th!' },
  { name: 'Ed Lutz', from: 'Xenia, OH', date: 'Oct 28, 2004', msg: 'The song says it is twenty minutes to Xenia by the bypass. From where?', reply: 'I have forwarded this to Tess and she has gone to get a map.' },
  { name: 'GrimnirOfDuluth', from: 'THE FROZEN NORTH', date: 'Oct 12, 2004', msg: 'YOU LEFT A SWEATER AT THE ANCHOR ROOM. IT IS GREEN. MY MOTHER HAS WASHED IT.', reply: 'THAT IS OWENS. HE HAS BEEN SAD ABOUT IT FOR THREE STATES. TELL YOUR MOTHER I LOVE HER' },
  { name: 'ashleigh', from: 'KY', date: 'Oct 4, 2004', msg: 'who is the best looking one in the band', reply: 'Denise.' },
  { name: 'brent w.', from: '', date: 'Sep 29, 2004', msg: 'What is the meaning of Kite Weather', reply: 'If it is windy but not TOO windy' },
].reverse(), { owner: 'bear', dateFmt: 'M j, Y', replies: ['Dear %n, I read this out loud in the van and it was 3 to 1 in your favor. - bear', 'This is a great question and I am going to answer it as soon as Tess stops looking at me.', '%n!!!! yes. unless it was a no question. in which case ask Nadia.', 'I do not know but Duane might.', 'Short answer: eggs. Long answer: also eggs.'] });

// ── layout ───────────────────────────────────────────────────────────────────
const NAV = [['news', 'home.html'], ['tour', 'tour.html'], ['diary', 'diary.html'], ['music', 'music.html'], ['words', 'words.html'], ['photos', 'photos.html'], ['stuff', 'merch.html'], ['band', 'band.html'], ['links', 'links.html']];
const sig = { owen: '- o', tess: '- tess', bear: '- BEAR', nadia: '- nadia' };
const CSS = `<style>body{margin:0;scrollbar-face-color:#c8a273;scrollbar-arrow-color:#3a2c20;scrollbar-track-color:#e6d3ae;scrollbar-highlight-color:#e6cfa5;scrollbar-shadow-color:#8f6b42}
td,p,li{font:12px/17px 'Courier New',Courier,monospace;color:#2b2320} a:link{color:#a53a12} a:visited{color:#7a5a3a} a:hover{color:#2f4d61;text-decoration:none;background:#f3d9a0}
.sm{font-size:11px;line-height:14px;color:#6b543c}.nt{font-weight:bold;font-size:13px;color:#22384a}.in{border:1px solid #a07a50;background:#fffaf0;font:12px 'Courier New'}.bt{border:2px outset #d3b083;background:#d3b083;font:bold 12px 'Courier New';color:#3a2c20}
.side td{font-size:11px;line-height:14px} .pic{border:6px solid #fffdf6}</style>`;
const page = (title, key, body, o = {}) => {
  const n = nextShow(), up = o.up || '';
  return `<html><head><title>${title}</title>${CSS}
<!-- layout by tess. if you are reading this you know more about html than i do. hi -->
</head><body background="kraft.jpg" bgcolor="#c8a273" topmargin=0 leftmargin=0>
<center><table width=720 border=0 cellpadding=0 cellspacing=0>
<tr><td colspan=3><a href="/home.html"><img src="head.jpg" width=720 height=166 border=0 alt="the paper satellites"></a></td></tr>
<tr><td colspan=3 align=center nowrap>${NAV.map(([k, u]) => `<a href="/${u}"><img src="nav_${k}${k === key ? '_on' : ''}.gif" width=78 height=30 border=0 alt="${k}"${k === key ? '' : ' class=ro'}></a>`).join('')}</td></tr>
<tr><td width=10><img src="lib/spacer.gif" width=10 height=1></td><td width=700 bgcolor="#f8f1e0"><table width=700 border=0 cellpadding=0 cellspacing=0><tr>
<td width=180 valign=top class=side style="border-right:1px dashed #c8a273"><table width=180 border=0 cellpadding=9 cellspacing=0><tr><td>
<img src="l_next.gif" alt="next show"><br>${n ? `<b>${fmt(n.date, 'D. F j').toLowerCase()}</b><br>${n.city}<br>${n.venue}${n.w ? `<br>w/ ${n.w}` : ''}<br><a href="/tour.html">all dates</a>` : 'We are home. Writing.'}<p>
<center><img src="${o.pol || 'pol1.jpg'}" alt=""></center><p>
<img src="l_record.gif" alt="the record"><br><a href="/music/static-weather.html"><img src="cov_static_s.jpg" width=110 height=110 border=1 style="border-color:#3a2c20" alt="static weather"></a><br>static weather<br>out on tin robot<br><a href="/mp3s.html">free mp3s</a> | <a href="/merch.html">buy it</a><p>
<img src="l_write.gif" alt="write to us"><br><a href="mailto:hello@papersatellites.com">hello@</a><br>P.O. Box 1184<br>Dayton, OH 45401<br>(we write back)<p>
<a href="/list.html">mailing list</a><br><a href="/faq.html">questions</a><br><a href="/ask.html">ask bear</a>
</td></tr></table></td>
<td width=520 valign=top style="padding:14px 20px 20px 20px">${body}</td></tr></table></td><td width=10><img src="lib/spacer.gif" width=10 height=1></td></tr>
<tr><td colspan=3 background="foot.jpg" height=24 align=center class=sm>&copy; 2000-2004 the paper satellites &nbsp;|&nbsp; site by tess, badly &nbsp;|&nbsp; <a href="/">watch the satellites again</a></td></tr>
</table><br></center></body></html>`;
};
const T = (k, alt) => `<img src="t_${k}.gif" alt="${alt || k}"><br>`;
const rule = '<center><img src="rule.gif" width=460 height=10 vspace=8 alt=""></center>';
const newsItem = ([d, t, by, b]) => `<div class=nt>${d} &nbsp; ${t}</div>${b}<br><br><div align=right class=sm>${sig[by]}</div>${rule}`;
const dl = id => `/mp3/${id.replace(/-/g, '_')}.mp3`;
const SZ = { 'static-cling': 2912000, 'kite-weather': 3538000, 'ohio-by-night': 4128000, payphone: 3312000, 'snow-day': 3872000 };
const list = db('papersats');

const pages = {
  '/': () => `<html><head><title>the paper satellites</title><style>body{margin:0;overflow:hidden} td,div{font:12px 'Courier New'} a:link,a:visited{color:#f0c060} .fly{position:absolute;cursor:hand;cursor:pointer}</style>
<!-- splash page v3. v1 had music and we got a letter -->
</head><body background="night.jpg" bgcolor="#2f4d61" text="#f4ead2" link="#f0c060" vlink="#f0c060">
<a href="home.html" id=f1 class=fly style="left:60px;top:60px"><img src="fly1.gif" width=180 height=180 border=0 alt="come in"></a>
<a href="home.html" id=f2 class=fly style="left:560px;top:40px"><img src="fly2.gif" width=111 height=111 border=0 alt="come in"></a>
<a href="home.html" id=f3 class=fly style="left:420px;top:330px"><img src="fly3.gif" width=78 height=78 border=0 alt="come in"></a>
<table width="100%" height="100%" border=0><tr><td align=center valign=middle><img src="splash_title.gif" width=460 height=120 alt="the paper satellites"><br><br><div id=ty style="height:34px;width:420px">dayton, ohio. four people and a van.</div><br>
<font color="#9fb4c0">to come in, catch one.</font><br><br><br><br><font size=1 color="#9fb4c0">or <a href="home.html">just click here</a> if you're in a hurry. we understand.</font></td></tr></table></body></html>`,
  '/home.html': () => page('the paper satellites : news', 'news', `${T('news')}<br>${NEWS.slice(0, 7).map(newsItem).join('')}<a href="/news.html">older news &gt;&gt;</a>`),
  '/news.html': () => page('the paper satellites : old news', 'news', `${T('news')}<span class=sm>everything, newest first, back to when there was nothing to report</span><p>${NEWS.map(newsItem).join('')}`, { pol: 'pol3.jpg' }),
  '/tour.html': () => page('the paper satellites : tour dates', 'tour', `${T('tourdates', 'tour dates')}<span class=sm>"the long way home" tour, fall 2004. shows we already played are crossed out. if you were at one, thank you, and did you take home a black cable.</span><p>
<table width=478 border=0 cellpadding=4 cellspacing=0>${TOUR.map((t, i) => { const past = t.date < now(), hi = t.city.startsWith('Mapleton'); return `<tr bgcolor="${hi ? '#f3d9a0' : i % 2 ? '#f8f1e0' : '#f1e6cc'}"><td valign=top nowrap width=70>${past ? `<strike><font color="#9a8468">${fmt(t.date, 'D n/j').toLowerCase()}</font></strike>` : `<b>${fmt(t.date, 'D n/j').toLowerCase()}</b>`}</td><td valign=top>${past ? `<font color="#8a7458">${t.city}, ${t.venue}${t.w ? ' (w/ ' + t.w + ')' : ''}</font>` : `<b>${t.city}</b>, ${t.venue}${t.w ? '<br>with ' + (t.w === 'Curb Appeal' ? '<a href="http://www.mp3shack.com/artists/curb-appeal">Curb Appeal</a>' : t.w) : ''}`}${t.note ? `<br><span class=sm>${t.note}</span>` : ''}</td></tr>`; }).join('')}</table>
<p class=sm>Directions to the Mapleton show: 127 to Mapleton, left at the light (there's one), past the library, if you see a cow you have gone too far. The VFW has a tank out front. You can sit on it, they don't mind, but not in heels.<p class=sm>Setlists: we don't keep them. <a href="http://www.staticandsignal.net/">Static &amp; Signal</a> keeps them. It's a little scary.`, { pol: 'pol1.jpg' }),
  '/diary.html': () => page('the paper satellites : tour diary', 'diary', `${T('tourdiary', 'tour diary')}<span class=sm>whoever isn't driving</span><p><table border=0 cellpadding=5 cellspacing=0 width=478>${DIARY.map((e, i) => `<tr><td width=120 valign=top><a href="/diary/${e.id}.html"><img src="p_${e.img}_s.jpg" width=112 height=84 border=0 class=pic alt=""></a></td><td valign=top><span class=sm>${e.d}</span><br><a href="/diary/${e.id}.html"><b>${e.place}</b></a><br>${e.t.replace(/<[^>]*>/g, ' ').slice(0, 128).replace(/\s\S*$/, '')}...<br><span class=sm>${sig[e.by]}</span></td></tr>`).join('')}</table>`, { pol: 'pol3.jpg' }),
  '/music.html': () => page('the paper satellites : music', 'music', `${T('music')}<br><table border=0 cellpadding=8 cellspacing=0>
<tr><td valign=top><a href="/music/static-weather.html"><img src="cov_static_s.jpg" border=1 width=110 height=110 alt=""></a></td><td valign=top><a href="/music/static-weather.html"><b>Static Weather</b></a><br>LP/CD, September 2003<br>Tin Robot TR-014<p>Made in a garage in Mapleton in the spring. Eight songs. Mostly about weather and phones, which Owen says is not on purpose.</td></tr>
<tr><td valign=top><a href="/music/payphone.html"><img src="cov_payphone_s.jpg" border=1 width=110 height=110 alt=""></a></td><td valign=top><a href="/music/payphone.html"><b>Payphone</b></a><br>CD EP, November 2001<br>Tin Robot TR-009<p>The first one. Just the three of us. Recorded in two days because it was two days' money.</td></tr>
<tr><td valign=top><a href="/music/split.html"><img src="cov_split_s.jpg" border=1 width=110 height=110 alt=""></a></td><td valign=top><a href="/music/split.html"><b>Satellites vs. the Robot</b></a><br>split 7", October 2004<br>Tin Robot TR-019<p>With The Dial Tones. We each did one of the other's songs. Tour only for now.</td></tr></table>${rule}<b><a href="/mp3s.html">Five free mp3s are over here.</a></b> Gil said it was fine. Gil said, "Nobody's buying them for the packaging," and then remembered that he does the packaging.`, { pol: 'pol2.jpg' }),
  '/music/static-weather.html': () => page('the paper satellites : static weather', 'music', `<table border=0 cellpadding=0 cellspacing=0><tr><td valign=top><img src="cov_static.jpg" width=240 height=240 border=1 alt="Static Weather"></td><td width=16></td><td valign=top><b>STATIC WEATHER</b><br><span class=sm>Tin Robot Records TR-014<br>September 16, 2003<br>CD / LP, 31 minutes and change</span><p><ol style="margin:0;padding-left:26px">${SONGS.slice(0, 8).map(s => `<li><a href="/words/${s.id}.html">${s.t}</a> <span class=sm>${s.len}</span>${s.mp3 ? ` <a href="${dl(s.id)}" class=sm>mp3</a>` : ''}</li>`).join('')}</ol><p class=sm>then wait.</td></tr></table>${rule}
<div class=nt>from the sleeve</div>
<p>Owen Reyes: voice, guitar, the good harmonica<br>Tess Lindqvist: bass, voice, glockenspiel, spreadsheets<br>Barry "Bear" Coyle: drums, floor, one (1) bandsaw<br>Nadia Osman: organ, piano, the chord in "Snow Day"
<p>Recorded April to June 2003 by Gil Pruitt, in his uncle's garage in Mapleton, Ohio, on a half-inch eight-track that weighs more than the van. Mixed in the same place with the door open.
<p>Trumpet on "Goodnight Mapleton" by Mrs. Carol Dietz, who taught Owen in fourth grade and did it in one take and then corrected his posture.
<p>The dog on "Ohio by Night" is Pepper. Pepper is not our dog.
<p>Radio on the last track courtesy of W. P., from his own reels, with our love and thanks.
<p>No computers were used except the one in Gil's truck.
<p>For anybody who has ever driven somebody home.
${rule}<div class=nt>what people said</div><p>"Songs the size of a kitchen, with the light left on." <span class=sm>- Gem City Weekly</span><p>"Pleasant." <span class=sm>- Owen's father</span><p>"I listened to it three times on the way to Toledo, and I wasn't going to Toledo." <span class=sm>- letter, unsigned</span><p>"6.8" <span class=sm>- a website</span>`, { pol: 'pol2.jpg' }),
  '/music/payphone.html': () => page('the paper satellites : payphone', 'music', `<table border=0 cellpadding=0 cellspacing=0><tr><td valign=top><img src="cov_payphone.jpg" width=240 height=240 border=1 alt="Payphone"></td><td width=16></td><td valign=top><b>PAYPHONE</b><br><span class=sm>Tin Robot Records TR-009<br>November 9, 2001<br>CD EP, 17 minutes</span><p><ol style="margin:0;padding-left:26px"><li><a href="/words/payphone.html">Payphone</a> <span class=sm>(first version) 3:40</span><li><a href="/words/area-code.html">Area Code</a> <span class=sm>2:48</span><li><a href="/words/rust-belt-valentine.html">Rust Belt Valentine</a> <span class=sm>2:31</span><li><a href="/words/second-shift.html">Second Shift</a> <span class=sm>3:36</span><li><a href="/words/ohio-by-night.html">Ohio by Night</a> <span class=sm>(four-track) 4:31</span></ol></td></tr></table>${rule}
<div class=nt>notes, written down three years later by tess</div><p>Just Owen and Bear and me, in Gil's old basement on Wayne Avenue, a Saturday and a Sunday. Gil charged us fifty dollars and then loaned us fifty dollars.
<p>The phone on the cover was outside a hardware store in Dayton. We went back last summer to take a picture with it and it was gone. There are four bolts in the wall. Owen took a picture of the bolts.
<p>First pressing: 300. The barcode scans as a brand of cat litter. If you have that one, hang on to it, somebody paid $41 for one on <a href="http://www.gavelhut.com/">GavelHut</a>, and Bear would like to say that he wasn't bidding against them. He was. He lost.
<p>The word at the very end, after the tone, is "okay." It's me telling Gil that he could stop the tape.`),
  '/music/split.html': () => page('the paper satellites : split 7"', 'music', `<table border=0 cellpadding=0 cellspacing=0><tr><td valign=top><img src="cov_split.jpg" width=240 height=240 border=1 alt="split"></td><td width=16></td><td valign=top><b>SATELLITES VS. THE ROBOT</b><br><span class=sm>Tin Robot Records TR-019<br>October 1, 2004<br>7-inch, 500 copies</span><p>side this:<br>The Paper Satellites,<br>"Robot Prom"<p>side that:<br>The Dial Tones,<br>"Kite Weather"</td></tr></table>${rule}<p>The idea was Gil's. He said it would be easy.
<p>Robot Prom is a synthesizer song, and we don't own a synthesizer, so it's all organ and a music box that Nadia took the lid off of. Owen sings it completely seriously. He said if you don't believe the robot then there's no point.
<p>The Dial Tones took Kite Weather, doubled the speed, and put a modem in it. When the modem connects we all cheered. We were in the van. Somebody honked.
<p>You can hear the original Robot Prom at <a href="http://www.tinrobotrecords.com/">Tin Robot</a>.`),
  '/mp3s.html': () => page('the paper satellites : mp3s', 'music', `${T('mp3s')}<span class=sm>right-click, or just click. they're about 3 or 4 megs each, so if you're on a modem go make a sandwich. 128k.</span><p><table width=478 border=0 cellpadding=6 cellspacing=0>${SONGS.filter(s => s.mp3).map((s, i) => `<tr bgcolor="${i % 2 ? '#f8f1e0' : '#f1e6cc'}"><td><a href="${dl(s.id)}"><b>${s.id.replace(/-/g, '_')}.mp3</b></a></td><td>${s.len}</td><td>${(SZ[s.id] / 1048576).toFixed(1)} MB</td><td><a href="/words/${s.id}.html">words</a></td></tr>`).join('')}</table><p>You can burn these for people. Please do. If you burn the whole record for somebody, that's between you and Gil, and Gil is very tired.<p>If you don't have anything to play them on, Bear likes <a href="http://www.filebarn.com/file/tunamp">Tunamp</a> because there's a picture of a fish.<p class=sm>No, we can't put up "The Long Way to Xenia." Tess asked us not to until her aunt has heard it from her directly.${rule}<div class=nt>wallpaper</div><br><table border=0 cellpadding=6><tr><td align=center><a href="/wall/kraft.jpg"><img src="wall_kraft_s.jpg" width=160 height=120 border=1 alt=""><br>grocery bag</a><br><span class=sm>1024x768</span></td><td align=center><a href="/wall/night.jpg"><img src="wall_night_s.jpg" width=160 height=120 border=1 alt=""><br>night</a><br><span class=sm>1024x768</span></td></tr></table>`, { pol: 'pol2.jpg' }),
  '/words.html': () => page('the paper satellites : words', 'words', `${T('words')}<span class=sm>Owen doesn't love having these up. We voted. He lost, 3 to 1, and the 1 was polite about it.</span><p><b>Static Weather</b><br>${SONGS.slice(0, 8).map((s, i) => `&nbsp;&nbsp;${i + 1}. <a href="/words/${s.id}.html">${s.t}</a><br>`).join('')}<p><b>Payphone</b><br>${['payphone', 'area-code', 'rust-belt-valentine', 'second-shift', 'ohio-by-night'].map((k, i) => `&nbsp;&nbsp;${i + 1}. <a href="/words/${k}.html">${song(k).t}</a><br>`).join('')}<p class=sm>These are the words as written. What he sings on a given night is his own business. The people at <a href="http://www.staticandsignal.net/">Static &amp; Signal</a> have footnotes.`),
  '/band.html': () => page('the paper satellites : the band', 'band', `${T('theband', 'the band')}<br><table border=0 cellpadding=7 cellspacing=0 width=478>
<tr><td valign=top><img src="b_owen.gif" width=92 height=92 alt=""></td><td valign=top><b>Owen Reyes</b>, voice and guitar<br>Born in Dayton, grew up in Mapleton until he was nine, then Dayton again. Was an electrician's helper. Writes most of the songs, in the van, on whatever is closest.<br><span class=sm>He would like this to be shorter.</span></td></tr>
<tr><td valign=top><img src="b_tess.gif" width=92 height=92 alt=""></td><td valign=top><b>Tess Lindqvist</b>, bass and everything else<br>Met Owen in 1998 when they both worked at the same copy shop, where she was his boss for eleven days. Books the shows, does the money, does this website. Plays a bass she bought from a priest.</td></tr>
<tr><td valign=top><img src="b_bear.gif" width=92 height=92 alt=""></td><td valign=top><b>Barry "Bear" Coyle</b>, drums<br>HELLO. I am from Kettering. I have played the drums since I was six and my neighbors have moved twice. I used to drive a truck for a mattress company and I can sleep anywhere and I will. People ask why they call me Bear and the answer is that my sister couldn't say Barry.</td></tr>
<tr><td valign=top><img src="b_nadia.gif" width=92 height=92 alt=""></td><td valign=top><b>Nadia Osman</b>, organ and piano<br>I studied piano for fourteen years and then pharmacy for three. I joined in February 2003. I am from Toledo. The organ is from a church in Lima that was getting a newer one; they asked only that we not play it in bars. I wrote to them and explained, and they were kind about it.</td></tr>
<tr><td valign=top align=center><img src="sat1.gif" alt=""></td><td valign=top><b>Denise</b>, van<br>1989 Ford Econoline, tan. 91,000 and some. Named by the previous owner. We asked him who Denise was and he looked out the window for a while and took a hundred dollars off.</td></tr></table>`, { pol: 'pol2.jpg' }),
  '/faq.html': () => page('the paper satellites : questions', '', `${T('questions')}<br>${[
    ['Are you breaking up?', 'No. (See news. Nadia is very sorry.)'],
    ['Are you signing to a major label?', 'No. Nobody has asked us. If somebody asks us we will say no, and then Bear will ask if there are ribs.'],
    ['What is at the end of Static Weather?', 'You found it! Good. We are not going to say any more about it, except that it belongs to somebody, and that he said yes.'],
    ['Is Payphone about a real person?', 'Owen: It is about a payphone.'],
    ['Will you play my town?', 'If your town has a room, a plug, and somebody who will answer a telephone. Write to Tess. We have played a feed store. The feed store was good.'],
    ['Will you play my wedding?', 'We did one. Ask Hollis &amp; the Understudies. They are better at weddings and they own jackets.'],
    ['Can I tape your shows?', 'Yes. Stand near the sound board, tip the sound person, and do not sell them. Trade them. There is a man in Florida who is very organized about this.'],
    ['Why is the van called Denise?', 'She came that way.'],
    ['Where can I get the chords?', 'Nadia will write them out if you send an envelope with a stamp on it. This is a real offer. She has done 44.'],
    ['Did Owen really do all the vocals lying on the floor?', 'Just Snow Day.'],
    ['How do you pronounce Xenia?', 'ZEEN-ya. People will tell you otherwise. Those people are not from there.'],
    ['Do you read the message boards?', 'Tess does. She asks that everyone be nicer about the glockenspiel.'],
  ].map(([q, a]) => `<b>${q}</b><br>${a}<br><br>`).join('')}Something else? <a href="/ask.html">Ask Bear.</a> He has a lot of time in the van.`, { pol: 'pol3.jpg' }),
  '/ask.html': req => {
    let e = ''; if (req.method === 'POST') { e = ask.add(req.form); if (!e) return { redirect: 'ask.html#new' }; }
    return page('the paper satellites : ask bear', '', `${T('questions')}<b>ASK BEAR</b><br><span class=sm>He can answer most things. He isn't always right, but he is always prompt-ish.</span><p>${ask.entries().reverse().map((x, i) => `<table width=478 border=0 cellpadding=5 cellspacing=0${i ? '' : ' id=new'}><tr bgcolor="#f1e6cc"><td><b>${x.name}</b>${x.from ? ` <span class=sm>(${x.from})</span>` : ''} <span class=sm>${x.date}</span><br>${x.msg}</td></tr><tr><td style="padding-left:30px">${x.reply ? `<font color="#8a2f10"><b>BEAR:</b> ${x.reply}</font>` : '<span class=sm>(Bear has not seen this yet. He is probably driving.)</span>'}</td></tr></table>`).join('')}${rule}${e ? `<font color="#a02000"><b>${e}</b></font><br>` : ''}${ask.form({ action: '/ask.html', fields: ['name', 'from', 'msg'], labels: { name: 'name', from: 'town', msg: 'question' }, button: 'ask', rows: 4, cols: 38, reset: false })}`, { pol: 'pol3.jpg' });
  },
  '/list.html': req => {
    if (req.method === 'POST') {
      const em = String(req.form.email || '').trim();
      if (!/^\S+@\S+\.\S+$/.test(em)) return page('the paper satellites : mailing list', '', `${T('mailinglist', 'mailing list')}<p>That doesn't look like an e-mail address. Tess types these in by hand, so it has to be right. <a href="/list.html">Once more?</a>`);
      const had = list.get('list', []).includes(em.toLowerCase()); list.update('list', a => [...new Set([...a, em.toLowerCase()])].slice(-8), []);
      return page('the paper satellites : mailing list', '', `${T('mailinglist', 'mailing list')}<p>${had ? `You're already on it! We like you too.` : `Okay. <b>${esc(em)}</b> is on the list.`}<p>You're number <b>${1963 + list.get('list', []).length}</b>. It goes out about once a month, or whenever Tess has had coffee. If you gave a town (${esc(req.form.town || 'you did not, that is fine')}) we'll write you when we get close.<p>Owen: Thank you.`);
    }
    return page('the paper satellites : mailing list', '', `${T('mailinglist', 'mailing list')}<p>We send one letter a month. It has the shows in it, and Bear's recipe, and usually something that Owen saw. We don't give your address to anybody. We wouldn't know who to give it to.<p><form method=post action="/list.html"><table border=0 cellpadding=4><tr><td align=right>e-mail</td><td><input name=email size=32 class=in></td></tr><tr><td align=right>nearest town</td><td><input name=town size=32 class=in></td></tr><tr><td align=right>how did you hear of us</td><td><select name=how class=in><option>somebody burned me a CD<option>the radio<option>I was at the bar already<option>the internet<option>I am related to one of you</select></td></tr><tr><td></td><td><input type=submit value="put me on the list" class=bt></td></tr></table></form>${rule}<div class=nt>last month's, so you know what you're getting</div><p><i>Hello from a laundromat in Iowa City. It's Tess. We're halfway. Nadia has beaten everyone at cards, including a man at a rest stop who said that he was a professional.</i><p><i><b>Bear's recipe:</b> One can of chili. One bag of corn chips. Cut the bag open along the side like you're operating on it. Put the chili in the bag. That's it, that's the bowl. You're welcome, you don't even have to wash anything.</i><p><i><b>Owen saw:</b> A man in Madison walking two greyhounds and a very old cat. The cat was in front.</i>`, { pol: 'pol1.jpg' });
  },
  '/merch.html': () => page('the paper satellites : stuff', 'stuff', `${T('stuffforsale', 'stuff for sale')}<span class=sm>We don't have a shopping cart. We have a mailbox. Fill in how many, press the button, and it makes you a form. Print the form, put it in an envelope with a check. Somebody in the band will walk to the post office.</span><p>
<form method=post action="/order.html"><table border=0 cellpadding=5 cellspacing=0 width=478>${ITEMS.map(([k, n, p, im, d], i) => `<tr bgcolor="${i % 2 ? '#f8f1e0' : '#f1e6cc'}"><td width=114 align=center><img src="${im}" ${/_s\.jpg/.test(im) ? 'width=90 height=90 border=1' : 'width=' + (k === 'pos' ? 70 : 112)} alt=""></td><td valign=top><b>${n}</b><br>${d}<br><b>$${p}.00</b>${/^ts/.test(k) ? ` &nbsp; size <select name=${k}s class=in>${(k === 'ts1' ? ['S', 'L', 'XL'] : ['S', 'M', 'L', 'XL']).map(z => `<option>${z}`).join('')}</select>` : ''}</td><td valign=top nowrap>how many<br><input name=${k} size=2 maxlength=2 class=in></td></tr>`).join('')}</table>
<p><table border=0 cellpadding=3><tr><td align=right>your name</td><td><input name=nm size=34 class=in value="${esc(user().name || '')}"></td></tr><tr><td align=right valign=top>mail it to</td><td><textarea name=addr rows=3 cols=34 class=in></textarea></td></tr><tr><td align=right valign=top>anything to say</td><td><input name=say size=34 class=in></td></tr><tr><td></td><td><input type=submit value="make my form" class=bt></td></tr></table></form><p class=sm>Shipping is $2 for the first thing and 50 cents for each thing after that. Canada and Mexico, double it. Everywhere else, write to us, we had one go to Norway once and it took until spring.`, { pol: 'pol1.jpg' }),
  '/order.html': req => {
    if (req.method !== 'POST') return { redirect: 'merch.html' };
    const f = req.form, L = ITEMS.map(([k, n, p]) => [n + (f[k + 's'] && /^ts/.test(k) ? `, size ${f[k + 's']}` : ''), Math.max(0, Math.min(99, parseInt(f[k], 10) || 0)), p]).filter(x => x[1]);
    if (!L.length) return page('the paper satellites : stuff', 'stuff', `${T('stuffforsale')}<p>You ordered nothing. That's free, and we'll ship it right away.<p><a href="/merch.html">Go back and try some numbers.</a>`);
    const q = L.reduce((a, b) => a + b[1], 0), sub = L.reduce((a, b) => a + b[1] * b[2], 0), sh = 2 + (q - 1) * .5, m = n => '$' + n.toFixed(2), no = req.crawler ? 612 : 612 + list.update('orders', n => n + 1, 0);
    return page('the paper satellites : order form', 'stuff', `<table width=478 border=2 bordercolor="#3a2c20" cellpadding=10 cellspacing=0 bgcolor="#fffdf4"><tr><td><table width="100%" border=0><tr><td><b>THE PAPER SATELLITES</b><br>mail order form no. ${no}<br>${fmt(now(), 'F j, Y')}</td><td align=right><img src="sat1.gif" alt=""></td></tr></table><hr noshade size=1 color="#3a2c20">
<table width="100%" border=0 cellpadding=3>${L.map(([n, c, p]) => `<tr><td>${c} x</td><td>${esc(n)}</td><td align=right>${m(c * p)}</td></tr>`).join('')}<tr><td></td><td align=right>shipping</td><td align=right>${m(sh)}</td></tr><tr><td></td><td align=right><b>total</b></td><td align=right><b>${m(sub + sh)}</b></td></tr></table><hr noshade size=1 color="#3a2c20">
<b>SEND TO:</b><br>${esc(f.nm) || '______________________'}<br>${esc(f.addr).replace(/\n/g, '<br>') || '______________________<br>______________________'}${f.say ? `<p><b>P.S.</b> ${esc(f.say)}` : ''}<hr noshade size=1 color="#3a2c20">
Make the check out to <b>Tess Lindqvist</b>, not the band. The bank won't believe us.<p>Mail it to:<br><b>The Paper Satellites<br>P.O. Box 1184<br>Dayton, OH 45401</b><p class=sm>Allow 3 weeks. If we're on tour, allow for us being on tour. Cash is fine if you wrap it in something. Do not send coins. Bear will spend them.</td></tr></table><p>File &gt; Print, and that's it. If your printer's broken just copy it out by hand. We've had them come in on napkins.${q > 8 ? '<p><i>(That is a lot of stuff. Are you okay? Are you a store?)</i>' : ''}<p><a href="/merch.html">back to the stuff</a>`);
  },
  '/photos.html': () => page('the paper satellites : photographs', 'photos', `${T('photographs')}<span class=sm>There aren't any of us. We asked for a band photo once and Nadia brought back a picture of a gate.</span><p>${Object.entries(ALBUMS).map(([k, a]) => `<div class=nt>${a.t}</div><span class=sm>${a.p.length} pictures, ${a.by}</span><br><table border=0 cellpadding=3 cellspacing=0><tr>${a.p.slice(0, 3).map(([n]) => `<td><a href="/photos/${k}.html"><img src="p_${n}_s.jpg" width=112 height=84 border=0 class=pic alt=""></a></td>`).join('')}<td valign=bottom><a href="/photos/${k}.html">look &gt;</a></td></tr></table><br>`).join('')}`, { pol: 'pol3.jpg' }),
  '/links.html': () => page('the paper satellites : links', 'links', `${T('links')}<br>
<a href="http://www.staticandsignal.net/"><b>Static &amp; Signal</b></a><br>Jenna's site about us. It knows more about us than we do. When we can't remember what key something's in we look it up there.<p>
<a href="http://www.tinrobotrecords.com/"><b>Tin Robot Records</b></a><br>Gil. Our label, and our recording studio, and the man who co-signed for the van.<p>
<a href="http://www.mp3shack.com/artists/curb-appeal"><b>Curb Appeal</b></a><br>Three kids from Mapleton and one song. Opening on the 27th.<p>
<a href="http://www.mp3shack.com/artists/the-dial-tones"><b>The Dial Tones</b></a><br>Synthesizers, matching ties, a drum machine named Kevin.<p>
<a href="http://www.morkfjord.com/"><b>M&Ouml;RKFJORD</b></a><br>True Minnesotan black metal. Nicest people alive.<p>
<a href="http://www.djtanuki.net/"><b>dj_tanuki</b></a><br>Nadia listens to this when everybody else is asleep. She says it sounds like a vending machine being kind to you.<p>
<a href="http://www.dxshack.org/"><b>Walt's DX Shack</b></a><br>Shortwave radio. Walt's garage is where we made the record. He doesn't like our band, particularly, but he likes us.<p>
<a href="http://www.dailybench.org/"><b>The Daily Bench</b></a><br>A man in Maine takes a picture of one bench, every day. Owen's home page.<p>
<a href="http://www.mapletoncourier.com/"><b>The Mapleton Courier</b></a><br>They ran our picture once. It was a different band.<p>${rule}
<table border=1 bordercolor="#a07a50" cellpadding=6 cellspacing=0 align=center bgcolor="#f1e6cc"><tr><td align=center class=sm>this site is in <b>the signal ring</b><br>independent &amp; unsigned music<br>[ <a href="${ringUrl('signal', 'satellites', 'prev')}">back</a> | <a href="${ringUrl('signal', 'satellites', 'rand')}">any</a> | <a href="${ringUrl('signal', 'satellites', 'list')}">who</a> | <a href="${ringUrl('signal', 'satellites', 'next')}">on</a> ]</td></tr></table><br><center>${b88('static', 'http://www.staticandsignal.net/')} ${b88('papersat', '/home.html')} ${b88('mp3shack', 'http://www.mp3shack.com/')}</center>`, { pol: 'pol1.jpg' }),
  '/contact.html': { redirect: '/faq.html' },
  '/wall/kraft.jpg': { download: { name: 'papersats_grocerybag.jpg', size: 214000, kind: 'wallpaper', src: 'assets/sites/satellites/wall_kraft.jpg' } },
  '/wall/night.jpg': { download: { name: 'papersats_night.jpg', size: 198000, kind: 'wallpaper', src: 'assets/sites/satellites/wall_night.jpg' } },
};
for (const s of SONGS) {
  if (s.mp3) pages[dl(s.id)] = { download: { name: `paper_satellites-${s.id.replace(/-/g, '_')}.mp3`, size: SZ[s.id], kind: 'song', song: s.id } };
  pages[`/words/${s.id}.html`] = () => page(`the paper satellites : ${s.t.toLowerCase()}`, 'words', `<b style="font-size:15px">${s.t}</b><br><span class=sm>${s.by} &nbsp;/&nbsp; ${s.on} &nbsp;/&nbsp; ${s.len}${s.mp3 ? ` &nbsp;/&nbsp; <a href="${dl(s.id)}">mp3</a>` : ''}</span><p style="padding-left:24px">${s.w.replace(/\n/g, '<br>')}${s.note ? `${rule}<span class=sm>${s.note}</span>` : rule}<p>${(() => { const i = SONGS.indexOf(s), n = SONGS[(i + 1) % SONGS.length]; return `<a href="/words.html">all the words</a> | next: <a href="/words/${n.id}.html">${n.t}</a>`; })()}`, { pol: ['pol1.jpg', 'pol2.jpg', 'pol3.jpg'][SONGS.indexOf(s) % 3] });
}
for (const e of DIARY) pages[`/diary/${e.id}.html`] = () => { const i = ENT(e.id), nw = DIARY[i - 1], od = DIARY[i + 1]; return page(`the paper satellites : ${e.d.toLowerCase()}`, 'diary', `${T('tourdiary', 'tour diary')}<br><div class=nt>${e.d} &nbsp; ${e.place}</div><p><center><img src="p_${e.img}.jpg" width=380 height=285 class=pic alt=""><br><span class=sm>${e.cap}</span></center><p>${e.t}<p align=right>${sig[e.by]}</p>${rule}${od ? `<a href="/diary/${od.id}.html">&lt;&lt; ${od.place.replace(/&rarr;.*/, '')}</a>` : ''}${od && nw ? ' &nbsp; | &nbsp; ' : ''}${nw ? `<a href="/diary/${nw.id}.html">${nw.place.replace(/&rarr;.*/, '')} &gt;&gt;</a>` : ''}`, { pol: 'pol3.jpg' }); };
for (const [k, a] of Object.entries(ALBUMS)) {
  pages[`/photos/${k}.html`] = () => page(`the paper satellites : ${a.t}`, 'photos', `${T('photographs')}<div class=nt>${a.t}</div><span class=sm>${a.by}</span><p>${a.p.map(([n, c]) => `<center><a href="/photos/${k}/${n}.html"><img src="p_${n}.jpg" width=380 height=285 border=0 class=pic alt=""></a><br>${c}</center><br><br>`).join('')}<a href="/photos.html">other photographs</a>`, { pol: 'pol1.jpg' });
  a.p.forEach(([n, c], i) => { pages[`/photos/${k}/${n}.html`] = () => `<html><head><title>${a.t} (${i + 1} of ${a.p.length})</title><style>td,a{font:12px 'Courier New'}a:link,a:visited{color:#f0c060}</style></head><body bgcolor="#2f4d61" background="night.jpg" text="#f4ead2" link="#f0c060" vlink="#f0c060"><table width="100%" height="94%"><tr><td align=center valign=middle><a href="/photos/${k}/${a.p[(i + 1) % a.p.length][0]}.html"><img src="p_${n}.jpg" width=380 height=285 border=0 style="border:10px solid #fffdf6" alt=""></a><br><br>${c}<br><br>${i + 1} of ${a.p.length} &nbsp; <a href="/photos/${k}/${a.p[(i + 1) % a.p.length][0]}.html">next</a> &nbsp; <a href="/photos/${k}.html">back to all of them</a></td></tr></table></body></html>`; });
}

const SPLASH = ['dayton, ohio. four people and a van.', 'static weather is out on tin robot.', 'mapleton vfw hall, november 27. bring a can.', 'the big one is the slowest.', 'you almost had it.', 'let it play all the way to the end.'];
export default {
  assets: 'assets/sites/satellites', pages,
  mount(doc, env) {
    // nav rollovers, the 2003 way
    for (const i of doc.querySelectorAll('img.ro')) { const a = i.src, b = a.replace(/(nav_\w+?)\.gif/, '$1_on.gif'); if (a === b) continue; i.onmouseover = () => { i.src = b; }; i.onmouseout = () => { i.src = a; }; }
    const f1 = doc.getElementById('f1'); if (!f1) return;
    const W = () => doc.documentElement.clientWidth || 800, H = () => doc.documentElement.clientHeight || 500;
    const S = [['f1', 180, 17, 9, 0], ['f2', 111, 31, 15, 2], ['f3', 78, 52, 24, 4]].map(([id, z, vx, a, p], i) => ({ el: doc.getElementById(id), z, vx: i === 1 ? -vx : vx, a, p, x: [W() * .06, W() * .72, W() * .5][i], y: [H() * .1, H() * .06, H() * .62][i], t: p }));
    env.frame(dt => { for (const s of S) { s.t += dt; s.x += s.vx * dt; if (s.x > W()) s.x = -s.z; if (s.x < -s.z) s.x = W(); s.el.style.left = s.x + 'px'; s.el.style.top = Math.max(0, Math.min(H() - s.z, s.y + Math.sin(s.t * .9) * s.a)) + 'px'; } });
    const ty = doc.getElementById('ty'); let k = 0, n = 0, hold = 0;
    ty.textContent = '';
    env.every(65, () => { const s = SPLASH[k]; if (n < s.length) ty.textContent = s.slice(0, ++n) + (n < s.length ? '_' : ''); else if (++hold > 48) { hold = 0; n = 0; k = (k + 1) % SPLASH.length; } });
  },
  notFound: () => page('the paper satellites : hm', '', `${T('questions')}<p><b>There's no page here.</b><p>Either we moved it, or Tess spelled it wrong, or you did. Here's what we'd do: turn around at the Indiana line and <a href="/home.html">come back</a>.`, { pol: 'pol1.jpg' }),
};
