# Status (work in progress, paused)

Run `node server.mjs` and open http://localhost:2004. Design notes: `WORLD.md`, `SITE-API.md`, `APP-API.md`.

## Finished and seen running
Boot and setup, desktop, windows, Start menu, Explorer, Control Panel, dial-up, Internet Wanderer, Tunamp and all songs,
search index (`js/net/search.js`), and the sites Pigeon, CompuWave, FileBarn and WebRinger. Forum engine: php, vb and ib skins.

## Written, not yet checked in the running program
Sites Zowie! and Tunamp. File downloads, file search results, screen savers, desktop drag and rename, shutdown.
Everything in `js/sites/{personal,strange,music,blogs,forums,ent}`, `js/games`, `js/data/chat-*`, and
`js/apps/{notepad,viewer,paint,accessories,cmd,setup}.js`: all pass a syntax check, but work stopped partway and needs a review.

## Not written yet
- Programs (`js/apps/`): messenger, irc, mail, help, toys, gamewin, minefield, solitaire. Also `js/net/mailbox.js`.
  Opening one of these from the Start menu or desktop fails until it exists.
- Sites: blip casement bunker deskcandy geoplots hendersons marge mittens wedding ray tomasz pete lunar potato mp3shack
  blogmill bill molly dave window squid lanternfall continue quizgoblin gavelhut critter courier
- End-to-end tests, single-file build, README with credits, performance pass.

Next checks: `node tools/check.mjs` (dead links, missing images) and `node tools/shot.mjs <dir> <urls>` (screenshots).
