// The Basement (www.thebasementboards.com). Come downstairs.
import { makeForum } from '../../net/forum.js';
import { b88, pick } from '../../net/server.js';
import { parse } from './basement-parse.js';
import T1 from './basement-threads-1.js';
import T2 from './basement-threads-2.js';
import T3 from './basement-threads-3.js';
import T4 from './basement-threads-4.js';
import T5 from './basement-threads-5.js';
import T6 from './basement-threads-6.js';
import { BOTS, PM_REPLIES } from './basement-bots.js';

const A = n => `img/av_${n}.gif`;
const users = {
  dialtone_dee: { posts: 9412, joined: '1999-09-14', rank: 'Landlady', title: 'I run this place', sig: 'I can see your IP address and I am not impressed.' },
  tollbooth_jen: { posts: 7120, joined: '2000-01-09', rank: 'Moderator', avatar: A('jen'), from: 'Fremont, OH (Booth 6)', occ: 'Ohio Turnpike', interests: 'exact change', sig: 'Current Keeper of the Couch\n[i]Nineteen.[/i]' },
  mothra_mom: { posts: 5204, joined: '2000-03-20', rank: 'Moderator', title: 'the school nurse', sig: 'Did you eat something?' },
  eightball_eddie: { posts: 3391, joined: '1999-11-02', avatar: A('eddie'), from: 'Toledo, OH', occ: 'Owner, Side Pocket Billiards', interests: 'straight pool, bowling trophies', sig: 'Couch Keeper #4, 2002-2003' },
  ContraryMary: { posts: 4077, joined: '1999-11-12', avatar: A('mary'), from: 'Buffalo, NY', occ: 'Paralegal', interests: 'crosswords in pen', sig: "I'm not arguing, I'm explaining why I'm right." },
  NewGuy_Dan: { posts: 3844, joined: '2000-07-08', rank: 'New Guy', avatar: A('dan'), from: 'Harrisburg, PA', occ: 'taxes', interests: 'my dog Biscuit', sig: 'Couch Keeper #2. Yes, I am still the new guy.' },
  princess_tetanus: { posts: 2988, joined: '2000-03-30', avatar: A('dana'), from: 'Pittsburgh', occ: 'welding student', interests: 'fire', sig: 'couch keeper #3 // that fork predates me' },
  hotel_soap: { posts: 2210, joined: '2000-09-29', avatar: A('soap'), from: 'Erie, PA', occ: 'night audit', interests: 'stain removal', sig: 'the pool is closed' },
  modemgirl: { posts: 3306, joined: '2000-06-18', title: 'op', sig: 'soup' },
  nightjar_: { posts: 2014, joined: '1999-12-06', title: 'night observer', rank: 'Part of the Furniture', sig: 'there is always somebody up.' },
  midnight_toast: { posts: 1876, joined: '2000-09-30', avatar: A('toast'), from: 'Bismarck, ND', occ: 'overnights, 5,000 watts', interests: 'side two', sig: 'Requests? Nobody ever has requests.' },
  zamboni_ken: { posts: 1932, joined: '2000-09-02', avatar: A('zam'), from: 'Thunder Bay, ON', occ: 'ice', interests: 'ice', sig: "Don't throw things on it." },
  moth_: { posts: 1909, joined: '2000-10-31', from: 'the porch' },
  quietkate: { posts: 1322, joined: '2000-10-11', sig: 'juncos are back' },
  mister_fahrenheit: { posts: 2450, joined: '2000-11-15', avatar: A('fahr'), from: 'Phoenix, AZ', occ: 'HVAC', interests: 'attics', sig: 'If it smells like eggs GET OUT and call the gas company. Ask jinxed_again.' },
  doctor_mongoose: { posts: 1640, joined: '2000-12-01', avatar: A('mong'), from: 'Tucson, AZ', occ: 'vet tech', interests: 'not a doctor, not a mongoose', sig: 'Yes, bring it in.' },
  teh_brian: { posts: 6218, joined: '2001-02-11', avatar: A('brian'), from: 'Worcester, MA', occ: 'student', interests: 'carts', sig: 'last post wins\n[url=http://www.thebasementboards.com/viewtopic.php?t=9754]abandoned carts of worcester[/url]' },
  library_paste: { posts: 2104, joined: '2001-02-20', avatar: A('lib'), from: 'Brattleboro, VT', occ: 'elementary school librarian', interests: 'mysteries, a B flat', sig: 'Shhh.' },
  gherkin: { posts: 5530, joined: '2001-04-04', avatar: A('gherk'), from: 'Brighton, UK', occ: 'between shifts', interests: 'none', sig: 'bury me with that battery' },
  not_that_kevin: { posts: 2815, joined: '2001-05-22', avatar: A('kev'), from: 'Des Moines, IA', occ: 'insurance (claims)', interests: 'being somebody else', sig: 'Not that Kevin.' },
  dj_tanuki: { posts: 604, joined: '2001-10-30', sig: 'vending machines are just lamps that love you' },
  marge_in_tulsa: { posts: 3206, joined: '2002-02-09', title: 'BELOVED', rank: 'Marge', sig: 'A PLACE FOR EVERYTHING... AND THAT PLACE IS A TUB' },
  glove_gary: { posts: 488, joined: '2002-04-11', sig: 'Nos. 1 to 1,377. Singles only, please.' },
  ferret_bueller: { posts: 1717, joined: '2002-03-03', rank: 'Moderator', avatar: A('ferret'), from: 'Grand Rapids, MI', occ: 'copier repair', interests: 'Abe Froman, Sloane, Cameron (ferrets)', sig: 'He still has the spoon.' },
  gloomcookie_: { posts: 812, joined: '2002-08-16', sig: 'Be kind. Rewind.' },
  kernel_sanders: { posts: 4102, joined: '2002-01-19', avatar: A('kern'), from: 'Atlanta, GA', occ: 'sysadmin (junior)', interests: 'penguins', sig: 'Have you considered Linux?\n[i]thumb[/i]' },
  spork_of_destiny: { posts: 1288, joined: '2002-09-01', avatar: A('spork'), from: 'Houston, TX', occ: 'mech. engineering, allegedly', interests: 'throwing cans at cops (in a game)', sig: 'I have no opinion about soup.' },
  half_a_worm: { posts: 930, joined: '2002-09-10', avatar: A('worm'), from: 'Lawrence, KS', occ: 'Lance', interests: 'biology', sig: 'the worst thing to find in an apple' },
  captain_carpet: { posts: 1555, joined: '2002-11-08', avatar: A('carpet'), from: 'Fort Wayne, IN', occ: 'floors', interests: 'berber', sig: 'Couch Keeper #5\n88 PERCENT. Unbelievable.' },
  lemonpledge: { posts: 1490, joined: '2001-08-19', avatar: A('holly'), from: 'Columbus, OH', occ: 'I clean houses', interests: 'other peoples bookshelves', sig: 'COLUMBUS DEC 4!!! bring your own weirdness' },
  theremin_tim: { posts: 702, joined: '2001-09-01', avatar: A('tim'), from: 'Columbus, OH', occ: 'copy shop', interests: 'oooOOOooo', sig: 'Couch Keeper #7 (elect)' },
  Captain_Quark: { posts: 341, joined: '2003-01-30', sig: 'The manual is not bad.' },
  FragMaster_Pete: { posts: 448, joined: '2002-11-20', sig: '[OWL] owls with lasers // http://www.fragpete.net/' },
  n00b_slayer_x: { posts: 1111, joined: '2003-09-20', rank: 'Unbanned (for now)', title: 'PROBATION', sig: 'BANNED 4 TIMES... STILL HERE' },
  n00b_slayer_x2: { posts: 3, joined: '2004-11-09', rank: 'Banned', avatar: '', from: 'NOT KEVINS HOUSE' },
  TOTALLY_NOT_N00B: { posts: 1, joined: '2004-11-04', rank: 'Banned', avatar: '', from: 'DIFFERENT HOUSE' },
  lurker_no_more: { posts: 214, joined: '2003-08-22', title: 'Phil from Leeds', sig: "Sorry if this has been asked before." },
  SnackMachineSteve: { posts: 866, joined: '2003-05-15', avatar: A('snack'), from: 'Louisville, KY', occ: '84 machines, 3 counties', interests: 'D4', sig: "Don't rock the machine. Call the number. I'll give you your sixty cents." },
  aunt_viv: { posts: 1204, joined: '2003-03-02', avatar: A('viv'), from: 'Savannah, GA', occ: 'retired, thank God', interests: 'jars', sig: "I'll have a lit goose if I want a lit goose." },
  BobHenderson: { posts: 733, joined: '2002-06-04', sig: 'Go Pack Go! Visit The Hendersons Online!' },
  bandwidth_bill: { posts: 950, joined: '2002-02-27', sig: 'Is it plugged in' },
  AngelCrystal77: { posts: 612, joined: '2003-02-14', sig: '~*~ Everyone you meet is carrying something ~*~' },
  polite_dracula: { posts: 1031, joined: '2002-10-31', avatar: A('drac'), from: 'Providence, RI', occ: 'funeral home assistant', interests: 'cufflinks', sig: 'Good evening.' },
  papercut: { posts: 1666, joined: '2002-12-28', avatar: A('paper'), from: 'Tempe, AZ', occ: 'undeclared', interests: 'leaving', sig: 'not back. just visiting' },
  deb_from_accounting: { posts: 1410, joined: '2002-05-06', avatar: A('deb'), from: 'Hartford, CT', occ: 'Accounting', interests: 'Brickout', sig: 'Per my last email.' },
  cubesquid_theo: { posts: 655, joined: '2002-05-07', sig: 'Harold loves you. New strip Mon/Wed/Fri(ish)' },
  dave_betweenjobs: { posts: 1203, joined: '2000-12-12', from: "my parents' basement, San Jose", sig: 'open to opportunities' },
  Sgt_Pancake: { posts: 771, joined: '2002-07-07', avatar: A('pan'), from: 'Spokane, WA', occ: 'line cook', interests: 'eggs, technically', sig: '61 cans' },
  jinxed_again: { posts: 540, joined: '2003-10-13', avatar: A('jinx'), from: 'Seattle, WA', occ: 'design temp', interests: 'bay leaves', sig: 'moth free since june. not you moth' },
  oboe_wan_kenobi: { posts: 389, joined: '2003-02-08', avatar: A('oboe'), from: 'Oberlin, OH', occ: 'reeds', interests: 'reeds', sig: 'A = 440. mostly' },
  elbow_macaroni: { posts: 1122, joined: '2002-03-18', avatar: A('elbow'), from: 'Milwaukee, WI', occ: 'on leave!!', interests: 'sleeping', sig: 'Josephine Lorraine, 11/10/04, 5:52 am' },
  beekeeper_al: { posts: 277, joined: '2003-04-20', avatar: A('al'), from: 'near Asheville, NC', occ: 'retired shop teacher', interests: 'bees', sig: "They don't know you're looking at them." },
  pterri: { posts: 318, joined: '2003-06-11', avatar: A('pterri'), from: 'Drumheller, AB', occ: 'fossil prep', interests: 'glue', sig: 'silent P' },
  wet_cement: { posts: 88, joined: '2004-09-20', avatar: A('cement'), from: 'Fresno, CA', occ: 'mixer', interests: 'rosa', sig: 'palm and h' },
  fishstickz: { posts: 143, joined: '2004-07-29', avatar: 'av_duck.gif', from: 'the library', interests: 'games and sleeping', sig: '61 seconds' },
  tomasz_w: { posts: 166, joined: '2002-01-15' },
  satellite_heart: { posts: 254, joined: '2003-09-30', sig: 'NOV 27 // MAPLETON VFW // ask me about rides' },
  hansolo_mp3: { posts: 301, joined: '2001-07-20', sig: 'B+P only. No burns of official releases. Write the SOURCE on the card.' },
  GrimnirOfDuluth: { posts: 222, joined: '2002-12-21', sig: 'THE SUN IS A LIE TOLD BY THE SOUTH' },
  xX_RavenTears_Xx: { posts: 404, joined: '2003-10-31', sig: '...' },
  snarkivore: { posts: 515, joined: '2002-04-01', sig: 'Two stars.' },
  projectionist_vince: { posts: 497, joined: '2002-04-01', sig: 'FIVE STARS!' },
  xo_stargrrl: { posts: 137, joined: '2004-02-02', sig: '~ ohio by night ~' },
  joshh_182: { posts: 19, joined: '2004-09-12' },
  bitmonk: { posts: 190, joined: '2003-01-02', sig: 'there is something behind the blue brick' },
  TechnoViking_Lars: { posts: 176, joined: '2003-03-16', sig: 'Trust in the rice' },
  molly_abroad: { posts: 96, joined: '2003-07-01', sig: 'currently lost' },
  webmaster_ray: { posts: 208, joined: '2002-10-02', sig: 'Regards, Ray' },
  K8WLT: { posts: 4, joined: '2004-11-01' },
  OrvilleTSpackman: { posts: 61, joined: '2003-07-20', sig: 'WHAT RINGS' },
  BasementDry_Gene: { posts: 47, joined: '2004-11-04', avatar: A('gene'), from: 'Akron, OH', occ: 'DryRight Basement Systems', interests: 'slopes', sig: 'Free estimates in Summit and Portage counties.' },
  REFINANCE_NOW_77: { posts: 1, joined: '2004-11-03', rank: 'Banned', avatar: '', from: '' },
  lorraine_b: { posts: 14, joined: '2004-11-16', avatar: A('lorr'), from: 'Glen Burnie, MD', occ: 'retired (bookmobile)', interests: 'crochet', title: 'it was for company' },
};

