# Çatalhöyük East Mound — build dossier

World id `catalhoyuk`. Measured geometry lives in `src/worlds/catalhoyuk/site.ts` (house polygons, yards, fixtures of the
enterable houses, real horizon); this file explains it and supplies everything else. Letters in [ ] are evidence grades (A–D).
"AR" = Çatalhöyük Archive Report of that year. Source list with URLs: `content.ts` → `sources`, plus §12.

## 1. Setting

- **Date: c. 6500 BCE, Hodder Level North G**, North Area (formerly "4040"), northern eminence. Chosen because (a) a single
  contiguous, published block of houses is assigned to this level (B.1, 3, 49, 52, 59, 77, 82, 108, 113, 114 + yards 85, 60, 90, 271),
  so the walkable core can be a real plan; (b) it holds the best furnished burnt houses; (c) it is the hinge Middle → Late
  (Middle 6700–6500, Late 6500–6300 BCE). Dating programme (AR 2017, 322–324): B.1 built late 66th c., out of use end 65th c. BCE. [A]
- Level North G lasted for generations. Strict simultaneity is **not** proven (AR 2014 table 10.1 puts 1, 3, 49, 52, 59, 77, 82 in G;
  AR 2016 table 1 has B.3 "G?", B.49 and B.52 "F?"). State this; do not claim one day. [C]
