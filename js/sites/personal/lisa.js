// LiSa'S wOrLd: Lisa Marchetti, 15, Mapleton OH. Images: tools/assets/site_personal.py
import { counter, guestbook, db, esc, now, fmt, b88, ringUrl, user } from '../../net/server.js';

const D = db('lisa'), HOME = 'http://www.geoplots.com/SunsetStrip/Lounge/8813/', KAY = 'http://www.geoplots.com/EnchantedForest/Glade/417/', JJ = 'http://www.jotjournal.com/users/xo_stargrrl/', SS = 'http://www.staticandsignal.net/', PS = 'http://www.papersatellites.com/', CURB = 'http://www.mp3shack.com/artists/curb-appeal';
const code = h => esc(h).replace(/src=/g, 'sr&#99;=');
const NAV = [['main', './'], ['me', 'aboutme.html'], ['friends', 'friends.html'], ['pics', 'pics.html'], ['poems', 'poems.html'], ['ps', 'papersats.html'], ['quiz', 'quizzes.html'], ['test', 'test.html'], ['link', 'linkme.html'], ['layouts', 'layouts.html'], ['gb', 'guestbook.html'], ['jj', JJ]];
const CSS = `<style type="text/css">
<!--
body{scrollbar-face-color:#ff99cc;scrollbar-arrow-color:#ffffff;scrollbar-track-color:#ffe0f0;scrollbar-highlight-color:#ffffff;scrollbar-shadow-color:#c868a0;scrollbar-darkshadow-color:#a04880}
td,body,textarea,input,select{font-family:"Comic Sans MS";font-size:12px;color:#803868}
a:link,a:visited{color:#d82888;text-decoration:none;font-weight:bold}a:hover{color:#ffffff;background:#ff80c0;text-decoration:none}
.w{background:#ffffff;border:2px dashed #ff98cc;padding:9px}
.dt{color:#a050d0;font-weight:bold;font-size:13px}.s{font-size:10px;color:#b07098}
input[type=text],textarea,select{background:#fff0f8;border:1px solid #ff98cc}
-->
</style>`;
const countdown = () => { const n = Math.ceil((new Date(2004, 10, 27) - now()) / 864e5); return n > 0 ? `<font size=6 color="#d82888"><b>${n}</b></font><br><b>DAY${n === 1 ? '' : 'S'} til PAPER SATELLITES<br>@ THE VFW!!!!!</b>` : '<b>THE SHOW HAPPENED</b><br>the countdown thingy broke<br>(so did i)'; };
const tags = guestbook('lisatag', [
  ['kaylee', 'r u bringing the good scarf to lunch tmrw'], ['LiSa', 'its a 9 ft scarf i bring it or i dont'], ['kyle', 'tell josh to charge his phone'], ['josh', 'its charged'], ['LiSa', 'hi josh. u dont usually tag lol'], ['josh', 'kyle told me to say its charged'], ['n00b_slayer_x', 'DOES THIS GIVE U COINS'], ['steph', 'did u do the bio lab. did ANYONE do the bio lab'], ['jenna', '9 dayssssssss'], ['danni', 'ur music scared my cat'], ['xX_RavenTears_Xx', 'i like your page even though it is pink'], ['pickles', 'woof (this is lisa)'], ['kaylee', 'first tag!! ha'],
].map(([name, msg]) => ({ name, msg })));
const right = () => `<div class=w align=center><img src="h_tag.gif" alt="tag me"><div style="height:170px;overflow:auto;text-align:left;border:1px solid #ffc0e0;background:#fff8fc;padding:3px">${tags.entries().map(t => `<b><font color="#a050d0">${t.name}</font></b>: ${t.msg}`).join('<hr size=1 color="#ffd0e8" style="margin:2px 0">')}</div><form method=post action="tag.html" style="margin:5px 0 0 0"><input type=text name=name size=15 maxlength=20 value="${esc(user().name || 'name')}"><br><input type=text name=msg size=15 maxlength=120><br><input type=submit value="tAg!"></form></div><br>
<div class=w align=center><img src="h_blinks.gif" alt="blinkies"><br>${[2, 8, 3, 1, 10, 9, 4, 6, 7, 5].map(i => `<img src="bl${i}.gif" width=150 height=20 vspace=1>`).join('<br>')}<br><span class=s>most of these r by <a href="${KAY}">kaylee</a><br>who i ASKED</span></div>`;
const page = (title, body, { side = false, head = '' } = {}) => `<html><head><title>~*~ LiSa'S wOrLd ~*~ ${title}</title>${CSS}${head}</head>
<!-- v7. no scroll boxes. -->
<body background="bg.gif" bgcolor="#ffd6ea" text="#803868" link="#d82888" vlink="#a050d0"><bgsound src="canon.mid" loop="infinite">
<center><a href="./"><img src="title.gif" border=0 alt="LiSa'S wOrLd"></a><br>
<table width=748 border=0 cellpadding=0 cellspacing=0><tr><td colspan=3 bgcolor="#ff98cc" style="border:2px solid #ffffff"><marquee scrollamount=4><font color="#ffffff"><b>~*~ hiii welcome 2 my page!! ~*~ sign the GUESTBOOK or pickles will b sad ~*~ PAPER SATELLITES nov 27 @ the mapleton VFW $5 ALL AGES w/ curb appeal opening ~*~ if ur reading this ur late 4 something ~*~ hi mom ~*~</b></font></marquee></td></tr><tr><td colspan=3 height=8></td></tr>
<tr><td width=148 valign=top align=center>${NAV.map(([k, u]) => `<a href="${u}"><img src="nav_${k}.gif" width=132 height=26 border=0 alt="${k}" vspace=1></a><br>`).join('')}<br>
<div class=w style="width:134px;padding:5px">${countdown()}</div><br>
<div class=w style="width:134px;padding:5px"><img src="h_rightnow.gif" alt="right now"><br><div align=left><b>mood:</b> bouncy<br><b>song:</b> snow day (x11)<br><b>wearing:</b> the scarf<br><b>eating:</b> dry cereal<br><b>reading:</b> the back of the cereal<br><b>shud be:</b> doing bio<br><b>hair:</b> lets not</div></div><br>
<div class=w style="width:134px;padding:5px">ppl who got lost & ended up here<br>${counter('lisa', 8813, 'pink')}<br><span class=s>since feb 03. i reset it once by accident</span></div><br>
<div class=w style="width:134px;padding:5px"><span class=s>this site is a proud member of the<br></span><b>~*~SpArKLe RiNg~*~</b><br><a href="${ringUrl('sparkle', 'lisa', 'prev')}">&lt; prev</a> <a href="${ringUrl('sparkle', 'lisa', 'rand')}">rand</a> <a href="${ringUrl('sparkle', 'lisa', 'next')}">next &gt;</a><br><a href="${ringUrl('sparkle', 'lisa', 'list')}">list</a></div></td>
<td width=${side ? 416 : 600} valign=top style="padding-left:6px"><div class=w>${body}</div></td>${side ? `<td width=184 valign=top style="padding-left:8px">${right()}</td>` : ''}</tr></table><br>
<img src="div.gif" width=260 height=16><br><font size=1 color="#a04880">LiSa'S wOrLd (c) 2003-2004 me. hosted by <a href="http://www.geoplots.com/">GeoPlots</a> bc its free.<br>best viewed w/ ur eyes</font><br><br></center></body></html>`;

