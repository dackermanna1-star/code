# Building a website for this internet

A site is one ES module in `js/sites/<pack>/<name>.js`, already listed in `js/net/manifest.js` (id, host, base path). It acts like a tiny 2004 web server: a request comes in, HTML goes out.

```js
import { counter, guestbook, comments, poll, db, esc, now, fmt, hash, pick, banner, b88, ringUrl, user, nl2br, smileys, safeHtml } from '../../net/server.js';

const gb = guestbook('lisa', [ {name:'webmaster_ray', from:'Moncton', url:'http://www.rayswebworkshop.com/', date:'October 3, 2004', msg:'Nice page! ...'}, ... ], { owner:'LiSa', replies:['hey %n thx 4 signing!!'] });

export default {
  assets: 'assets/sites/lisa',              // where this site's own images live
  pages: {
    '/': req => `<html><head><title>LiSa'S wOrLd</title>…</head><body background="lib/bg_hearts.gif" …>…</body></html>`,   // function or string
    '/guestbook.html': req => {
      if (req.method === 'POST') { const err = gb.add(req.form); return err ? `<html>…${err}` : { redirect: 'guestbook.html' }; }
      return `…${gb.entries().map(e => `<b>${e.name}</b> ${e.date}<br>${e.msg}${e.reply ? `<br><i>${e.owner}: ${e.reply}</i>` : ''}<hr>`).join('')}…${gb.form({ button: 'sign!' })}`;
    },
    '/files/demo.mp3': { download: { name:'demo.mp3', size:3200000, kind:'song', song:'static-cling' } },
  },
  route(req) { /* optional: dynamic paths. return undefined/null → 404 */ },
  crawl: () => ['/post/1.html', …],         // extra URLs for the search spider that `pages` keys don't cover (route()-only or ?query pages)
  mount(doc, env, res) { /* optional, for interactive bits; runs on every page of the site */ },
  notFound: req => `<html>…custom 404…`,
};
```

**req**: `{url, host, path (relative to the site's base), query:{}, form:{}, method:'GET'|'POST', crawler, referrer, base}`.
**Return** a string of HTML, or `{html, title?, status?, mount?(doc, env), noindex?}`, `{redirect:'other.html'}`, `{download:{…}}`, or null for 404.

## Writing the HTML
Pages render in **quirks mode** in a real iframe. Write honest 2004 HTML: `<table>` layouts, `<font>`, `<center>`, `bgcolor`, `background=`, `<marquee>`, `<blink>` (works), `cellpadding`, `<body text link vlink>`, pixel-sized fonts, fixed 600–780px widths. Fonts available: Arial, Arial Black, Comic Sans MS, Courier New, Georgia, Impact, Tahoma, Times New Roman, Trebuchet MS, Verdana, Webdings. No rounded cards, no flexbox-looking modern layouts, no big whitespace, no web fonts, no emoji, no unicode dingbats beyond what 2004 had. Colored IE scrollbars work: `body{scrollbar-face-color:#ff99cc;scrollbar-arrow-color:#fff;scrollbar-track-color:#ffe0f0}`. `a:visited` works. `<bgsound src="canon.mid" loop="infinite">` works (ids below). HTML comments are visible through *View Source*, people look: leave period-true ones.

Viewport is usually about 860×480 — design for 800×600 and 1024×768.

- **No `<script>`** (stripped). Interactivity goes in `mount(doc, env)`. `onclick=` attributes: don't.
- **Links**: normal `<a href>` — relative, root-relative, or `http://host/...`. `target=_blank` opens a new window. `mailto:x`, `blip:add?nick@blipmail.com` (adds a messenger contact), `irc://irc.nightowl.net/#lobby` work. `javascript:history.back()` and `javascript:window.close()` work. For a deliberately dead external link (link rot is authentic — use sparingly) add the attribute `data-dead`.
- **Forms** post to the site (`method=post action="page.html"`); handle `req.method === 'POST'`. GET forms arrive in `req.query`. Always `esc()` anything the visitor typed.
- **GeoPlots pages** live under a base path; use relative links inside (`pics.html`), never `/pics.html`.

### Images
`src`/`background`/`url()` resolve as: `lib/xxx.gif` → shared library; `lib/ph/name.jpg` → shared photos; `av/nick.gif` → avatars; `wall/name.jpg` → 1280×800 wallpapers; **anything else** → `assets/sites/<site>/<basename>`. An image whose name contains `broken` renders as the red-X box (give width/height/alt) — a few are authentic.

Make your own images with Python: see `tools/assets/lib.py` (photo(), digicam(), gif(), px(), text(), jpg()…); save your script as `tools/assets/site_<pack>.py` so they can be rebuilt. Keep JPEGs ≤ 400px wide and q≈45 (10–25 KB) and GIFs small. Every site should have at least a few images of its own (title graphic, nav buttons, something personal) — text set in Arial on a plain background makes sites look the same.

Shared GIFs (`lib/*.gif`): new hot cool updated free construction email at globe spinstar star sparkle heart→`em/heart` skull torch candle rose angel butterfly note cat welcome(300×64) · buttons btn_home btn_email btn_sign btn_view btn_next btn_back btn_links btn_photos btn_about · dividers div_rainbow div_hearts div_stars div_vine div_blood div_flames div_construct div_blue div_gold div_silver · bullets ball_red/blue/green/purple/pink/gold/silver/black · smileys em/smile grin wink sad tongue roll mad lol cool cry confused eek thumb heart · tiles bg_stars bg_stars_blue bg_stars_purple bg_twinkle bg_hearts bg_hearts_black bg_bigstars bg_bluestars bg_skulls bg_plaid_pink bg_plaid_green bg_plaid_red bg_brick bg_lines bg_grid bg_diag bg_diag_dark bg_scan bg_circuit bg_matrix(.gif) bg_clouds bg_clouds_pink bg_parchment bg_marble bg_marble_green bg_marble_red bg_wood bg_panel bg_denim bg_grass bg_water bg_metal bg_leopard (.jpg). Contact sheets: `/tmp/claude-0/s/509893831527/scratchpad/lib.png`, `b88av.png` and, for the 245 photos (`lib/ph/*.jpg`, mostly 400×300 or 320×240), `photos/library.jpg` — **look at them first**. More CC0 photos by picsum id: contact sheets `photos/sheet0.jpg` … `sheet6.jpg` (ids in yellow) via `photo(id,w,h)`. Don't use photos with a recognisable face as a character; hands, backs, silhouettes, places, things are fine. No smartphones, modern laptops or modern cars.

Don't lean on the same shared photo for everything: other sites use them too. Crop, tint, date-stamp (`digicam(img, stamp="7 14 '04")`), or fetch a different id.

### Helpers
- `counter(id, startNumber, 'led'|'odo'|'green'|'pink'|'bones'|'plain')` → HTML; goes up on each visit.
- `guestbook(id, seeds, {owner, replies, newestFirst, dateFmt})` → `.entries()` (fields name,email,url,from,date,msg(html),reply,owner,mine), `.add(form)`, `.form({action, fields:['name','email','url','from','msg'], labels, button, rows, cols})`, `.count`. `comments(id, seeds, opts)` is the same but oldest-first. Seeds' `msg` is trusted HTML. `replies` are owner answers that appear a minute or so after the visitor signs; `%n` = their name. Give each at least 4.
- `poll(id, question, [['Yes',31],['No',12]])` → `.form(action)`, `.vote(i)` (form field `poll`), `.voted()`, `.results()`.
- `db(ns)` → `.get(key, default)`, `.set`, `.update(key, fn, default)` persistent storage (JSON).
- `banner()` / `banner('critter')` random/specific 468×60 ad. `b88('geoplots', url)` 88×31 button: wanderer 800x600 1024 notepad pigeon blip tunamp geoplots getfree basement bunker papersat static homely night sparkle critter html nopopups linux y2k penguin(=FireFerret) quiz deskcandy filebarn mp3shack candle nosmoking bench blank.
- `ringUrl(ring, siteId, 'prev'|'next'|'rand'|'list')`; rings: homely, sparkle, night, signal, gamer. Draw the ring panel in your site's own style. Which site is in which ring: see manifest (only show rings your site is listed in).
- `now()`, `fmt(date, 'F j, Y g:i a')` (PHP date() codes). Use for "today" boxes only; content dates are literal strings ≤ Nov 19, 2004.

### mount(doc, env)
`env.every(ms, fn)`, `env.after(ms, fn)`, `env.frame((dt, t) => …)` — all auto-cleaned and paused when hidden; **never** use raw setInterval/requestAnimationFrame. `env.nav(url)`, `env.popup(url, {w,h})` (sparingly), `env.alert(text)`, `await env.prompt(text)`, `await env.confirm(text)`, `env.sound('coin')` (ding click coin hit bounce shoot hurt jump lose win tada boom recycle…), `env.tune(id)`, `env.status(text)`, `env.user.name`, `env.download({...})`, `env.onLeave(fn)`, `env.refresh()`.

### Downloads
`{download:{name, size (bytes), kind, …}}` with kind: `song` (song:id), `audio` (audio:'numbers-6959'), `image` (src:'assets/…full path'), `wallpaper` (src:'assets/wall/x.jpg'), `saver` (saver:id), `game` (game:id), `text` (text:'…'), `zip` (files:[{name, size, kind,…}]), `skin` (skin:id).
Songs: `static-cling kite-weather ohio-by-night payphone snow-day` (Paper Satellites) · `frostbitten-snowplow lutefisk-moon` (Mörkfjord) · `last-train-loop vending-machine-heart 3am-konbini` (dj_tanuki) · `mailbox-baseball` (Curb Appeal) · `waltz-for-eleanor` (Walt, accordion) · `robot-prom` (The Dial Tones, synthpop).
Page music (bgsound `.mid`): `canon furelise entertainer greensleeves amazinggrace moonlight odetojoy weddingmarch twinkle spooky sparkle polka lantern elevator drifting cityrain`.
Savers: `starfield pipes mystify fishtank flyingtoasters matrix fireworks bouncinglogo`. Games: `minefield` and the Bunker ones: `brickout snakepit lunarpost squidtype fishbowl bubbletown pitstop`.

## Rules
1. Everything visible must work. No button or link that does nothing. If a page is linked, it exists (or is deliberately `data-dead`).
2. Every site must look like a different person made it. Vary structure, not just colors.
3. Real volume: long pages, real archives, whole posts. Empty "coming soon" pages are fine only where that *is* the joke.
4. Cross-link generously to other sites in the manifest using their real URLs, and refer to shared people/events in WORLD.md. Link targets owned by others: link to the site root (or the paths given in your brief) so nothing breaks.
5. Test: `node tools/check.mjs <your site ids>` (dead links, missing images, exceptions; links to sites not yet written will show as `timeout` — ignore only those) and look at real renders with `node tools/shot.mjs <outdir> [--size=900x680] [--full] <urls…>`. Look at *every* distinct page layout you make, at normal size first; fix ugliness that isn't intentional. Amateurish is a style; broken is not.
6. Only touch your own files: `js/sites/<pack>/…`, `assets/sites/<your sites>/…`, `tools/assets/site_<pack>.py`. Don't edit the engine, manifest, or other packs; don't run git. If the engine has a bug that blocks you, say so in your report.
