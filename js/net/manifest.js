// Every site on this internet. Modules are only fetched when somebody visits (or searches).
// id, host, base path, category in the Zowie! directory, one-line description, rings, loader.
const S = (id, url, cat, name, desc, load, x = {}) => { const [host, ...b] = url.split('/'); return { id, host, base: b.length ? '/' + b.join('/') : '', cat, name, desc, load, ...x }; };
const GEO = 'www.geoplots.com/';

export const SITES = [
  // ── infrastructure ───────────────────────────────────────────────
  S('compuwave', 'www.compuwave.net', 'Computers & Internet > Internet Providers', 'CompuWave Online', 'Dial-up and DSL internet access. News, weather, member services.', () => import('../sites/core/compuwave.js')),
  S('pigeon', 'www.pigeonsearch.com', 'Computers & Internet > Searching the Web', 'Pigeon', 'Fast, clean search engine. It always comes home.', () => import('../sites/core/pigeon.js')),
  S('zowie', 'www.zowie.com', 'Computers & Internet > Portals', 'Zowie!', 'The original hand-picked directory of the web.', () => import('../sites/core/zowie.js')),
  S('webringer', 'www.webringer.org', 'Computers & Internet > Web Rings', 'WebRinger', 'Home of 31,000 web rings. Get in the ring!', () => import('../sites/core/webringer.js')),
  S('filebarn', 'www.filebarn.com', 'Computers & Internet > Software > Downloads', 'FileBarn', 'Freeware and shareware, rated in hay bales.', () => import('../sites/core/filebarn.js')),
  S('tunamp', 'www.tunamp.com', 'Computers & Internet > Software > Multimedia', 'Tunamp', 'The media player. 100% dolphin safe.', () => import('../sites/core/tunamp.js')),
  S('blip', 'www.blipmessenger.com', 'Computers & Internet > Software > Chat', 'Blip Messenger', 'Free instant messenger with over 40 emoticons.', () => import('../sites/core/blip.js')),
  S('casement', 'www.casement-software.com', 'Business & Economy > Companies > Computers', 'Casement Software', 'Makers of Casement XP, Internet Wanderer and Casement Office.', () => import('../sites/core/casement.js')),
  S('bunker', 'www.boredombunker.com', 'Entertainment > Games > Online Games', 'Boredom Bunker', 'Free online games and cartoons. Killing time since 2001.', () => import('../sites/core/bunker.js')),
  S('deskcandy', 'www.deskcandy.net', 'Computers & Internet > Desktop Customization', 'DeskCandy', 'Wallpapers, screensavers and other eye candy.', () => import('../sites/core/deskcandy.js')),
  S('geoplots', 'www.geoplots.com', 'Computers & Internet > Free Web Space', 'GeoPlots', 'Free 15 MB homepages in friendly neighborhoods.', () => import('../sites/core/geoplots.js')),

  // ── personal pages ───────────────────────────────────────────────
  S('lisa', GEO + 'SunsetStrip/Lounge/8813', 'Society & Culture > People > Teens', "LiSa'S wOrLd", "Lisa's page. Friends, pics, poems, quizzes, The Paper Satellites!!", () => import('../sites/personal/lisa.js'), { rings: ['sparkle'] }),
  S('kaylee', GEO + 'EnchantedForest/Glade/417', 'Arts > Pixel Art', 'Pixie Glade', 'Dollz, adoptables, blinkies and cursors by pixie_kay.', () => import('../sites/personal/kaylee.js'), { rings: ['sparkle'] }),
  S('crystal', GEO + 'Cloudland/Halo/7777', 'Society & Culture > Religion & Spirituality > Angels', 'Angel Crystal\'s Heavenly Haven', 'Angel poems, inspirational stories, candles and prayers.', () => import('../sites/personal/crystal.js'), { rings: ['homely', 'sparkle'] }),
  S('raven', GEO + 'MidnightRow/Crypt/6660', 'Society & Culture > Cultures & Groups > Goth', '.:: RavenTears ::.', 'Poetry from the dark. Not for preps.', () => import('../sites/personal/raven.js'), { rings: ['night'] }),
  S('zerocool', GEO + 'Arcadia/Alley/1337', 'Computers & Internet > Security & Hacking', '*** ZEROCOOL_JRS ELITE HQ ***', 'H4X0RZ ONLY. you have been warned', () => import('../sites/personal/zerocool.js')),
  S('hendersons', GEO + 'Heartland/Meadows/5150', 'Society & Culture > Families', 'The Hendersons Online!', 'Family news, photos and the annual Christmas letter.', () => import('../sites/personal/hendersons.js'), { rings: ['homely'] }),
  S('marge', GEO + 'Heartland/Garden/2207', 'Home & Garden > Cooking > Recipes', "Marge's Kitchen Table", 'Recipes, household hints and a little bit of everything.', () => import('../sites/personal/marge.js'), { rings: ['homely'] }),
  S('mittens', GEO + 'PetPark/Basket/901', 'Science & Nature > Animals > Cats > Memorials', 'In Loving Memory of Mittens', 'A very good cat. 1987-2003.', () => import('../sites/personal/mittens.js'), { rings: ['homely'] }),
  S('wedding', GEO + 'Chapel/Aisle/1024', 'Society & Culture > Weddings > Personal Pages', 'Kevin & Michelle - June 12, 2004', 'Our wedding page! Directions, registry, photos.', () => import('../sites/personal/wedding.js')),
  S('nightjar', GEO + 'Observatory/Dome/1138', 'Science & Nature > Meteorology > Personal Pages', "the nightjar's nest", 'weather, radio, insomnia.', () => import('../sites/strange/nightjar.js'), { rings: ['night'] }),
  S('gary', GEO + 'MuseumMile/Annex/88', 'Recreation > Collecting > Other', 'The Lost Glove Archive', 'A catalogue of single gloves found in public places, 1991 to present.', () => import('../sites/strange/gary.js'), { rings: ['homely'] }),
  S('ray', 'www.rayswebworkshop.com', 'Computers & Internet > World Wide Web > HTML', "Ray's Web Workshop", 'HTML lessons for regular folks, and hundreds of free GIFs.', () => import('../sites/strange/ray.js'), { rings: ['homely'] }),
  S('tomasz', 'www.tomaszwieczorek.com', 'Arts > Photography > Photographers', 'Tomasz Wieczorek | photographs', 'Portfolio of a Chicago photographer.', () => import('../sites/strange/tomasz.js'), { rings: ['night'] }),
  S('pete', 'www.fragpete.net', 'Entertainment > Games > Personal Pages', 'FragPete.net', "FragMaster_Pete's gaming HQ. Reviews, rig specs, clan [OWL].", () => import('../sites/strange/pete.js'), { rings: ['gamer'] }),
  S('kessler', 'www.cs.northfield-state.edu/~mkessler', 'Education > Faculty Pages', 'Mikhail Kessler', 'Associate Professor of Computer Science.', () => import('../sites/strange/kessler.js')),
  S('bench', 'www.dailybench.org', 'Arts > Photography > Projects', 'The Daily Bench', 'One bench. One photograph. Every day.', () => import('../sites/strange/bench.js'), { rings: ['night', 'homely'] }),
  S('door', 'www.thedoor.nu', 'Arts > Net Art', 'the door', '', () => import('../sites/strange/door.js'), { rings: ['night'] }),
  S('lunar', 'www.lunarhollow.org', 'Society & Culture > Conspiracies', 'THE MOON IS HOLLOW', 'PROOF.', () => import('../sites/strange/lunar.js')),
  S('potato', 'www.thedancingpotato.com', 'Entertainment > Humor > Useless Pages', 'The Dancing Potato', 'It is a potato. It dances.', () => import('../sites/strange/potato.js')),

  // ── music ────────────────────────────────────────────────────────
  S('satellites', 'www.papersatellites.com', 'Entertainment > Music > Artists > Indie Rock', 'The Paper Satellites', 'Official site. Tour dates, mp3s, photos.', () => import('../sites/music/satellites.js'), { rings: ['signal'] }),
  S('static', 'www.staticandsignal.net', 'Entertainment > Music > Artists > Fan Sites', 'Static & Signal', 'The #1 Paper Satellites fansite. Lyrics, bootlegs, tagboard.', () => import('../sites/music/static.js'), { rings: ['signal', 'sparkle'] }),
  S('morkfjord', 'www.morkfjord.com', 'Entertainment > Music > Artists > Metal', 'MÖRKFJORD', 'True Minnesotan Black Metal.', () => import('../sites/music/morkfjord.js'), { rings: ['signal'] }),
  S('tanuki', 'www.djtanuki.net', 'Entertainment > Music > Artists > Electronic', 'dj_tanuki', 'bleeps, loops, late trains.', () => import('../sites/music/tanuki.js'), { rings: ['signal', 'night'] }),
  S('tinrobot', 'www.tinrobotrecords.com', 'Business & Economy > Companies > Record Labels', 'Tin Robot Records', 'Small label from Dayton, Ohio.', () => import('../sites/music/tinrobot.js'), { rings: ['signal'] }),
  S('mp3shack', 'www.mp3shack.com', 'Entertainment > Music > Downloads', 'MP3 Shack', '100% legal free MP3s from unsigned bands.', () => import('../sites/music/mp3shack.js')),

  // ── blogs & journals ─────────────────────────────────────────────
  S('jotjournal', 'www.jotjournal.com', 'Computers & Internet > Weblogs & Journals', 'JotJournal', 'Free online journals. Friends, moods, communities.', () => import('../sites/blogs/jotjournal.js')),
  S('blogmill', 'www.blogmill.com', 'Computers & Internet > Weblogs & Journals', 'BlogMill', 'Push-button publishing for the people.', () => import('../sites/blogs/blogmill.js')),
  S('bill', 'turnitoff.blogmill.com', 'Computers & Internet > Weblogs & Journals > Humor', 'Have You Tried Turning It Off', 'Dispatches from a dial-up help desk.', () => import('../sites/blogs/bill.js')),
  S('molly', 'mollyabroad.blogmill.com', 'Travel > Weblogs', 'Molly Abroad', 'A year teaching English in Japan, mostly by accident.', () => import('../sites/blogs/molly.js')),
  S('dave', 'betweenjobs.blogmill.com', 'Computers & Internet > Weblogs & Journals', 'Between Jobs', "I used to have stock options. Now I have my parents' basement.", () => import('../sites/blogs/dave.js')),
  S('window', 'theotherwindow.blogmill.com', 'Computers & Internet > Weblogs & Journals', 'the other window', '', () => import('../sites/blogs/window.js')),
  S('squid', 'www.cubiclesquid.com', 'Entertainment > Comics > Web Comics', 'Cubicle Squid', 'A comic about a squid with a desk job. Updates Mon/Wed/Fri(ish).', () => import('../sites/blogs/squid.js')),

  // ── communities ──────────────────────────────────────────────────
  S('basement', 'www.thebasementboards.com', 'Computers & Internet > Chats & Forums', 'The Basement', 'Come downstairs. General discussion since 1999.', () => import('../sites/forums/basement.js')),
  S('hardreset', 'forums.hardreset.org', 'Computers & Internet > Hardware > Forums', 'HardReset Forums', 'Overclocking, troubleshooting, arguments.', () => import('../sites/forums/hardreset.js')),
  S('keepers', 'boards.lanternkeepers.net', 'Entertainment > Games > Role Playing > Lanternfall', 'The Lantern Keepers', 'Unofficial Lanternfall Online community.', () => import('../sites/forums/keepers.js'), { rings: ['gamer'] }),
  S('dxshack', 'www.dxshack.org', 'Recreation > Radio > Shortwave', "Walt's DX Shack", 'Shortwave listening, QSL cards and the message board. 73!', () => import('../sites/forums/dxshack.js'), { rings: ['homely', 'night'] }),

  // ── games, movies, commerce, oddments ────────────────────────────
  S('lanternfall', 'www.lanternfall-online.com', 'Entertainment > Games > Role Playing > Lanternfall', 'Lanternfall Online', 'Official site of the massively multiplayer RPG.', () => import('../sites/ent/lanternfall.js')),
  S('continue', 'www.continuescreen.net', 'Entertainment > Games > Reviews', 'Continue Screen', 'Game reviews by people who finish them.', () => import('../sites/ent/continue.js'), { rings: ['gamer'] }),
  S('stickyfloor', 'www.stickyfloor.net', 'Entertainment > Movies > Reviews', 'Sticky Floor', 'Movie reviews from the back row.', () => import('../sites/ent/stickyfloor.js')),
  S('quizgoblin', 'www.quizgoblin.com', 'Entertainment > Humor > Quizzes', 'QuizGoblin', 'What kind of toast are you? Take quizzes, get the code.', () => import('../sites/ent/quizgoblin.js')),
  S('gavelhut', 'www.gavelhut.com', 'Business & Economy > Shopping > Auctions', 'GavelHut', 'Online auctions. Somebody wants it.', () => import('../sites/ent/gavelhut.js')),
  S('critter', 'www.critterhollow.com', 'Entertainment > Games > Virtual Pets', 'Critter Hollow', 'Adopt, feed and raise your own virtual critter.', () => import('../sites/ent/critter.js')),
  S('courier', 'www.mapletoncourier.com', 'News & Media > Newspapers > Ohio', 'The Mapleton Courier', 'Serving Mapleton and Harlan County since 1911.', () => import('../sites/ent/courier.js')),
  S('umbrella', 'www.e-umbrella.com', 'Business & Economy > Companies > Apparel', 'e-Umbrella.com', 'The future of staying dry.', () => import('../sites/ent/umbrella.js')),
  S('synergex', 'www.synergexglobal.com', 'Business & Economy > Companies > Consulting', 'Synergex Global Solutions', 'Leveraging tomorrow, today.', () => import('../sites/ent/synergex.js')),
  S('winner', 'www.winner-winner.biz', '', 'WINNER!!!', '', () => import('../sites/ent/winner.js')),
];

export const RINGS = {
  homely: { name: 'The Ring of Homely Pages', by: 'Ray Dufresne', blurb: 'Real homepages by real people. No pop-ups, no corporations.' },
  sparkle: { name: '~*~SpArKLe RiNg~*~', by: 'pixie_kay', blurb: 'kute sites only!! must have a guestbook!!' },
  night: { name: 'Up Past Three', by: 'nightjar_', blurb: 'for people who are awake when they should not be.' },
  signal: { name: 'The Signal Ring', by: 'satellite_heart', blurb: 'Independent & unsigned music.' },
  gamer: { name: 'Insert Coin Webring', by: 'FragMaster_Pete', blurb: 'Gaming sites that dont suck.' },
};
export const ringMembers = r => SITES.filter(s => s.rings && s.rings.includes(r));