const UP = [
  ['thursday 11/18/04', '9 DAYS', `ok so 9 days. NINE. me & kaylee are making shirts. mine says DENISE on the back like a jersey (denise is their VAN for people who dont have class). i have the iron-on paper & i have 1 (one) shot bc it was $8.99 for 3 sheets and i already messed up 2.<p>also curb appeal is opening. like josh + kyle + gibby. at a PAPER SATELLITES show. they found out from gil at tin robot who knows somebodys uncle (thats how everything works here). kaylee says josh has been practicing so much that her hamster is stressed. i mean good for them i guess. whatever. im going for the satellites.<p>bio test was today. mitosis is just cells breaking up w/ themselves`],
  ['friday 11/12/04', 'everybody at school is dead', `halo 2 came out tuesday. every single boy in 3rd hour looks like he was raised in a cave. kyle fell asleep standing up. mr halpern asked him what the powerhouse of the cell is & he said "plasma grenade".<p>put up new <a href="pics.html">pics</a>, including my LOCKER which is the only place on earth that is exactly how i want it`],
  ['friday 11/5/04', 'tiny update', `fixed the nav buttons. added 2 <a href="poems.html">poems</a>. mom says i have to get off the computer bc shes expecting a call & i said from who & she said "a person lisa". so mysterious. bye`],
  ['sunday 10/31/04', 'i was static', `for halloween i went as STATIC. like tv snow. 2 hrs w/ a sharpie on a pillowcase + gray tights + antenna. literally zero people at school got it. one lady who gave us smarties said "oh how nice, a dalmatian".<p>then this guy giving out full size candy bars opens his door & hes like 70 and he goes "ah. channel 3 between programs." i almost HUGGED him. kaylee says thats walt from church & he has a <a href="http://www.dxshack.org/">radio website</a>`],
  ['sunday 10/17/04', 'good day', `yesterday was a really good day. i got up at 5:50 in the morning on a saturday & it was worth it. 4th place out of 9 and she got right back up.<p>thats it. thats the whole update =)`],
  ['sunday 10/3/04', 'hey', `hi. im still here. i know i havent been on. i got a 94 in english & a 61 in gym (HOW do u get a 61 in gym). the leaves r turning. i walked pickles all the way to the water tower & back.<p>jenna from <a href="${SS}">static & signal</a> sent me a mix cd in the actual MAIL with a drawing on it. if ur reading this jenna it got here on a day when i needed mail`],
  ['friday 9/10/04', '.', `put the old layout back up for now. not rly in the mood 2 talk about it.`],
  ['saturday 9/4/04', 'NEW LAYOUT!!!!', `its called <b>stardust</b> & i worked on it for all of AUGUST. tell me what u think!!!!!!!!`],
  ['sunday 8/15/04', 'FAIR', `harlan county fair!! i ate: 1 elephant ear, 1 lemon shakeup, 1 thing on a stick. rode the ferris wheel 4x. got stuck at the top for 6 min w/ kaylee AND josh bc kyle wudnt go on (hes scared of it, he rides a skateboard down the LIBRARY STEPS but ok). u can see xenia from up there if its clear. it wasnt<p>a goose chased me`],
  ['monday 7/5/04', 'boom', `sparklers. i wrote my name & it turned out backwards. kaylee wrote PIXEL. josh wrote "josh". creative`],
  ['friday 5/28/04', 'FREEEEEEE', `LAST DAY OF SCHOOL. im never learning anything again. i cleaned out my locker & found a sandwich that had its own weather`],
  ['thursday 4/22/04', 'its my bday!!!!', `15!!!!!! i got a cd burner!!!! for MY room!!! (well for the computer in the den but its MINE). kaylee made me a doll of me. i cried a little. there is a dog standing on my foot while i type this`],
  ['sunday 2/22/04', 'I SAW THEM', `I SAW THEM I SAW THEM I SAW THEM<p>paper satellites @ the grange in dayton last night. i was in the SECOND ROW. my ears r still ringing & i hope they never stop. owen broke a string during ohio by night & just kept going on 5 & sang louder 2 make up for it. tess winked at SOMEBODY & it might have been me. nadia had a tiny lamp on her keyboard like for reading.<p>they played goodnight mapleton & he said "anybody here from mapleton?" & i SCREAMED & he goes "sorry" LOL<p>wrote up the whole thing on the <a href="papersats.html">shrine</a>. i have never in my life been this happy or this hoarse`],
  ['saturday 12/27/03', 'DOG', `I HAVE A DOG. his name is pickles. hes mostly lab & part regret. he ate a mitten already. there are not enough pictures in the world but i put up <a href="pics.html">one</a>`],
  ['sunday 10/12/03', 'ok so', `i found a band. i dont want to be dramatic but i think my life is different now. more later`],
  ['tuesday 8/26/03', '9th grade tmrw', `i have all the same pencils as last yr & a totally different feeling in my stomach`],
  ['saturday 2/8/03', 'FIRST POST', `hi!! this is my page! kaylee helped me. she already has one so shes like the teacher. theres nothing on it yet but there WILL BE. if u are reading this u are the first person. hi kaylee`],
];