const LINES = ['come downstairs', 'wipe your feet', 'the lamp is on again', 'watch your head on the pipe', 'there is a couch. it is not here', 'keep it in a tub', 'since 1999, minus the part that drowned', 'not about basements (except when it is)', "don't rock the machine", 'somebody is always up'];

export default makeForum({
  id: 'basement', name: 'The Basement', skin: 'php', width: '96%',
  get headerText() { return `<font size=2 color="#8a5a2a"><i>${pick(LINES)}</i></font>`; },
  header: '<a href="index.php"><img src="header.gif" width=430 height=132 border=0 alt="The Basement - come downstairs"></a>',
  css: `body{background:#4a2c12 url(paneling.gif);scrollbar-face-color:#b06a28;scrollbar-arrow-color:#ffe9b0;scrollbar-track-color:#e9cf9c;scrollbar-highlight-color:#e0a050;scrollbar-shadow-color:#5a3010}
.bl{border:0;border-top:10px solid #c8601c;border-bottom:10px solid #c8601c;background:#f8eed8}.bl>tbody>tr>td{border-left:1px solid #6a3c14;border-right:1px solid #6a3c14}
.tb{border:2px solid #7a3e12}.th{background:#7a3e12 url(carpet.gif)}.ct a{color:#6a2c00}.qb,.qc{background:#fffaf0}.mt{color:#7a3e12;font-family:Georgia,serif}a:visited{color:#7a4a20}.name b{color:#6a2c00}.bb{background:#fff4d8}input.b[type=submit],input.b[type=button]{background:#ffd976;border:1px solid #7a3e12}.b{border-color:#a9793f}`,
  colors: { bg: '#4a2c12', page: '#f8eed8', head: '#7a3e12', headtxt: '#ffe08a', a1: '#fbf3e0', a2: '#f3e4c4', line: '#7a3e12', link: '#8a3a00', hover: '#e06000', text: '#2b1a0a', ct: '#e6c88e', border: '#a9793f' },
  ranks: [[0, 'Bottom Step'], [25, 'On the Rug'], [100, 'Beanbag'], [500, 'Folding Chair'], [1200, 'Couch Cushion'], [3000, 'Part of the Furniture']],
  notice: '<table border=0 cellpadding=0 cellspacing=0 width="100%"><tr><td width=52><img src="lamp.gif" width=40 height=52 alt="lamp"></td><td class=gen style="font-size:11px;line-height:17px"><b>On the corkboard:</b><br>&middot; <a href="viewtopic.php?t=9641">Columbus meetup</a> is December 4. Marge has a bus ticket. <b>Marge has a bus ticket.</b><br>&middot; The couch has been <a href="viewtopic.php?t=9862">claimed</a>. Sort of. Read it from the top. Where it\'s been: <a href="couch.html">the map</a>.<br>&middot; Post counts are from before <a href="viewtopic.php?t=7005">the flood</a>. If yours says 2,000 and you can find six, that\'s why.<br>&middot; <a href="viewtopic.php?t=9630">No election talk.</a> Soup counts.</td></tr></table>',
  footer: `${b88('penguin', 'http://www.filebarn.com/file/fireferret', 'Get FireFerret')} ${b88('blip', 'http://www.blipmessenger.com/', 'Blip me')} ${b88('basement', '', 'The Basement')} ${b88('pigeon', 'http://www.pigeonsearch.com/', 'Pigeon')}<br><br>This board is paid for by Dee, out of Dee's money. IRC: <a href="irc://irc.nightowl.net/#lobby" class=cp>irc.nightowl.net #lobby</a><br>In memory of 190,000 posts, March 13, 2004.`,
  cats: [
    { name: 'Downstairs', forums: [
      { id: 1, name: 'The Couch', desc: 'Everything and nothing. Sit anywhere except the left cushion, it sinks.', mods: ['tollbooth_jen'], topics: 3120, posts: 88412 },
      { id: 2, name: 'The Chest Freezer', desc: "Food, leftovers, and what's that in the back. Marge's tips live here.", mods: ['tollbooth_jen'], topics: 611, posts: 9120 },
      { id: 3, name: 'The Bottom Step', desc: "New? Say hi. Mind the last stair, it's a different height from the others.", mods: ['dialtone_dee'], topics: 1980, posts: 14233 },
    ] },
    { name: 'The Entertainment Center', forums: [
      { id: 4, name: 'The Stereo', desc: "Music. Mix swaps, shows, 'what is this song, it goes duh duh duh.'", mods: ['tollbooth_jen'], topics: 1204, posts: 17755 },
      { id: 5, name: 'The Big Heavy TV', desc: 'Movies and television. It took four people to get it down here and it is never leaving.', mods: ['mothra_mom'], topics: 988, posts: 12340 },
      { id: 6, name: 'The Ping Pong Table', desc: "Games of every kind. Nobody has played ping pong on it since '01.", mods: ['ferret_bueller'], topics: 1102, posts: 19006 },
    ] },
    { name: 'The Workbench', forums: [
      { id: 7, name: 'The Extension Cord', desc: 'Computers and internet. Ask before you format.', mods: ['ferret_bueller'], topics: 1433, posts: 15871 },
      { id: 8, name: 'Projects & Hobbies', desc: 'Bees, bones, gloves, quilts, strange noises in the house.', mods: ['ferret_bueller'], topics: 540, posts: 7024 },
      { id: 9, name: 'The Bulletin Board', desc: 'Writing, photos, drawings. Be kind, they made it themselves.', mods: ['mothra_mom'], topics: 702, posts: 8430 },
    ] },
    { name: 'The Back Room', forums: [
      { id: 10, name: 'The Laundry Room', desc: "Relationships. Where people go to talk when they don't want to be heard upstairs.", mods: ['mothra_mom'], topics: 866, posts: 12119 },
      { id: 11, name: 'The Salt Mine', desc: 'Work and school.', mods: ['mothra_mom'], topics: 645, posts: 8902 },
    ] },
    { name: 'Behind the Furnace', forums: [
      { id: 12, name: 'The Fuse Box', desc: 'Rules, announcements, complaints about the font.', mods: ['dialtone_dee'], topics: 301, posts: 4811 },
      { id: 13, name: 'The Crawlspace', desc: 'Locked threads and legends. Most of these were typed back in by hand. Look, don\'t touch.', mods: ['dialtone_dee'], topics: 0, posts: 0 },
    ] },
  ],
  users,
  regulars: ['marge_in_tulsa', 'tollbooth_jen', 'teh_brian', 'gherkin', 'dialtone_dee', 'moth_', 'modemgirl', 'quietkate', 'ContraryMary', 'not_that_kevin', 'princess_tetanus', 'hotel_soap', 'kernel_sanders', 'aunt_viv', 'lemonpledge', 'glove_gary', 'n00b_slayer_x', 'Sgt_Pancake', 'mothra_mom', 'NewGuy_Dan', 'midnight_toast', 'zamboni_ken', 'fishstickz', 'deb_from_accounting', 'cubesquid_theo', 'BobHenderson', 'wet_cement', 'lurker_no_more', 'jinxed_again', 'papercut', 'half_a_worm', 'lorraine_b'],
  topics: [T1, T2, T3, T4, T5, T6].flatMap(parse),
  bots: BOTS, pmReplies: PM_REPLIES,
  members: 4211, newest: 'lorraine_b', record: [131, 'Thu Aug 14, 2003 9:12 pm'], postTotal: 219402,
  welcome: { by: 'dialtone_dee', subject: 'hi, welcome downstairs', text: `Hi %n,

I'm Dee, I run this place. This is the message everybody gets, but I did write it myself.

You don't have to do anything. Some people introduce themselves in The Bottom Step and some people read for three years first (ask Phil). Both are fine.

The rules are here, there are seven: http://www.thebasementboards.com/viewtopic.php?t=7002
If you only read one thread, read this one: http://www.thebasementboards.com/viewtopic.php?t=41
If you can't sleep, read this one: http://www.thebasementboards.com/viewtopic.php?t=812

Marge will probably offer you a storage tip. Say thank you. She's usually right.

- Dee

PS. Don't fix the couch.` },
  rules: `<b>The short version:</b> Be decent. No stolen stuff. No phone numbers, addresses, last names or schools, <i>especially your own</i>. No election talk. One account each. Don't fix the couch.<br><br><b>The long version:</b> there isn't one. If you're under 13, come back when you're 13. Somebody already tried it and he told the school nurse what grade he was in.<br><br>By clicking the box you agree that Dee can see your IP address and that "he started it" has never worked.`,
  faq: `<b>What is this?</b><br>A message board. People talk here. It has been going since September 1999 and it is not about basements.<br><br>
<b>I actually have a question about a basement.</b><br>Ask BasementDry_Gene or mister_fahrenheit. They're good. Or look at <a href="viewtopic.php?t=7020">Marge's storage tips</a>.<br><br>
<b>Is there really a couch?</b><br>Yes. <a href="couch.html">Here's where it's been.</a><br><br>
<b>Who is Lorraine?</b><br>Until this Tuesday, a name on a library card. Now she's <a href="profile.php?mode=viewprofile&amp;u=lorraine_b">a member</a>. Start <a href="viewtopic.php?t=9862">here</a>.<br><br>
<b>Who is moth_?</b><br><a href="viewtopic.php?t=9796">There's a poll.</a><br><br>
<b>My post count says 3,000 but I can only find nine posts.</b><br><a href="viewtopic.php?t=7005">The flood.</a><br><br>
<b>How do I get a picture by my name?</b><br>Profile, then scroll down. Pick a duck.<br><br>
<b>How do I post a link or a picture?</b><br>[url]http://www.pigeonsearch.com/[/url] makes a link. [b]bold[/b] is bold. [img]address[/img] is a picture. [spoiler]Put endings in here[/spoiler] or Brian will shout.<br><br>
<b>Can I be a mod?</b><br>No.<br><br>
<b>What about tomorrow?</b><br>Hi, Kevin.`,
  extra: {
    '/couch.html': (req, T) => T('Where the couch has been', `<span class=mt style="font-size:18px">Where the couch has been</span><br><span class=sm>map by NewGuy_Dan, who would like you to know he did it freehand. Picture of the couch by princess_tetanus, from memory.</span><br><br>
<table class=tb width="100%" cellspacing=1 cellpadding=8 border=0><tr><th class=th>The Map</th></tr><tr><td class=a1 align=center><img src="couchmap.gif" width=620 height=330 alt="Map of Ohio, Pennsylvania, Maryland and Indiana with a dotted line going west"></td></tr></table><br>
<table class=tb width="100%" cellspacing=1 cellpadding=8 border=0><tr><th class=th width=300>The Couch</th><th class=th>The Keepers</th></tr><tr valign=top><td class=a2 align=center><img src="couch.gif" width=280 height=170 alt="drawing of a plaid couch"><br><span class=sm>(not to scale. the arm really does have that on it)</span><br><br><div align=left><b>Found in the couch so far</b><br>$3.17, newest coin 1984<br>forks (2), not a set<br>bingo marker, purple<br>child's mitten, red, left (<a href="http://www.geoplots.com/MuseumMile/Annex/88/">No. 1,204</a>)<br>grocery list: "eggs, birdseed, Lorraine's pills, something for Sunday"<br>library card, Lorraine B., exp. 6/83<br>AA battery, still good</div></td>
<td class=a1><table border=0 cellpadding=4 cellspacing=0 class=pb width="100%">${[['1951-1996', 'Mrs. Dorothy Bielski', 'Dundalk, MD', 'We only found out on Tuesday. She had it from about 1974. It was for company.'], ['1997-2000', 'dialtone_dee', 'Baltimore, MD', 'Fifteen dollars. Third floor.'], ['2000-2001', 'NewGuy_Dan', 'Harrisburg, PA', 'Took the door off.'], ['2001-2002', 'princess_tetanus', 'Pittsburgh, PA', 'Only furniture in the apartment for nine months.'], ['2002-2003', 'eightball_eddie', 'Toledo, OH', 'The pool hall years. Estimated 2,000 sitters.'], ['2003-2004', 'captain_carpet', 'Fort Wayne, IN', 'Was not allowed to fix it. 88%.'], ['2004', 'tollbooth_jen', 'Fremont, OH', "Exact Change's cushion is the left one."], ['Dec. 4', 'theremin_tim', 'Columbus, OH', 'After Lorraine has sat on it.']].map(r => `<tr valign=top><td nowrap><b>${r[0]}</b></td><td nowrap>${/_/.test(r[1]) ? `<a href="profile.php?mode=viewprofile&amp;u=${r[1]}">${r[1]}</a>` : r[1]}<br><span class=sm>${r[2]}</span></td><td>${r[3]}</td></tr>`).join('')}</table></td></tr></table><br>
<span class=nav><a href="viewtopic.php?t=7001" class=nav>Official tracking thread</a> | <a href="viewtopic.php?t=41" class=nav>The original listing, 1999</a> | <a href="index.php" class=nav>Back upstairs to the index</a></span>`),
  },
});
