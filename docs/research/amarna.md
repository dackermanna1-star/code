# Akhetaten (Tell el-Amarna) — build dossier

World id `amarna`. Letters in [ ] are evidence grades (A–D). Full citations and URLs: `src/worlds/amarna/content.ts` → `sources`; short keys used here:
M89 = Mallinson 1989 (Small Aten Temple) · CoA I / III = City of Akhenaten · B15 = Borchardt 1915 · L05/L20/L25 = Laboury · D I–VI = Davies, Rock Tombs ·
S89 = Samuel 1989 (bread) · WB89 = Weatherhead & Buckley (pigments) · H21 = Horizon 21 · W89 = Willcocks 1889. Birds: Stimpson & Kemp 2023, Antiquity 97, 104–119.
Plans, photographs and reconstructions in these publications were **measured only**. Ship nothing traced or copied from them.

## 1. Setting

- **c. 1340 BCE, mid-to-late reign of Akhenaten.** Fixed to Mallinson's temple phase IIa: brick First Pylon up, Great Altar **still standing**, 106 small altars,
  gateway wide open, no stone platform, no doors. The tomb of Tutu (D VI) shows pylon and altar together. The stone gate platform (phase III) is later:
  a ring bezel of Ankhkheperure dates it. The Smenkhkare ("Coronation") Hall west of the temple is also later and is **not** shown. [B]
- **Season: late October** (sun declination −12°). Flood falling, riverside basins draining, mud plots just surfacing, date harvest, autumn bird passage.
  W89 (19th-c. basin system): filling from ~12 Aug, discharge in October, first basins dry ~5 Oct in the south, last ~30 Nov in the north; sowing follows at once. [B]
- **Default 15:15 local solar time.** West-south-west sun rakes the temple front and throws shafts through west clerestory windows. Optional preset 06:45: sun just clear of the wadi notch.
- 27.645° N, 30.896° E, ~50 m above sea level. Sun (own calculation, δ −12°):

| solar time | 06:30 | 08:00 | 10:00 | 12:00 | 15:15 | 16:00 | 17:00 | 17:35 |
|---|---|---|---|---|---|---|---|---|
| altitude | ~1 (clears skyline) | 19.7 | 40.8 | **50.4** | **28.3** | 19.7 | 7.3 | set |
| azimuth | ~104 | 116 | 140 | 180 | **237** | 244 | 252 | ~256 |

  Year range at noon: 86° (June) to 38.5° (December). Time slider 06:30–17:15.
- Climate: desert, rain close to nil. Late October day ~30 °C, night ~16 °C, light to moderate **north wind**, clear sky. [B]

## 2. Site plan

Frame: x east, z south, y up, metres, y = 0 at the arrival point. **Origin = open ground on the Royal Road, in front of the temple's south-west corner.**
Visitor arrives facing bearing ~60° (temple gate 57 m away at 52°; the temple's south street opens to the right at ~115°, with Thutmose's gate 91 m off at 122°). Core ≈ 190 × 230 m.

Two rotated local frames hold all measurements. Build each as one group.

| frame | origin (world x, z) | first axis | second axis | three.js `rotation.y` |
|---|---|---|---|---|
| **Temple (U, V)** | G = (45, −35), west face of the pylon on the axis (U = 0) | U east along the axis, bearing 103.4°, = (0.9728, 0.2317) | V south = (−0.2317, 0.9728) | −0.2339 |
| **Estate (a, b)** | E0 = (67, 45), NW corner of Thutmose's wall | a along north wall, bearing 109°, = (0.9455, 0.3256) | b south = (−0.3256, 0.9455) | −0.3316 |

### 2.1 What is real and what was moved
- The temple (27.6453 N) keeps its published plan (191 × 111 m; 191 × 107 on imagery) and true bearing. [A]
- **Thutmose's compound P47.1–3** (27.6364 N, 30.8964 E) keeps its plan and bearing. In reality it lies **~990 m due south** of the temple. That kilometre of city is cut.
- **The join:** the temple's south street (tree-lined, really ~24.6 m wide) is merged with the east–west street Thutmose's gate opens on (~6.5 m). Built width ~18–20 m.
  What really stood across the temple street was P43.1, magazines and bakery (~34 × 78 m, ovens, bread racks). It is omitted.
- P47.17 and its garden shrine keep their true offset west of Thutmose's wall. Same street, real neighbour.
- **River pulled east.** The modern bank is ~690 m west of the pylon; the ancient one is unknown but was nearer. Here: 105 m. The Great Palace massing is cut off by this at U −100.
- Plan check: satellite outline of the villa 17.3 × 16.7 m; room 18–19 published as 5.7 × 2.25 m. Both agree with the plan scale within 3 %. Reading error of (a, b) values ±0.3 m.

