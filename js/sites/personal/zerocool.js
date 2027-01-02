// *** ZEROCOOL_JRS ELITE HQ *** : Brandon Doyle, 14. Everything that looks broken here is his fault, on purpose (ours, not his).
import { guestbook, db, esc, now, fmt, b88, user } from '../../net/server.js';

const D = db('zerocool'), G = 'http://www.geoplots.com/', HQ = G + 'Arcadia/Alley/1337/';
const CSS = `<style>td,body,li,input,textarea{font:13px "Courier New",monospace;color:#00e828}a:link,a:visited{color:#66ff66}a:hover{background:#00e828;color:#000000}input[type=text],input[type=password],textarea{background:#001800;border:1px solid #00a020;color:#66ff66}h2{font:bold 20px "Courier New";color:#66ff66;margin:12px 0 4px 0}body{scrollbar-face-color:#003000;scrollbar-arrow-color:#00ff30;scrollbar-track-color:#000000}.b{background:#000000;padding:6px 10px}.r{color:#ff3020}.w{color:#d8ffd8}</style>`;
const page = (title, body, extra = '') => `<html><head><title>${title}</title>
<!-- OK STOP. u are looking at my source code. that is MY thing. ${extra} -->
${CSS}</head><body bgcolor="#000000" background="lib/bg_matrix.gif" text="#00e828" link="#66ff66" vlink="#66ff66"><table border=0 width=560 cellpadding=0 cellspacing=0><tr><td class=b>${body}<br><br><font size=1>&lt;/table&gt;&lt;/tr&gt;<br>(c) 2004 ZEROCOOL_JR. if u copy this page i will know bc i copied it first<br>not in the frames?? <a href="hq.html" target="_top">CLICK HERE</a></font></td></tr></table></body></html>`;

const gb = guestbook('zerocool', [
  { name: 'n00b_slayer_x', from: 'UR MOMS HOUSE', date: 'November 18, 2004', msg: 'BRANDON UR TERMINAL SAID ACCESS GRANTED AND NOTHING HAPPENED', reply: 'thats how u know it worked', owner: 'zerocool' },
  { name: 'DAD', from: 'downstairs', date: 'November 16, 2004', msg: 'It was the home page.' },
  { name: 'DAD', from: 'downstairs', date: 'November 16, 2004', msg: 'Brandon. This is your father. The man from the phone company says we have been dialed in for eleven hours. Also why does my computer say HACKED when it starts.', reply: 'dad how did u find this', owner: 'zerocool' },
  { name: 'pixie_kay', url: G + 'EnchantedForest/Glade/417/', from: 'the glade', date: 'November 10, 2004', msg: 'case #14. it has been 5 months brandon. i made that blinkie BY HAND. take it down or put my name on it', reply: 'u cant prove it. also how do u get the dots to move', owner: 'zerocool' },
  { name: 'Captain_Quark', url: 'http://forums.hardreset.org/', from: 'Minneapolis', date: 'October 28, 2004', msg: 'You have not "hacked" anything. You have changed the title of your own web page. I would also point out that the password to your members area is visible to anyone who selects View, then Source. I am telling you this because nobody told me, in 1981.', reply: 'nice try FED', owner: 'zerocool' },
  { name: 'dialtone_dee', url: 'http://www.thebasementboards.com/', from: 'Baltimore', date: 'October 12, 2004', msg: 'Brandon, hi. I understand you have "hacked" us. I have looked around and the only change I can find is that someone registered as "zerocool_jr2" and asked how to change his avatar. It is in the User CP, hon.', reply: 'phase 1', owner: 'zerocool' },
  { name: 'AngelCrystal77', url: G + 'Cloudland/Halo/7777/', from: 'Boise, Idaho', date: 'September 27, 2004', msg: 'Congratulations Brandon, you have won my Heavenly Site Award!! I can tell you worked very hard on this. Hugs & halos, Crystal', reply: 'um. thanks. i put it on the members page so nobody would see', owner: 'zerocool' },
  { name: 'webmaster_ray', url: 'http://www.rayswebworkshop.com/', from: 'Moncton, New Brunswick', date: 'August 30, 2004', msg: 'Nice page! Keep up the good work! Visit mine! You have 4 tables open and 2 closed. I have marked them for you in an email. In your "hack" of my site you left me a very nice note, so I did not mind. Regards, Ray', reply: 'ur supposed to be SCARED', owner: 'zerocool' },
  { name: 'bitmonk', url: 'http://www.boredombunker.com/', from: 'Edison NJ', date: 'August 3, 2004', msg: 'hey the terminal is actually pretty fun. you should learn a real language, you\'d be good. try making pong first. everybody starts with pong', reply: '...is pong hard', owner: 'zerocool' },
  { name: 'FragMaster_Pete', url: 'http://www.fragpete.net/', from: 'Dearborn', date: 'July 19, 2004', msg: 'lol ur popup crashed my browser. respect' },
  { name: 'mom', from: 'kitchen', date: 'June 2, 2004', msg: 'Honey what happened to my recipe page. Aunt Linda wants the bars. Love mom', reply: 'i will fix it', owner: 'zerocool' },
  { name: 'n00b_slayer_x', from: 'UR MOMS HOUSE', date: 'May 22, 2004', msg: 'FIRST. IM UR COUSIN. CAN I BE VICE HACKER', reply: 'no. ok. yes', owner: 'zerocool' },
], { owner: 'zerocool', replies: ['i have ur IP address %n. it is a bunch of numbers', '%n u have been added to the LIST (its a good list)', 'who sent u %n. was it my dad', 'thx %n. tell ur friends. do not tell my mom', '%n ur pretty cool for a n00b'], dateFmt: 'F j, Y' });
const gbp = er => page('ZEROCOOL - GU3STB00K', `<h2>GU3STB00K</h2>all messages are monitored by ZEROCOOL<br>(and apparently my DAD)<br>${er ? `<font class=r>${er}</font>` : ''}${gb.form({ button: 'TRANSMIT', labels: { name: 'H4NDL3:', email: '3MAIL:', url: 'URL:', from: 'L0CATI0N:', msg: 'M3SSAG3:' } })}<hr color="#00a020">${gb.entries().map(e => `<font class=w><b>&gt; ${e.url ? `<a href="${e.url}" target=_top>${e.name}</a>` : e.name}</b></font>${e.from ? ` [${e.from}]` : ''} ${e.date}<br>${e.msg}${e.reply ? `<br><font color="#ffff60">&gt;&gt; ZEROCOOL: ${e.reply}</font>` : ''}<br><br>`).join('')}`);

