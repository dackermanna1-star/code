# Building a chapter

Read `DESIGN.md` (what the game is), `BEATS.md` (what your chapter contains) and this. Then read, in the source, the head comment of every function you use: signatures are one line above each in `src/parts.js`, `src/bits.js`, `src/nature.js`, `src/city.js`, `src/threat.js`, `src/power.js`, `src/kit.js`, `src/game.js` (class Level).
`dev/garden.js` (forest) and `dev/yard.js` (city things) are small working scenes with good light.
The ten chapters of the previous game are gone and must not come back, but their *craft* is worth a look: `git show 6bd770d:src/levels/c02_street.js`, `...:c04_count.js`, `...:c05_tunnel.js` (light, layering, how machines are wired).

## Files

- `src/levels/cNN.js`: one chapter, one exported function `(g, ox, oy)`. Everything the chapter needs that is not generic lives here. Split long dressing into `src/levels/cNN_dress.js`.
- `dev/routes/cNN.mjs`: how the test player walks it. `export default [[checkpointX, function* (b) {...}], ...]`, one part per checkpoint, in order; a part starts with her standing at that checkpoint and ends at the next. Optional `export const safe = [[x, y, seconds, input, 'what'], ...]`: hiding places where she must not be found.
- Do not edit shared files (`src/*.js`, `dev/*.mjs`, `src/levels/index.js`). If the engine is in your way, work round it in your chapter and report exactly what you would change (file, line, old text, new text). If a real engine bug makes the chapter impossible, fix it in place as small as you can and say so in your report.

## The slot

A chapter starts at its own (0, 0) and ends at (width, rise); `src/levels/index.js` holds both. All coordinates are local; `L` adds the offset. **Call `enter(L)` first and `leave(L)` for the end**: they build the 8 m of passage on either side of each join (floor, roof, walls and collision, x 0..8 and w-8..w). Nothing of yours may be seen or stand outside 0..w except scenery far back in z; from inside the passages nothing of the open chapter may look wrong. She walks in at x 0 and out at x w without stopping: no door that closes behind, unless you handle a respawn at the next chapter.
First checkpoint at x 1.2, y .02.

## The world