### 2.2 Temple structures (U, V)

| id | centre U, V → world x, z | size m (U × V) | height | material, colour | notes |
|---|---|---|---|---|---|
| T-wall | U 0…191, V ±52.3; west front at U 2.6 | 2.0 thick | 5.0 [C] | mudbrick, mud plaster `#B79B78` | buttresses 2.4 wide, 1.4 deep, every ~13 m on N, S, E; **none on the west front** |
| T-P1s / T-P1n | 3.75, ±16.5 → (44.8, −18.1), (52.5, −50.2) | 7.5 × 21.5 | **13** [C] | mudbrick, white-plastered west face `#EDE6D6` [C] | batter ~5°, low plinth, cavetto cornice; west face has two flagstaff slots per tower, 1.3 wide × 0.9 deep |
| gateway | 3.75, 0 | gap 11.3 | open | | low brick platform 6.8 × 2.5, 2 courses; two brick nibs 3 (U) × 1.2 against the towers; **no doors, no lintel** |
| T-side gates | 2.6, ±35.7 | 3.7 wide | 3.2 | | two-cell lodge beside each at \|V\| 29.7–34, inside the wall |
| T-masts ×4 | 0.3, **±10.6 and ±17.7** | Ø 0.35→0.15 | 17 [C] | timber, red and white streamers | standing in the slots |
| T-ramp | U 7.5…20, 0 | 5 wide | 0→0.3 | whitewashed mud | from the gate to the Great Altar |
| **T-GA** Great Altar | E block 32.3, 0 → (76.4, −27.5); W platform 25.2, 0; steps 21.4, 0 | 9.35 × 9.8; 4.6 × 9.35; 2.6 × 3.7 | 1.7; 1.0; stepped [C] | brick box, walls 0.9, gravel fill, whitewash | |
| **T-alt** ×106 | rows U 11.4 … 38.8 step 3.05; columns \|V\| 7.5, 10.5, 13.4, 16.3, 19.2 | 0.80 (U) × 0.90 (V) | 0.9 [C] | brick, mud plaster, whitewash | 50 per side, plus 3 per side beside the axis: \|V\| 4.7 at U 14.5 and 17.6, and a larger block 1.1 × 2.1 at U 11.5, \|V\| 5.3. InstancedMesh |
| T-P2s / T-P2n | 75.5, ±14.1 → (115.2, −3.8), (121.7, −31.2) | 6.3 × 18.2 | 11 [C] | as P1 | gap 10; cross-wall 1.4 thick to V ±52; side passages \|V\| 31.4 |
| N and S gates | 93.5, ±52.3 | 4 wide | 3.2 | | into the second court |
| stela base | 92, −4 | 4 × 4, ramp on W | 0.9 | limestone; purple quartzite stela 2.2 high [C] | fragments of an offering-list stela |
| priest's house | 105, 15 | 9.4 × 14.4 | 3 | mudbrick | closed |
| T-P3s / T-P3n | 116.4, ±14.1 | 6.3 × 18.2 | 10 [C] | as P1 | |
| sanctuary | front court 143.5, 0 (19 × 30); rear 167, 0 (29 × 28) | | 5–6 [C] | limestone and sandstone talatat, painted | **view only** through the gates. Offering tables, papyriform columns |
| temple trees | \|V\| 16 and 20, U 155…187; two rows behind | pits Ø 1.2, ~4 pitch | 4–5 | | around the sanctuary (CoA III pl. XVI) |

Values read from CoA III pl. XVI at 9.24 px/m (±0.4 m); the scale reproduces Mallinson's altar pitch and the published wall lengths.
Walkable: first court and the gateway of the second. Stop the visitor at U 70 with a low row of offering baskets and jars across the passage; do not invent door leaves.

### 2.3 Thutmose's estate (a, b)

Walls: compound 0.6–0.7 thick, **3.3 high** [B], rounded mud coping. A garden wall of house N49.10 fell in one piece: 29 courses at 11.5 cm = 3.33 m minimum (CoA I p. 15). Gate (10.3, 0) → (76.7, 48.4).

