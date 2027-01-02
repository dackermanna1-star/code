// The Lantern Keepers, unofficial Lanternfall Online community. Greg runs it from Green Bay between ambulance shifts.
// Threads: keepers-news (patches, general, classes), -play (quests, guilds, trades, tech), -tales (lore, in character, tavern). Extra pages: -pages.
import { makeForum } from '../../net/forum.js';
import { ringUrl } from '../../net/server.js';
import { NEWS } from './keepers-news.js';
import { PLAY } from './keepers-play.js';
import { TALES } from './keepers-tales.js';
import { USERS, BOTS, PMS } from './keepers-people.js';
import { EXTRA } from './keepers-pages.js';
const TP = (id, t) => `<a href="index.php?showtopic=${id}">${t}</a>`;
const header = `<table width="100%" cellpadding=0 cellspacing=0 border=0 background="kp_bg.jpg" style="border:1px solid #6a5024;margin-bottom:4px"><tr><td width=560><a href="index.php"><img src="kp_logo.jpg" width=560 height=120 border=0 alt="The Lantern Keepers"></a></td><td valign=bottom align=right style="padding:8px 12px"><font size=1 color="#b89858" face="Verdana">It has been dark for <b>211 years</b><br>Lantern Shot champion: <a href="index.php?showuser=Fennimore"><font color="#e8b850">Fennimore</font></a><br><i>"ma'am, is it your power or your monitor"</i></font></td></tr></table>
<table width="100%" cellpadding=5 cellspacing=0 border=0 class=kn><tr>${[['Boards', 'index.php'], ['Lantern Shots', 'shots.php'], ['Drop Tables', 'drops.php'], ['Oil Calculator', 'oil.php'], ['Gazetteer', 'gazetteer.php'], ['Official Site', 'http://www.lanternfall-online.com/'], ['Continue Screen', 'http://www.continuescreen.net/']].map(([t, u]) => `<td align=center nowrap><a href="${u}"${/^http/.test(u) ? ' target=_blank' : ''}>${t}</a></td>`).join('<td width=1 style="color:#6a5024">|</td>')}</tr></table>`;
const ring = `<br><table align=center border=0 cellpadding=4 cellspacing=0 style="border:1px solid #6a5024;background:#1a130c"><tr><td><img src="kp_coin.gif" width=32 height=32 alt=""></td><td align=center><font size=1 color="#c8a868">The Lantern Keepers is part of the <a href="${ringUrl('gamer', 'keepers', 'list')}"><b>Insert Coin Webring</b></a><br>[ <a href="${ringUrl('gamer', 'keepers', 'prev')}">Prev</a> | <a href="${ringUrl('gamer', 'keepers', 'rand')}">Random</a> | <a href="${ringUrl('gamer', 'keepers', 'next')}">Next</a> ]</font></td><td><img src="kp_coin.gif" width=32 height=32 alt=""></td></tr></table><br>Not affiliated with Hearthlight Studios. They know we're here.`;
const site = makeForum({
  id: 'keepers', name: 'The Lantern Keepers', tagline: 'Unofficial Lanternfall Online community', skin: 'ib', header, width: '98%',
  colors: { bg: '#0f0b08', page: '#17110b', head1: '#8a6424', head2: '#3c2810', headtxt: '#ffe6ac', a1: '#261d13', a2: '#2e2418', line: '#6a5024', link: '#e8b850', hover: '#fff0c0', text: '#dccba6', ct: '#3a2c1a', ctxt: '#d8b878', bar: '#35281a', hl: '#211810' },
  css: `.bl{border:0;margin-top:6px}.kn{background:#2a1e10;border:1px solid #6a5024;margin-bottom:4px;font:bold 11px Verdana}.kn a{text-decoration:none}.qc pre{color:#b8d890!important}.pb{font-size:12px}.bb{white-space:nowrap;background:#4a3618;color:#ffe0a0}a .bb{text-decoration:none}.pb img{max-width:400px}.b{background:#f4ead2;border:1px solid #8a6a30}.ft a{color:#ffd070}.pb table.q .qb{font-style:normal}body{scrollbar-face-color:#5a4420;scrollbar-arrow-color:#ffe0a0;scrollbar-track-color:#1c140c;scrollbar-highlight-color:#8a6a30;scrollbar-shadow-color:#2a1e10}`,
  notice: `<b>Servers:</b> patch 2.1 is live. <b>Moths:</b> ${TP(30, 'one thread')}, and ${TP(31, 'what happened at the fountain last night')}. <b>Black screen in the Long Dark?</b> ${TP(70, 'Press L')}. <b>Tallow Road:</b> ${TP(82, 'go and read number 61')}.`,
  cats: [
    { name: 'The Lamp Room', forums: [
      { id: 1, name: 'Board News', desc: 'From Greg.', mods: ['Tallowmere'], readonly: true, topics: 88, posts: 1204 },
      { id: 2, name: 'Lanternfall News & Patches', desc: 'What they changed and how we feel about it.', mods: ['Tallowmere'], topics: 902, posts: 31440 }] },
    { name: 'The Road', forums: [
      { id: 3, name: 'General Lanternfall', desc: 'Everything that is not somewhere else.', mods: ['Tallowmere'], topics: 8120, posts: 102338 },
      { id: 8, name: 'Quests & Spoilers', desc: 'Black bars, please. Put the quest in the title.', mods: ['HollowPoint_Hal'], topics: 3307, posts: 28911 },
      { id: 9, name: 'Guild Recruitment', desc: 'Emberwick, Saltglass, Tallow. One thread each.', mods: ['Tallowmere'], topics: 640, posts: 7120 },
      { id: 10, name: 'Trades & The Auction House', desc: 'Item, server, offer. Good is not a number.', mods: ['OLS_Olga'], topics: 5011, posts: 30218 },
      { id: 11, name: 'Tech Help', desc: 'Can you hear wind?', mods: ['HollowPoint_Hal'], topics: 2204, posts: 14870 }] },
    { name: 'By Trade', forums: [
      { id: 4, name: 'The Moth Jar', desc: 'Rogues. Currently a little upset.', mods: ['grubwick'], topics: 1950, posts: 24102 },
      { id: 5, name: 'The Trimming Room', desc: 'Wicks. Say please.', mods: ['grubwick'], topics: 1408, posts: 15209 },
      { id: 6, name: 'The Chimney', desc: 'Cinders. Nothing is happening in here.', mods: ['grubwick'], topics: 1622, posts: 17733 },
      { id: 7, name: 'The Door', desc: 'Wardens. Mind the step.', mods: ['grubwick'], topics: 1230, posts: 12001 }] },
    { name: 'The Chronicle', forums: [
      { id: 12, name: 'Lore', desc: 'Why it is dark, and what the sheep eat.', mods: ['LadyMordrenna'], topics: 1108, posts: 16440 },
      { id: 13, name: 'In Character', desc: 'Come down the stairs. There is room.', mods: ['LadyMordrenna'], topics: 733, posts: 21906 }] },
    { name: 'The Drowned Bell', forums: [{ id: 14, name: 'The Tavern', desc: 'Off topic. Weddings, babies, dinner.', mods: ['Tallowmere', 'grubwick'], topics: 2880, posts: 44190 }] },
  ],
  topics: [...NEWS, ...PLAY, ...TALES], users: USERS, bots: BOTS, pmReplies: PMS,
  regulars: ['grubwick', 'DoorHolder', 'OLS_Olga', 'Snuffbringer', 'LadyMordrenna', 'PaleWing', 'cinderblock', 'Mum_of_Moths', 'Fennimore', 'Tallowmere', 'Petit_Phare', 'Oilbaron_Trask', 'Brother_Oddment', 'Ember_Jane', 'HollowPoint_Hal', 'Xx_Duskrend_xX', 'char_siu', 'ashen_dave', 'FragMaster_Pete', 'quietkate', 'modemgirl', 'Ysolde_Tern', 'Hearthlight_Junie'],
  ranks: [[0, 'Unlit'], [50, 'Glimmer'], [250, 'Lantern-bearer'], [1000, 'Keeper'], [2500, 'Keeper of the Road'], [4000, 'Has Seen The Sun']],
  members: 14208, newest: 'mothy', postTotal: 369812, record: [412, 'Nov 16 2004, 09:40 PM'],
  welcome: { by: 'Tallowmere', subject: 'Welcome in from the dark', text: 'Hi %n,\n\nGreg here. I run this place. I send one of these to everybody because somebody should.\n\nIf you play: say which server in the [url=http://boards.lanternkeepers.net/index.php?showtopic=103]introductions thread[/url] and someone will come and find you with a lamp. If you don\'t play yet, the official site has a little trial thing that runs in the browser, http://www.lanternfall-online.com/trial and it\'s not bad.\n\nThe Moths are having a week. They don\'t bite.\n\nIf you write at all, even if you think you don\'t, have a read of the [url=http://boards.lanternkeepers.net/index.php?showtopic=91]ferry[/url]. Anyone can get on. LadyMordrenna is much nicer than she types.\n\nAnd if it\'s four in the morning and you\'ve got a baby, or you haven\'t, there\'s a thread in the tavern.\n\nMind the step,\nGreg' },
  rules: '<b>The rules.</b> Argue about the game, not each other. Spoilers in spoiler tags. No selling accounts, no selling oil for real money. In Character means in character. One Moth thread. Everybody was new, somebody gave you a flask once.',
  faq: `<b>What is this?</b><br>A message board for people who play Lanternfall Online, run by people who play Lanternfall Online. We are not Hearthlight.<br><br><b>The sun went out?</b><br>211 years ago. It was a Tuesday. You carry a lantern. Oil is light and also money.<br><br><b>How do I hide a spoiler?</b><br>[spoiler]like this[/spoiler]. To read one, drag your mouse across it.<br><br><b>Which server should I join?</b><br>Emberwick if you want people, Saltglass if you want manners, Tallow if you want to be the tenth.<br><br><b>Which class is the best?</b><br>Ask in any class forum. They'll all say somebody else's.<br><br><b>Can I have some oil?</b><br>Yes. Stand by the pump in Emberwick square and look lost. Don't shout.<br><br><b>Who is Wickerbill?</b><br>${TP(102, 'Read this')}, when you've got a minute to yourself.<br><br><b>How can I help pay for the boards?</b><br>$5 in an envelope to Greg Ostby, PO Box 1138, Green Bay. Or rolls of quarters. If you can't, don't.<br><br><b>Do I have to role-play?</b><br>No. You'll find you're doing it anyway.`,
  footer: ring, extra: EXTRA,
});
export default { ...site, crawl: () => [...site.crawl(), '/shots.php', '/drops.php', '/oil.php', '/gazetteer.php'] };