const T100 = `my name is lisa josephine marchetti|josephine is from my great aunt who once punched a horse|it was being mean to a smaller horse|im 15|i was born in the middle of a snowstorm in april. ohio is like that|i live in mapleton. no u havent heard of it|unless u like the song|i have 1 dog. pickles. see pics|im left handed so every notebook i own hates me|i cannot whistle|i can burp the alphabet to M|i have read the phone book. it was a long car ride|i write on my hands. i know its bad. ink poisoning is a myth (i hope)|my favorite color is the blue the sky gets for like 4 minutes right before its dark|but my page is pink. im complicated|ive broken 2 bones, both toes, both the same table|i dont eat meat on tuesdays. theres no reason i just decided once & now its a thing|my fav gum is watermelon but only the first 40 seconds|then its just a job|i save the wrappers & make chains. its 11 feet|im scared of geese|not "dont like". SCARED|they have teeth on their TONGUES. look it up. actually dont|i draw. mostly hands & vans|i cant draw feet so everybody i draw is standing in tall grass|im in art 2 & the youngest one in it by a year|i won 2nd place @ the library poster contest|the theme was "reading takes you places" & i drew a bus|1st place also drew a bus|i have had the same best friend since 2nd grade when she told me my sun was "off center"|she was right|i dont like to be the first one 2 leave anywhere|or the last one. i like 2 be like 4th|i have a list of every dog on my street w/ ratings|the lowest is an 8|i have never been on a plane|ive been 2 michigan. it was fine|i type w/ 4 fingers & im faster than josh|josh brandt. kaylees brother. u dont know him. its just an example|i like the smell of: gasoline, new erasers, the library, rain on a parking lot|i dont like the smell of: gym, the other parking lot|my locker number is 1142 & my combo is none of ur business|i always read the last page first|i know thats wrong. i want 2 know everybodys ok before i start|i cried at a commercial about phone service|TWICE. same one|i know all 8 songs on static weather by heart including the breathing|theres a 9th one if u wait. WAIT|ive seen the paper satellites 2 times & nov 27 will be 3|i dont have a favorite one. (its tess)|i play bass!!! ok i own a bass. ok im borrowing a bass|i can play the 1st half of payphone|kyle says thats "half a payphone" which doesnt even mean anything|i hate the word "moist" but i LOVE the word "elbow"|i sleep w/ a fan on even in winter|i think everybody shud get 1 free day a year where nobody asks where u were|im not shy im just waiting|my fav food is cold pizza, NOT warm pizza that got cold. theres a difference & im not explaining it|i have a scar on my knee shaped like florida|i told everyone its from skateboarding. it was a laundry basket|i can fold a fitted sheet. my grandma taught me. its my only power|i want 2 go 2 iceland bc nobody i know has been there 2 tell me what its like|i dont like talking on the phone. i like HAVING talked on the phone|i have 212 mp3s. 31 are legal|(hi fbi)|im scared of the basement in our house & also theres a website called <a href="http://www.thebasementboards.com/">the basement</a> & im scared of that one too but i read it|i keep a <a href="${JJ}">jotjournal</a> thats the longer version of this|i have a crush on NOBODY so stop asking|seriously|kaylee if u are reading this i mean it|ok next|i once got a letter printed in the <a href="http://www.mapletoncourier.com/">courier</a>. it was about the geese|i know how 2 drive a tractor but not a car|i think clouds look like clouds|my worst grade ever was a 61. in gym. IN GYM|i have worn the same bracelet since 6th grade & the string is all thats left|i like when a song ends & u can hear the room|im on the side of whoever is losing|i have 3 pen pals & 2 of them r from the internet & NO they r not 40 yr old men. ok one is (<a href="http://www.rayswebworkshop.com/">ray</a>) but he only writes about html & his wife|i eat the crust first|i can do a cartwheel but it looks like an accident|i hate being told 2 smile|i smile A LOT im just picky about when|i once made a layout that took a month & had it up for 5 days|i learned stuff from it|i think sorry is a really short word for what it is|i say "like" too much. mrs devlin counted once. it was 41 in one book report|my dream job is the person who names paint|my backup is the person who names nail polish|my BACKUP backup is rock star|i believe in ghosts but only nice ones|i was static for halloween|i hav never finished a chapstick in my life. nobody has. where do they go|if i was a fruit id be a clementine bc theyre small & they come w/ friends|i knit. 1 thing. a scarf. it is 9 feet long bc i only know how 2 start|somebody taught me how 2 stop last month but now i dont want to|i think about the mapleton water tower a lot|i have a good memory 4 what people were wearing|i do NOT have a good memory 4 bio|i thought i wouldnt get 2 100|im 4th hour lunch if u want 2 sit with us`.split('|');

const FR = [
  ['kaylee', `<a href="${KAY}">pixie_kay</a>`, `BEST FRIEND since 2nd grade. best pixel artist in the state of ohio & im not exaggerating, some lady in CALIFORNIA is obsessed w/ her doll maker. she skates, she bosses, she carries a ruler. shes the only person who can say "that looks bad" & make u feel like u got a present.<br><br>k: thank u 4 making me apply 2 the ring like everyone else. i wudve been insulted if u didnt. also u still have my good pen. also i owe u like 400 hot chocolates`, 'doll by kaylee'],
  ['josh', `<a href="${CURB}">joshh_182</a>`, `thats kaylees brother. hes 16. hes in a band i guess. theyre ok. plays guitar. left handed also which is just a fact i happen 2 know. drives a car w/ one window that doesnt go down. hes fine. <i>anyway</i>`],
  ['kyle', 'sk8rkyle', `drums. broke his wrist @ the library on a THURSDAY. not skating. he was getting a book off the top shelf. he tells people it was a kickflip & i have promised not 2 correct him in person. funniest guy in 3rd hour, possibly by accident`],
  ['gibby', 'gibby', `bass in curb appeal. lent me his old bass. says abt 9 words a week & they r always the right ones. last week it was "your shoe's untied. no the other one." (i was wearing flip flops. he was talking 2 kyle)`],
  ['steph', 'steph', `bio partner. we got a 58 on the lab together & thats what friendship is. she can do every voice from the morning announcements`],
  ['danni', 'danni!!', `moved 2 cincinnati in 7th grade & nobody has sat in her desk the right way since. we blip every sunday unless one of us is grounded. its usually her`],
  ['jenna', `<a href="${SS}">satellite_heart</a>`, `ok so jenna runs THE paper satellites site & shes in COLLEGE & she talks 2 me like im a person. i emailed her 1 correction about the lyrics of kite weather in march & she put me in the credits. FAMOUS`],
  ['mim', `<a href="http://www.jotjournal.com/users/gloomcookie_/">gloomcookie_</a>`, `never met her, she lives in portland & works @ a video store. i dont think she knows how good she is. i read her journal the way other ppl watch tv. one time she left me a comment that just said "Your dog has the right idea." & i think about it constantly`],
  ['amber', `<a href="http://www.geoplots.com/MidnightRow/Crypt/6660/">xX_RavenTears_Xx</a>`, `shes really dark & her page is really dark & she is secretly SO NICE, she stayed up till 2 helping me rhyme something. dont tell her i said that. she has a reputation`],
  ['kevin', 'n00b_slayer_x', `we dont know how he got here. he signs everything. hes 13. he asked me for "coins". we kinda love him`],
  ['pickles', 'pickles', `dog. best listener. no internet`],
];