| id | corners or centre (a, b) | size | height | notes |
|---|---|---|---|---|
| E-wall | (0, 0) → (44.2, −1.65) → (42.3, 52.3) → (20.6, 53) → (−5.3, 53.6) | | 3.3 | west wall runs oblique in plan (a 0 → −5.3), 0.7 thick between b 15–30; all walls vertical |
| E-gate | a 9.25–11.4, b 0 | 2.2 wide | 3.3 | two short walls project north to b −2.5 at a 8.4–8.9 and 11.8–12.0; wide enough for a chariot; double-leaf timber door, open |
| west partition | a 4.4, b 0–50.5 | 0.4 | 2.6 | doors b 0.7–1.6, 5.5–6.4, 15.6–16.9, 40.8–42.4 |
| forecourt | a 4.6–24.4, b 1.7–12.5 | 20 × 11 | open | garden; low inner wall N and E |
| **villa P47.2** | a 4.1–21.7, b 12.3–30.1 | 17.6 × 17.8 | roofs 3.3 / 4.7 | §4 |
| silo court | a 4.7–21.3, b 30.1–40.2 | | wall 2.8 | reached only from the villa stair foot or through the court wall |
| silos ×4 | (11.6, 32.1) Ø 3.9 · (15.5, 32.2) Ø 3.4 · (19.0, 32.1) Ø 3.3 · (19.1, 36.2) Ø 3.6 | | 3.4–3.8 domes [C] | one brick thick, hatch 0.5 × 0.6 at the foot, filling hole on top |
| **well** | (33.5, 31.9) → (88.3, 86.1) | ring Ø 7.6 | parapet 0.7 | curved stair 1.3 wide, ~22 steps, from (28, 38.6) round to (30, 31), down to a platform at y −3.2; inner shaft Ø 2 to **water at y −8** (CoA I p. 48: about 8 m down "at the best of times") [B]; platform depth [C] |
| assistant's house P47.3 | a 27–41, b 6.2–16.9 | 14 × 10.7 | 3.2 | §4 |
| yard | a 22–43, b 17–52 | 21 × 35 | open | awning bays on E wall between spurs at b 21.5, 29.2, 31.2, 33.4, 37; SE store rooms b 47.8–52.4 |
| rubbish pit | (26, 44) | Ø 3.5 | −1.2 | position approximate [C]; the ivory blinker came from a pit in this yard |
| west strip north | a 0–4.4, b 0–15 | small rooms | 2.8 | massing, one open store |
| **plaster studio** | a 0–4.4, b 15.3–22 | 4.2 × 6.5 | 3.0 | one pillar (1.5, 18.7); only door from the villa side |
| stable yard | a −3…4.4, b 32.5–50.6 | 6 × 18 | part roofed | pillars (−1.55, 43.4), (1.35, 43.4); manger on W wall b 34.5–37.3; bin at a 3.2–4.4, b 38.2–40. L25 states that the annexes included stables; putting them here is my reading [C] |
| ovens corner | (2.2, 51.3) (3.3, 51.3) (2.1, 52.9) (3.1, 53.0) | Ø 1.0–1.2 | 1.0 | four round structures, built as bread ovens [C] |
| south door | a 20.0–21.2, b 53 | 1.2 | 1.9 | to the workers' row |
| **workers' row P47.1** | b 53.7–58.8; party walls a −0.9, 2.8, 5.1, 8.4, 16, 20 \| lane \| 21.5, 25.9, 29.2, 34, 38.9, 42.1 | each ~4 × 5 | 2.7 | front room + two back rooms each |
| hollow | (7.5, 68.2) | Ø 11 | −1.5 | unexcavated depression: old public well or pit. Show as a sunken, silted hollow [C] |
| south block | a 17–37.3, b 65.7–75.8 | | 3 | massing |

### 2.4 Neighbour, river front, distant city

| id | where | notes |
|---|---|---|
| garden P47.17 | (a, b): NW (−53, −5), NE (−27, −3), SE (−29.5, 20.5), SW (−54.5, 18) | wall 0.5 thick, 3.3 high; gate in W wall at b +1, 2.1 wide, world (16.1, 28.5); second gap at SE corner b 16.5–18.5 |
| **garden shrine** | (−40.4, 1.9) → (28.2, 33.6); cella 4.0 × 4.2, porch and steps to the **west**, total 7.9 | raised 0.8 on steps; two small square towers flank the entrance (1.2 each); cavetto cornice, whitewash; painted stela or royal panel inside on the east wall; path edged with brick from the gate |
| house P47.17 | centre (−46, 30) → (13.7, 58.4), ~18 × 20, bearing ~114° | closed massing, clerestory above 3.3 m roofs |
| Royal Road | U −45 … −12, runs bearing 13.4° / 193.4° | no paving, packed sand with wheel marks |
| open ground | U −100 … −45, V −60 … 40 | rubbish spreads, tree pits. M89: "possibly there was a formal landing-place or quay" opposite the temple |
| bank line | U −105 | slope 1:4 from y −0.8 to water at y **−2.2**, mud below the flood mark |
| **landing stage** | (−103, 8) → (−57.0, −51.1) | 9 × 4 deck on 8 piles, deck y −0.9; painted light kiosk 2.5 × 2.5; second plain stage 20 m south |
| boat | (−110, 8) → (−63.9, −52.7), prow to shore | single-masted freight boat 14 × 4; mast lowered on crutches |
| **shaduf + plots** | (−97, 45) → (−59.8, −13.7); plots (−85, 45), 18 × 14 | upper shaduf to a mud channel, lower one at the falling water line |
| storehouses O43.1 type | (−72, 100), 24 × 50, 3.2 high | massing. A long row of such buildings really ran south along the water front (H21) |
| King's House wall | U 5–158, V −85 … −210; 3.5 high, tree tops above | massing, real position |
| Great Palace east range | U −76 … −35, V −85 … −382; 4–7 high | massing; whitewashed, columns visible; west part cut by the moved river |
| bridge | V −160, spans U −45 … 0, deck y 6, piers 6–9 wide | massing, two brick piers; real position |
| Great Aten Temple | U 0–771, V −515 … −796 | real position and size; only the west front with masts reads |

