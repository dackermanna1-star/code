// .:: RavenTears ::. : Amber Kozlowski, 17, Scranton. Images: tools/assets/site_personal.py
import { counter, guestbook, esc, b88, ringUrl } from '../../net/server.js';

const G = 'http://www.geoplots.com/', JJ = 'http://www.jotjournal.com/users/xx_raventears_xx/';
const CSS = `<style>
body{scrollbar-face-color:#200000;scrollbar-arrow-color:#a00000;scrollbar-track-color:#000000;scrollbar-highlight-color:#500000;scrollbar-shadow-color:#000000;margin:0}
td,body,li,input,textarea{font:9px Verdana;color:#a89c98;line-height:14px}
a:link,a:visited{color:#c01820;text-decoration:none}a:hover{color:#ffffff;border-bottom:1px dotted #c01820}
input[type=text],textarea{background:#0c0404;border:1px solid #500000;color:#c8b8b4}
.d{color:#6c5c58}.p{font:11px Georgia;line-height:17px;color:#c4b8b4}.t{font:bold 10px Verdana;letter-spacing:3px;color:#c01820}
b{color:#d8ccc8}hr{color:#400000;height:1px}
</style>`;
const page = (title, h, body, { midi = 'moonlight' } = {}) => `<html><head><title>.:: RavenTears ::. ${title}</title>
<!--
   if you are reading this you are looking underneath.
   nobody looks underneath.
   (if you are from my school: no.)
-->
${CSS}</head><body bgcolor="#000000" text="#a89c98" link="#c01820" vlink="#801018">${midi ? `<bgsound src="${midi}.mid" loop="infinite">` : ''}
<table width=600 border=0 cellpadding=0 cellspacing=0 style="margin-left:36px"><tr><td colspan=3><a href="main.html"><img src="top.jpg" width=600 height=110 border=0 alt="RavenTears"></a></td></tr>
<tr><td width=112 valign=top style="border-right:1px solid #400000;padding-top:10px">${[['main', 'main.html'], ['about', 'her.html'], ['poetry', 'poetry.html'], ['rants', 'venom.html'], ['mask', 'mask.html'], ['links', 'passages.html'], ['gb', 'book.html'], ['out', 'http://www.critterhollow.com/']].map(([k, u]) => `<a href="${u}"><img src="n_${k}.gif" width=104 height=24 border=0 alt="${k}"></a><br>`).join('')}<br><center><span class=d>souls:</span><br>${counter('raven', 6660, 'bones', 5)}<br><br><span class=d>mood:</span> grey<br><span class=d>sky:</span> also grey<br><span class=d>hearing:</span> the radiator<br><span class=d>reading:</span> the same book again<br><br><a href="${JJ}">journal</a><br><br>
<div style="border:1px solid #400000;width:96px;padding:4px"><span class=d>this crypt belongs to</span><br><b>Up Past Three</b><br><a href="${ringUrl('night', 'raven', 'prev')}">back</a> . <a href="${ringUrl('night', 'raven', 'rand')}">lost</a> . <a href="${ringUrl('night', 'raven', 'next')}">on</a><br><a href="${ringUrl('night', 'raven', 'list')}">others awake</a></div></center></td>
<td width=16></td><td width=472 valign=top style="padding-top:10px"><img src="h_${h}.gif" width=440 height=46 alt="${title}"><br>${body}<br><br><img src="div.gif" width=420 height=12><br><span class=d>all words &copy; amber / RavenTears 2002 - 2004. steal my poems and i will know. i always know.</span><br><br></td></tr></table></body></html>`;

