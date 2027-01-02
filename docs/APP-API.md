# Writing a program for Casement XP

Programs are ES modules in `js/apps/`, lazily imported by `js/apps/registry.js` (names and export names are fixed there; don't edit the registry). `launch(name, opts)` calls your exported function with `opts`; it returns the window.

- **Windows**: `openWindow({title, icon, w, h, content, app, resizable, maximizable, minimizable, modal: parentWin, onClose (return false to veto), onClosed, onFocus, onBlur, onResize(w), onVisible(bool), cls, taskbar, center, x, y, minW, minH})` from `js/shell/wm.js`. Omit `h` for an auto-height, non-resizable window. Window object: `w.el, w.body, w.setTitle(), w.setIcon(), w.close(force), w.focus(), w.flash(), w.minimize(), w.show(), w.min, w.closed`. `drag(event, (dx,dy,p)=>…, end)` for pointer drags (handles display scaling), `pt(e)` mouse → desktop coordinates, `screen.w/h/scale`. The whole desktop may be CSS-scaled, so for canvases always convert: `const r=cv.getBoundingClientRect(); x=(e.clientX-r.left)*cv.width/r.width`.
- **Menus**: `menubar([['&File', () => items], …])`, `showMenu(items, x, y)` from `js/shell/menus.js`. item: `'-'` or `{text:'&Open...', key:'Ctrl+O', run, disabled, checked, radio, icon, bold, sub:[…]}`.
- **Dialogs** (`js/shell/dialogs.js`): `await msgbox({title,text,icon:'error|warning|info|question',buttons:['Yes','No'],def,parent})` → index or -1; `await prompt({title,text,value,parent})`; `await fileDialog({mode:'open'|'save',name,dir,filter:node=>bool,types,parent})` → `{path,name,dir,node}`; `button(text, fn)`.
- **DOM**: `h('div.cls#id', {props,on…}, ...kids)` from `js/core/dom.js` (also `esc, pick, rnd, clamp, shuffle, sleep, hash, asset(path)` – wrap every asset path used in JS with `asset()`).
- **Icons**: `icon(name, size)`, `iconUrl(name)`, `iconNames` in `js/core/icons.js`.
- **Storage**: `store.get(k, default) / set / update(k, fn, default)` (`js/core/store.js`); **files**: `fs` (`js/core/fs.js`): `/Desktop`, `/My Documents`…; `fs.write(path, {kind:'text', text, size})`, `fs.list`, `fs.get`, `fs.unique`, `fs.join`, `fs.toWin(path)`.
- **Sound**: `sound.play('click'…)`, `sound.typing(keydownEvent)` in text fields (`js/core/sound.js`; FX names in that file).
- **Events**: `bus.on(type, fn)` returns an unsubscribe function (call it in onClosed), `bus.emit` (`js/core/bus.js`).
- **Time**: `now()`, `fmt(date, 'g:i A')` (PHP codes) in `js/core/clock.js`. It is Nov 19, 2004 on first boot.
- **Tray**: `trayIcon(id, iconName, title, onClick, () => menuItems, dblclick?)`, `removeTray(id)`, `balloon({title,text,icon,at:trayId,run})` in `js/shell/taskbar.js`.
- **Net**: `net.online`, `net.mode`, `bus 'net'` (`js/net/connection.js`). Opening a web page: `launch('browser', {url})`.

CSS: existing classes in `css/desktop.css`: `.btn .inp .sunken .tbtn(.on) .tsep .statusbar>span(.grow) .tabs .tab(.on) .tabpane .pbar>i .menubar fieldset/legend`; theme variables `--face --hi --line --font`. Put your own rules in your own CSS file `css/<pack>.css` with prefixed class names (it is already linked from index.html).

Look: pixel-honest 2001–2004 desktop software (bevels, 11px Tahoma, grey-beige `--face`), not a modern reinterpretation. No rounded cards, no emoji, no flat design.

Rules: no dead buttons or menu items (if it's in the menu it works, or is truthfully disabled/has a funny but real dialog); stop all timers/rAF when closed or minimised (`onVisible`) and when `document.hidden`; canvas games ≤ 60 fps, no per-frame allocation storms; keyboard usable; runs smoothly on a fanless laptop. Module code must load nothing from the network.

Testing: `tools/lib.mjs` has `serve()` and `chromium()`. Open `/?skip=Sam&test=1&net=instant` to land straight on the desktop (no boot); then `window.__os.launch('paint')`, `window.__os.wm.windows`, `.store`, `.fs`, `.bus`, `.net` are available. Wait for `window.__os`. Use viewport 1280×800, Playwright default timeout ≤ 5 s, and keep each script under a minute.