const PICS = [
  ['locker', 'mY LoCkEr', `1142. from top 2 bottom: the grange, pickles, 4th of july, THE FLYER. i have that magnet since 5th grade. the sticky note is from steph & it has saved my life more than once. if the whole world was the inside of my locker i wud b fine`],
  ['sneakers', 'mY fEeT', `water tower hill. i lay there for like an hour. nobody knew where i was & it was great & then i got cold`],
  ['pickles', 'PICKLES', `day 2 of having him. he already looked at me like that. like ive disappointed him but hes willing 2 work on it`],
  ['concert', 'GRANGE 2/21/04!!!!', `taken from the 2nd row over some guys elbow. thats the back half of my brain leaving my body. that hand on the left is mine i think. it might b anyones. it was that kind of night`],
  ['concert2', 'gRaNgE aGaIn', `last song. everybody just had their arms up not even doing anything. nobody wanted 2 b the first one 2 put them down`],
  ['hand', 'kAyLeEs hAnD', `bus window on the field trip 2 COSI. it was raining the whole way. she was drawing a face in the fog & then it got sad so she waved at it. (my camera is a 1.3 megapixel & it was my uncles)`],
  ['kshoes', 'LaSt dAy oF sChOoL', `kyles shoes going down the front steps. he jumped the last 4. then he sat down for a while`],
  ['dandelion', 'wIsH', `not telling. it was a big one. it took 3 breaths which i know technically means it doesnt count`],
  ['ferris', 'fAiR', `b4 we got on. then we got stuck. the guy who runs it just yelled "ENJOY THE VIEW" up at us`],
  ['sparkler', 'bOoM', `this is a J. im not saying what it was the start of. it was JULY. it was the start of july.`],
  ['guitar', 'a gUiTaR', `belongs 2 a person. i just liked how the light was. thats it thats the caption`],
  ['swings', 'sWiNgS', `behind the elementary. theyre so LOW now. who let that happen`],
  ['carwindow', 'sUnDaY nIgHt', `the long way home`],
  ['doodle', 'fRoM mY nOtEbOoK', `this is what i do in world history. thats DENISE (the van, not a person). yes i know i spelled my own name w/ a mrs on it in the corner. it was a JOKE. i crossed it out`],
];

const POEMS = [
  ['antenna', '11/04', `the radio in our kitchen gets one station
and only if somebody stands by the sink.
we used to take turns.
now its mostly me.
i know all the weather and none of the news.

nobody ever says thank you to the antenna
but everybody notices
when it goes to bed.`],
  ['bus 11', '11/04', `mrs hadley drives like shes mad at the road.
i know 4 songs by how many stops they last.
if you got on at a different stop
you would be a completely different person to me.

theres a boy who gets on at the gas station
and every day he says thank you when he gets off.
the whole bus thinks its weird.
i think about how much i would miss it.`],
  ['for k.', '10/16/04', `i forgot how loud you laugh.
in my head i had turned it down
to something i could be mad at.

you fell, and the whole rink went "oh"
like one big person,
and you got up so fast
it was like you were the one
who had to make sure WE were okay.

my hot chocolate was frozen by the free skate.
i drank it anyway.
i would have drunk the ice.`],
  ['driveway', '9/03', `he backs out slow
with one hand up
not waving
just holding it there

like the man at the school crossing
who stops all the cars
so you can get to the other side`],
  ['untitled (if i name it its real)', '6/04', `you held the door.

it was probably just a door.`],
  ['things at the bottom of my backpack', '3/04', `one mitten (left)
one permission slip for a thing that already happened
gum, in several stages
the cap to a pen. not the pen
41 cents
a note that says "hes looking"
with no date on it so i dont know
who
or if he still is`],
  ['haiku about gym', '2/04', `volleyball again
the ball comes right at my face
like it knows my name`],
  ['goodnight mapleton (not the song)', '12/03', `the water tower has one red light on top
so planes dont hit it.
no plane has ever come here.

it blinks anyway.
all night, for nobody, just in case.

i want to be like that
about something.`],
  ['MiSuNdErStOoD', '1/03', `NoBoDy SeEs ThE pAiN iNsIdE
ThE tEaRs I cRy, ThE tEaRs I hIdE
LiKe A rOsE tHaT cAnNoT bLoOm
AlOnE iN mY dArKeNeD rOoM`],
];

const TEST = [
  ['what is my middle name', ['jessica', 'josephine', 'just lisa', 'danger'], 1, 'after the aunt who punched the horse!!!'],
  ['what am i scared of', ['the dark', 'heights', 'geese', 'bio'], 2, 'TEETH. ON THEIR TONGUES.'],
  ['best gum', ['grape', 'cinnamon', 'watermelon (first 40 seconds)', 'the kind w/ the liquid in it'], 2, 'after that its just a job'],
  ['what did i dress up as 4 halloween', ['a dalmatian', 'static', 'tess', 'a goose'], 1, 'NOT a dalmatian'],
  ['who do i like', ['nobody', 'nobody!!!', 'josh', 'NOBODY'], -1, ''],
  ['how long is the scarf', ['normal', '5 ft', '9 ft', 'unknown 2 science'], 2, 'kaylee measured it w/ her ruler'],
  ['what instrument am i "learning"', ['drums', 'bass', 'accordion', 'kazoo'], 1, 'half a payphone'],
  ['how do i eat pizza', ['warm', 'cold', 'warm pizza that got cold', 'crust only'], 1, 'theres a DIFFERENCE'],
];
const SCORES = [['kaylee', 8, 'obviously'], ['josh', 7, 'um. how did he know the gum one'], ['steph', 6, ''], ['jenna', 5, 'weve never even met!!!'], ['danni', 5, 'she said geese was 2 easy'], ['mom', 3, 'MOM. gum?? "grape"??'], ['kyle', 1, 'he picked kazoo'], ['n00b_slayer_x', 0, 'answered every question "D"']];