const POEMS = [
  ['kitchen', "my grandmother's kitchen", 'october 2004', `She kept the radio on for the dog
after the dog had died.

I never asked. You didn't ask her things,
you dried.

There was a jar for string too short to use.
It said so on the lid, in pen:
STRING TOO SHORT TO USE.
She saved it anyway.

When we cleaned out the house my mother
held that jar over the garbage
for so long I went outside.

I have it. It's on my windowsill.
Some mornings in there
it looks like a very small nest.`, 1],
  ['bus', '6:10', 'february 2004', `The bus is a lit room going past dark ones.

Everyone on it has somewhere to be
and no one on it wants to be there,
and the driver says good morning to each of us
like he is handing out coats.

Somebody's breath has made a window in the window.
Through it: the plasma center,
the church that is a carpet store,
the carpet store that is a church.

I used to think that I was the only one awake.
It is such a crowded thing, to be alone.`, 1],
  ['crimson', 'Crimson Requiem', 'november 2002', `O crimson moon! O bleeding sky!
O raven on the thorn!
I walk the hall of those who die
And curse that I was born!

My tears are blood, my blood is tears,
My heart a withered rose!
It weeps alone ten thousand years
And no one, NO ONE knows!

Drink deep, O Night! Thy chalice black
Doth brim with my despair!
I gave my soul. It came not back.
(There was nobody there.)`, 0],
  ['vampyre', 'lullaby for a vampyre', 'january 2003', `sleep, pale one, sleep, beneath the cold cathedral stone
thy coffin is a cradle carved of everlasting bone
the living are so loud, my love. they chew with open jaws.
they ask you what is wrong with you. they tell you to come to the mall.
(i know that doesnt rhyme. nothing rhymes in the grave)`, 0],
  ['snow', 'what the snow said', 'december 2003', `I am not here to make it pretty.
I am here because it is cold.

You were the one who stood at the window.
You were the one who said "look".`, 1],
  ['wound', 'I AM THE WOUND', 'march 2003', `I AM THE WOUND
I AM THE KNIFE
I AM THE SCREAM THAT HAS NO LIFE
I AM THE ASH
I AM THE FLAME
I AM THE ONE WHO HAS NO NAME

(ms. petroski gave this a B minus and wrote "which one are you?" in the margin. she doesnt get it.)

(2004: ok. she kind of had a point)`, 0],
  ['after', 'instructions', 'july 2004', `Take the card off the flowers. Keep the card.
Someone will bring a ham. Someone will bring
another ham. Say thank you to the hams.

There will be an uncle. Let him carry chairs.

You will find a list in her handwriting
of what she needed from the store.
Go get it. I don't know why. Just go
and get it, all of it, the right brand,
and put it away in the cupboard
in the right places.

Then sit down.`, 1],
  ['mirror', 'the mirror is a liar (so am i)', 'may 2003', `she smiles at me
i do not smile
we have been doing this
a while

her eyes are caves her lips are sin
i cannot tell which one is in

the glass
or
out
side
the
g
l
a
s
s`, 0],
  ['ring', 'for the others on the ring', 'february 2003', `There is a light on in Maine
and one in the far north,
and one that somebody left on
and then went out the door.

I don't know any of your names.
I know what time it is where you are.
It's late there too.

Goodnight. I won't if you won't.`, 1],
];

const LOG = [
  ['november 17, 2004', 'the anniversary of nothing', `it rained for three days and now it is thinking about snow. i have been rereading everything on this site and i want to burn half of it. i am not going to. gloomcookie_ says you should leave the old ones up so people can see the floor you were standing on. so the <a href="poetry.html">old ones</a> stay. do not email me about the vampyre.`],
  ['october 23, 2004', 'new poem', `it is about my grandmother. it does not have any blood in it. i do not know what is happening to me.`],
  ['september 30, 2004', 'picture day', `they told me to take off the collar. i said it is jewelry. he said it is a collar. i said so is yours. i have detention until thursday. it was worth it, and also the detention room is the only quiet room in the building.`],
  ['august 20, 2004', 'someone was kind to me and i dont know where to put it', `i clicked "random" on a web ring and it sent me to a page full of ANGELS and CLOUDS and a MIDI. i was going to write something cruel in her guestbook. i read for about an hour. i did not write anything cruel.<br><br>do not tell anyone.`],
  ['july 11, 2004', 'i have returned', `we were at the house in dickson city all week with boxes. i do not want to talk about it. see "<a href="p_after.html">instructions</a>".`],
  ['april 2, 2004', 'halogen', `new lights in the school hallway. everyone looks dead now and it took them a renovation. i have been doing it for free since ninth grade`],
  ['february 15, 2004', 'valentines day was yesterday', `somebody put a carnation in my locker. they are a dollar, they are a fundraiser for cheerleading. there was no name. i have pressed it in a dictionary at the word <i>mistake</i>.`],
  ['february 16, 2003', 'whoever you were', `the person who let me into this ring wrote "goodnight, all. leave a light on." on everything two days ago and now his email bounces. he was nice to me. i was 15 and i sent him a poem with the word CHALICE in it and he wrote back a real letter about it, like it was a real poem. <br><br>the light is on.`],
  ['november 2, 2002', 'so it begins', `welcome to my crypt. if you are a prep, LEAVE. if you are a jock, LEAVE. if you are my mother, this is a school project`],
];