**Far landscape** (elevation model, this site). **The horizon is low**: no towering cliffs behind the city.

| bearing | skyline altitude | distance | rise above plain |
|---|---|---|---|
| 0–60° | 1.3–1.5° | 5.2 → 4.3 km | 110–120 m |
| 60–98° | 1.45° | 4.2–4.5 km | 110–115 m |
| **99–103° Royal Wadi notch** | **1.0°** | ~4.6 km | ~80 m |
| 104–140° | 1.35–1.45° | 4.6–4.8 km | ~115 m |
| 195–210° | ~1.0° | 6–8 km | SW hills |
| 230–360° | 0–0.3° | 10 km + | river, flood plain, palms, desert edge west |

Flat sand plain with low gravel spurs between city and cliffs. Cliffs: pale banded limestone, scree at the foot, small dark tomb doorways are invisible at this range.

## 3. Construction

- **Brick**: sun-dried Nile mud with straw and gravel. Temple 37 × 19 × 14.5 cm, many stamped [A]; houses ~33 × 16 × 9 cm, course height 11.5 with mortar [B]. Mortar mud. Courses visible only where plaster has fallen (foot of walls, copings, west-facing corners): 10–15 % of surface.
- **Plaster**: mud with straw, brown `#A98A66`, hand-smeared, patched in a lighter tone. Whitewash (gypsum) is attested on altars, Great Altar, ramp and gateway [A]; on pylon faces [C].
- **Stone** is rare: thresholds, column bases, some door frames of officials (limestone `#D8CDB4`). Temple sanctuary in talatat, 52 × 26 × 20 cm.
- **Roofs**: square-cut or round palm and acacia beams 15–20 cm at ~0.8 m, poles, reed or palm-rib mat, 10–15 cm of mud. Mat impressions show on ceilings. Flat, walked on, parapet 0.5–0.9 m [B].
- **Ceiling heights** [C], scaled from Borchardt's restored hall of General Ramose two doors away: hall ~4.2 m; other rooms 2.7–2.9.
- **Doors**: interior openings 0.77 × 1.75 in Ramose's house ("just a man's height"). **Build 0.95 × 2.0** for the first-person capsule; declared. Single leaf turning in stone or mud sockets, wooden bolt. Outer and estate doors double.
- **Windows**: high, narrow, in the clerestory. Stone or wood grating with upright slots (two rows × 6). Not for looking out. No glass.
- **Floors**: beaten mud; better rooms mud brick under mud plaster; seven superimposed floors were counted in one house. Dust, straw and ash, swept centre, drift in corners.
- **Columns**: wood, 0.30–0.42 m thick, on round limestone bases 1.05 m across, 0.15–0.25 high. None survive; termites ate the wood.
- **Wear**: salt line and undercut at 0–0.4 m, rain runnels almost absent, rubbed corners at gates, soot above lamp niches and ovens.
- **Ground**: packed sand and mud-brick dust in streets, with sherds, straw, dung. Rubbish heaps against walls are attested and belong here.

Pigments (WB89 identifies the minerals; hex values are my estimates for dry paint on plaster):

| colour | mineral | hex | | colour | mineral | hex |
|---|---|---|---|---|---|---|
| red-brown | haematite, red ochre | `#8E3B2A` | | turquoise | copper frit | `#5FA79A` |
| yellow | goethite ochre | `#C99A3A` | | green | chrysocolla or green frit | `#6E8B4E` |
| bright yellow (rare) | orpiment | `#DDB23C` | | white | gypsum (assumed) | `#EDE6D6` |
| blue | Egyptian blue | `#2F5D8C` | | black | carbon | `#2A2622` |