const gb = guestbook('lisa', [
  { name: 'BigRick_Ohio', date: 'November 18, 2004', msg: 'my daughter has a page like this. same song and everything. the colors hurt but its good to see kids making stuff. good luck at the concert' },
  { name: 'gloomcookie_', url: 'http://www.jotjournal.com/users/gloomcookie_/', from: 'Portland', date: 'November 16, 2004', msg: 'I read the poems. The antenna one. I had to go stand in the stockroom for a minute. Carry on.', reply: 'omg. omg. MIM SIGNED MY GUESTBOOK', owner: 'LiSa' },
  { name: 'n00b_slayer_x', from: 'UR MOMS HOUSE', date: 'November 14, 2004', msg: 'IDK LIKE HALO', reply: 'ok ill get right on that kevin', owner: 'LiSa' },
  { name: 'n00b_slayer_x', from: 'UR MOMS HOUSE', date: 'November 14, 2004', msg: 'U SHUD PUT A GAME ON HERE', reply: 'what kind of game', owner: 'LiSa' },
  { name: 'pixie_kay', url: KAY, from: '4 streets away', date: 'November 13, 2004', msg: 'ur locker pic is crooked. i mean the picture of ur locker. also the pictures IN ur locker. i love it dont change it' },
  { name: 'webmaster_ray', url: 'http://www.rayswebworkshop.com/', from: 'Moncton, New Brunswick', date: 'November 2, 2004', msg: 'Nice page! Keep up the good work! Visit mine! I see you fixed your table from our letters, it lines up beautifully now. The music startled Doreen. Regards, Ray', reply: 'RAY!! tell doreen sorry!!! the table thing was driving me INSANE thank u', owner: 'LiSa' },
  { name: 'Aunt Patty', from: 'Toledo', date: 'October 24, 2004', msg: 'Lisa its your Aunt Patty. Your mother gave me the address. Very pink!! I read the whole thing. You are so funny, you get that from our side. Your mom says you have been very grown up about everything this year and I just want you to know you dont have to be grown up with me. I will be down for Thanksgiving and I am bringing the good rolls. Love Aunt Patty. PS who is Josh', reply: 'aunt patty this is PUBLIC. i love u. nobody. bring the rolls', owner: 'LiSa' },
  { name: 'sk8rkyle', date: 'October 20, 2004', msg: 'it WAS a kickflip', reply: 'it was a hardcover', owner: 'LiSa' },
  { name: 'satellite_heart', url: SS, from: 'columbus', date: 'October 5, 2004', msg: 'LISA. the cd got there!!! track 7 is the demo i told you about, do NOT put it on the internet, i will know it was you. chin up kiddo. see you on the 27th, i will be the one with the clipboard', reply: '=) =) =)', owner: 'LiSa' },
  { name: 'mothra_mom', from: 'Sacramento, CA', date: 'September 18, 2004', msg: 'Hi honey, found your page through Mim\'s journal. In my experience the thing about a good friend is you both already know how to say it, you are just waiting to see who is tired first. Drink some water. - Linda', reply: 'how did u even know', owner: 'LiSa' },
  { name: 'steph', date: 'September 6, 2004', msg: 'ooh new layout!! it looks just like kaylees =D so cute' },
  { name: 'joshh_182', date: 'August 16, 2004', msg: 'hey. nice site', reply: 'thanks', owner: 'LiSa' },
  { name: 'kaylee', url: KAY, date: 'August 16, 2004', msg: 'lisa i know u typed that "thanks" like 11 times before u pressed it', reply: 'DELETE THIS', owner: 'LiSa' },
  { name: 'xX_RavenTears_Xx', url: 'http://www.geoplots.com/MidnightRow/Crypt/6660/', from: 'the abyss', date: 'July 9, 2004', msg: 'Your poem about the water tower is darker than anything on my site and you wrote it in Comic Sans. I am annoyed.', reply: 'best compliment of my LIFE', owner: 'LiSa' },
  { name: 'Megan H.', url: 'http://www.geoplots.com/Heartland/Meadows/5150/megan.html', from: 'eau claire WI', date: 'June 30, 2004', msg: 'hi i found u from kaylees ring. how do u make the scroll bars pink?? my dad wont let me change his but im going to do mine', reply: 'scrollbar-face-color!! its in the style thing at the top, view my source. u dont need ur dads permission 4 a SCROLLBAR', owner: 'LiSa' },
  { name: 'AngelCrystal77', url: 'http://www.geoplots.com/Cloudland/Halo/7777/', from: 'Boise', date: 'March 2, 2004', msg: 'Such a fun happy page! I had the same dog growing up, ours was named Biscuit. Sending you an angel for your driveway poem. I know that one too sweetie. Hugs & halos, Crystal' },
  { name: 'glove_gary', url: 'http://www.geoplots.com/MuseumMile/Annex/88/', from: 'Duluth, MN', date: 'January 14, 2004', msg: 'Hello. I saw in your December entry that your dog ate a mitten. May I ask, was it the left or the right, and do you still have the other one? No pressure. Gary Lund, The Lost Glove Archive', reply: 'um. left. yes. i mailed it 2 him. he sent me a THANK YOU CARD with a catalog number', owner: 'LiSa' },
  { name: 'danni', from: 'cincinnati :(', date: 'February 12, 2003', msg: 'u have a WEBPAGE??? ur so famous. i miss u. everyone here says "please?" when they mean "what?"' },
  { name: 'kaylee', url: KAY, date: 'February 8, 2003', msg: 'FIRST!!!!!!! im allowed bc i made u the guestbook', reply: 'hi =)', owner: 'LiSa' },
], { owner: 'LiSa', replies: ['omg hi %n!!! thx 4 signing ~ u r officially cool', '%n!!! hiiii. did u read the 100 things. did u read ALL of them', 'aww thank u %n =) pickles says woof', 'hey %n ~ r u coming 2 the show?? if u live in ohio u have no excuse', 'hi %n!! i have 2 go eat dinner but i saw this & it made my nite', 'who is this lol. hi %n'], dateFmt: 'F j, Y' });

const LY = [
  ['v1', 'v1 ~ "lisas page"', 'feb 03', `omg. white. black text. 2 pink lines. i thought the LINES were so fancy. it had a picture of a dolphin. i dont even like dolphins`],
  ['v2', 'v2 ~ "LISAS WORLD"', 'mar 03', `i discovered backgrounds. u cudnt read anything. i got 1 email that just said "my eyes" & i was so happy bc it was my first email`],
  ['v3', 'v3 ~ "dark phase"', 'jul 03 - sept 03', `im not gonna make fun of this one. it was that kind of summer`],
  ['v4', 'v4 ~ "static cling"', 'oct 03 - may 04', `made the week i heard the record. blue. my first 1 w/ columns. ray helped me w/ the columns. i still kinda love it`],
  ['v5', 'v5 ~ "sUmMeR"', 'jun 04 - sept 3 04', `suns. i drew the sun. it was "off center" on PURPOSE this time`],
  ['v6_broken', 'v6 ~ "stardust"', 'sept 4 04 - sept 9 04', `i dont have a picture of this one.`],
  ['v7', 'v7 ~ this one', 'sept 10 04 - now', `this is just v2 fixed up if u look close. no scroll boxes. hearts by me, blinkies by <a href="${KAY}">kaylee</a> w/ permission, buttons by me (i did them 3 times). nothing on here looks like anything except me. i checked`],
];