const RANTS = [
  ['a field guide to preps', `<b>identification:</b> travels in flocks of four. identical hair, identical bag, different color. call: "oh my god." "oh my GOD." "oh my god NO."<br><br><b>habitat:</b> the good stairs. the lunch table by the window. in front of my locker, specifically, with their backs to it, as if it were a wall.<br><br><b>diet:</b> diet.<br><br><b>behavior:</b> will ask "are you going to a funeral?" and then look around at the others to see if it landed. it has landed since 1988. it was old when your mother said it. yes, i am going to a funeral. it's today. it's every day. it's this conversation.<br><br><b>natural predators:</b> none yet`],
  ['"its just a phase"', `the moon has phases. nobody tells the moon to smile.`],
  ['things people have asked me this year', `"is that your real hair" (no) / "are you a witch" (no) / "are you a vampire" (i was eating garlic bread) / "do you worship the d*vil" (i am polish. i am at church more than you) / "why are you so mad" (i wasnt) / "are you okay" (that one was the janitor. that one was actually nice)`],
  ['POSERS', `buying a shirt does not make you dark, brittany. i saw the tag. it was from the store with the LADDER.<br><br>i have been wearing black since eighth grade. i have been wearing black since my tights ran in the WASH. it was an accident and then it was a decision. that is how you know it is real.`],
  ['twelve things i hate, in no order, because order is a lie', `1. the sun before 9<br>2. "cheer up"<br>3. group work<br>4. the word "spunky"<br>5. when a song you love is in a car ad<br>6. gel pens<br>7. people who read over your shoulder and then ask what you are reading<br>8. fluorescent light. it has a sound. am i the only one who hears it<br>9. when they say cinnamon sugar and THEN they say "no butter". it will not STICK, ashley. there is nothing for it to stick TO. (this is a metaphor.)<br>10. pep<br>11. rallies<br>12. lists`],
  ['halloween is not for you', `one night a year you all put on the thing i wear and laugh at it, and then november first you look at me like i forgot to take it off. i did not forget.`],
  ['an apology to ms. petroski', `i said in class that emily dickinson was "a shut in who rhymed wrong". i said it because i hadnt read it. i have read it now. i am sorry. i am so sorry. i have been in this room with her for three weeks and i dont want to come out`],
];