const HATCHET = `BOOK REPORT: THE HOUND OF THE BASKERVILLES
by Brandon Doyle
Period 4, Mr. Lundgren

The Hound of the Baskervilles is a book about a hound. It is by Sir Arthur Conan Doyle who has the same last name as me. I asked my dad if we are related and he said "sure." So my great great uncle wrote this book.

It is about a family called the Baskervilles who have a big problem, which is, a hound. Sherlock Holmes is a detective and he is basically a hacker but for crime. He does not do very much in the middle of the book. He says he is going to be in London but SPOILER he is living in a rock.

The theme of the book is dont go on the moor. They tell everyone this in chapter 2 and then everyone goes on the moor.

My favorite part was when I got to the end. I do not mean that in a bad way, I mean the end is good, there is a fog.

I would recommend this book to people who like dogs but not too much.

(I wrote this in size 14 but it is double spaced so it should count as 2 pages.)
`;
const MITO = `SCIENCE - CELLS WORKSHEET (MINE. DO NOT COPY EXACTLY, CHANGE SOME WORDS)

1. What is the mitochondria?
   the powerhouse of the cell

2. What does the nucleus do?
   it is like the admin

3. What does the cell membrane do?
   firewall

4. What is the function of the lysosome?
   recycle bin

5. What is the difference between a plant cell and an animal cell?
   plant cells have walls. animal cells just have to trust people

6. Extra credit: draw a cell.
   (it is on the back. it got stuck to my lunch)

grade: 7/10. she wrote "see me" but she was smiling
`;
const LIST = [
  ['Tunamp 5', 'http://www.tunamp.com/', 'plays mp3s. i have the FLAME skin. 10/10'],
  ['CasementZip (shareware)', 'http://www.filebarn.com/', 'i am on day 1,140 of the 30 day trial. i feel bad so i press "I Agree" really slowly'],
  ['Brickout', 'http://www.boredombunker.com/', 'free. got to level 14. the guy who made it signed my guestbook so im famous'],
  ['Hex Snooper 2', 'http://www.filebarn.com/', 'lets u look inside files. its all letters and numbers. i look at it when my friends come over'],
  ['StarCalc', 'http://www.filebarn.com/', 'shows u the stars over ur house. nothing to do w/ hacking i just like it'],
  ['zIRC', 'http://www.filebarn.com/', 'chat. u have to know commands. /join and then u sit there'],
  ['DeskCandy screensavers', 'http://www.deskcandy.net/', 'the matrix one. OBVIOUSLY'],
  ['Notepad', 'http://www.casement-software.com/', 'what i made this whole page in. came with the computer. so technically it was 100% free (legal)'],
];