Painted scheme for halls, from Ramose's house (B15 text) and CoA I (Newton): walls plain brown Nile-mud tone or grey-white above, **white dado**; door surrounds white edged in black with white cavetto cornice;
frames red-brown with yellow bands; leaves yellow, or yellow and red-brown boards; columns red-brown on white bases, green palm capitals; garland frieze of petals and lotus under the ceiling; ceiling beams red, panels white or dark blue. [C for this house, B for the city]

## 4. Interiors

Floor of the villa +0.35 above the yard, two low outer steps. Coordinates (a, b). Every enterable room gets one dim light source or a window shaft: these houses were dark and many lamps were found.

**Villa P47.2**
| room | bounds a × b | fixtures and contents |
|---|---|---|
| lobby | 4.8–8.2 × 8.4–12.4 | entered from the **east** (b 10.6–12.3) past a stub wall; water jar on stand, mat, door-keeper's stool |
| anteroom | 4.8–7.6 × 12.9–17 | pegs, staff, two jars; door to hall a 7.9, b 13.1–14.6 |
| **front hall** | 8.2–18.4 × 12.9–18.8 | columns (11.7, 15.9), (14.9, 15.9); ceiling 3.6; north clerestory slots; low brick divan on S wall; stools, rolled mats, tray with model hands and reliefs for a client to look at. Unusually large for a house of this class (Spence, in L25) |
| **room 18/19, models** | 19.0–21.1 × 13–18.9 | 2.25 × 5.7; door b 13.1–14.2; low partition b 17.2; long groove one brick deep in the east wall for a shelf. Shelf set with gypsum heads and faces (24 found), ear, mouth, feet, unfinished quartzite heads, statuettes ~0.4 m, **painted limestone busts of Nefertiti (h 0.50) and Akhenaten (h 0.57)**. Lidded basket, stone samples |
| **central hall** | 8.2–13.8 × 19.3–25.8 | one column (10.9, 22.5); ceiling 4.2, clerestory W and E at y 3.4–4.0; S door a 11.5–12.95 from hall; dais 2.4 × 0.9 × 0.15 on the south wall with two low chairs or folding stools; red niche with yellow frame 0.9 wide; pottery-dish brazier Ø 0.5; limestone **washing slab** 1.2 × 0.9 with raised rim at the west wall [C: from Ramose], jar beside it |
| square room | 14.4–18.7 × 19.3–23.5 | column (16.4, 21.5); women's or evening sitting room, use unknown; mats, basket, low stool |
| small east room | 14.4–18.7 × 23.8–26 | chests, folded linen, jars |
| east corridor | 19.1–21 × 19.3–26 | cross wall b 23.6, storage jars, Canaanite amphora with ink label |
| stair | 8.1–9.6 × 26.3–29.8 | solid brick stair to the roof, 0.95 wide; lower flight turns west and down to the silo court |
| bath and lavatory | 9.9–12.3 × 26.2–27.7 and beside | stone slab with upstand, draining to a sunk jar; wooden seat on two brick piers over a sand-filled bowl [C] |
| **bedroom** | 14.9–21 × 26.8–29.5 | bed recess at a 19.1–21 with thickened walls; bed on four stone supports, webbed, footboard, curved headrest; linen; lamp niche; small faience Bes amulet |
| west rooms | 4.8–7.6 × 17.1–29.6 | four stores; jars, baskets, tool rack; doors b 19.4–20.8, 24–25.2. Two open, two closed |
| roof | | reached by the stair. Parapet, matting booth, drying dates, sleeping mats. **No full upper storey**; a light loggia over the front only [C] |

**Plaster studio** (a 0–4.4 × b 15.3–22): plaster splashes on floor and lower walls are excavated fact. Gypsum sacks, mixing bowls with set dregs, mould pieces, clay head on a small board, two low stools, oil lamp, water jar. **No workbench** (L25: sculptors worked on the lap or floor).

**Assistant's house P47.3**: porch a 24.8–27.6, b 14.1–17.3 → west room 27.5–31.2 × 9.3–16.8 (mats, jars, half-finished relief) → central room 31.7–36.2 × 9.4–13.3 (low brick divan with stone front edge, one slab with the **seven hollows**; brazier, one post) → stair 31.6–33 × 13.5–16.8. East rooms closed.

**Workers' row**: enter two houses, a 8.4–16 and a 21.5–25.9. Front room b 55.3–58.6: low bench, hearth bowl, mats, water jar, lamp niche; back rooms: sleeping platform, stores. In the first: quern box and mortar. In the second: vertical two-beam loom, base sockets, heddle, half-woven plain linen [C: looms attested at the Workmen's Village and elsewhere in the city].

**Garden shrine** (4.0 × 4.2 cella): one offering table, niche or stela with royal family under the rayed disc, lamp, flowers. No statue of any god.