const gb = guestbook('raven', [
  { name: 'xo_stargrrl', url: G + 'SunsetStrip/Lounge/8813/', from: 'ohio', date: 'november 15, 2004', msg: 'AMBER the kitchen one. the STRING. i read it on the school computer & had 2 pretend i had allergies. ur so good its rude', reply: 'thank you. please stop putting hearts on my guestbook', owner: 'raven' },
  { name: 'ashley', from: '', date: 'november 9, 2004', msg: 'hi. this is ashley from chem. i know what you think of us and some of it is fair. i only came on here because brittany sent the link around to laugh at it. i read the one about your grandmothers kitchen and then i read all the other ones. mine died in june. we threw out her string.<br><br>i didnt know you wrote. its really good. i wont tell anyone. about anything. ok bye', reply: '...<br>you can have the seat by the window in chem if you want it.', owner: 'raven' },
  { name: 'XxHOTTIExX', from: 'ur nightmarez', date: 'november 8, 2004', msg: 'LOL OMG WHAT IS THIS. "o crimson moon" hahahahahaa get a TAN' , reply: 'get a thesaurus.', owner: 'raven' },
  { name: 'kristin + brit + jess', from: 'the good stairs', date: 'november 8, 2004', msg: 'um we are NOT a flock', reply: 'there are three of you signing one guestbook entry.', owner: 'raven' },
  { name: 'dustin', date: 'november 8, 2004', msg: 'nice site morticia. did ur vampire boyfriend make it. oh wait u dont have one' , reply: 'dustin you once got your head stuck in a chair.', owner: 'raven' },
  { name: 'anonymous', date: 'october 31, 2004', msg: 'happy halloween from the janitor. I like the one about the bus. I am on that bus' },
  { name: 'gloomcookie_', url: 'http://www.jotjournal.com/users/gloomcookie_/', from: 'Portland', date: 'october 24, 2004', msg: 'The kitchen poem is the real thing. I want you to know I can tell the difference, because I also have a folder with the word "chalice" in it, and mine is bigger.', reply: 'i am going to think about this comment until i die (soon)', owner: 'raven' },
  { name: 'moth_', date: 'september 12, 2004', msg: 'i read the one for the ring with the lamp off. then i put it on again.' },
  { name: 'n00b_slayer_x', from: 'UR MOMS HOUSE', date: 'august 1, 2004', msg: 'R U A REAL VAMPIRE. IF SO CAN U BITE MY BROTHER' , reply: 'you don\'t have a brother.', owner: 'raven' },
  { name: 'AngelCrystal77', url: G + 'Cloudland/Halo/7777/', from: 'Boise, Idaho', date: 'august 21, 2004', msg: 'Hello sweetheart! I followed you back from my book. I read the one called Instructions three times. I have been at that table with those hams. You are not in the dark by yourself, there are a whole lot of us in here. Hugs & halos, Crystal', reply: 'please do not put halos on my site', owner: 'raven' },
  { name: 'webmaster_ray', url: 'http://www.rayswebworkshop.com/', from: 'Moncton, New Brunswick', date: 'march 6, 2004', msg: 'Nice page! Keep up the good work! Visit mine! I could not read it until Doreen showed me how to make the letters bigger and then I read it all. I worked nights sorting mail for eleven years and the bus one is correct. Regards, Ray' },
  { name: 'brittany', date: 'september 20, 2003', msg: 'i was going to say something mean but the music is kinda pretty' , reply: 'get out.', owner: 'raven' },
  { name: 'quietkate', from: 'Halifax', date: 'february 20, 2003', msg: 'The one for the ring. Thank you for writing that down. It helps to know somebody else is counting the lights.', reply: 'i left mine on too.', owner: 'raven' },
  { name: 'nightjar_', url: G + 'Observatory/Dome/1138/', date: 'january 22, 2003', msg: 'Welcome to the ring. The rules are: be awake. You will outgrow "chalice". Keep it anyway. The line in brackets at the end of that poem is the best line in it, and I think you nearly cut it.', reply: 'i did nearly cut it. how did you know', owner: 'raven' },
].sort((a, b) => new Date(b.date) - new Date(a.date)), { owner: 'raven', replies: ['%n. you found the book. most people don\'t get this far down.', 'noted, %n.', 'thank you %n. i mean it in a flat voice but i mean it.', '%n, are you from my school. answer carefully.', 'hm. alright, %n. you can stay.'], dateFmt: 'F j, Y' });
const book = er => page('the book', 'gb', `sign it. in whatever you have.<br>${er ? `<font color=red>${er}</font>` : ''}<br>${gb.form({ button: 'bleed', fields: ['name', 'url', 'from', 'msg'], labels: { name: 'what they call you', url: 'where you haunt', from: 'from', msg: 'speak' }, rows: 4, cols: 42 }).replace('value="Clear"', 'value="regret"')}<br>${gb.entries().map(e => `<table width=440 border=0 cellpadding=4 cellspacing=0 style="border-left:1px solid #500000"><tr><td><b>${e.url ? `<a href="${e.url}">${e.name}</a>` : e.name}</b>${e.from ? ` <span class=d>of ${e.from}</span>` : ''} <span class=d>/ ${e.date.toLowerCase()}</span><br>${e.msg}${e.reply ? `<br><font color="#c01820">&raquo; ${e.reply}</font>` : ''}</td></tr></table><br>`).join('')}`);