She moves in the plane z = 0, x to the right, y up, metres. The camera stands at +z and looks toward -z. She is 1.36 tall, .31 wide. She clears about 1.0 m gaps walking and 3.0 m running jumps (test with the bot), climbs onto anything up to 1.9 m above her feet, hangs from edges up to about 2.4 m. Falls above about 5.5 m kill. Crouch gap 1.12, crawl gap .80.
- **Ground**: `L.line([[x,y],...], {surf})` one-sided floor line (slopes up to about 40 degrees, steps up to .22), `L.solid(x0,x1,y0,y1,{surf, climb:false})` a block, `L.slab(...)` block with art. `surf` decides the sound of her feet: conc tile wood metal grate gravel dirt leaves grass mud soft glass brick rock. **`climb: false` on anything she must not climb** (ceilings, walls that end the way).
- Walls that bound the way need a solid high enough; nothing may let her fall out of the world. Every hole has a floor that kills or a way out.
- **Things**: `L.body(x,y,w,h,{mass, grab:1, mesh:k=>..., surf, hit, sp})` loose (grab: she can push and pull it with E), `type:'kinematic'` for moving platforms you drive by velocity in an `L.ent({update(h,g), reset()})`; `mover()` in parts.js for lifts and gates. `L.dyn(mesh,[x,y,z])` moving scenery without collision (`d.set(pos, quat, scale)` in WORLD coordinates: add L.ox, L.oy). `L.rope`, `L.ladder(x,y0,y1,side)`, `L.water(x0,x1,y,yb,...)`, `L.use(x,y,fn,{hand:[x,y,z], hold, dur, once})`, `leverArt`.
- **State must survive death**: everything you change needs a `reset()` in an `L.ent` (runs for things built after the checkpoint she wakes at) or a trigger that re-arms. Order matters: call `L.check()` before building what comes after it.
- **Randomness**: positions of anything solid, of lights, people and checkpoints may only use `L.R` (or plain numbers). `k.R` is for decoration only. `dev/same.mjs` checks this. The world is built twice: once without geometry (all `k.` calls do nothing), once only for the picture in a worker. So never read anything back from `k`, never keep state in module variables, never touch `document`.
- **Zones**: `L.zone('hide', x0, x1, {y0, y1})` crouching she cannot be seen there, except from 1.3 m (`deep:1`: never, for tables, pipes); `'squeeze'` she goes sideways; `'mood'` `{n:'Walk_Feel'|'Walk_Tired'|'Walk_Limp'|'Walk_Slow'..., k: 0..1}` how she carries herself (looks only; `g.player.maxWalk = 1.4` in an `L.ent` update, set back to 0 outside, slows her); `'space'` `{n: 'bath'}` how it sounds (see below).
- **Scenes**: `g.cine = { t: 0, fn(t, h, g, I) { return input to give her, or false when over }, then(g) {} }` (start the next scene in `then`, never inside `fn`); `g.camF = cam => {cam.eye, cam.at, cam.fov (radians), cam.dof}` takes the camera (set to null to give back; blends by itself), `g.camO = {d, h, yaw...}` bends it; `g.fadeTo(1, rate, delay)`; `L.look(x0,x1,[x,y,z])` she looks at something. Player pose scene: `P.set('scene'); P.scene = (hero, P, dt) => hero.r.sample('GetUpBack', t, hero.p)`, `P.sceneYaw`, `P.sceneHips = 'free'`. Clips: Idle Walk Walk_Slow Walk_Tired Walk_Limp Walk_Feel Jog_Fwd Sprint Crouch_Idle Crouch_Fwd Crawl Side GetUp GetUpBack SitSad Sitting_Idle Sitting_Exit LookRound Wait_A Wait_B Wait_C Fixing_Kneeling Interact PickUp_Table Death01 Shamble Shamble_Run Walk_Drunk Walk_Phone Walk_Old. Controls stay on whenever possible: slow her or frame her rather than freezing her.

## People, dogs, others (`src/threat.js`, tried in `dev/threats.js`)

`hunter(L,{x,y,face,torch,beat:[x0,x1],reach:[x0,x1],r,run,think,asleep,hide,climb,drop,tint,post,onShout})`, `hound(L,{x,face,rest,chain:{x,y,len},heel:hunterObj,reach,run})`, `stalker(L,{x,face,min,...})`. They return the state object: `s.wake()` sends them after her, `s.on=false` blinds them. `L.npc({x,y,z,yaw,clip,tint})` for people who only stand or walk, `L.thing({...})` the tall ones. At most 62 skinned figures exist on screen, keep under 25; beyond that use `person()`/`crowd()` from city.js (static, still convincing from 3 m in poor light). While `g.hunt(x)` is called each frame she runs by herself, frightened, away from x. `L.watcher(spot, t=>[x,y,z], {...})` a searchlight that finds her; `L.cover(...)` what hides her from it.
Fair: anything that can catch her must be seen or heard two seconds before it can. A checkpoint is never in reach of a threat (or say `{chase:1}` and make it a run).

## The power (15 to 18 only; `src/power.js`, tried in `dev/lifting.js`)

`L.power(x, level, x1)`. A body with `tk: 1` or `tk: {box:[x0,x1,y0,y1], a: angle, stay, r, v, kick, move(g,e,x,y), on, throw, nothrow, y0}` can be lifted. Kinematic bodies too (walls, carriages: `type:'kinematic'`, `tk:{box}`); she can stand on what stays in the air. Level 5 is flight. In the test player: input `{grab:1, grabP:1}` first frame, then hold `grab` and steer with x, y.

## Light and look: this is what makes or breaks it