const gbPage = er => page('guestbook', `<center><img src="h_gb.gif" alt="guestbook"><br>sign it sign it sign it!! i read these 2 my dog<br>${er ? `<font color=red><b>${er}</b></font>` : ''}${gb.form({ button: 'SiGn!', labels: { name: 'ur name', email: 'email', url: 'ur page', from: 'where r u', msg: 'say stuff' } })}<img src="div.gif" vspace=6></center>${gb.entries().map((e, i) => `<table width="100%" border=0 cellpadding=5 cellspacing=0 bgcolor="${i % 2 ? '#fff4fa' : '#f8eeff'}"><tr><td><b class=dt>${e.url ? `<a href="${e.url}">${e.name}</a>` : e.name}</b>${e.from ? ` <span class=s>from ${e.from}</span>` : ''}</td><td align=right class=s>${e.date}</td></tr><tr><td colspan=2>${e.msg}${e.reply ? `<br><br><font color="#d82888"><b>~ ${e.owner}:</b> ${e.reply}</font>` : ''}</td></tr></table><div style="height:6px"></div>`).join('')}`);

export default {
  assets: 'assets/sites/lisa',
  pages: {
    '/': () => page('main', `<center>hi!! im <b>LiSa</b>. ur on my page. there are <b>100 things</b> about me <a href="aboutme.html">here</a> if u have a lot of time.<br>if u came from <a href="${KAY}">kaylees</a>: shes better at this than me. if u came from <a href="${SS}">static & signal</a>: HI JENNA<br><br><img src="h_updates.gif" alt="updates"></center>${UP.map(([d, t, b]) => `<p><span class=dt>~ ${d} ~ ${t}</span><br>${b}<p align=center><img src="div.gif" width=260 height=16>`).join('')}<center class=s>thats the beginning. there isnt any more. go outside</center>`, { side: true }),
    '/tag.html': req => { if (req.method === 'POST' && req.form.msg) tags.add({ ...req.form, msg: String(req.form.msg).slice(0, 120) }); return { redirect: './' }; },
    '/aboutme.html': () => page('100 things', `<center><img src="h_about.gif" alt="100 things about me"><br><span class=s>this was going around on jotjournal & every1 quit at like 30. i did the WHOLE THING. it took 2 days & a lab period</span></center><ol style="margin-left:34px">${T100.map((t, i) => `<li${(i + 1) % 10 ? '' : ' style="margin-bottom:10px"'}>${t}`).join('\n')}</ol><center>if u read all 100 email me & tell me ur favorite. so far 4 people have & 3 of them said the horse.<br><a href="mailto:xo_stargrrl@blipmail.com">xo_stargrrl@blipmail.com</a> | <a href="blip:add?xo_stargrrl@blipmail.com">blip me</a></center>`),
    '/friends.html': () => page('friends', `<center><img src="h_friends.gif" alt="my friends"><br>in order of when i met them or how i feel like it</center><br>${FR.map(([n, h, t]) => `<span class=dt>* ${n}</span> <span class=s>(${h})</span><br>${t}<br><br>`).join('')}<center><img src="div.gif"></center><b>hi also 2:</b> mrs devlin (english), mrs hadley (bus 11), the lady @ the sub counter who gives me extra pickles bc she thinks the dogs name is funny, everyone @ <a href="${SS}">static & signal</a>, whoever keeps putting a quarter on top of the payphone by the library<p><b>NOT hi 2:</b> the goose`),
    '/pics.html': () => page('pics', `<center><img src="h_pics.gif" alt="pics"><br>no faces!! my moms rule #1. so its like a mystery show. camera = my uncles old one, it holds 16 pics & the flash is angry</center><br>${PICS.map(([f, t, c], i) => { const big = f === 'doodle', im = `<td width=${big ? 342 : 302} valign=top><img src="${f}.jpg" width=${big ? 340 : 300} height=${big ? 250 : 225} style="border:3px double #ff98cc" alt="${t}"></td>`, tx = `<td valign=${i % 3 ? 'middle' : 'top'}><span class=dt>${t}</span><br>${c}</td>`; return `<table border=0 cellpadding=6 width="100%"><tr>${i % 2 ? tx + im : im + tx}</tr></table>`; }).join('<center><img src="div.gif"></center>')}`),
    '/poems.html': () => page('poems', `<center><img src="h_poems.gif" alt="poems"><br>ok these r the ones im not embarrassed about. (exept the last one, im SO embarrassed about the last one)<br>dont steal them. if u want 2 use one 4 english just ask, i might say yes</center>${POEMS.map(([t, d, p], i) => `<br><span class=dt>${t}</span> <span class=s>${d}</span><br><font face="Georgia" size=2 color="#604060">${esc(p).replace(/\n/g, '<br>')}</font><br>${i === POEMS.length - 1 ? '<br><span class=s>(i was THIRTEEN. i thought about deleting it but kaylee says u have to keep ur first one. rule.)</span>' : '<center><img src="div.gif"></center>'}`).join('')}`),
    '/papersats.html': () => page('paper satellites', `<center><img src="h_ps.gif" alt="the PAPER SATELLITES shrine"></center><table border=0 cellpadding=4><tr><td valign=top width=158><img src="cdr.gif" width=150 height=150 alt="my copy"><br><span class=s>my copy. i own the real one too it has a crack so i made a backup. i bought it w/ MONEY, gil</span></td><td valign=top><b>the paper satellites</b> are a band from dayton & they are the best band. if u think another band is the best band thats ok u just havent heard them yet.<p>real websites w/ actual facts: <a href="${PS}">the official one</a> ~ <a href="${SS}">static & signal</a> (JENNAS. its the best one. this is just a shrine) ~ <a href="http://www.tinrobotrecords.com/">tin robot</a> (their label. its like 3 guys)<p><b>how i found them:</b> october 2003. i was waiting in a record store 4 someone who was running late & there was a listening station w/ 1 working headphone. so i only heard the left side of kite weather. i listened 2 the left side 3 times. then the guy @ the counter came over & jiggled the wire</td></tr></table><center><img src="div.gif"></center>
<span class=dt>WHO THEY R</span><br><b>owen reyes</b> ~ sings, guitar. looks like hes always just about 2 apologize<br><b>tess lindqvist</b> ~ BASS. the reason i own a bass. ok borrow a bass. has never once looked @ her own hands<br><b>bear coyle</b> ~ drums. his real name is barry. he is a big man who hits things very gently<br><b>nadia osman</b> ~ keys. joined in 03 & now i cant listen 2 the old ep w/o hearing where she ISNT<br><b>denise</b> ~ van<p>
<span class=dt>STATIC WEATHER, TRACK BY TRACK, BY ME</span><br>
<b>1. static cling</b> ~ the one everybody knows. its everyones first one. its ok 2 love the obvious one<br>
<b>2. kite weather</b> ~ i emailed jenna in march that its "string" not "strength" & i was RIGHT. left side still sounds more real 2 me<br>
<b>3. ohio by night</b> ~ if u have never been driven home half asleep in the back seat i dont know how 2 explain it<br>
<b>4. the long way to xenia</b> ~ every1 on the boards says this one is 2 long. its 6:12. its supposed 2 b long. its a long road. i know it really well now, every other sunday, theres a part w/ no houses & thats the part w/ the organ. if u start it at the gas station it ends right when u pull in<br>
<b>5. payphone</b> ~ old song new version. i can play half of it<br>
<b>6. snow day</b> ~ currently #1. it changes. this is the one 4 november<br>
<b>7. nadias waltz</b> ~ no words. i tried writing words 4 it & it didnt need them. that was kind of a good lesson actually<br>
<b>8. goodnight mapleton</b> ~ a song about MY TOWN. he never even says anything mean about it. theres a line abt the red light on the tower & i dont think anybody who isnt from here knows its real<br>
<b>...and then WAIT</b> ~ dont press stop. 4 minutes. theres an old man counting or something & a radio. it gives me chills every time<p>
<center><img src="ticket.gif" width=250 height=104 alt="ticket"></center>
<span class=dt>SHOWS I HAVE BEEN 2</span><br>
<b>1. the grange, dayton, 2/21/04.</b> i went w/ kaylee & her mom who read a BOOK in the back w/ earplugs. set: static cling, kite weather, a new one abt a hotel, payphone, nadias waltz, ohio by night (broken string!!), snow day, xenia, [they left] [they came back] goodnight mapleton. i bought a button. i had 25 cents left<br><br>
<b>2. xenia street fair, 6/19/04.</b> FREE. outside. it rained after 4 songs & they just played the 5th one w/ no amps under the funnel cake tent & 40 people stood there holding their breath. bear used a bucket<br><br>
<b>3. MAPLETON VFW HALL, 11/27/04.</b> $5. ALL AGES. doors @ 6. curb appeal is opening. IN MY TOWN. where i had my 1st communion LUNCH. i will b in the front & i will b normal about it<p>
<center><img src="div.gif"><br><b>RUMORS I AM NOT LISTENING 2:</b><br>that theyre breaking up. that theyre signing w/ some giant label. jenna says its neither & jenna KNOWS. stop emailing me`),
    '/quizzes.html': () => page('quizzes', `<center><img src="h_quiz.gif" alt="quiz results"><br>i take these @ <a href="http://www.quizgoblin.com/">QUIZGOBLIN</a> when i shud b doing other stuff. they r scientifically accurate</center><br>
<center><table width=360 border=1 bordercolor="#803000" cellpadding=8 cellspacing=0 bgcolor="#fff0d0"><tr><td align=center><font face="Verdana" size=2 color="#803000"><b>What Kind of Toast Are You?</b><br><img src="q_toast.gif" width=72 height=63 vspace=6><br><b>You are SLIGHTLY BURNT.</b></font><br><font face="Verdana" size=1 color="#803000">You got distracted! You are warm, a little rough at the corners, and somebody is always scraping something off you over the sink. People who say they don't like you just like toast that was never really toast.<br><br><a href="http://www.quizgoblin.com/">Take this quiz at QuizGoblin</a></font></td></tr></table><br>this is the most seen ive ever felt by bread. kaylee got LIGHTLY BUTTERED. josh got BREAD. just bread. he wudnt finish the quiz<br><br>
<table width=360 border=0 cellpadding=8 cellspacing=0 bgcolor="#283858"><tr><td align=center><font face="Georgia" size=3 color="#fff0a8">which object in the night sky are you</font><br><img src="q_moon.gif" width=72 height=68 vspace=6><br><font face="Georgia" size=2 color="#ffffff"><b>you are THE MOON (in the daytime)</b><br>you are right there. everyone can see you. nobody ever mentions it.</font><br><a href="http://www.quizgoblin.com/"><font size=1 color="#a8c8ff">quizgoblin.com</font></a></td></tr></table><br>OK RUDE??? (my friend orville.. ok hes not my friend hes a guy w/ a <a href="http://www.lunarhollow.org/">website</a>.. says its also HOLLOW. so thats what i have going 4 me)<br><br>
<table width=360 border=1 bordercolor="#6090c0" cellpadding=8 cellspacing=0 bgcolor="#f0f8ff"><tr><td align=center><font face="Arial" color="#305080"><b>WHAT'S YOUR EMOTIONAL WEATHER?</b><br><img src="q_cloud.gif" width=72 height=63 vspace=6><br><b>PARTLY CLOUDY W/ A CHANCE OF SINGING</b><br><font size=1>72% cloud &nbsp; 41% sun &nbsp; 9% hail</font></font></td></tr></table><br>thats 122%. i did the math. im OVER weather<br><br>
<table width=360 border=0 cellpadding=8 cellspacing=0 bgcolor="#000000"><tr><td align=center><font face="Impact" size=5 color="#e02020">WHEN WILL YOU DIE</font><br><font face="Courier New" size=2 color="#ffffff">age 104<br>cause: goose</font></td></tr></table><br><b>I KNEW IT</b><br><br>
<table width=360 border=2 bordercolor="#ff60b0" cellpadding=8 cellspacing=0 bgcolor="#ffe8f4"><tr><td align=center><font face="Comic Sans MS" color="#d82888"><b>WHATS UR CELEBRITY... I MEAN UR CRUSHS INITIAL!!</b><br><font size=7>J</font><br><font size=1>hes closer than u think...</font></font></td></tr></table><br>these r just random its a RANDOM LETTER GENERATOR</center>`),
    '/test.html': req => { let res = ''; if (req.method === 'POST') { const a = TEST.map((_, i) => req.form['q' + i]); let n = 0; const lines = TEST.map(([q, o, k, c], i) => { const v = a[i] == null ? -1 : Number(a[i]); if (k === -1) { const ok = v === 0 || v === 1 || v === 3; if (ok) n++; return `<li><b>${q}:</b> ${ok ? '<font color="#2f8a48">correct. its nobody. thank u</font>' : v === 2 ? '<font color=red><b>WRONG!!!</b> who told u that. was it kaylee. the answer is NOBODY</font>' : '<font color=red>u left it blank. good. lets keep it that way</font>'}`; } if (v === k) { n++; return `<li><b>${q}:</b> <font color="#2f8a48">YES!</font> ${c}`; } return `<li><b>${q}:</b> <font color=red>nope.</font> ${v < 0 ? 'u didnt even pick one' : `"${o[v] ? esc(o[v]) : '?'}"?? no`}. its <b>${o[k]}</b>`; }); D.set('score', n); res = `<table border=2 bordercolor="#ff60b0" cellpadding=8 cellspacing=0 bgcolor="#fff0f8" width="100%"><tr><td><center><font size=5 color="#d82888"><b>${n} / 8</b></font><br><b>${n === 8 ? 'ok who r u. r u my mom (no she got 3)' : n > 5 ? 'wow r u reading my diary' : n > 3 ? 'not bad!! we cud b friends' : n > 0 ? 'hi stranger =) go read the <a href="aboutme.html">100 things</a>' : 'kevin is that u'}</b></center><ol>${lines.join('')}</ol></td></tr></table><br>`; }
      const mine = D.get('score', null), nm = user().name || 'u'; return page('do u know me', `<center><img src="h_test.gif" alt="do u know me??"><br>8 questions. the answers r all on this site somewhere. no cheating (every1 cheats)</center><br>${res}<form method=post action="test.html"><ol>${TEST.map(([q, o], i) => `<li><b>${q}?</b><br>${o.map((x, j) => `<label><input type=radio name=q${i} value=${j}>${x}</label>`).join(' &nbsp;')}<br><br>`).join('')}</ol><center><input type=submit value="how did i do"></center></form><center><img src="div.gif"><br><span class=dt>hAll oF fAmE</span><table border=0 cellpadding=3>${[...SCORES, ...(mine == null ? [] : [[esc(nm), mine, 'thats u!!']])].sort((a, b) => b[1] - a[1]).map(([n, s, c]) => `<tr><td align=right><b>${n}</b></td><td>${s}/8</td><td class=s>${c}</td></tr>`).join('')}</table></center>`); },
    '/linkme.html': () => page('link me', `<center><img src="h_link.gif" alt="link me"><br>put me on ur page & email me & ill put u on mine!!<br>SAVE the button 2 ur own space. (kaylee trained me)<br><br>${[['lm1', 88, 31], ['lm2', 88, 31], ['lm3', 88, 31], ['lmbig', 0, 0]].map(([f, w, h]) => `<img src="${f}.gif"${w ? ` width=${w} height=${h}` : ''}><br><textarea rows=2 cols=52 readonly>${code(`<a href="${HOME}"><img src="${f}.gif" border=0 alt="LiSa'S wOrLd"></a>`)}</textarea><br><br>`).join('')}<img src="div.gif"><br><span class=dt>ppl i link</span><br><br>${b88('sparkle', 'http://www.webringer.org/ring/sparkle')} ${b88('papersat', PS)} ${b88('static', SS)}<br>${b88('quiz', 'http://www.quizgoblin.com/')} ${b88('mp3shack', CURB)} ${b88('critter', 'http://www.critterhollow.com/')}<br>${b88('geoplots', 'http://www.geoplots.com/')} ${b88('bunker', 'http://www.boredombunker.com/')} ${b88('blip', 'http://www.blipmessenger.com/')}</center><br>
<b>~ <a href="${KAY}">pixie glade</a></b> ~ kaylees. if u dont go there i dont trust u<br><b>~ <a href="${SS}">static & signal</a></b> ~ jennas. the #1 satellites site on earth<br><b>~ <a href="http://www.cubiclesquid.com/">cubicle squid</a></b> ~ comic. harold is my dad. i mean not ACTUALLY hes a squid<br><b>~ <a href="http://www.stickyfloor.net/">sticky floor</a></b> ~ 2 ppl review movies & r in love & dont know it. everyone knows it<br><b>~ <a href="http://mollyabroad.blogmill.com/">molly abroad</a></b> ~ a girl who teaches in japan. i want 2 b her<br><b>~ <a href="http://www.dailybench.org/">the daily bench</a></b> ~ its a bench. every day. idk it makes me feel better<br><b>~ <a href="http://www.thedancingpotato.com/">the dancing potato</a></b> ~ u will stay there 20 min i promise<br><b>~ <a href="http://www.rayswebworkshop.com/">rays web workshop</a></b> ~ how i learned all this. be nice 2 ray<br><b>~ <a href="http://www.djtanuki.net/">dj_tanuki</a></b> ~ sleepy computer music 4 homework`),
    '/layouts.html': () => page('old layouts', `<center><img src="h_layouts.gif" alt="old layouts"><br>a museum of my crimes</center><br>${LY.map(([f, t, d, c]) => `<table border=0 cellpadding=5 width="100%"><tr><td width=156 valign=top>${/broken/.test(f) ? `<img src="v6_broken.gif" width=150 height=112 alt="v6.gif">` : `<img src="${f}.gif" width=150 height=112 alt="${f}">`}</td><td valign=top><span class=dt>${t}</span> <span class=s>${d}</span><br>${c}</td></tr></table>`).join('')}<center><img src="div.gif"></center><b>stuff i learned:</b><br>* if u like how something looks, that means a PERSON made it look like that<br>* u can ask. it takes like 10 seconds 2 ask<br>* "i didnt notice" & "i didnt want 2 notice" r different<br>* tables r easier than they look<p class=s>want 2 use my hearts? go ahead!! just ask first =)
<!-- i had it open in the other window the whole time i was making it. i told everybody i didnt. i told HER i didnt. -->`),
    '/guestbook.html': req => { if (req.method === 'POST') { const er = gb.add(req.form); return er ? gbPage(er + ' (pickles is staring at u)') : { redirect: 'guestbook.html' }; } return gbPage(''); },
  },
  notFound: () => page('oops', `<center><font size=6 color="#d82888"><b>uh oh</b></font><br><br>theres nothing here!! either i typed it wrong or u did or pickles ate it.<br><br><img src="pickles.jpg" width=300 height=225 style="border:3px double #ff98cc"><br>its usually him<br><br><a href="./">go home</a></center>`),
};