const MASKTEXT = `i put it on at 6:40. it takes eleven minutes. white first, then the black, then the line, and the line has to be one line, you cannot go back over it or it looks scared.

people think this is the mask.

here is what i do all day under it: i say "have a good one". i hold the door. i know everybody's name. i let the little kids look at my rings. i laugh at my uncle's jokes. i am so polite it would make you sick. i say please to machines.

there is a girl who is sweet and tired and says yes to everything, and that is the one i have to keep on when i would rather not. nobody has ever asked her if it is a phase. nobody asks her anything. they just tell her what they want.

and then i come home and i wash my hands twice and i put on the black, and it is like putting the phone down after a very long call.

so when you say "why do you wear all that, you would be so pretty without it"

you have met her. without it. you looked right at her and asked her what time it was.`;
function flashlight(doc, env) {
  const box = doc.getElementById('dark'), cover = doc.getElementById('cover'); if (!box) return; let lit = false;
  const at = (x, y, r = 62) => { cover.style.background = `radial-gradient(circle at ${x}px ${y}px, rgba(0,0,0,0) ${r * .45}px, rgba(0,0,0,.72) ${r * .8}px, #000 ${r}px)`; };
  at(216, 84, 150);
  box.addEventListener('pointermove', e => { const r = box.getBoundingClientRect(); at(e.clientX - r.left, e.clientY - r.top); });
  doc.getElementById('sw').onclick = () => { lit = !lit; cover.style.display = lit ? 'none' : ''; doc.getElementById('sw').textContent = lit ? 'turn it back off' : 'or turn on the light, if you have to'; env.sound('click'); };
}