## 5. Objects

| object | size | material, look | where |
|---|---|---|---|
| saddle quern | 40 × 18 × 11 cm, tilted on brick box 0.5 high | granite; basalt rubber | worker house 1, oven corner (S89) |
| mortar | mouth 30 cm, 21–25 deep, set flush in floor | limestone; wooden pestle 1.2 m | oven corner |
| bread | flat loaves Ø 12–13, 2 thick; conical mould loaves 20 high | | trays, temple baskets |
| bread moulds | conical, 20–25 cm, coarse clay | red-brown, sooted | stacked by ovens |
| water and storage jars | 0.4–1.0 m | Nile silt `#A5623F`, marl `#CDB58C` | everywhere, on ring stands or sunk |
| **blue-painted jars** | 0.25–0.5 | buff with pale blue lotus bands, black and red lines | halls, 6–8 only |
| Canaanite amphora | 0.55–0.6 | pale buff, two handles, hieratic ink note | corridor, boat |
| lamp | saucer Ø 10–15, twist of linen in oil | red clay | niches, floor stands |
| stools | 3-leg, seat 0.30 high; folding; stone half-round | wood, limestone | halls, studio, yard |
| chest, basket | 0.5 × 0.35 × 0.35; Ø 0.3–0.5 coiled | wood, palm fibre | bedroom, stores |
| chisels, mallet | bronze 12–25 cm; wood mallet 30 | bronze `#8A6A3A` | yard |
| drill, rubbers, flint | bow drill; quartzite and diorite pounders Ø 8–12; flint blades | | yard |
| blocks in work | quartzite head 0.25, limestone torso 0.6, composite-statue parts with tenons, granite base | | awning bays |
| clay moulds | 2–4 cm, baked clay, for rings and amulets | buff-red | bay, worker house 2. Found on this estate (L25) |
| faience | rings, beads, grapes, tiles | turquoise, blue, white, red | same, **small amounts** |
| chariot | wheels Ø ~0.95, **six spokes**, light bent-wood body, pole 2.5 | wood, rawhide, red and yellow leather | stable yard, unharnessed |
| slab with seven hollows | ~0.5 × 0.3, hollows Ø ~5 cm [D layout] | limestone | front edge of the divan, P47.3 central room (hidden point). In N49.19 it was a slab used to build or repair a divan front |
| offering goods | bread, onions, ducks, lettuces, lotus, jars on altars | | some 20 of the 106 altars dressed, rest bare |
| paddles, mast, net | paddles 1.8; mast 8 | | bank by the landing stage (D V pl. V) |
| tree box | brick ring Ø 1.1, 0.5 high, pierced with openings | | quay and forecourt (D V; B15) |
| shaduf | pole 5 m on forked or mud pillar 1.8 m, clay weight, skin or pot bucket | | bank (D I pl. XXXII) |

## 6. Nature

| species | where, size, density | evidence |
|---|---|---|
| date palm *Phoenix dactylifera* | bank rows, King's House court, forecourt; 8–16 m; orange-brown fruit clusters now | A reliefs, charcoal/fruit |
| dom palm *Hyphaene thebaica* | 3–4 among the date palms, forked trunk, 8–10 m | reliefs D I |
| sycomore fig *Ficus sycomorus* | 2 large, garden P47.17, bank; broad crown 8 m | seeds (H21 table) and reliefs |
| Nile acacia *Acacia nilotica* | 5–6 on bank and road edge, 5–8 m, thin crown | wood identified |
| tamarisk *Tamarix aphylla* | scrub clumps 1.5–4 m on the bank and open ground | wood identified |
| pomegranate *Punica granatum* | two in the forecourt, 2.5–3 m, red fruit | reliefs D I; fruit season |
| persea *Mimusops laurifolia* | garden, temple court pits, 4–6 m, dense dark green | H21, reliefs |
| Christ's thorn *Ziziphus spina-christi* | 1–2 | H21 |
| grape vine | small trellis over the path in P47.17 garden, leaves yellowing | seeds |
| gridded beds | 4 × 8 beds of **45 × 45 cm**, mud ridges, dark silt: coriander, dill, celery, lettuce, cornflower, mint | L50.9 in this city had 233 beds; species table in H21 from Kom el-Nana and the Workmen's Village |
| papyrus, lotus *Nymphaea caerulea* | two small papyrus clumps 2–3 m in the slack by the bank; no wide swamp | reliefs D V |
| reed *Phragmites*, halfa grass | waterline, mud edge | B |
| plots | bare wet silt, first emmer and onion seedlings 3–5 cm, one plot of vegetables | B |