- **B.1 is shown in its Phase 2** (oven moved to west room, lentil bin in main room); **B.77 and B.52 before their fires**;
  **B.131 already burnt and levelled** (B.77's foundation cuts its south wall and oven); B.5 and B.132 are buried below, not visible.
- **Season/time: mid-June, default 16:00 local solar time**, dry, light NE breeze. Early cereals ripen, mudbrick and plaster weather, roofs
  in use, river falling after its April–May peak. [C for the exact choice]
- 37.668° N, 32.828° E. Sun (obliquity 24.1°, declination +24.0°): sunrise ~04:40 az 60°, 07:00 el 26° az 79°, 09:00 el 49° az 97°,
  noon el **76°** due S, 15:00 el 49° az 264°, **16:00 el 38° az 273° (default)**, 17:00 el 26° az 281°, 18:00 el 14° az 289°, sunset ~19:20 az 300°.
  At the default the light rakes from due west: it front-lights Hasan Dağ (ENE) and Karadağ (SE), and a shaft through a south-side hatch lands
  on the **east** platform. Allowed range for a time slider: 06:00–19:00.
- Climate: hot dry summer, cold winter; modelled rain 33–49 mm/month Oct–May, ~22 mm June, <9 mm Jul–Sep (Ayala et al. 2017). June day ~27–30 °C,
  clear, fair-weather cumulus over the hills in the afternoon, dust haze low on the horizon.

## 2. Site plan

Frame: x = east, z = south, y = up. **Origin (0,0,0) = roof surface at the SE part of Building 1, arrival point**, visitor faces south-south-east.
Site grid: E = 1044 + x, N = 1192 − z. Digitised from AR 1996 figs 1–2, 2006 fig. 15, 2007 fig. 42, 2008 figs 14/35, 2010 fig. 26, 2015 fig. 2.1, 2017 fig. 1;
affine fit residual ≤ 0.3 m.

### 2.1 Houses (outer faces; polygons in `site.ts`)
Roof and floor levels: real ground trend of the mound (preserved tops fall 1.9 m from N1157 to N1198 on the west side, 1.3 m on the east) plus an
invented per-house offset [C]. Every house has **its own four walls**, 0–0.4 m from the next, gap filled with refuse. Roofs: flat clay, 2–3 % fall to one edge.

| id | centre x, z | size m (EW×NS) | rot° | roof y | floor y | walls m | use | notes |
|---|---|---|---|---|---|---|---|---|
| B1 | −1.9, −0.7 | 8.2×5.6 | +3 | 0.00 | −2.95 | 0.40 | **enter** | arrival roof; hatch over SE corner |
| B112 | 6.1, −1.6 | 6.0×5.2 | +9 | −0.58 | −3.43 | 0.35 | roof | plan only |
| B128 | 12.3, −0.2 | 6.2×3.6 | +5 | −0.21 | −3.06 | 0.35 | roof | |
| B102 | 12.9, −4.5 | 6.2×4.7 | +4 | −0.80 | −3.65 | 0.35 | roof | north wall position estimated [B] |
| B3 | 11.3, 5.0 | 5.5×6.5 | +6 | 0.28 | −2.77 | 0.35 | roof | the house whose roof survived; patch a section to show 1 cm layers |
| B114 | 5.9, 8.8 | 4.8×2.7 | +9 | −0.40 | −2.85 | 0.30 | roof | one small room, oven in the *north* wall |
| SP88, SP89 | 9.4, 9.3 / 12.0, 9.7 | 2.3×2.6 / 2.9×2.5 | +9 | −0.5 | −3.0 | 0.30 | roof | tiny rooms, bucranium in 89 |
| B77 | −0.4, 10.1 | 7.3×5.0 | 0 | 0.74 | −2.81 | 0.33 | **enter** | showpiece; wall ≥ 3.20 m measured |
| B108 | −0.3, 14.8 | 7.4×4.2 | 0 | 0.57 | −2.28 | 0.32 | roof | deep reused-brick footings |
| B113 | 6.3, 14.5 | 4.1–6.6×7.7 | +8 | 0.51 | −2.44 | 0.32 | roof | trapezoid |
| WH | −6.9, 12.1 | 4.9×8.4 | 0 | 0.41 | −2.44 | 0.35 | roof | Spaces 78/79/82; west wall estimated [B] |
| B52 | 2.3, 21.5 | 7.8×9.0 (L-plan) | +6 | 0.86 | −2.29 | 0.35–0.50 | **enter** | two houses joined; double wall inside |
| B49 | 8.5, 20.8 | 5.3×4.5 | +16 | 0.35 | −2.60 | 0.30 | **enter** | |
| B82 | 7.8, 25.0 | 4.4×3.3 | +14 | 0.19 | −2.46 | 0.30 | roof | oven bulges through S wall at (8.3, 26.7) |
| B48 | 12.0, 23.6 | 2.6×6.4 | +16 | 0.66 | −2.19 | 0.30 | roof | |
| B64 | −5.4, 25.5 | 4.9×4.7 wedge | +22 | 0.95 | −1.90 | 0.45 | roof | |
| B55 | −1.1, 31.8 | 7.0×8.1 | +25 | 1.57 | −1.58 | 0.9 (double) | roof | large; eroded NE wall with buttress |
| B59 | −14.0, 28.7 | 8.3×6.7 | −1 | 1.74 | −1.61 | 0.35 | **enter** | |
| B59N | −9.8, 22.0 | 5.0×5.3 | −3 | 0.64 | −2.01 | 0.35 | **enter** | store Space 276; real step/threshold F.2209 into B59 |
| B58, B54, B67, B45 | see `site.ts` | 5.5–8 | 0 | 1.3–1.9 | | 0.35 | roof | **later-level footprints used as proxies** [C] |

### 2.2 Open ground
| id | centre x, z | size | y | what |
|---|---|---|---|---|
| SP85 | 6.0, 4.4 | 4.4×6.3 | −2.8 | yard/midden between B112, B3, B114 and the B131 plot: clay surface patches, 2 fire spots (1.5×0.7, 0.9×0.8 m), ash lenses. Ladder from B3 or B112 roof |
| P131 | −0.4, 3.5 | 10.8×6 | −1.8 | burnt plot: packed red-orange and grey rubble, stub walls 0.2–0.5 m, oven stub on S edge; almost no refuse. Ladders from B1 and B77 roofs |
| SP90 | −2.8, 19.9 | 4.3×5.8 | −1.55 | walled yard, wall tops 1.2–1.6 m above ground; purpose unknown (garden suggested, no penning evidence) |
| SP60 | −7.5, 20.1 | 4.9×7 | −1.3 | midden, grey-black laminated |
| SP271 | 2.6, 26.5 | 20×1.5–3 | −1.55 | trodden route/midden running WNW–ESE between B52/82/48 and B64/55 |
| SP275, SP273 | 11.3, 46.3 / 0.5, 52.8 | 9×4 / 9×8 | −1.0 / −0.4 | open ground of a later level [C] |

Roof loop (all real adjacencies): B1 → B112 → B128 → B3 → SP88/B114 → B113 → B108 → B77 → (down/up across P131) → B1. South branch: B108/B113 → B52 →
B49 → B82 → B48. West branch: B52 roof → ladder to SP271/SP60 → B59N → B59. Steps between roofs 0.3–0.9 m: mud step blocks or short 3–5 rung ladders. [C]

### 2.3 Invented zone (D) and mound shape
- Beyond the excavated block: **infill houses** generated by rule. Size 4–9 m × 4–7 m, rotation −5…+20° following neighbours, one hatch each, walls 2.4–3.2 m.
  Cover ≈ 40 % roofed, rest yards, middens, rubble plots, roofless shells (Kuijt & Marciniak 2024; section drawings of the South Area give ~64 % built, 29 %
  open: Matthews 1994), and ~30 % of houses unused (no smoke, weathered roof, slumped hatch). Extend to radius ~55 m (near) as real meshes, further as instanced boxes.
- Mound (1993 contour survey): northern summit near the 4040 block, **southern eminence summit ~150 m S and ~38 m W**, saddle between at z ≈ +75. In 6500 BCE the south
  eminence was inhabited at a similar or slightly higher level: place its roofs at y +1…+3. [C]
- North foot of the mound at **z ≈ −113** (modern plain measured at 1003.3 m, 116 m N/NW of the B.5 centre). Neolithic plain ~2 m lower (river silt since) ≈ **y −13.5**.
  Slope therefore ~7°: convex top, midden tongues, erosion gullies, footpath. East foot x ≈ +90, west foot x ≈ −130 (mound ~13 ha in all). [B/C]
- North slope, z −8…−113: thin infill houses to z ≈ −55, then midden slope, **brushwood pen** at (−14, −96) 9×6 m [C], clay pits 2–6 m wide, ≤1.2 m deep at z −120…−150 [B].
- **Nothing was moved or compressed inside the core.** Walkable: core + north path to the channel edge (≈ 60 m EW × 190 m NS).

### 2.4 Far landscape (1–3 km) and horizon
- **River**: belt of small, silty, shifting channels, several hundred m to ~1 km wide, on the west and north of the mound. Single channel 3–8 m wide, bankfull depth modelled ~0.2 m,
  June water ankle to knee deep, mud margins. Nearest at x ≈ −190 (between the East Mound and the **still empty** site of the later West Mound) and z ≈ −170. Exact courses invented [C].
  **Not a marsh, not one big river, no lake.** Damp hollows with sedge 10–40 m across.
- Fields on dry ground from 150 m to ~1.5 km, hoe- or hand-tilled irregular plots 10–30 m, no plough lines, no canals. Steppe grass between; single oaks/hackberries from ~1 km; parkland toward the hills.
- Plain is dead flat to ~25 km. **Horizon from SRTM** (`skylineDeg`, `skylineKm`, 1° steps; includes curvature + refraction):
  Hasan Dağ az **66.1°, 128 km, +0.51°** with second top at az 67.1° (+0.38°), base az 64.6–68.4°; Karadağ az 136–140°, 41 km, **+1.5°** (the dominant mountain); Bozdağ az 20–44°, ~32 km, 0.7–1.1°;
  Taurus az 168–260°, 50–105 km, 0.4–1.3°; W/NW hills 0.4–1.0°; gaps near az 62°, 88–96°, 340–356°. Do not exaggerate heights. Both volcano tops: thin snow streaks at most in June.

## 3. Construction

- **Mudbrick** mould-made, many sizes. Use wall module **0.80×0.32×0.09 m** (B113/B108: 0.85–1.0×0.31–0.32×0.10; B77: 0.66×0.32×0.09 and 0.30–0.47×0.19×0.10; B52: 0.45–0.50×0.22–0.25×0.08–0.10). Running bond, one brick thick,
  mortar 20–40 mm (4–10 cm in B113). Brick orange-brown to yellowish **#B08A5E**, sandy variant #BC9A6C, older grey brick #8F8778; mortar ashy grey **#8A8378** with charcoal flecks. 30–32 courses for a 3.2 m wall. [A]
- Outer faces: bare brick and mortar in the gaps, rough mud render #A58B69 where exposed to a yard, eroded 5–15 cm undercut at the foot, added buttress strips (Sp.291, F.6949). White plaster outside is **not** attested. [B]
- **Roof**: main beams 20+ cm (juniper beams >20 cm found burnt in the South Area), cross poles and split planks 2–11 cm (impressions mostly 5–6 cm, flat), reeds, 6–10 cm packed clay with straw, then resurfacing coats of ~1 cm each — B3 had dozens. Total 0.35 m.
  Ceiling seen from inside: split oak/juniper poles #6B5138, reed layer #A8935F, all smoke-blackened (#2E2721) around the hatch. [A for materials, C for the assembly]
- Roof edge: low rolled clay lip 10–15 cm [D]; drainage by slight fall, no spouts. Hatch **0.9×1.3 m**, timber frame, clay kerb 15 cm, reed-mat or hide cover lying beside it [D]. No chimney; smoke leaves by the hatch.
- **Posts**: squared oak/elm/juniper 0.40×0.19 m (B77 pillars), 0.24×0.12 m (screen posts), coated in 4–5 cm plaster; B77's posts came from a single oak. Two lines of posts carry two N–S or E–W main beams.
- **Ladder**: single carved timber (oak attested in B131 and TPC), notched steps, foot on a small SE platform, against the **south wall at 75°**; diagonal scar in plaster 15 cm wide. Ladder Ø ~0.25 m, notches every 0.28 m. [A angle/position, B form]
- **Plaster**: soft white lime-rich clay (marl), 0.1–2 mm coats, 40–130 coats, up to 5 cm; surface matt with slight burnish **#EDE7D8**, buff preparation #CDBB98; lower wall edge rounded into the floor. Floors: white on N/E platforms (#E6DFCE), grey-buff trodden "dirty" floor near oven (#8C7F6B, ash #9B968C).
- **Platforms** 0.10–0.42 m high, rounded edges, curb 0.10 m wide × 0.04–0.19 m high. Clay core.
- **Pigments**: red ochre #8E3B2A (weathered #A4573F), cinnabar #A8322B (rare, burials/palette), black #2B2624, yellow ochre #C79A45, blue/green mineral in graves only. No wall blue.
- **Ovens**: domed clay, ~0.8–1.3 m, height ~0.5 m, mouth 0.35 m, set half into the S wall; **hearths** round/oval 0.55–0.7 m with 5–8 cm rim, clay-lined.
- **Doors**: none. Internal "crawl-holes" 0.5–0.7 m wide, real height ~0.75 m; build at **0.75×1.35 m** for access and say so.
- Wear: trampled puddled floor at ladder foot; soot gradient up S wall; greasy polish on platform edges; re-plaster patches; bird droppings and blown chaff on roofs.

## 4. Interiors

Plan positions for all items: `fixtures` in `site.ts` (x, z, size). Heights and contents here. Interiors: daylight only from the hatch + hearth/oven glow (2700 K, weak). **Clean north, sooty south.**

### 4.1 Building 77 — painted house (floor −2.81; clear height 3.2 m)
Main room Sp.336, 4.4×4.4 m; central sunken floor 2.1×1.6 m is the 0 datum.
- **NE platform F.6051** h 0.42, red top and sides, red panel continuing 0.17 m up N and E walls; curb on S and W. Two **horned pedestals**: S edge 0.40×0.26×0.24 m, W edge 0.40×0.22×0.29 m, plastered, red; each carries an aurochs skull-cap with horns
  (spread ~0.9–1.0 m tip to tip, cores 28 cm apart, horns curving up and inward, tips dark #2A241E, base #CFC3A4).
- N wall, W → E: niche F.6066 (0.2 m), row of **12 red right hands** (life size, ~0.17 m) at ~1.5 m height from F.6066 eastward; incised panel (two squares of 8 segments with spirals + rectangular zigzag) W of alcove; alcove F.6063 0.55×0.9 m tall;
  relief scar 0.8×0.48; **plastered head** F.3093 0.28×0.20, projecting 0.12 (sheep horn inside; "ram" in AR 2008, "calf" in 2011) above niche F.6067 0.19×0.12×0.25 with red frame; two hands with a circle in the palm, lying sideways, near the top.
- E wall: engaged plastered pillars F.6055, F.6056 (to beam); black-and-red geometric painting between N wall and F.6055; red hand + geometric between pillars; plastered peg Ø 7–13 cm (F.6068) over the NE platform.
  *Phasing note: hands are the earliest coat, paintings later; showing both is a compromise — keep hands sharp, rest partly under translucent white coat.* [C]
- N-central platform h 0.16; NW **screened store F.6050** 1.1×1.5 m, wattle + plaster on three posts, h 1.13+, crawl hole, red bands; bin F.6061, bench F.6059 h 0.23.
- E platform h 0.17; SE ladder platform; ladder; S platform h 0.12 with hearth on its N edge; oven in S wall recess; SW platform h 0.10 with saddle quern set in (0.45×0.30 m).
- On floors: spiral mat Ø 0.9 (phytolith trace), basket with peas and grain by ladder, polished axes ×3, antler, bone points, clay ball, tortoise shell; hanging from rafters: bags, antler, bundles of wheat ears [C].
- **Store Sp.337** 2.0×4.1 m: N bins 1.05×1.05 and 0.95×1.05 m, h 0.85, wall 6 cm; small round bin Ø 0.30 h 0.33; three S basins 2.03×0.67, h 0.15; wheat spikelets, grinding-stone cluster, two obsidian points, eagle-size talon.

### 4.2 Building 1, Phase 2 (floor −2.95; clear 2.6 m)
Main Sp.71 5.1×4.6; west Sp.70 ~2.2×4.6. E platform F.37 1.5×2.4, h 0.20 between spur walls F.8/F.10 (h ~1.2); NW platform F.13 1.5×1.5, h 0.20; SW platform 1.4×1.7, h 0.12; N ledge 0.10; pilasters mid N and S wall.
Free-standing **bucranium F.19** at W edge of F.37 (upper cranium + horns in plaster on a 0.5 m clay pillar [C]). Storage bin F.22/23 against S wall 1.3×0.75, walls 5 cm, h 0.5: **lentils**. Grinding basin F.27 with stone. Plastered-over scar of old oven F.39 E of it. Ladder SE.
W wall over F.13: painted panel 1.5×1.3 m; show a **red/black geometric coat half-covered by fresh white**, pot of slip and a hide or fibre brush below. Lower W wall: vestige of a relief of unknown form — show only as a damaged boss. Horn core in N jamb of the passage.
W room: oven F.11 0.8×1.0, h 0.4+; acorn heaps N of it; sheep foot; low plank-edged bin N. Nearly complete dark pot on the step near F.37.

### 4.3 Building 52 (floor −2.29; clear 2.8 m)
Main Sp.94. W wall: **bull skull with horns** in semicircular niche, 0.2 m above NW platform (1.6×1.6, h 0.15), *unplastered* bone. Bench F.2021 1.05×0.40, h 0.35, **three left horn cores in a row** on its N edge. SW platform 1.8×1.8, 0.3 m higher than NW, mat and quern.
NW/NE clean platforms F.1574/1575 h 0.15, red traces; 3 posts; hearth 0.85×0.67; oven in S wall; clay pedestal SE; fine stone bowl + grinder.
Store Sp.93 2.0×2.5: bins F.2002 0.85×0.38×0.28 (barley, wheat, almonds), F.2003 0.68×1.16 (tools, antler), F.2004 0.56×0.72 (peas, bones), **F.2005 0.55×0.55×0.50 (>40 l mustard-family seed, clay lid, lid half lifted)**; wattle basket with antler and 27 sheep/goat metapodia; bags from rafters; clay shelf.
W rooms 91/92: thirteen grindstones, small oven. S rooms 290/255: basins, small hearth.

### 4.4 Building 49 (floor −2.60; clear 2.6 m)
Single 4.3×4 m room. NW platform F.1651 h 0.19, its **south face red with five white stencilled hands** (0.15 m each); NE platform F.1664 h 0.15, curb between. N wall black/red geometric field (diamonds/zigzag, keep fragmentary), same on pillar F.4004. Basins in SW platform F.4007 (0.72×0.56, 0.45×0.40),
bench E, oven Ø 0.8 in S wall, hearth 0.6, ladder platform SE. 11+ alternating grey/white floors. Immaculate, few objects: obsidian blades, clay ball, small animal figurines.

### 4.5 Building 59 (floor −1.61; clear 3.0 m) and store Space 276 (floor −2.01)
Living room 5.3×5.2: platforms on N, E, S (h 0.15–0.25, NW one with curb and moulding), red border panel low on E wall behind E platform; seven posts Ø 0.35–0.45; greasy dark floor SE. Kitchen/stores W: oven 1.2×1.0 SW, hearth, 5 bins. Plain white walls, few coats.
Store: three bins on W wall (1.1×1.0 each), step up through threshold into B59. Stock: grain bins, firewood, dung cakes, baskets, antler.

## 5. Objects (sizes m)

| object | size | material / colour | where |
|---|---|---|---|
| hole-mouth cooking jar, plain, 2 small pierced lugs optional | H 0.20–0.25, rim Ø 0.12–0.19, wall 5–7 mm, flat base | dark mineral-tempered, burnished #3A322C–#5B4A3C, soot | 1 per house only; B1 step, hearths |
| clay balls | Ø 0.06–0.08, ~380 g | grey-buff #9C8C74, burnt patches, mat print | beside hearths, 3–6 |
| obsidian points / blades / cores | 0.06–0.22 | black, smoky translucent edges | knapping mat on B3 roof; stores |
| obsidian mirror | Ø 0.08, white plaster back | | **graves only — do not show in use** |
| flint blade/dagger | 0.15–0.20 | honey-brown | 1 in B52 |
| polished axe | 0.05–0.10 | greenstone #4E5C4C | B77 floor |
| saddle quern + handstone | 0.45×0.30×0.12 | grey-pink volcanic #8C7F78 | platforms, roofs |
| bone points, spatula, antler flaker | 0.06–0.18 | #D8CBA8 | |
| coiled basket | Ø 0.25–0.45, H 0.2–0.35, coil 8–10 mm | sedge/straw #B79C62 | all houses |
| plaited/twined mat | 1.0×1.5, spiral Ø 0.9 | reed/sedge #BFA76E | platforms, roofs |
| wooden bowl | Ø 0.15–0.20 | maple, oak, ash #7A5A3A | attested in B131 graves; 1–2 |
| hide bags, cord | 0.3–0.5 | #8A6A48 | rafters |
| figurines: quadrupeds (most), abbreviated human | 0.02–0.06 | buff clay | middens, B49. In Level G only 2–3 % are human: no large seated women here |
| stamp seal | 0.04 | clay | becoming common only later; max 1 |
| beads | 3–15 mm | stone, shell, bone, clay; rare copper | on people |
| dung cakes, brushwood, digging sticks, sickle with obsidian/flint blade | | | roofs, B59N, fields |
Food: glume wheat (emmer, einkorn, "new type"), **naked barley**, bread wheat, pea, lentil, bitter vetch, chickpea (rare), wild mustard seed, almond, acorn, hackberry, terebinth, wild plum, sedge tubers.

## 6. Nature

| species | status | place / size / density |
|---|---|---|
| willow/poplar (*Salix*, *Populus*) | charcoal [A] | channel banks, 6–14 m, clumps of 3–8 every 40–80 m |
| elm *Ulmus*, ash *Fraxinus*, tamarisk *Tamarix* | charcoal [A] | with the above, 3–12 m, sparse |
| oak *Quercus* (deciduous), juniper *Juniperus* | charcoal, timber [A] | scattered from 1 km, parkland on hills; **none on the mound** |
| hackberry *Celtis*, almond *Amygdalus*, terebinth *Pistacia*, hawthorn/pear | charcoal, fruit [A] | single trees 3–6 m on dry rises |
| sea club-rush *Bolboschoenus glaucus*; common reed *Phragmites* | seeds, tubers, phytoliths [A] | sedge 0.6–1.0 m in damp hollows; reed 2–3 m in narrow stands |
| wormwood *Artemisia*, chenopods, feather and annual grasses | [A/B] | steppe, 0.2–0.5 m, half dry in June #B5A468 / #8D8F5A |
| wheat/barley | [A] | 0.9–1.2 m, barley #C9AF6A, wheat #A7A55C; 10–30 m plots |
| mound weeds (chenopods, mallow, thistles) | [C] | middens' edges, roofs: few tufts |
- Soil: plain grey-brown silt #9A8B72, damp #6E604C; dried mud pale #B9AB90; clay pits grey #7F7A6C over white marl #DAD5C4; middens #5F5A53 with pale ash #A8A39A and black lenses.
- Birds: ducks and geese (most common), **common crane** *Grus grus* (bones, eggshell, fresh-laid egg at the site), crows, raptors/vultures, bustard (rare); mallard-type ducks on channels; a pair of cranes at 150–300 m; vulture high up. White stork not securely attested: **do not use**.
- Water: turbid olive-brown #7C7458, slow, little reflection ripple; frogs. Unio mussels on bars.

## 7. People and animals

- Density restraint: **~28–34 people** in view range. Average-year estimate for the whole mound 600–800 (Kuijt & Marciniak 2024) against 3,500–8,000 (Larsen et al. 2019). [C]
- Clothing [C/D]: knee-length wraps and tunics of undyed bast cloth #B8A27C–#A58E66, hide wraps/capes #7D5B3D, #5E4630; belts of cord; bone fastener; barefoot or simple hide shoes; beads at neck, wrist, ankle; hair tied or in a knot; men may be bearded (figurine from B79). Leopard skin only appears in paintings — **do not dress people in it**. Skin and hair: brown, dark hair range.
- Men, women and children all do all tasks: the project's published synthesis reports little difference in diet and workload between the sexes; not re-opened for this dossier [C].
- Where: B1 roof — woman spreading grain on a mat; B3 roof — knapper on a hide + child; B113 roof — two people coiling a basket; B77 inside — one person smoothing plaster, one at the hearth; B52 inside — person at quern; B59 kitchen — cooking; SP85 — person tending a small ground fire, dog; P131 — two moulding bricks with clay from a basket [C];
  B49 — empty and quiet; SP271 — person with basket walking; N slope — carrier with water skin/basket of clay; pen — herder, 14 sheep/goats; field — 4–5 reapers/hoers; 3–5 children on roofs.
- Animals: **sheep, hairy not woolly**, brown/fawn with pale belly, rams with curved horns; **goats** with scimitar horns; **dogs** medium, wolf-like/pariah, curled or straight tail; flock of ~40 distant. Cattle: herded cattle arriving around this level (AR 2014, table 10.1 groups North G as "during" introduction) — show **none near the houses**; optional 3–4 wild aurochs at ≥ 700 m by the channel. Wild ass herd (4–6) on steppe ≥ 800 m. Mice. **No cats, chickens, donkeys, horses under control, pigs in pens.**

## 8. Sound

- Underfoot: dry clay roof (dull, slightly hollow), straw/mat rustle, ash and bone grit on midden, packed plaster inside, wooden ladder creak, dry grass, mud suck at the channel.
- Roofs, default: light wind, distant voices, rhythmic grinding, tapping of obsidian (B3), child calls, sparrows/larks, sheep bells **none**, bleating from the N. Interiors: muffled, fire crackle at hearth, quern, drip of light voices from hatch; B49 near silence.
- Channel: frogs (evening/dawn louder), ducks, crane trumpeting (occasional), reed rustle, flies. Morning: larks, herd leaving. Evening: flock returning, dogs, more fires, crickets after 18:30. No music; optional single bone-and-clay rattle — leave out.

## 9. Anachronism blacklist

1. Ground-level doors and streets with façades; shared party walls; white-plastered exteriors. 2. Painted pottery, big storage jars, plates, pottery everywhere (West Mound / Chalcolithic). 3. West Mound houses across the channel. 4. Wool, spindle whorls, dyed kilims, trousers, leopard-skin costumes in daily life.
5. Mellaart's late-published paintings (1980s–90s "kilim" and mother-goddess murals) — considered fabricated or unverifiable; **none used**. 6. The vulture, hunting and "volcano/map" paintings placed in these houses: they come from other buildings and levels (South Area; "map" from Shrine 14, Level VII). 7. "Mother goddess" worship, priests, temples; the splayed reliefs are now often read as bears; none is attested in these houses, so none shown.
8. The seated woman with felines (from a later level, grain bin, Level II). 9. Plough, yoked oxen, cart, wheel, irrigation canals, draught or pack animals. 10. Metal tools (only tiny copper/lead beads). 11. Woolly sheep, bells, cats, chickens, donkeys, camels. 12. Lush swamp around the mound; palms, cypress, olive, sunflowers, maize. 13. Erupting Hasan Dağ. 14. Chimneys, glass, lamps on walls, torches. 15. Defensive wall. 16. Human skulls on display; bodies exposed to vultures.

## 10. Uncertainties and what the build does

| question | handling |
|---|---|
| Were these houses exactly contemporary? | Shown together; compromise stated in `content.ts` |
| Roof heights, hatch size, parapet, steps | plausible values, grade C/D; hatch wide enough to climb |
| Upper storey/loft (B79, B80 yes; B77 possible) | not built; info point `b77-loft`; hooks and hanging stores only |
| Which wall painting was visible | B1 panel half re-plastered; B77 hands under a thin coat; geometric panels fragmentary |
| Form of B1 west-wall relief | damaged boss only |
| Small head over niche in B77 (ram/calf/sheep) | neutral short-muzzled sheep-like head, no large horns |
| B131 plot surface | packed burnt rubble, few finds; grade B |
| River courses, fields, pen, infill | invented by rule, labelled C/D |
| Clay ball use | lying by hearths, no boiling shown |
| Clothing | plain undyed; text says conjecture |
| Population | modest crowd, mixed inhabited and empty houses |
| Map or leopard skin | both readings given at the Hasan Dağ viewpoint; painting itself not reproduced |
| Smoke | thin plume from ~60 % of hatches, interior haze light (real PM2.5 18,000–150,000 µg/m³ in the replica) |

**Info point anchors (x, z; y = surface):** roofs 0.5,0.5 (B1 roof) · roof-surface 11.0,4.0 (B3 roof, broken edge) · neighbours-unknown 12.9,−5.5 (B102 roof) · b1-ladder 1.4,1.6 · b1-burials −2.4,−2.3 · b1-painting −3.2,−2.4 (W wall) · kinship* 1.1,−0.4 (E platform) · b131-plot −1.0,3.8 ·
space-85 6.0,4.2 · b77-horns 1.7,8.6 · b77-hands −0.1,7.7 (N wall) · b77-hearth 0.9,11.5 · b77-store −2.7,9.3 · b77-loft* 2.8,9.1 (pillar) · b52-bull 0.9,21.7 · b52-bins 2.5,18.4 · b52-mustard* 2.7,19.2 · b49-hands* 8.8,20.5 (platform face) · b59-large −13.1,28.4 · space-271 3.0,27.2 ·
obsidian 10.5,6.6 (B3 roof) · pot 5.5,15.5 (B113 roof cooking mat) · cloth* −0.5,15.5 (B108 roof, drying line) · river −10,−150 · flocks −14,−92 · hasan-dag 12.5,1.0 (B128 roof, faces az 66°). * = hidden.

## 11. Textures (Poly Haven, CC0; thumbnails viewed)

| use | id | tint (multiply) | tile m |
|---|---|---|---|
| interior white plaster (walls, N/E platforms) | `patterned_clay_plaster` | #FFFBEF, lift brightness ~1.35, low normal strength | 2.0 |
| worn/grey-buff floor | `clay_floor_001` | #CFC3AE | 2.0 |
| roof clay | `dirt_floor` | #D9C7A6 | 2.1 |
| mud render, step blocks, ovens, bins | `clay_plaster` | #DCCBAF | 2.0 |
| mudbrick faces | `clay_plaster` on modelled/normal-mapped courses 0.80×0.09 | brick #C9A273, mortar #8A8378 | 2.0 |
| midden, yards | `brown_mud` | #B5ADA2 | 1.3 |
| ash, fire spots, burnt rubble plot | `burned_ground_01` / `excavated_soil_wall` (red rubble) | #C8C0B6 / #D8A58A | 1.0 / 2.0 |
| plain, dry soil, paths | `dry_mud_field_001` | #D6C6A4 | 3.0 |
| cracked mud at channel margin | `dry_ground_01` | #CDBE9F | 4.0 |
| tilled plots | `farm_soil` | #C9AE8C (desaturate) | 2.0 |
| dry steppe grass ground | `withered_grass` | #CFC38F | 2.0 |
| reed layer, mats, brushwood covers | `reed_roof_04` | #E0CF9A | 2.5 |
| poles, posts, ladders | `wood_trunk_wall` | #C7AE8C | 1.25 |
| cloth | `hessian_230` | #D8C7A3 | 0.27 |
| hide | `brown_leather` (roughness +0.3) | #C9A683 | 0.4 |

## 12. Sources: opened, and not opened

Opened and used: AR 1993–2017 (texts of 2005–2017 complete; 1994, 1996, 1997, 1998, 2000, 2001 area reports), Ayala et al. 2017, 2021, 2022; Schmitt et al. 2014; Larsen et al. 2019 (accepted manuscript); Loudon et al. 2023; Shillito et al. 2022; SRTM tiles.
Abstract or catalogue record only, used for no more than it states: Bogaard et al. 2009; Twiss et al. 2008; Meece 2006; Carter et al. 2006; Russell et al. 2005; Russell & McGowan 2003; Yüncü et al. 2025; Kuijt & Marciniak 2024; Rast-Eicher et al. 2021; Bayliss et al. 2015; Hodder 2014 (vol. 7); Mellaart 1967 (known through citations in the reports).
Not verified: exact pigment shades, horn spans, hatch sizes, crop height, bird numbers — all working values, C/D.