const pages = {
  '/': () => `<html><head><title>.:: RavenTears ::.</title>${CSS}</head><body bgcolor="#000000" link="#c01820" vlink="#c01820"><center><img src="splash.jpg" width=560 height=340 alt="RavenTears"><br>
<table width=430 border=0><tr><td align=center>beyond this point there is darkness, bad language (2 words), and poetry.<br>this site is best viewed alone. 800x600. at night. with the door closed.<br><br><font size=3 face="Georgia"><a href="main.html">enter</a> &nbsp;&nbsp;&nbsp;<font color="#400000">|</font>&nbsp;&nbsp;&nbsp; <a href="http://www.critterhollow.com/">leave</a></font><br><br><span class=d>("leave" goes to a site about puppies. go on. go and be with the puppies.)</span></td></tr></table></center></body></html>`,
  '/main.html': () => page('the crypt', 'main', `<table border=0 cellpadding=0 cellspacing=0 align=right><tr><td style="padding-left:12px"><img src="branch.jpg" width=150 height=210></td></tr></table>you entered. nobody made you.<br><br>${LOG.map(([d, t, b]) => `<span class=d>${d}</span><br><span class=t>${t}</span><br>${b}<br><br>`).join('')}<img src="b1.gif"> <img src="b3.gif">`),
  '/her.html': () => page('her', 'about', `<table border=0 cellpadding=0 cellspacing=0 align=right><tr><td style="padding-left:12px"><img src="lily.jpg" width=160 height=192></td></tr></table>
<b>name:</b> RavenTears<br><b>the name on the attendance sheet:</b> amber. i did not choose it. it is a fossil with a bug in it. actually that is kind of good<br><b>age:</b> 17 in this body<br><b>location:</b> scranton, pennsylvania, above a great deal of empty coal mine. the whole city is hollow underneath. they do not put that on the sign<br><b>eyes:</b> brown (they say "hazel" if you hold me up to a window, please do not)<br><b>hair:</b> black. box. aisle 4<br><b>family:</b> a mother, who is fine. a brother in the army. a cat, <i>ligeia</i>, who weighs nineteen pounds<br><b>occupation:</b> none of your concern.<br><br>
<span class=t>loves</span><br>rain that has made up its mind. candles. graveyards (they are just parks where people whisper). bridges. velvet, even though it gets cat on it. dickinson. the smell of old churches and also of libraries, which is the same smell. black nail polish, $2.99, chipped by tuesday. pierogi. the dark half hour before the dark<br><br>
<span class=t>loathes</span><br>see <a href="venom.html">venom</a>.<br><br>
<span class=t>frequently asked</span><br><b>are you ok</b><br>define it.<br><br><b>do you actually like being sad</b><br>i am not sad. i am paying attention. from outside they look the same.<br><br><b>can i use your poem on my page</b><br>which one. not the kitchen. the crimson one you can have, take it, take it far away<br><br><b>why do you have a webpage if you want to be left alone</b><br>a lighthouse also wants to be left alone.<br><br><b>when are you online</b><br>after ten. not tuesdays. not thursdays. not saturdays. i have obligations. do not ask about the obligations.<br><br>
<img src="bridge.jpg" width=300 height=150><br><span class=d>i did not take this. i have been there in my mind</span>`),
  '/poetry.html': () => page('poetry', 'poetry', `nine of them. there were more. there was a fire (there was a delete key).<br><br><table border=0 cellpadding=0 cellspacing=0><tr><td valign=top width=250><span class=t>this year, more or less</span><br>${POEMS.filter(p => p[4]).map(p => `<a href="p_${p[0]}.html">${p[1]}</a> <span class=d>${p[2]}</span><br>`).join('')}<br><span class=t>the chalice years</span><br>${POEMS.filter(p => !p[4]).map(p => `<a href="p_${p[0]}.html">${p[1]}</a> <span class=d>${p[2]}</span><br>`).join('')}<br>i am leaving the second group up as a warning.</td><td valign=top><img src="antler.jpg" width=210 height=133></td></tr></table><br><img src="b4.gif">`),
  '/venom.html': () => page('venom', 'rants', `i type these standing up.<br><br>${RANTS.map(([t, b]) => `<span class=t>${t}</span><br>${b}<br><br>`).join('<img src="div.gif" width=420 height=12><br><br>')}<img src="b2.gif">`, { midi: 'spooky' }),
  '/mask.html': () => ({ html: page('the mask', 'mask', `<div id=dark style="position:relative;width:432px;height:560px;background:#000;overflow:hidden"><center><img src="mask.gif" width=240 height=170></center><div class=p style="padding:4px 20px">${esc(MASKTEXT).replace(/\n/g, '<br>')}</div><div id=cover style="position:absolute;left:0;top:0;width:432px;height:560px;background:#000"></div></div><span class=d>it is dark in here. move slowly.</span> <a href="javascript:void(0)" id=sw>or turn on the light, if you have to</a>`, { midi: 'drifting' }), mount: flashlight }),
  '/passages.html': () => page('passages', 'links', `doors i use.<br><br>
<a href="${JJ}">my jotjournal</a> - the part of this that has complaining in it<br><br>
<a href="http://www.jotjournal.com/users/gloomcookie_/">gloomcookie_</a> - rents videos to strangers and writes it down. if i get to be twenty two i would like to be that one<br><br>
<a href="http://www.tomaszwieczorek.com/">tomasz wieczorek</a> - photographs of places after everybody has gone. i have the laundromat as my desktop<br><br>
<a href="http://www.thedoor.nu/">the door</a> - i dont know what it is. i have been in it for hours. there is one i cannot open<br><br>
<a href="http://www.dailybench.org/">the daily bench</a> - a man photographs an empty bench every single day and people call ME morbid<br><br>
<a href="${G}Observatory/Dome/1138/">the nightjar's nest</a> - he kept this ring. it has not changed since last february. i go and check anyway<br><br>
<a href="http://www.morkfjord.com/">mörkfjord</a> - true minnesotan black metal. the song about the snowplow made me feel something i cannot name<br><br>
<a href="${G}SunsetStrip/Lounge/8813/">lisa's page</a> - it is extremely pink. click it anyway. go to "poems". shut up<br><br>
<a href="http://www.djtanuki.net/">dj_tanuki</a> - music for when the trains have stopped<br><br>
<a href="http://www.quizgoblin.com/">quizgoblin</a> - which i do NOT use. (i got "rye")<br><br>
${b88('night', 'http://www.webringer.org/ring/night')} ${b88('geoplots', 'http://www.geoplots.com/')} ${b88('candle', G + 'Cloudland/Halo/7777/candles.html')}<br><br><span class=d>about the last button. i lit one there once. it was for somebody specific. do not make it weird</span>`),
  '/book.html': req => { if (req.method === 'POST') { const er = gb.add(req.form); return er ? book('you wrote nothing. i respect that, but no.') : { redirect: 'book.html' }; } return book(''); },
};
for (const [k, t, d, p] of POEMS) pages[`/p_${k}.html`] = () => { const i = POEMS.findIndex(x => x[0] === k), n = POEMS[(i + 1) % POEMS.length]; return page(t, 'poetry', `<span class=t>${t}</span><br><span class=d>${d}</span><br><br>${k === 'kitchen' ? '<img src="kitchen.jpg" width=195 height=150 align=right hspace=8>' : ''}<div class=p>${esc(p).replace(/\n/g, '<br>')}</div><br><br><a href="poetry.html">back to the others</a> &nbsp; <a href="p_${n[0]}.html">the next one</a>`); };

export default { assets: 'assets/sites/raven', pages, notFound: () => page('nothing', 'main', `there is nothing here.<br><br>there was never anything here.<br><br>(or i renamed it)<br><br><a href="main.html">go back up</a>`) };