- Every tree away from the bank stands in a **pit of Nile mud ringed with brick**, watered by hand; the brick ring stopped the water washing the soil out (CoA I p. 48). Double rows and rings of trees around garden shrines. Small plants also grew in sunk pots pierced with holes, and in mud beds. No lawn, no grass between houses.
- Ground: desert sand and fine limestone gravel `#CDB48B`, trodden street `#B89C76`, Nile silt wet `#4A3B2E`, dry `#7A6650`.
- River ~600–800 m wide, brown-green `#7C7A5A` with suspended silt at falling flood, current to the **north**, small wind ripples against it. Far bank a low green line with palms.
- Sky: clear, pale at the horizon, dust-warm low band in the west. No clouds or two thin cirrus. Visibility > 15 km.

## 7. People and animals

~20 people. Mostly still or in short work loops, never crowds.
- **Clothing**: undyed to white linen `#E9E1CF`. Excavated textiles are almost all plain linen; the excavators think people were more heavily wrapped than tomb art shows. Men: knee kilt or wrapped skirt, many with a loose bag tunic; workers a loincloth. Women: long wrapped dress or tunic to the ankle, shawl. Officials: pleated long kilt and sleeved tunic. Barefoot or palm/leather sandals. Hair cropped, or short layered wig; cone-and-wig banquet dress is out of place here. Skin mid to dark brown, varied. Stature ~1.65 m men, ~1.56 m women.
- **Do not copy the elongated Amarna art style onto living people.**

| place | people | task |
|---|---|---|
| sculptors' yard | 3 | seated carving with mallet; rubbing a stone; standing, sorting |
| plaster studio | 1 | seated modelling on a lap board |
| oven corner / worker house 1 | 2 | kneeling grind; pounding with pestle |
| worker house 2 | 1 | weaving, standing |
| well | 1 | carrying jar |
| temple court | 3 | carrying trays of bread to altars; sweeping |
| street, road | 4 | walking, one leading a donkey |
| river | 4 | shaduf; net-making with the cord held in the toes (D V); trimming a paddle; carrying bundles down a plank |
| stable | 1 | standing with the horses |

- No royal family in person. They appear on the shrine panel only.
- Animals: two small horses (1.35–1.45 m), **tied at the manger, never ridden**; donkey [B, standard for the period, no Amarna find opened]; cattle 2–3 (long-horned and short-horned, one tethered to a holed stone); goats and sheep 5–6; **pigs** 2–3 in a small brick pen near the workers' row (pig is common in house refuse here); dog (slender, curled tail); no cats needed.
- Birds: rock pigeons on silos and parapets; pied kingfisher over the bank; red-backed shrike on a tamarisk (autumn passage, Green Room paintings); white wagtail on mud; kites high up. Nile catfish *Synodontis* in a basket.

## 8. Sound

| source | position (world) | times |
|---|---|---|
| north wind, low; streamer cloth snapping | masts (43, −24), (48, −45) | all, stronger 12–17 h |
| water lap, rope and wood creak | landing stage (−57, −51) | all |
| shaduf creak, pour of water every ~8 s | (−60, −14) | 07–11, 15–17 |
| stone tapping, two irregular rhythms, rubbing | yard (95, 84) | 08–12, 14–17 |
| grinding, pounding | (53, 95), (64, 103) | 07–11 |
| ovens, soft fire crackle | (52.6, 95) | 07–11, 15–17 |
| pigeons | silos (71, 80) | day |
| horses shifting, snort | (55, 85) | all |
| distant voices, no words | street, row | day |
| dogs far off, frogs at the bank | | dusk, dawn |

Footsteps: dry sand (streets), packed mud (interiors, court), timber (landing stage), wet silt (plots), brick (stair). No temple bells. A harp with voice is attested in the temple reliefs (D I pl. XXIII); use it, if at all, very quietly from the sanctuary at dawn. Ancient melody is unknown, so prefer silence.

## 9. Anachronism blacklist

- Pyramids, sphinx avenues, obelisks; the Great Hypostyle Hall look; Ptolemaic composite capitals, broken-lintel temple doors, intercolumnar screens.
- Statues or images of Amun, Anubis, Horus, Isis or others **in public or temple settings**. Small Bes amulets in houses are correct.
- Dark roofed temple with a cult statue. Aten shown as a falcon-headed man (early reign only) or as a winged disc. Aten = plain disc with uraeus, rays ending in hands.
- Camels, chickens, water buffalo, sugar cane, cotton, prickly pear, eucalyptus, bougainvillea, maize, tomato, citrus, banana.
- Riding horses for leisure; four- or eight-spoke wheels; stirrups.
- Iron or steel tools, pulleys, cranes, rotary querns, waterwheels (saqiya), Archimedes screw, treadle looms, glass windows, glazed pottery, candles, coins, paper, metal hinges.
- Workbenches and sculptors in chairs with easels. Glass-blowing.
- Nefertiti's bust as a cult image, or displayed on a plinth in a hall. It stood in a store room.
- Stone-built houses; yellow sandstone "desert ruin" texture; bare brick everywhere. These walls were new and plastered.
- Smenkhkare Hall; stone platform in the temple gate; demolished Great Altar; Ramesside or Coptic reuse.
- Sheer cliffs looming over the town. Dunes.
- Slaves under whips. Mourning or banquet clichés. Gold everywhere.