Aim: a still from the best scene of INSIDE, in the light described in DESIGN.md. Never a lit box with objects on it.
- **One idea of light per place.** A key (`L.spot` with `shadow:1, vol:.01-.06`) with a visible source, one quiet fill from the opposite side (`L.bounce`, `L.panel`), and darkness. At most three shadow-casting spots matter at a time (`pri` decides). Give each light a reason to be there. Typical strength: street lamp spot I 200-600 at 6 m, bulb point I 2-6, moon panel I 20-60 big radius. Look at every value in a picture; do not guess.
- **Depth in at least four layers**: something black and out of focus in front (z 2.5..5, sparse, never over her for longer than a moment), the way itself, a middle distance (z -3..-15) with its own small light, a far silhouette against lighter haze (z -30..-90). Haze: `L.env(x,{fogA (low), fogB (high), fogP:[start, density, height falloff, y0], ambLo, ambHi, exposure, haze, rain, wet, wind, storm, sky, skyH, skyZ, cloud, sunD, sunR, sunC, stars, space, quiet, ...})`, keys blend along x. The figure must read against what is behind her: lighter haze or a lit wall behind a dark her, or a rim of light on her.
- She is small: camera `L.cam(x,{d, h, ty, yaw, fov, lead, roll, dof})`, d 8..10 for ordinary walking, up to 40 for wide pictures, 4..6 for close ones, blended along x or `L.camZone`. `yaw` is in RADIANS (0 looks straight at the scene, .1 is 6 degrees; keep it within -.35....35): a slow change of 5 to 15 degrees along a chapter keeps it alive. The camera must never be inside a wall or look past the end of the built world.
- **Interiors are cut sections**: `room()` in parts.js, black mass (`mask`) where the building is cut. No floating floors, no visible backs of things, no gaps to the sky.
- Materials: vary colour, add `leak`, `stain`, `shade`, `graf`, `litter`, `rubble`, wetness (`k.wet`, puddles by `env.wet`). Break every straight line longer than 6 m with something. Nothing repeats within one picture: use seeds, rotate, scale, leave out.
- **Everything tells something.** Before placing an object, know who left it there. No writing that explains, no legible sentences.
- Pools of light on far ground without a lamp: a dark surface whose glow falls off from corner to corner, `soft4` in `c18_dress.js`. A lamp material is painted in its own colour: a big pale one looks like paper, give it a dark colour and more strength.
- `L.panel` lights everything in reach evenly and shows seams on large rolling ground; use haze and ambient there.
- No emissive decoration, no neon, no saturated colour except her hair, her jacket and a very few lamps.
- Nothing gory, nothing sexual, no harm to children shown. Fear comes from stillness, order, sound and light.
- Triangles: under 1.6 million a chapter (`dev/same.mjs` prints it), aim for 0.5 to 1.2. Lights within one view: about 14 (`lights` in the picture's numbers), 3 with shadows.

## Sound

`L.sound(name, x, y, z, {v, r})` loops that belong to a thing; `g.snd(name, {x, y, z, v, r})` once. Rooms through `L.zone('space', x0, x1, {n})`: street alley room stairs bath warehouse station cistern forest field hole wagon under. `L.env(x,{quiet: 0..1})` takes the air away before something happens.
Loops: phone march wind gust windcity howl leaves hush rain rainin rainroof storm stream river torrent fall lap under drips traffic industry room hall crowd murmur trainroll trainclack rumble vent machine gen neon tube buzz flicker helicopter trolley cart rail lift crank lorry fire furnace steam crickets pant beastbreath signwind birds tv. Once: door creak creakdoor gate slam latch lever crack crash metalhit platehit woodhit glass splash hiss boom thunder thud notice whistle trainwhistle radio shout huh cough plead bark growl whine twig crow owl coo pigeons flap shutter tannoy trainby carAlarm airraid siren brake couple rock stonegrind groan collapse plunge wave swim whoosh carcrush glassrain heartbeat keys torch tarp rope suitcase match chainrun gasp curtain knock knocks shuffle liftdoor. Unknown names are silent, not an error. Her steps, clothes, breath and heart come by themselves. Walls muffle what stands behind them (`occ: 0` on a sound switches that off); `L.zone('space', x0, x1, {n, tone: ['hall', .06, 1400] | 0, far: 'city' | 'forest' | 0})` sets what a room hums. The low note: `pad_low`, only where DESIGN.md allows it. Silence is the strongest sound there is.

## The score (`src/music.js`, `assets/mus`)

Recorded pieces, never made in code, and never a tune: **no piano, no melody, no beat**. Each is a passage of a dark recording slowed until no note is left, and so quiet that one misses it when it stops rather than notices it. `SCORE` holds one line a chapter, `[from this x on, cue or 0, how loud]`; `HUNT` names the cue for when something is after her there. A piece fades into another, a chase starts within a second and is followed by silence, and a piece that comes back goes on where it stopped. **Leave silences**: half the walk has no music, and that is why the other half works. `node dev/hear.cjs outdir ch,ch` prints when each cue begins and ends. New pieces: only under a licence that allows it, cut by `tools/build_music.py`, named in `CREDITS.md` and on the last screen of the game.

## Her body

`src/gait.js` walks and runs, `src/crawl.js` is for hands and knees, `src/holds.js` for everything where her weight is not on her feet (falls, hangs, climbs, rungs, the power). The rule in all of them: **what carries her stays where it was put until it is lifted**, and what does not carry her swings. After any change: `node dev/motion.mjs 0 17`, and nothing may snap.

## Tests

- `node dev/check.mjs NN` everything at once (about 5 s): three seeds, every checkpoint fresh and again, fairness, motion of her limbs, framing, dry against drawn. All must pass.
- `node dev/bot.mjs c c -v` (0-based) prints where the test player is. Its verbs: `b.go(x,{stop,crouch,sprint,T,tol})`, `b.hop(d)`, `b.jumpAt(x)`, `b.climb(y)`, `b.push(entity, x)`, `b.use({hold})`, `b.use0(until, T)`, `b.wait(s, input)`, `b.until(fn, input, T)`, `b.mark(name)`, `b.g.flags.*` (put your entities there), `b.x`, `b.y`, `b.P`.
- **Pictures**: `bash $S/shot.sh <worktree> out.png "q1" "q2" ...` with `W=800 H=450 C=2`, S = the scratchpad. `ch=<0-based>&rs=12.5` is the true game 12.5 s into the bot's walk, which is what counts. `ch=..&x=..&y=..&sim=.5` places her. `&ev=<url-encoded js>` runs code before the picture (`g.camF=...`). Always check `"err":0`. One call takes 20 to 60 s and at most two run at once on this machine: ask for four to six pictures a call.
- Look at the pictures with the Read tool, at full size, and be hard on them. For each: Would this be a still worth printing? What is the light? Where does the eye go? Is there anything floating, clipping, repeated, empty, flat, too bright, unreadable? Fix, and look again. Three rounds at least.

## Traps others fell into
- **A green check does not prove the puzzle.** The bot can walk past a dog that never moved. In the route, test what the threat or the machine *does*: `yield* b.until(() => dog.x < 95, {}, 6, 'dog follows the drum')` (it fails by itself when the time is up), and play it once wrongly (skip the drum) to see that she is caught.
- Two faces in the same plane flicker as soon as light reaches them. Put the black faces of a cut 1 to 2 cm in front of the ends of `ground`, `stairs` and slabs.
- A trigger that asks only `x > 155` still answers when she is in the next chapter: give every condition both ends.
- A lamp straight above a wet roof makes a hard white spot next to her: move it to the side, or make that roof less wet (`k.wet`).
- The ground of `L.field` stretches its texture on steep faces: give every step and bank its own rock or roots.
- `k.poly` needs uvs and shows one side only; `quad`, `face` and `mat(.., { two: 1 })` do not.
- A narrow beam with much `vol` looks like a sheet of paper: `inn` .1 to .3 (soft edge), `vol` under .02 for wide and under .035 for narrow lamps, and its start outside the picture or inside a lamp housing.
- Close pictures during the true play: `rs=..&ev=g.camF=c=>{...}` (`cam=` does nothing together with `rs=`; for a free test camera use `x=..&y=..&sim=..&cam=`).
- Everything that moves, shines, collides or thinks (`dyn`, lights, bodies, people) must be made before any `if (Kit.dry) return`, and in the same order in both builds. Only still geometry may come after it.
- `reset()` runs before she is put back: `P.x` is still where she died. Ask `g.checks[g.cp].x`. And only things made after a checkpoint are reset by it: put all `L.check` calls first if the things of a chapter hang together.
- The chapters on both sides are drawn too. Something huge near your end (a crane, a hill, a flying house) stands in their picture: hide it until she is with you, and close the view past your ends.
- Custom `n.hands` must call the one that was there before (clothes are hung on it).
- `grass`, `grassD`, `fern`, `needle` and `leaf*` are cards with holes, never the ground itself. Laid as ground they give black patches.
- Moonlight or a low lamp on wet ground (`k.wet` over .1) gives blinding white puddles. Keep earth and grass dry.
- `lamp()` adds white to what it emits, so strong warm colours turn pink. A negative `d.em` keeps the colour (lit tents, paper lanterns).
- `l.p` of a lamp is in world coordinates once it is made (`L.spot` takes local ones): add `L.ox`, `L.oy` when you move it. A big lamp of yours keeps shining into the next hall and costs a shadow map: turn it off by her x.
- `g.lay` (a flat list of x, z, how flat, ground height; at most 20 points) presses long grass flat along a line: see `low` in `c13_tall.js`.
- A `g.cine` function that sets nothing must still return `{ x: 0, y: 0 }` to hold her; returning nothing lets the player steer. An unknown material name throws.
- A thing that hunts her must know that she may already be in a later chapter (`g.checks[g.cp].ch > L.ch`), or it hunts her there.
- `tower()` puts a stair head and aerials on its roof: in the way if she walks there.
- Far scenery of the chapters on both sides is drawn as well. `L.env` keys go by x only: where she falls or climbs far, change the air by a small ent of your own.
- `L.zone('trip', x0, x1, y0, y1)` makes her stumble there once if she runs (a kerb, a root, a cable on the ground); she also stumbles by herself after a hard landing at speed where there is flat ground ahead.
- `check.mjs` now counts corners that are not numbers. Woods and other scenery that widen with depth must stay on their own side of the join (`keep: x => x > 5 ? 1 : 0`): the lamps of the neighbour chapter shine on them.
- What lies far from the camera and low is hidden by what stands in front: something that passes in the grass must pass on our side of her.
- A dark dog in front of a dark wall cannot be read. Light the wall behind the path of everything that threatens her.

## Done means

`check.mjs` passes; the bot needs at least 100 s; a dozen `rs=` pictures spread evenly over the whole chapter have been looked at in their final state and are good; every beat in BEATS.md is there; the code is dense but readable, in the style of the other files, with short comments that say why.
- `k.leak`, `k.decal` and other marks inside an `L.dyn` mesh come out as white boxes: marks belong to standing things only.
- `g.lay` presses everything above the line, leaves of trees too, which then hang across the picture as giant shapes: keep the line in the open.
- `L.glow` and `L.sheet` after `if (Kit.dry) return` are lost without a word.
- Any sudden noise from `g.snd(name, { x })` listed in `LOUD` (src/game.js) makes her start and look there by herself; give it a true place.
- `cam=ex,ey,ez,ax,ay,az,fov` takes the opening angle in radians. A `g.camF` set through `ev=` stays for all later pictures of the same page.
- The triangle count in a picture's numbers leaves out what `L.dyn` makes. `lamp()` with no light on it still shows about 15 % grey: use `blackM` for a hole.
- `g.solo` hides the neighbours' things, not their lamps. `g.soloL = L.ch` puts those out as well. A thing of a neighbour that starts hidden is seen until its first update: hide it when it is made.
- `quat.axis` takes `(x, y, z, angle)` or `([x, y, z], angle)`. A rotation that is not a number does not throw: the thing is simply not there. `bot.mjs` now fails on it.
- `reset()` is also called when somebody jumps in from the menu: a scene that was half over must be able to start again, and must not run for a checkpoint of another chapter.
- A body that comes into a narrow place at a run is faster than the animation there may be: hold the pace of the legs to what a person can do (`clamp`), not to the body's speed.
- `N.cliff` sets its own colour: a `k.mat('rock', { c })` before it does nothing. Pass `c` in its options, or let it stand.
- `pit: [y, rate]` in an environment lets daylight die below height `y` (ambient, fog and sky panels alike). Off by default. Used for the great view of the hole (14) and for the last look at it from the sky (18).
- A closed ring of triangles seen from inside needs the opposite winding from the ground beside it. If a wall "is not there", look at that first.

## The long tests (before a release)
- `node dev/motion.mjs 0 17 -v` every frame of her limbs through the whole game; `TR=75.9,76.2` prints the feet, frame by frame, of the last chapter named.
- `JIT=3 node dev/bot.mjs 0 17` a player with unsteady hands; `T0=500` the same with the world's clock moved on; `SEED=n` other dice.
- `node dev/leap.mjs` jumps from the middle of each chapter to others, as the menu allows. `TR=5,9` traces one that failed.
- `node dev/hard.cjs from to [out.png]` (1-based) draws every chapter with the arithmetic of a real graphics card and counts NaN pixels in each stage. **Run it after any change to `src/shaders.js`**: the software renderer the other tests use answers `pow(-1e-7, 4.)` with a small number, a real card answers NaN, and one such pixel in the bounced light blackens the whole world. `MODE=2` takes the guards away and must fail; `GPU=mesa` asks a second renderer. `TIER=high node dev/page.cjs outdir` does the same for the real page.
- `node dev/stray.mjs from to` (0-based) plays each chapter from its own start, as after a death there, and lists what other chapters do within her hearing. A trigger written `x > 146` also holds in every later chapter: give it an end (`x > 146 && x < 262`).
- `node dev/watch.cjs outdir [ch,ch]` films the game: a picture every `STEP=4` seconds, a sheet for each chapter, and a list of the black, the flat, and those she is not in. Look at the sheets: this is the only test that sees.
- `node dev/film.cjs shots.json outdir [names]` films the real game picture by picture at a fixed clock (`W H FPS`), and records each shot's sound in a second run of the same dice; it says so if the two runs part. A shot: `{ name, ch, at, len, cam: '(c, t, p) => ...' }`. Without `cam` it is the game's own camera; `own: 1` puts yours on top of what the chapter does. With one's own camera set `c.focus`, or she is out of focus. Fastest on four cores: four at once with `LP_NUM_THREADS=1 P=1 SND=0`, sound apart (`SND=1`).
- `python3 -I dev/cut.py edit.json shotdir music.mp3 out.mp4` puts filmed shots one after another with their own sound and a piece of music under them.
- `node dev/ship.mjs outdir` makes the copy that goes out; `ROOT=outdir node dev/page.cjs shots` plays the real page of it: menu, pause, jumps, the end, going on.

## The film (film3d/)

`python3 film3d/men.py rec` writes the soldiers of the chase and `python3 film3d/assemble.py pictures score.wav out.mp4` puts the cut together (missing shots stand in as grey).

The Blender film is made from the game's own world. `node film3d/grab.cjs shots.json outdir [names]` plays a chapter and writes down every mesh, body and lamp 60 times a second. `film3d/stage.py` rebuilds that in Blender (the `bpy` module, 5.2): surfaces, skin, strand hair, fog, lamps, a film camera. `node film3d/squad.mjs` makes running soldiers from the captured motion and `film3d/gear.py` dresses them. `V=squad W=1280 N=36 python film3d/look.py` renders one look.

`film3d/film.py` holds every shot (camera, lamps, speed): `python film.py look 07dog` for three quick pictures, `render 07dog` for the finished ones; pictures already there are kept. `hound.py` dresses the dogs. `edit.json` is the cut, a bare number being black. `python3 film3d/score.py recdir out.wav` lays the sound to that cut.