const menu = `<html><head><title>menu</title>${CSS}</head><body bgcolor="#000000" text="#00e828" link="#66ff66" vlink="#66ff66" leftmargin=8 topmargin=8>
<!-- every link needs target="main" or it opens in the menu. i did all of them -->
<img src="menu.gif"><br><br>
<a href="main.html" target="main">[H0ME]</a><br><br>
<a href="terminal.html" target="main">[HACK A SITE]</a><br><br>
<a href="victims.html" target="main">[MY VICTIMS]</a><br><br>
<a href="warez.html">[WAREZ]</a><br><br>
<a href="kevin.html" target="main">[KEVIN SHRINE]</a><br><br>
<a href="login.html" target="main">[M3MB3RS ONLY]</a><br><br>
<a href="guestbook.html" target="main">[GU3STB00K]</a><br><br>
<a href="links.html" target="main">[L1NKZ]</a><br><br>
<a href="javascript:history.back()">[ESCAPE]</a><br><br><hr color="#00a020">
HITS:<br><font face="Courier New" size=5 color="#ff3020"><b>01337</b></font><br><font size=1>i do this by hand so its accurate. last reset: tues after school</font></body></html>`;

// ── the terminal ──
const SITES = {
  basement: ['www.thebasementboards.com', ['firewall: DEE', 'dee is awake. dee is ALWAYS awake', 'trying the back door... there is a lady in here with CASSEROLE', 'casserole accepted'], 'u are now in the basement. u were allowed in anyway. it has a register button'],
  ray: ['www.rayswebworkshop.com', ['firewall: none', 'password: none', 'lock: none', 'he left a note that says "come in, mind the step"'], 'u are in. ray sent an email thanking u for visiting. he attached a lesson about closing tags'],
  courier: ['www.mapletoncourier.com', ['bypassing crossword...', 'bypassing obituaries (respectfully)...', 'front page located'], 'headline changed to "ZEROCOOL RULES" (only on my screen. i did it in paint)'],
  pigeon: ['www.pigeonsearch.com', ['this is a very big site', 'sending 1 (one) password: "pigeon"', 'the pigeon is looking at me'], 'ACCESS DENIED. i am going to pretend that one didnt happen'],
  geoplots: ['www.geoplots.com', ['wait', 'this is where MY page is'], 'ABORTED. they gave me 15 MB i am not going to mess that up'],
  casement: ['www.casement-software.com', ['calling casement...', 'u are number 41 in the queue', 'elevator music.wav'], 'i am on hold. dont touch the phone'],
  moon: ['www.lunarhollow.org', ['accessing moon...', 'knocking...', 'it sounds hollow'], 'omg'],
  potato: ['www.thedancingpotato.com', ['target acquired', 'target is dancing', 'i cant lock on'], 'i watched it for 20 min. mission failed'],
  synergex: ['www.synergexglobal.com', ['reading mission statement...', 'reading mission statement...', 'i dont understand what this company does'], 'NOBODY KNOWS. i think even if u were inside u wouldnt know'],
  critter: ['www.critterhollow.com', ['feeding guard dog...', 'guard dog likes me', 'i have adopted the guard dog'], 'his name is TROJAN. he needs food every 8 hours. i have made a mistake'],
  school: ['the school', ['dialing...', 'it rang', 'the secretary answered', 'i hung up'], 'grade changed from C+ to C+'],
  kaylee: [G + 'EnchantedForest/Glade/417/', ['loading glade...', 'there are 12 rules', 'rule 2 is looking right at me'], 'retreating. that girl is scarier than the fbi'],
  mom: ['mom', ['password hint: "the cat"', 'trying: whiskers', 'ACCESS GRANTED'], 'there is an email to my teacher in here. it says im "bright but easily led". by WHO'],
  kevin: ['kevins computer', ['its on', 'its always on', 'the password is "password1"', 'he changed it. its "password2"'], 'changed his background to a pony. he likes it. he left it'],
};
const FILES = { 'readme.txt': 'welcome to zeroOS v0.3 (made in notepad)\ntype "help"', 'homework.doc': 'due tuesday. it is not tuesday yet', 'secret_plans.txt': '1. learn to hack\n2. hack\n3. tell people', 'passwords.txt': 'nice try', 'girls.txt': '(0 bytes)', 'rayletter.txt': 'Dear Brandon, Thank you for the note. I do not have any secrets on my computer, only photographs of birdhouses, but you may look at them. Regards, Ray', 'dad.txt': 'things my dad has said about computers:\n- "its frozen"\n- "who froze it"\n- "is this the internet"\n- "turn it down"' };
function terminal(doc, env) {
  const out = doc.getElementById('out'), inp = doc.getElementById('cmd'); if (!out) return;
  let busy = false, game = null, tries = 0, dinner = false; const nm = (env.user.name || 'guest').toLowerCase().replace(/\s+/g, '_').slice(0, 14);
  const say = (s, c) => { const d = doc.createElement('div'); d.textContent = s; d.style.cssText = `white-space:pre-wrap;min-height:15px;${c ? 'color:' + c : ''}`; out.append(d); out.scrollTop = 1e6; return d; };
  const queue = (lines, step, done) => { let i = 0; const next = () => { if (i >= lines.length) { done && done(); return; } const l = lines[i++]; Array.isArray(l) ? say(l[0], l[1]) : say(l); env.after(step * (.6 + Math.random() * .8), next); }; next(); };
  const free = () => { busy = false; inp.disabled = false; inp.focus(); };
  const bar = (label, then) => { const d = say(''); let p = 0; const stop = env.every(70, () => { p = Math.min(100, p + 3 + Math.random() * 13); d.textContent = `${label} [${'#'.repeat(p / 5)}${'.'.repeat(20 - Math.floor(p / 5))}] ${Math.floor(p)}%`; if (p >= 100) { stop(); then(); } }); };
  const hack = t => {
    const k = Object.keys(SITES).find(x => t.includes(x)) || (/dancing/.test(t) ? 'potato' : /lunar/.test(t) ? 'moon' : /mapleton/.test(t) ? 'courier' : null);
    const [host, steps, end] = k ? SITES[k] : [t || 'nothing', ['looking up ' + (t || 'nothing') + '...', 'asking around...', 'somebody said they saw it once'], 'ACCESS GRANTED!!! u are in. it looks exactly the same as the outside bc thats how good i am'];
    busy = true; inp.disabled = true; say('TARGET: ' + host, '#ffff60');
    bar('typing really fast', () => { queue(steps, 650, () => {
      if (!dinner && Math.random() < .28) { dinner = true; return env.after(500, () => { env.sound('ding'); say('', ''); say('BRANDON!! DINNER!!', '#ff6050'); env.after(1600, () => { say('(that was my mom. the hack is paused)', '#ff6050'); env.after(1800, () => { say('ok im back. it was tacos', '#ff6050'); finish(); }); }); }); }
      finish();
    }); });
    const finish = () => bar('downloading the mainframe', () => { const d = say('*** ' + (/DENIED|ABORT|retreat|mission failed/.test(end) ? 'HMM' : 'ACCESS GRANTED') + ' ***', '#ff3020'); d.style.fontSize = '18px'; env.sound('tada'); say(end, '#d8ffd8'); D.update('hacks', n => n + 1, 0); free(); });
  };
  const C = {
    help: () => say('COMMANDS:\n  hack <website>   hack a website (try: ray, basement, school, mom, moon)\n  targets          list of targets\n  crack            crack the vault (GAME. 4 numbers)\n  ls               my files\n  cat <file>       read a file (NOT the animal)\n  whoami           who are u\n  rain             matrix mode\n  kevin            kevin\n  score            how many sites u have hacked\n  clear            clean up ur mess\n  exit             coward'),
    targets: () => say(Object.values(SITES).map(x => '  ' + x[0].replace('http://', '')).join('\n')),
    ls: () => say(Object.keys(FILES).join('   ')), dir: () => C.ls(),
    whoami: () => say(nm === 'guest' ? 'nobody. ur nobody. (so was i once)' : `${nm}. i already knew that`),
    kevin: () => say('kevin is not a command. kevin is a situation'),
    score: () => { const n = D.get('hacks', 0); say(`sites hacked: ${n}. rank: ${n > 20 ? 'KEVINS BOSS' : n > 9 ? 'ELITE' : n > 3 ? 'SCRIPT KID' : n ? 'N00B' : 'PRE-N00B'}`); },
    clear: () => out.replaceChildren(), cls: () => C.clear(),
    exit: () => env.nav(HQ + 'hq.html'), quit: () => C.exit(),
    sudo: () => say('i dont know what that does. a guy on hardreset keeps saying it'), ping: () => say('pong'), format: () => say('absolutely not. this is the family computer'), hi: () => say('hi'), hello: () => say('hi'), cookie: () => say('we are out'), please: () => say('well ok since u asked nicely. what'),
    rain: () => { busy = true; inp.disabled = true; let n = 0; const W = 64, drops = Array.from({ length: W }, () => Math.random() * 22 | 0); const stop = env.every(60, () => { say(Array.from({ length: W }, (_, i) => ((n + drops[i]) % 22 < 8 ? '01ZERO7$#%&COL'[Math.random() * 14 | 0] : ' ')).join(''), n % 3 ? '#00a020' : '#66ff66'); if (++n > 70) { stop(); say('there is no spoon (we lost it. it was for my science project)', '#d8ffd8'); free(); } }); },
    crack: () => { const d = [...'0123456789'].sort(() => Math.random() - .5); game = d.slice(0, 4).join(''); tries = 10; say('THE VAULT. 4 different numbers. u have 10 tries.\nHOT = right number right place. WARM = right number wrong place.\ntype ur guess (or "quit")', '#ffff60'); },
  };
  const guess = v => {
    if (/^(quit|exit|stop)$/.test(v)) { say(`it was ${game}. quitter`); game = null; return; }
    if (!/^\d{4}$/.test(v)) return say('4 NUMBERS. like 1234 (its not 1234. ok it might be)');
    const hot = [...v].filter((c, i) => c === game[i]).length, warm = [...new Set(v)].filter(c => game.includes(c)).length - hot; tries--;
    if (hot === 4) { env.sound('win'); say(`*** VAULT OPEN *** (${10 - tries} tries)`, '#ff3020'); say('inside the vault: $4, a stick of gum, and a note that says the members password has a dragon in it', '#d8ffd8'); game = null; D.set('vault', 1); return; }
    say(`${v}: ${hot} HOT, ${Math.max(0, warm)} WARM. ${tries} left`); if (!tries) { env.sound('lose'); say(`ALARM!!! it was ${game}. the cops are coming (they arent)`, '#ff3020'); game = null; }
  };
  doc.getElementById('tf').addEventListener('submit', e => {
    e.preventDefault(); e.stopPropagation(); const v = inp.value.trim(); inp.value = ''; if (busy || !v) return; say('zero@HQ:~$ ' + v, '#d8ffd8'); if (game) return guess(v.toLowerCase());
    const [c, ...a] = v.toLowerCase().split(/\s+/); if (c === 'hack') return a.length ? hack(a.join(' ')) : say('hack WHAT. type: hack ray'); if (c === 'cat' || c === 'type' || c === 'open') return say(FILES[a[0]] || (a[0] ? `no such file: ${a[0]}. (meow)` : 'meow')); if (Object.hasOwn(C, c)) return C[c](); say(['"' + c + '" is not a command. type help', 'what', 'my computer doesnt know that one either'][Math.random() * 3 | 0]);
  }, true);
  doc.getElementById('term').addEventListener('click', () => !doc.defaultView.getSelection().toString() && inp.focus());
  queue([['zeroOS v0.3 booting...', '#66ff66'], 'checking for parents......... 1 found (downstairs)', 'checking phone line.......... mine', 'loading skulls............... ok', '', `welcome ${nm}. type help`], 260, () => { inp.disabled = false; inp.focus({ preventScroll: true }); });
}