## 10. Uncertainties and how the build handles them

| question | state of evidence | build |
|---|---|---|
| pylon height | stood 7.5 m in 1798–9; Mallinson restores ~20 m | 13 m, masts 17 m; say so |
| pylon whitewash | attested in the gateway and court, not on the faces | white on the west faces; label C |
| height of altars | bases only | 0.9 m; Great Altar 1.7 / 1.0 |
| Great Altar still there c. 1340? | relief of Tutu shows it with the pylon; then removed | shown |
| who lived in P47.2 | one inscribed ivory blinker from a pit in the yard | named as Thutmose, basis explained at the gate and the pit |
| house number | Amarna Project page calls it P47.3, Laboury P47.1–3 with the villa as P47.2 | follow Laboury |
| room 18/19 contents c. 1340 | as left at the move, ~1327 BCE | shown filled; label says the group is later |
| villa colours | no wall painting recorded here in the sources opened | borrowed from Ramose and Ranefer; C |
| upper storey | good signs in some houses, disputed in general | roof terrace, light loggia |
| stable, ovens corner | stables attested for the estate, position not; four circles unexplained | furnished as such; C |
| date of workers' row and P47.3 | built after villa, well, silos; exact time unknown | shown complete |
| ancient river bank, quay | bank unknown; quay known only from tomb scenes | placed by compression; C |
| gardens of P47.17 | wall, gate, small building excavated; planting unknown | trees and beds from other Amarna gardens |
| garden building | CoA I (1923) calls these "summer-houses"; later work reads them as shrines of the royal cult (Ikram 1989, not read) | shown as a shrine, label tells both |
| sunrise over the notch | own calculation: due over the axis late October and mid-February | told as a calculation, not as proven intent |
| flood dates | 19th-c. records, not ancient ones | late October, falling water |
| plants | main botanical report not accessible; table in H21, reliefs, project page | nothing exotic added |
| walls beyond the core | invented infill | D, one info point says so |

Walkability changes: doors 0.95 × 2.0 (real ~0.77 × 1.75); stair 0.95 wide; interiors brighter than lamps and slots would give; well stair gets a low kerb; ramps under 30°.

## 11. Texture shortlist (Poly Haven, CC0)

| use | id | tint | tile m |
|---|---|---|---|
| mud-plastered walls, yard walls | `clay_plaster` | `#E6D2B4` | 2.0 |
| exposed mudbrick, copings, silo bases | `slumped_mortar_brick` | `#D9C0A0` | 1.77 |
| whitewash: pylons, altars, dado | `white_stucco` (alt. `plastered_wall`) | `#F1E9DA` | 2.0 |
| painted interior plaster | `patterned_clay_plaster` | per pigment table | 2.0 |
| interior and court mud floor | `clay_floor_001` | `#E2CDB0` | 2.0 |
| street and yard sand | `dense_sand` | `#E8D6B6` | 1.8 |
| open desert ground | `sandy_gravel` | `#F0DFC0` | 2.1 |
| mud bank | `mud_cracked_dry_riverbed_002` | `#B8A48A` (wet: `#7A6754`, roughness −0.4) | 2.0 |
| plots | `farm_soil` | `#9C846A` | 2.0 |
| mats, awnings, ceiling undersides | `reed_roof_04` | `#E3CFA0` | 2.5 |
| linen, sacks, baskets | `hessian_230` | `#FFF6E4` | 0.27 |
| beams, doors, boat, decks | `weathered_planks` | `#C9A77C` | 2.0 |
| palm trunks | `palm_tree_bark` | `#E0CDAE` | 1.3 |
| limestone, talatat, thresholds | `sandstone_cracks` | `#F6ECD6` | 2.0 |
| far cliffs (or vertex colour) | `marble_cliff_03` | `#F2E2C4` | 5.75 |

Multiply tints only darken: `white_stucco` must stay the base for all white surfaces. Columns, door leaves, small stone objects: plain material colours from §3.
Budget hints: altars, buttresses, trees, jars, moulds and bricks instanced; temple, estate, river front and distant city as four cullable groups; villa interior hidden unless the visitor is within ~35 m of the gate.
