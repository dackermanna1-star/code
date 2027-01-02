// What is on the hard drive when you first turn the machine on. Pete built it. Pete left notes.
import { fs } from '../core/fs.js';
const { D, F } = fs;
const at = s => new Date(s).getTime();
const T = (text, t = '2004-11-18T17:40', x = {}) => F('text', { text, size: text.length, t: at(t), ...x });
const L = (url, t = '2004-11-18T17:55') => F('link', { url, size: 212, t: at(t) });
const W = (src, size = 412000) => F('wallpaper', { src: 'assets/wall/' + src, size, t: at('2004-03-14T19:22') });
const P = (src, size, t) => F('image', { src: 'assets/lib/ph/' + src, size, t: at(t) });
const S = (song, size, t = '2004-11-18T17:20') => F('song', { song, size, t: at(t) });

export const makeDisk = name => D({
  Desktop: D({
    'READ ME FIRST.txt': T(`hey ${name},

ok so this is your new (used) computer. i built most of it from
returns at CompuHut so dont tell anybody it has a 9800 in it. it was
a display model. it only crashes if you look at it.

stuff to know:

 1. THE INTERNET. double click Internet Wanderer. if you picked
    dial-up it has to call first. yes it makes the noise. no you
    cant be on the phone at the same time. tell your mom

 2. GO PLACES. hit the Random Page button on the links bar if you
    dont know where to start. or type stuff into pigeon. the good
    sites are in Favorites, i made folders. do NOT type random
    addresses from pop ups

 3. CHAT. i put Blip on here and added a couple people who wont
    mind. zIRC is for when you cant sleep

 4. MUSIC. Tunamp is on the desktop, theres 2 songs in My Music
    to get you started. both legal (lol) (no really they are)

 5. if its slow go to Control Panel > Display > Performance. if the
    pages load too slow for you: Control Panel > Network and pick
    cable or whatever. i wont judge. i will a little

 6. DO NOT install anything called SearchPal

have fun. sign some guestbooks, people get really happy when you
sign their guestbook

- pete
  fragpete.net
  CompuHut #114 (PC repair) ask for me not Darryl
`),
    'Free games.url': L('http://www.boredombunker.com/'),
  }, { locked: 1 }),
  'My Documents': D({
    'My Pictures': D({
      'Sample Pictures': D({ 'Pasture.jpg': W('pasture.jpg', 611000), 'Autumn bench.jpg': W('autumn_bench.jpg'), 'Lighthouse.jpg': W('lighthouse.jpg'), 'Red dune.jpg': W('red_dune.jpg'), 'Jellyfish.jpg': W('jellyfish.jpg') }),
    }),
    'My Music': D({ 'The Paper Satellites - Static Cling.mp3': S('static-cling', 3355443), 'dj_tanuki - Last Train Loop.mp3': S('last-train-loop', 4404019) }),
    Downloads: D({}),
    'computer parts.txt': T(`case ............ beige, free, one side missing (found it)
power supply .... 350W (says 350W)
motherboard ..... returned, "smelled weird", smells fine
cpu ............. Athlon XP 2500+ running at 3200+ speed shhh
ram ............. 512 MB (2 x 256, different brands, they get along)
video ........... 9800 Pro display model. DO NOT TELL DARRYL
hard drive ...... 80 GB
cd burner ....... 52x. 48x if you want the cd to work
sound ........... onboard. sorry
modem ........... 56k
total ........... $140 and i fix your cousins laptop
`, '2004-11-16T22:04'),
    'things to look up.txt': T(`- is the moon thing a joke or not
- recipe w/ the jello (marge??)
- what is a blog
- how to make text blink
- the guy with the gloves
- "the door" - ask kate?
`, '2004-11-18T23:51'),
  }, { locked: 1 }),
  'Recycle Bin': D({
    'resume_FINAL2.txt': F('text', { text: 'OBJECTIVE\nTo obtain a position at CompuHut that is not with Darryl.\n\nEXPERIENCE\nCompuHut, 2003-present. With Darryl.\n\nSKILLS\nComputers. Patience. Lifting 50 lbs.\n\nREFERENCES\nAvailable upon request (not Darryl)\n', size: 241, t: at('2004-09-02T01:13'), from: '/My Documents', orig: 'resume_FINAL2.txt' }),
    'New Text Document (4).txt': F('text', { text: 'test\n\ntest 2\n\nis this thing on\n', size: 31, t: at('2004-11-15T20:20'), from: '/Desktop', orig: 'New Text Document (4).txt' }),
  }, { locked: 1 }),
  'C:': D({
    CASEMENT: D({
      'readme.txt': T('Casement XP\n===========\n\nThis folder contains files that keep your computer working.\nThere is no need to look at them.\n\n(You are looking at them.)\n', '2001-08-23T12:00'),
      'win.log': F('log', { text: '11/19/2004 - started\n11/19/2004 - still going\n', size: 48, t: at('2004-11-18T18:01') }),
      'explorer.exe': F('app', { app: 'explorer', size: 1004032, t: at('2001-08-23T12:00') }), 'notepad.exe': F('app', { app: 'notepad', size: 66048, t: at('2001-08-23T12:00') }), 'taskmgr.exe': F('app', { app: 'taskmgr', size: 135680, t: at('2001-08-23T12:00') }),
      system32: D({ 'kernel32.dll': F('junk', { size: 926720, t: at('2001-08-23T12:00') }), 'shell32.dll': F('junk', { size: 8240640, t: at('2001-08-23T12:00') }), 'msvbvm60.dll': F('junk', { size: 1386496, t: at('2001-08-23T12:00') }), 'pete_was_here.dll': T('hi\n', '2004-11-16T23:58'), 'calc.exe': F('app', { app: 'calc', size: 114688, t: at('2001-08-23T12:00') }), 'cmd.exe': F('app', { app: 'cmd', size: 375808, t: at('2001-08-23T12:00') }) }),
      Media: D(Object.fromEntries(['startup', 'shutdown', 'error', 'exclaim', 'balloon', 'recycle', 'tada', 'mail'].map(k => [`Casement ${k}.wav`, F('audio', { audio: 'fx:' + k, size: 64000 + k.length * 4111, t: at('2001-08-23T12:00') })]))),
      Wallpaper: D(Object.fromEntries([['Pasture', 'pasture'], ['Aurora', 'aurora'], ['Fjord', 'fjord'], ['Milky way', 'milkyway'], ['Leaves', 'leaves'], ['Matterhorn', 'matterhorn'], ['City dusk', 'city_dusk'], ['Purple pier', 'purple_pier'], ['Bamboo', 'bamboo'], ['Wave', 'wave'], ['Foggy forest', 'foggy_forest']].map(([n, s]) => [n + '.jpg', W(s + '.jpg')]))),
    }, { t: at('2001-08-23T12:00') }),
    'Program Files': D({
      Tunamp: D({ 'tunamp.exe': F('app', { app: 'player', icon: 'player', size: 1044480, t: at('2004-11-18T17:10') }), 'dolphin.txt': T('No dolphins were harmed in the encoding of this music.\n', '2003-12-16T12:00') }),
      zIRC: D({ 'zirc.exe': F('app', { app: 'irc', icon: 'irc', size: 1208320, t: at('2004-11-18T17:12') }), 'versions.txt': T('6.16  - fixed the bug\n6.15  - added a bug\n6.14  - /slap now uses a larger trout\n', '2004-07-09T12:00') }),
      Blip: D({ 'blip.exe': F('app', { app: 'blip', icon: 'blip', size: 4412416, t: at('2004-11-18T17:14') }) }),
      'Online Services': D({ 'CompuWave - 1 MONTH FREE.url': L('http://www.compuwave.net/') }),
    }, { t: at('2001-08-23T12:00') }),
    'Documents and Settings': D({ 'All Users': D({}), 'Default User': D({}), 'Display Model': D({ 'welcome to compuhut.txt': T('WELCOME TO COMPUHUT!\nThis computer is a DISPLAY MODEL.\nPlease do not install games on it.\n\nDarryl, Floor Manager\n', '2003-10-04T09:02'), 'todo.txt': T('install games on it\n', '2003-10-04T21:16') }) }),
    'AUTOEXEC.BAT': T('', '2001-08-23T12:00'), 'boot.ini': T('[boot loader]\ntimeout=30\ndefault=multi(0)disk(0)rdisk(0)partition(1)\\CASEMENT\n[operating systems]\nmulti(0)disk(0)rdisk(0)partition(1)\\CASEMENT="Casement XP Home Edition" /fastdetect\n', '2001-08-23T12:00'),
  }),
  'D:': D({
    'README.TXT': T('CompuWave Online 9.0\n\nInsert this disc and get 1,175 hours FREE*\n\n* hours must be used within 50 days of signup. There are 1,200 hours in 50 days.\n  You may sleep for 25 of them.\n', '2004-06-01T12:00'),
    'SETUP.EXE': F('link', { url: 'http://www.compuwave.net/signup.html', icon: 'setup', size: 1204224, t: at('2004-06-01T12:00') }),
  }),
});