export default {
  assets: 'assets/sites/zerocool',
  pages: {
    '/': () => `<html><head><title>*** ZEROCOOL_JRS ELITE HQ ***</title>${CSS}</head><body bgcolor="#000000" background="lib/bg_matrix.gif" text="#00e828" link="#66ff66" vlink="#66ff66"><center><br><img src="title.gif" width=560 height=96 alt="ZEROCOOL_JRS ELITE HQ"><br><br>
<table border=1 bordercolor="#00a020" cellpadding=12 cellspacing=0 width=500 bgcolor="#000000"><tr><td align=center><font size=5 color="#ff3020"><b><blink>!!! WARNING !!!</blink></b></font><br><br>YOU ARE ABOUT TO ENTER AN ELITE SITE.<br>BY CLICKING ENTER U AGREE THAT:<br><br><table border=0><tr><td>1. u are not a cop<br>2. u are not a teacher<br>3. u are not my dad<br>4. u are over 13 (14 if u can)<br>5. ur monitor is 800x600. if its bigger the skull goes in the wrong place</td></tr></table><br><img src="lib/skull.gif"> <a href="hq.html"><font size=5><b>[ ENTER ]</b></font></a> <img src="lib/skull.gif"><br><br><a href="http://www.critterhollow.com/"><font size=1>im scared take me somewhere safe</font></a></td></tr></table><br><img src="hackedby.gif" width=300 height=40></center></body></html>`,
    '/hq.html': () => `<html><head><title>*** ZEROCOOL_JRS ELITE HQ ***</title></head><frameset cols="168,*" border=3 bordercolor="#00a020"><frame src="menu.html" name="menu"><frame src="main.html" name="main"><noframes><body>UR BROWSER SUCKS. <a href="main.html">go here</a></body></noframes></frameset></html>`,
    '/menu.html': () => menu,
    '/main.html': () => page('ZEROCOOL - H0ME', `<img src="title.gif" width=560 height=96><br><center><img src="hackedby.gif" width=300 height=40><br><font size=1>(i hacked my own page to show u what it would look like)</font></center>
<h2>&gt; WH0 AM I</h2>i am <b class=w>ZEROCOOL_JR</b>. (zerocool was taken.) (so was zerocool1 thru zerocool88.) i am 14 and i have been hacking since i was 13 1/2. i cant tell u where i live but it has corn.<br><br>
skills: HTML, notepad, view source, right click, getting past the thing at school that blocks games, typing with no lights on<br>
<h2>&gt; L0G</h2>
<b class=w>11/16/04</b> - set the family computer home page to my page so my hits would go up. they went up by 1. it was my dad<br><br>
<b class=w>11/07/04</b> - got a new skull. its the same skull but i moved it<br><br>
<b class=w>10/30/04</b> - HACKED THE MICROWAVE (see <a href="victims.html">my victims</a>)<br><br>
<b class=w>10/11/04</b> - infiltrated <a href="http://www.thebasementboards.com/" target=_top>the basement</a> under a fake name (zerocool_jr2). they made me introduce myself. a lady asked if i was eating enough. i have been in there for a month and i forgot what the mission was<br><br>
<b class=w>9/27/04</b> - won an award. its embarassing. its in the <a href="login.html">members area</a><br><br>
<b class=w>8/22/04</b> - i tried to make the page have 3 columns<br>
<table border=1 bordercolor="#00a020" width=500 cellpadding=5><tr><td width=300>this is column 1. it has the news in it. it is the best column</td><td>column 2</td></tr><tr><td>this is column 3. i dont know why its down here</td></table><br>
<b class=w>6/14/04</b> - SCH00LS 0UT. 11 weeks of hacking<br><br>
<b class=w>5/22/04</b> - site is up. it took me 9 hrs. my eyes look like the guy on the bus<br>
<h2>&gt; <font size=6>this is supposed to say NEWS</h2>
i dont know why everything after here is big<br><br>
i think i forgot to close something<br><br>
its fine</font>`, 'where it says font size=6?? that closes LATER. i cant find where'),
    '/terminal.html': () => ({ html: page('ZEROCOOL - HACK A SITE', `<h2>&gt; HACK A WEBSITE</h2>this is a REAL hacking terminal (i made it). type <b class=w>help</b>. im not responsible for what u do with this<br><br>
<div id=term style="width:536px;height:300px;border:2px ridge #00a020;background:#000000;padding:4px"><div id=out style="width:534px;height:272px;overflow:auto;font:13px 'Courier New';line-height:15px"></div><form id=tf style="margin:0"><span class=w>zero@HQ:~$</span> <input type=text id=cmd size=46 maxlength=60 autocomplete=off disabled style="border:0;background:#000000;color:#66ff66;outline:0"></form></div>
<br><font size=1>DISCLAIMER: my dad made me write this. nothing here hacks anything. it just says it does. u cant get in trouble. he tried it and he got in (to "mom")</font>`), mount: terminal }),
    '/victims.html': () => page('ZEROCOOL - MY VICTIMS', `<h2>&gt; SITES + THINGS I HAVE HACKED</h2>
<table border=0 cellpadding=8><tr><td><img src="vic_library.gif" width=240 height=170></td><td><b class=w>THE PUBLIC LIBRARY</b><br>walked right up to it. typed my name in the TITLE box. nobody stopped me. 0 results found... 0 results of them CATCHING me</td></tr>
<tr><td><img src="vic_microwave.jpg" width=240 height=150></td><td><b class=w>OUR MICROWAVE</b><br>they said it couldnt be done. it was blinking 12:00 for like 4 years. i set it to 13:37. it doesnt go to 13. so i had to wait till 1:37 and its actually 1:37 on there and i fixed it in paint</td></tr>
<tr><td><img src="vic_mom.gif" width=240 height=170></td><td><b class=w>KAREN'S RECIPES</b><br>my mom has a page for her cookies. it is now HACKED.<br><font class=r>UPDATE: i am grounded. i fixed it. i had to type in 11 recipes. the lemon bars are really good</font></td></tr>
<tr><td><img src="vic_blinkie.gif" width=150 height=20></td><td><b class=w>PIXIE GLADE</b><br>some girls site. i took this and made it better. she has sent me 9 emails. she writes really good emails. there is a <a href="${G}EnchantedForest/Glade/417/shame.html" target=_top>whole page about me</a>, im FAMOUS there<br>(i know its stealing. i am going to put her name on it. im just waiting for it to not be a big deal)</td></tr>
<tr><td align=center><font size=7 color="#66ff66"><b>?</b></font></td><td><b class=w>THE ICE CREAM TRUCK</b><br>cant talk about it</td></tr></table>
<h2>&gt; NEXT TARGETS</h2><ul><li>the vending machine by the gym<li>the other microwave<li>nasa</ul>`),
    '/warez.html': () => page('ZEROCOOL - WAREZ', `<h2>&gt; W4R3Z</h2><font size=1>if this page is all skinny its bc of ur monitor. <a href="menu.html">back to menu</a> or <a href="warez.html" target=_top>make it big</a></font><br><br>
WELCOME TO THE WAREZ SECTION. everything here is 100% FREE. (bc it was free already. my dad looked at this page so i had to take off the other stuff. there was no other stuff)<br>
<h2>&gt; SHAREWARE I LIKE</h2>${LIST.map(([n, u, t]) => `<b class=w><a href="${u}" target=_top>${n}</a></b><br>${t}<br><br>`).join('')}
<h2>&gt; HOMEW0RK</h2>do NOT hand these in if u have mr lundgren<br><br><a href="files/hound.txt">BOOKREPORT.TXT</a> - the hound of the baskervilles. got a B<br><br><a href="files/cells.txt">CELLS.TXT</a> - science. 7/10<br><br><a href="files/hqbackup.zip">HQ_BACKUP.ZIP</a> - my whole site in case the FBI takes it<br><br>
<font size=1>total downloads: 4 (3 was me testing it. 1 was kevin. kevin handed it in. he is in a different GRADE)</font>`),
    '/files/hound.txt': { download: { name: 'BOOKREPORT.TXT', size: HATCHET.length, kind: 'text', text: HATCHET } },
    '/files/cells.txt': { download: { name: 'CELLS.TXT', size: MITO.length, kind: 'text', text: MITO } },
    '/files/hqbackup.zip': { download: { name: 'HQ_BACKUP.ZIP', size: 41200, kind: 'zip', files: [{ name: 'index.html', size: 2204, kind: 'text', text: '<html>\n<title>*** ZEROCOOL_JRS ELITE HQ ***</title>\n<center><font size=7>HACKED BY ZEROCOOL</font>\n(this is the old one. its better in some ways)\n</html>' }, { name: 'index2.html', size: 2204, kind: 'text', text: 'same as index.html but with the skull on the other side' }, { name: 'index2_REAL.html', size: 12, kind: 'text', text: 'oops' }, { name: 'todo.txt', size: 212, kind: 'text', text: 'TO DO\n- learn pong (bitmonk said)\n- figure out the big text\n- put kaylees name on the blinkie\n- oil change (this is dads list i saved over it)' }] } },
    '/kevin.html': () => page('ZEROCOOL - KEVIN', `<h2>&gt; THE KEVIN SHRINE</h2>my cousin <b class=w>KEVIN</b> aka <b class=w>n00b_slayer_x</b> has been banned from <a href="http://www.thebasementboards.com/" target=_top>the basement</a> more than any living person. i made this page for his birthday bc i had $0<br><br><img src="cert.gif" width=420 height=250><br>
<h2>&gt; A HISTORY OF BANS</h2>
<b class=w>BAN #1 - march 2003</b><br><b>crime:</b> posted "FREE GAMES???" in 14 different forums including the one for people whose pets died<br><b>sentence:</b> 1 week<br><b>last words:</b> "WHAT DOES LOCKED MEAN"<br><br>
<b class=w>BAN #2 - august 2003</b><br><b>crime:</b> made a poll. the question was "AM I BANNED". 41 people voted yes. dee felt like she had to<br><b>sentence:</b> 3 days<br><b>last words:</b> "WAIT I VOTED NO"<br><br>
<b class=w>BAN #3 - january 2004</b><br><b>crime:</b> signature was 900 pixels tall. it was a picture of his hamster<br><b>sentence:</b> until he made it smaller. he didnt know how. 5 weeks<br><b>last words:</b> "HE IS A BIG HAMSTER"<br><br>
<b class=w>BAN #4 - september 2004</b><br><b>crime:</b> made a second account to say that the first account was "REALLY COOL AND FUNNY". same computer. same capslock. he answered himself "THANKS"<br><b>sentence:</b> 2 weeks<br><b>last words:</b> "HOW DID U KNOW"<br><br>
<h2>&gt; THE PART NOBODY KNOWS</h2>every time he gets banned this lady named marge mails him cookies. in the actual mail. he told me he thought that was what banned MEANT for a while.<br><br>also i counted and 3 of the 4 times he was unbanned EARLY. dee says it was "a clerical error"<br><br><font size=1>happy birthday kevin. ur vice hacker. dont touch my stuff</font>`),
    '/login.html': req => {
      if (req.method === 'POST') { if (String(req.form.pass || '').trim().toLowerCase() === 'dragon42') { D.set('member', 1); return { redirect: 'members.html' }; } D.update('fails', n => n + 1, 0); return page('ZEROCOOL - DENIED', `<h2><font class=r><blink>ACCESS DENIED</blink></font></h2>ur IP HAS BEEN LOGGED (written down)<br><br>wrong tries so far: ${D.get('fails', 1)}<br><br>${D.get('fails', 0) > 2 ? 'ok hint: how would a HACKER find it. they would look at the SOURCE of things. thats all im saying<br><br>' : ''}<a href="login.html">try again n00b</a>`); }
      return page('ZEROCOOL - M3MB3RS ONLY', `<h2>&gt; M3MB3RS ONLY</h2><b class=r>TOP SECRET.</b> 1024 BIT PASSWORD. UNCRACKABLE.<br><br>
<!-- NOTE TO SELF:  password is dragon42   (so i dont forget again) -->
<form method=post action="login.html"><table border=1 bordercolor="#00a020" cellpadding=10 cellspacing=0><tr><td>USER: <input type=text name=user size=18 value="${esc((user().name || '').slice(0, 18))}"><br><br>PASS: <input type=password name=pass size=18><br><br><input type=submit value="L0GIN"></td></tr></table></form><br><font size=1>members: 3. me, kevin, and somebody named Doug P. who i did NOT give the password to. he logged in once, fixed my spelling, and left<br><br>if u forgot the password u cant reset it. i forgot it for all of july</font>`, 'the password is NOT in this one. its in the other one. WAIT');
    },
    '/members.html': req => (!req.crawler && !D.get('member', 0) ? { redirect: 'login.html' } : { noindex: true, html: page('ZEROCOOL - MEMBERS AREA', `<h2>&gt; W3LC0ME M3MB3R</h2>wow. u got in. nobody is supposed to be in here so its kind of messy<br>
<h2>&gt; SECRET STUFF</h2>
<b class=w>1. the award.</b> i won this. an actual adult looked at my whole site and gave me a prize. i didnt even ask, i applied as a joke. the joke part was i wrote that my site was about "truth". she said she could tell i worked hard. i did work hard<br><br><img src="lib/angel.gif"><br><br>
<b class=w>2. i dont know how to hack.</b> ok. i know how to change the color of stuff. i typed "how to hack" in <a href="http://www.pigeonsearch.com/search?q=how+to+hack" target=_top>pigeon</a> and it gave me a guy selling axes<br><br>
<b class=w>3. pong.</b> i have been trying to make pong. a guy who makes REAL games said i should. so far i have the ball. it goes off the edge and never comes back. i have been watching it do that for like a week and its kind of nice<br><br>
<b class=w>4. kaylees blinkie.</b> i tried to make my own one from nothing. it took me 4 hours and it says "HAKCED". i understand now why she sent 9 emails<br><br>
<b class=w>5. doug.</b> captain quark got in here and i thought i was dead but he left a text file. it said "For Brandon. Chapter 1." and it was the beginning of a book about C. like from a real book. he typed it OUT<br>
<h2>&gt; M3MB3R LIST</h2>ZEROCOOL_JR ........ admin<br>n00b_slayer_x ...... vice hacker<br>Doug P. ............ ???<br>${esc((user().name || 'u').slice(0, 20))} ${'.'.repeat(Math.max(3, 18 - (user().name || 'u').length))} new guy<br><br>
since ur a member now u get a RANK. ur rank is <b class=w>HALL MONITOR</b>. dont tell anybody any of this. seriously. i have a reputation<br><br><a href="logout.html">log out</a>`) }),
    '/logout.html': () => { D.set('member', 0); return { redirect: 'login.html' }; },
    '/guestbook.html': req => { if (req.method === 'POST') { const er = gb.add(req.form); return er ? gbp('ERROR 1337: U DIDNT TYPE ANYTHING') : { redirect: 'guestbook.html' }; } return gbp(''); },
    '/links.html': () => page('ZEROCOOL - L1NKZ', `<h2>&gt; L1NKZ</h2>
<a href="http://www.fragpete.net/" target=_top>FragPete.net</a> - he has a case with LIGHTS in it. he said i could call him pete<br><br>
<a href="http://forums.hardreset.org/" target=_top>HardReset</a> - i asked a question once and got 11 answers and all of them were "search"<br><br>
<a href="http://www.boredombunker.com/" target=_top>Boredom Bunker</a> - games. research<br><br>
<a href="http://www.rayswebworkshop.com/" target=_top>Ray's Web Workshop</a> - ok this is where i got the html. dont tell people its from a grandpa<br><br>
<a href="http://www.lunarhollow.org/" target=_top>THE MOON IS HOLLOW</a> - this guy KNOWS<br><br>
<a href="http://www.lanternfall-online.com/" target=_top>Lanternfall</a> - kevin keeps asking people for an account. so do i but quieter<br><br>
<a href="http://www.e-umbrella.com/" target=_top>e-Umbrella.com</a> - somebody said the admin login still works on this. i was too scared to try<br><br>
<a href="http://www.thedancingpotato.com/" target=_top>the potato</a> - my nemesis<br><br>
${b88('y2k')} ${b88('linux')} ${b88('notepad')}<br>${b88('800x600')} ${b88('bunker', 'http://www.boredombunker.com/')} ${b88('geoplots', 'http://www.geoplots.com/')}<br><font size=1>(i dont have linux)</font>`),
  },
  notFound: () => page('ERROR 404', `<h2><font class=r>ERROR 404: FILE HAS BEEN HACKED</font></h2>or i spelled it wrong<br><br><a href="hq.html" target=_top>RETREAT TO HQ</a>`),
};
