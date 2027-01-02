# Athens — the Classical Agora, June 415 BCE — build dossier

Tags: **[P]** published measurement I read in the cited report · **[D]** derived by me from a published plan, OSM footprints or SRTM ·
**[E]** my estimate, no measurement behind it. Everything untagged in a table row takes the row's tag.
Source keys (XIV, S71 …) are listed in §12. Evidence grades A–D as in `types.ts`.

## 1. Setting

- **Date: about a week after the mutilation of the herms, June 415 BCE, before the Sicilian fleet sails.** Exact day disputed (late May to
  mid-June; 7 June is often quoted); text evidence Thuc. 6.27–28, Andok. 1.36–62.
- **Why this week.** It is the only fixed, dated moment that the excavated objects themselves seem to touch: a fresh herm head thrown into the
  Crossroads Enclosure before c. 400 (S 2452), another with a dowelled replacement nose (S 211). It also fixes the building state:
  Hephaisteion cult statues just installed (accounts 421–415), its casting pit just filled; Tholos roof still the first one (burned late in the
  century); Royal Stoa still **without** its projecting wings (c. 410–400); Stoa of Zeus usable, new; New Bouleuterion not yet a building.
- **Time: 09:15 default** — the hours when the "agora is full". Faces of the west row (they look E to ESE) are lit frontally; the Acropolis is side-lit.
  Secondary lighting: 06:30 (cool, shutters down), 18:15 (warm light on the N and W sides of the Acropolis; square emptying).
- **Coordinates** of origin: 37.97609 N, 23.72265 E, ground ≈ 51.5 m above sea level [D].
- **Sun** (lat 37.98°, declination 21–23°): noon altitude 73–75°; 06:30 alt ≈ 19° az ≈ 77°; **09:15 alt ≈ 52° az ≈ 102°**; 18:15 alt ≈ 10° az ≈ 290°.
  Azimuth clockwise from north. Sunrise ≈ 04:50, sunset ≈ 19:15 solar time.
- **Climate**: dry early summer, afternoon high about 28–30 °C, night about 18–20 °C, rain rare (approximate modern normals, not looked up for
  antiquity). Light N–NE breeze. Haze low in the morning, dust later.

## 2. Site plan

Frame: `x = east, z = south, y = up`, metres; origin = arrival on the Panathenaic Way where it enters the NW corner of the square, looking SE (bearing 150°).
**Yaw** = three.js `rotation.y` in degrees for a model whose **front faces +Z**; its width runs along X. A front with yaw 90 faces east, 180 north, −90 west.
Plan source: XIV Pl. 5 (Travlos, late 5th c.) scaled at 2.77 px/m and checked against OSM footprints of three buildings (agreement ≈ 2 m); NW corner from S84 fig. 3.
So treat positions as ±2 m, NW corner ±1 m.

### 2.1 What was moved
- **Nothing on the square has been moved.** North–south the real square is 250 m; that is larger than the 200 m guideline and is kept because the spacing is the argument of the place.
- **House C** stands on the Street of the Marble Workers at true local (−169, 261); built at **(−80, 196)**, i.e. 110 m closer, same street, same side, same orientation.
- **House of Mikion** true (−81.5, 235); built at **(−55, 184)**, 58 m closer, same block as Simon's house, same orientation.
- Omitted between them: unexcavated or later ground. House D, the plateia, Poros Building and Piraeus Street are not built.
- If budget fails: drop, in this order, east half of South Stoa I interior, SE Fountain House interior, east-side houses (to cards).

### 2.2 Structures
H = ground to eaves unless stated. Wall = thickness. Colours are base albedo; §3 has the palette.

| id | centre x, z | size (front × depth) | yaw | H / wall | roof | material, colour | openings |
|---|---|---|---|---|---|---|---|
| stoa_basileios [P] | −26.7, −3.0 | 17.72 × 7.57 | 68 | 4.3 [E] / 0.45 [E] | gable, tiles, painted eaves; akroteria | yellow poros, white stucco on columns; #D8C38E | open front: 8 Doric cols between antae @1.92; one step |
| stoa_poikile [P: W end, depth, spacing; D: length] | 24.7, −35.7 | 48.5 × 11.5 (stylobate) | 15 | 5.6 [E] / 0.66 | gable | hard tan poros #CDB78C, marble metopes | open S front, 23 cols @1.998; W end closed, 4 steps W, 3 steps S |
| altar_ourania [P] | −11.6, −28.0 | 5.08 × 2.40, long axis N–S | 90 | 1.3 [E] | none | bluish limestone sill 0.27 h, white island marble #ECEAE2 | priest faces E |
| eridanos [D] | line (−17,−13) → (11,−19) → E | channel ≈ 2 wide, 1.5 deep [E] | — | — | slabs where roads cross | rubble/ashlar poros | water 0.1–0.2 deep |
| crossroads_encl [P] | −6.0, 10.0 | 2.75 × 2.94 | 75 [D] | 1.22 | open | poros slabs, 4–5 a side, coping; limestone boulder inside | none |
| crossroads_well [D] | −6.5, 6.3 | ø 1.0 | — | 0.5 | — | stone/terracotta curb | — |
| stoa_zeus [P] | −39.0, 28.0 | 46.55 × 18 over the wings | 78.6 | 6.9 [E] / 0.6 [E] | gable; wings prostyle with pediments; marble sima, Corinthian tiles | Pentelic columns #EFE7D6, poros walls #D3C29C, dark lowest step #8F979C | open E front; statue base between wings |
| zeus_statue [D] | −32.0, 30.0 | round base ø ≈ 4 | 90 | statue ≈ 3 [E] | — | bronze on marble | — |
| altar_zeus [D] | −20.6, 32.5 | 3.6 × 1.6 [E] | 90 | 1.2 [E] | — | poros, stuccoed | — |
| altar_12_gods [P] | 12.2, 24.0 | 9.05 × 9.86 (E–W × N–S) | 90 | parapet 1.0 [E] | open | grey poros sill, poros posts, thin marble panels | W 1.37 m, E; 8 posts a side @≈0.97 |
| leagros_base [P] | 6.9, 24 | 1.2 × 1.0 [E] | −90 | 0.45 | — | Pentelic, **no statue** | — |
| eschara [P] | 8.6, 35.0 | curb 1.76 × 3.77 inside a wall ≈ 6 × 7 [D] | 90 | wall 0.9 [E] | open | poros | W |
| starting_line [P; z D] | x 17.5 → 36, z 24 | 5 found bases + 6 restored, 0.47 sq @1.85 | — | flush, +0.03 | — | poros, socket 0.12 sq | posts out |
| tyrannicides [C] | 40, 76 | base 1.9 × 1.0 × 0.8 [E] | 0 | figures ≈ 1.95 | — | bronze; Pentelic base, 2-line couplet | — |
| kolonos_seats [P; size D] | −58, 66 | 4 rows, 36 long, tread ≈ 0.8, rise ≈ 0.35 | 79 | — | — | poros | — |
| hephaisteion [P] | −108.8, 54.5 | 13.71 × 31.78 (stylobate) | 79.4 | ≈ 7.7 to cornice, ≈ 10.4 to apex [E; col. H 5.71 commonly quoted, not re-read] | gable, marble tiles | Pentelic; sculpture Parian; lowest step poros | 6 × 13; cella door E |
| casting_pit [P] | −133, 66 | ≈ 4 × 3 | — | filled, slight hump | — | brown fill, sand, clay-mould fragments | — |
| old_bouleuterion [P] | −49.5, 103.6 | 23.30 × 23.80 | −10 | 6.5 [E] / 0.8 [E] | hipped or gabled, 5 inner supports | yellow poros #D8C38E, mudbrick above [C] | S vestibule 6.20 deep, 3 openings |
| new_bouleuterion_cut [P: later plan; C: state] | −72.5, 103 | 17.5 × 22.5 rock-cut level | −10 | scarp W 3–5 [D] | — | cut bedrock #B7A98A | open |
| tholos [P] | −62.5, 135.7 | inner radius 8.45, wall 0.72 | 90 | wall 4.5 [E] | cone 29°, diamond tiles, no oculus, no porch | grey poros below, mudbrick above, white stucco | 1 door E, 1.6 [E] |
| tholos_kitchen [D] | −56, 125 | ≈ 6 × 4 | 180 | 2.6 [E] / 0.45 | shed, tiles | mudbrick on stone socle | W |
| horos_1 [P] | −35.4, 146.5 | post 0.31 × 0.18 [E] | 135 | 1.20 tall, ≈ 1.0 showing | — | white island marble, bluish streaks | inscribed NE face |
| horos_2 [P] | −37.6, 168.0 | same | 90 | 0.68 showing | — | same | retrograde |
| great_drain [P] | (−16,20) → (−34,144) | 1.0 × 1.0 inside | — | — | poros slabs flush with road | grey breccia polygonal walls | one slab lifted at (−26, 88) [D] |
| simon_house [P: court; C: rest] | court −40.5, 153 | court 5.40 × 5.30; S room 5.3 × 4.4 [E] | 50 | 2.7 / 0.45 | shed N side, tiled S room | mudbrick, polygonal limestone socle | street door NE |
| mikion_house [P: SE wall, court; C: rest] | −55, 184 | 19.75 × 9.5 | 37.6 | 2.8 / 0.50; socle 0.55 | tiled, inward | as above | SE street door; yard open |
| house_c [P] | −80, 196 | E 18.40, W 15.90, N 17.10, S 14.40 | north side normal at bearing 33.5 | 2.9 / 0.45 | tiled, pitched to court; one storey | as above | street door NW corner 1.2; shop door NW |
| strategeion(?) [P plan, C name] | corners (−90,154) (−75,166) (−93.5,185) (−104,169) | — | — | 4 / 0.6 | tiled | poros/mudbrick | facade only |
| eponymoi_early [P] | −32, 176 | 9.70 × 2.35 | 90 | base 1.0 + figures 1.9 [E] | — | poros/marble; 10 bronzes | low rail, whitened boards |
| rect_peribolos ("Heliaia", perhaps the Aiakeion) [P] | −16.5, 204 | inside ≈ 30.3 × 26 | 183.6 | 3.0 [E] / 0.48 | **open to sky** | Aeginetan poros, saddle coping with painted hawksbeak | N, 12.1 m stair; E small |
| south_stoa_1 [P] | 50, 219 | 80.5 × 14.9 | 169.6 | 4.9 + upper storey (see §10) / 0.45 inner | gable | poros columns stuccoed; mudbrick walls | N front: 45 cols @1.745; 15 doors 1.20 |
| stoa_terrace [D] | (7,197) → (93,213) | wall line | — | 1.5–2 | — | polygonal limestone | steps at (4, 204) |
| se_fountain [P] | 100, 234 | 18.20 × 6.80 | 166.4 | 3.8 [E] | gable or shed | grey hard poros, thin marble basin floors | N, 3 cols [C] |
| ne_shelters [P: remains; C: form] | 110, 51 (±14) | 6–8 huts 4–6 m | — | 2.3 | lean-to, tile/brush | mudbrick, reused stone | W; facades only |
| east_houses [C] | x 95–140, z 70–190 | rows 8–12 m | −55 | 2.8–5 | tiled | plastered mudbrick | facades only |

### 2.3 Roads and ground
- **Panathenaic Way**: centreline (−14,−16) → (0,0) → (23,20) → (60,72) → (118,160) → (171,247); 20 m wide at the NW, 12–15 m in the square [P width NW]. Packed gravel,
  rutted, **no paving**. Two open poros gutters (0.25 wide) meet at the NW point of the square just S of the arrival.
- **West street**: (−10,−8) → (−19,20) → (−37,144), 7–9 m; drain slabs along its E side. **Street of the Marble Workers**: (−36,147) → (−134,227), 4 m. **East fork**: (−36,147) → (−42,170) →
  (−56,190) → (−83,238), 5–7 m. **South street** behind the Peribolos and South Stoa, 5–6 m, ≈ 4.5 m above the stoa floor.
- Ground heights y (interpolate smoothly; origin y = 0 ≙ 51.5 m a.s.l.). Published tie points in bold, rest [D/E]:

| point | y | point | y |
|---|---|---|---|
| Eridanos water | −1.9 | Kolonos top, temple ground | 16 (stylobate 17) |
| Royal Stoa floor | +0.3 (ground −0.1) | Old Bouleuterion floor | 5.0 |
| **Stoa of Zeus floor** | **+3.3 (3.02 above Royal Stoa floor)** | Tholos floor | 5.3 |
| Poikile street / stylobate | −0.1 / +0.8 | **Eponymoi area (4th-c. sill 56.35)** | **4.9** |
| Altar of the Twelve sill | 1.0 | Horos 1, Simon | 6.0 |
| Square centre (40,90) | 4.0 | Mikion yard / House C court | 7.6 / 8.4 |
| Way at (118,160) | 10 | Peribolos floor | 7.5–8.5 |
| Stoa terrace | 11 | **South Stoa lower floor** (upper ≈ 69.44, ceiling 4.35) | **≈ 13.2** |

- The Kolonos slope between the seats (x −60) and temple (x −92) climbs 10 m in 32 m: terraced earth, outcrop, zigzag path; no stair (the axial stair is Roman).
- **Walk boundary**: N at the Poikile back wall and street stub (−6,−38); E edge of the Way; S at the South Stoa rear wall; W at (−142, z); SW street stopped by a parked ox-cart at (−100,202).

### 2.4 Far landscape
Bearings from origin. Heights are modern (Classical surface lower in town, same on the rocks) [D: coordinates + SRTM].

| feature | bearing | distance m | top, m a.s.l. | build |
|---|---|---|---|---|
| Areopagus | 174° | 410 | 115 | bare grey limestone crag, schist skirts, paths, houses to z ≈ 330 |
| Acropolis plateau | 141–160° | 530–650 | 156 | sheer 30–40 m cliffs N side; crenellated poros N wall with reused column drums in it |
| Propylaia | 155° | 530 | — | finished marble, walls with lifting bosses; no NE/SE halls |
| Nike temple | 159° | 550 | — | tiny, 4 Ionic cols; complete |
| Athena Promachos (site) | 151° | 544 | +7.5–9 m figure | bronze, spear tip and helmet crest catch sun |
| Erechtheion | 143° | 555 | — | walls up, **no roof**, scaffold |
| Parthenon | 145° | 614 | roof ≈ 172 [E] | W front + N flank visible, painted |
| Pnyx | 217° | 590 | 109 | terrace, assembly slope faces N |
| Hill of the Nymphs | 232° | 505 | 104 | houses on lower slope |
| Philopappos (Mouseion) | 187° | 980 | 147 | bare, **no monument** |
| City wall + Dipylon | 313° | 470 | 48 | mudbrick on stone, 8–10 m [E] |
| Lykabettos | 70° | 1900 | 277 | steep cone, sparse pine and scrub |
| Hymettos | 113° | 8 900 | 1026 | long level ridge, violet at dusk |
| Pentelikon | 51° | 18 800 | 1109 | broad pyramid, small white quarry scar |
| Parnes | 359° | 21 900 | 1413 | dark forested wall |
| Aigaleos | 295° | 8 500 | 468 | low ridge; olive plain of the Kephisos before it |

City fabric between: 1–2 storey courtyard houses, tiled, 3–7 m, narrow crooked lanes, grey-brown to cream walls. The sea is not visible from the square.

## 3. Construction

- **Ashlar**: blocks ≈ 1.20 × 0.45–0.49 × 0.45–0.65, dry-jointed, iron double-T clamps in lead (never visible on a finished wall except on robbed blocks). Orthostates 0.94 high in the Poikile back wall.
- **House walls**: mudbrick ≈ 0.45 × 0.45 × 0.075 on rubble or polygonal limestone socles 0.15–0.55 high, 0.45 thick; mud plaster with lime wash. Rain-splash band 0.3 m above socle, brown-stained.
- **Roofs**: timber purlins/rafters, **Lakonian** pan-and-cover tiles on houses (pan ≈ 0.45–0.50 wide, ≈ 0.9 long, cover 0.2 [E]); **Corinthian** flat pans with pitched covers on public
  buildings; painted eaves tiles (maeander on face, lotus-palmette on soffit, palmette antefixes: Royal Stoa). **Tholos**: lozenge-shaped tiles scaling up a cone, special triangular eaves tiles, double braid and palmettes.
- **Floors**: packed clay, yellowish-brown, in every stoa, Tholos and house. No mosaics, no paving. South Stoa room V: pebble-cement border for couches.
- **Doors**: two-leaf plank on pivots, 1.10–1.20 wide, ≈ 2.1 high, wood #6F553B, bronze ring or nail bosses on public doors only. Windows small, high, shuttered; no glass.
- **Wear**: column feet rubbed to 1.2 m; benches polished; road dust on lowest two steps; soot above lamps and hearths; swallows' nests under eaves. Buildings are 5–60 years old, not ruins.

Palette (base albedo):

| surface | hex | surface | hex |
|---|---|---|---|
| Pentelic marble, new | #EFE7D6 | Egyptian blue, fresh / sun-aged | #2F5C9E / #4B73A4 |
| Parian marble | #F3F0E7 | azurite/green accent | #3F7A68 |
| Hymettian grey-blue marble | #A3ABB0 | hematite red | #8E3626 |
| Eleusinian dark limestone | #33363A | yellow ochre | #C89B45 |
| hard tan poros | #CDB78C | gilding accent | #C9A24A |
| yellow Piraeus stone | #D8C38E | white stucco | #EDE4CF |
| Aeginetan poros | #D3C29C | lime-washed house wall | #E6DAC0 |
| Acropolis limestone | #A9A296, pink veins #B79A88 | exposed mudbrick | #A98256 |
| bronze, kept oiled | #8A5A2E | tile body / black-brown wash | #B0603C / #43322B |

**Painted architecture — rule for the build.** Columns, architrave and wall faces stay stone or stucco white. Blue: triglyphs, mutules, regula. Red: viae/soffit between mutules, taenia, background
of sculptured metopes and pediments. Mouldings: leaf and egg-and-dart in blue/red with thin gold or ochre. Evidence: pigment traces on the Parthenon (Egyptian blue, azurite, red ochre, red lead) and Propylaia
(POLY22) = B; transfer of the scheme to the Hephaisteion and the stoas = C. Saturation 70 %, never glossy. Herms: hair/beard red-brown, lips red, eyes dark = C.

## 4. Interiors

**Royal Stoa** 16.63 × 6.02. Clay floor. 4 inner Doric columns ø 0.42 @3.20 (16 flutes). Bench 0.79 deep along N, W, S walls. In front, two or three stone thrones; the **lithos**, one slab of hard tan limestone 2.95 × 0.95 [P] × ≈ 0.4 [E], rough quarry sides, top polished by feet, on the step towards the N end
(oath stone; it may have been shifted slightly when the wings were built). One table, stool, writing tablets for the king archon. No wings, no inscribed law walls.

**Stoa Poikile** 46.5 × 9.5 inside. 11 unfluted Ionic columns ø 0.60→0.50, first 4.25 m from W edge, 4.0 apart, marble capitals with painted egg-and-dart; wall bench 0.45 × 0.45. Four paintings on wooden panels, hung above 1.8 m, each ≈ 6–10 m
long × 2.2 [E]: Oinoe; Amazons (Mikon); Troy taken (Polygnotos); Marathon (Mikon/Panainos). Style: figures at several ground levels on pale ground, four-colour palette + blue, no perspective; paint them deliberately sketchy
and label as D. Bronze shields from Pylos ø 0.83–0.95, coated in pitch (dark), nailed on the rear wall between pictures. Idlers, a juggler's mat.

**Stoa of Zeus** 43 × 10.5 + wings. Outer Doric lower ø 0.786 fluted; inner Ionic ø 0.686 unfluted. Benches round the walls. Sloping rafters visible. Plain stippled walls (Euphranor's paintings and the recorded dedicated shields are later: leave both out).

**Hephaisteion** pronaos (2 cols in antis), cella ≈ 6 × 12 with interior two-storey Doric colonnade (3 sides), opisthodomos. Pedestal of dark Eleusinian limestone across the nave with white applied figures; on it bronze **Hephaistos** (left, tunic, cap, staff/hammer, slight limp) and
**Athena** (right), ≈ 2.4 m [E]. Scaffold poles and a timber crate stacked in the N aisle. Door open so that morning light reaches the statues. Visitor stops at the threshold grille line; cella enterable.

**Old Bouleuterion** S vestibule 6.20 × 22; chamber ≈ 22 × 15.5; 5 supports; wooden tiered benches on three sides, speaker's platform and small altar S, seated marble Mother of the Gods [C position] with lion. Lots urn, water jar.

**Tholos** ø 16.9; 6 unfluted poros columns ø 0.60 in two groups of three; low wooden couch-bench round the wall for ~50 (arrangement C); tables; black-glazed cups marked ΔΕ; standard weights of bronze/lead and clay measures in a chest. No central altar. Kitchen: eschara, chytrai, charcoal, water jars.

**South Stoa I** outer walk 4.3, inner 22 cols @3.49, rooms 4.86 × 4.86, door off-centre (E). Room V open: 7 couches 1.9 × 0.85 on border, 3-leg tables, lampstand, krater. Room VIII with anteroom. Others: shut doors, one with an official counting coins behind a table.

**Simon's house** court 5.40 × 5.30, N shed on one post: low bench, last, knives, awl, hides, a tray of hobnails (head ø 10–15 mm) and bone eyelets (ø ≈ 15–20 mm); floor scattered with them. Well (curb ø 0.9), rubbish pit lid. S room: bed, chest, lamp, black cup (name on foot).

**House of Mikion** rooms round a court with well. Yard: two half-worked Pentelic blocks (0.6 × 0.5 × 1.2), a herm shaft awaiting head, a small relief, emery, points/claw chisels/drill with bow, mallet, timber sledge, bone stylus 0.10 [E]; white chips and dust over the whole floor (#E4DFD2).

**House C** (Young fig. 5 numbering)
1 passage 2.00 wide · 2 court 6.25 × 5.00, earth floor slightly above rooms, well, small altar, vine on a pole · 3 "andron?" 6.60 × 4.45, door 1.10; 5–7 couches against plastered walls with red dado (dado C; **no raised border was found**) · 4–5 store: pithoi, hydriai, baskets ·
6 bath with own drain: terracotta hip-bath · 7 kitchen [C]: portable brazier, chytra, lopas, mortar, grindstone · 8 unexcavated → shut door · 9 loom room 4.50 × 3.70, door 1.10: warp-weighted loom 1.8 × 2.0 with 20 weights, wool basket, stool, spindle ·
10–11 off passage: bed, chest · 12 shop with own street door, floor +0.9 m: shelf of pots.

## 5. Objects
- Herms ×16 at NW corner and before the Royal Stoa: shaft 0.33 × 0.28 × 1.45 + head 0.32, marble on 0.3 m bases. 13 with hacked faces (some with broken genitals), fresh white scars; 1 wrapped in cloth, 1 on rollers, 1 intact.
- Whitened boards (leukomata) 0.8 × 0.6 on rail at Eponymoi. Banker's table with coin tray (owl tetradrachms ø 24 mm, 17.2 g). Lead/bronze weights. Water clock: **not here** (4th c.).
- Stalls: trestle boards 1.8 × 0.7, wicker screens, awnings 2.5 × 2.5 undyed wool/linen, baskets ø 0.4–0.6, transport amphorae 0.6–0.7 h, pithos 1.1, hydria 0.40, chytra 0.22, lekane, skyphoi, lamps 0.09.
- Market goods in June: barley meal and loaves, onions, garlic, lettuce, cucumbers, broad beans, dried figs, cheese, salt fish, fresh small fish, eels, wreaths, ribbons, olive oil, wine, charcoal, wool.
- Vehicles: two-wheeled mule cart, ox cart with solid or crossbar wheels; stone-hauling sledge; pack saddles. Tripods, portable altars, olive-wood stool, folding stool, ladders.

## 6. Nature
- **Trees**: *Platanus orientalis*, Kimon's planting (Plut. *Kim.* 13.8; attested, positions unknown), ~55 years old: 14–18 m, trunk ø 0.6–0.8; 9 trees: 5 along the west street, 4 N of the orchestra. *Laurus nobilis* 4–5 m ×4 and *Olea europaea* 5–6 m ×3 S and W of the Twelve Gods
  (pits found there are 4th c. → C). *Ficus carica*, *Punica granatum* (June: red flowers), *Vitis vinifera* in courts. *Cupressus sempervirens* few, on slopes. *Nerium oleander* (pink) in the Eridanos bed. *Pinus halepensis* on Lykabettos and Hymettos.
- **Scrub, dry grass** on Kolonos and Areopagus: *Quercus coccifera*, *Pistacia lentiscus*, *Sarcopoterium spinosum*, *Thymbra capitata* (purple, June), *Capparis spinosa* on rock (white flowers), *Hordeum murinum*, *Avena*, dry *Asphodelus* stalks, *Malva*, thistle. Cover 40 %, straw-coloured.
- **Hephaisteion has no garden**: planting pits are 3rd c. BCE.
- Attica in general: open pine, maquis, grassland and spreading olive in Geometric–Classical pollen at Vravrona (KOULI12).
- **Ground**: trodden gravel and silt, #C9B690 dry; slope soil #A98A63; bedrock a soft pale marl/schist #B7A98A on Kolonos, hard grey limestone on Areopagus and Acropolis.
- **Water**: Eridanos a thin summer stream, grey, used as a drain. **Weather types**: clear; hazy; one short thunder shower at most; no fog, no snow.

## 7. People and animals
- 45–60 figures visible; 70 % men. Clusters: herms (8, agitated), Royal Stoa steps (5), money tables (6), stalls (14), Eponymoi notice rail (5), Tholos door with armed guard (3), Simon's (3), Mikion yard (3), fountain (4 women with hydriai), altar of the Twelve (2).
- **Citizens, metics, slaves cannot be told apart by dress** reliably; do not label. Working men: *exomis*, one shoulder bare, undyed #D9CBA9, brown #8B6B4A, grey; *pilos* cap. Older men: *himation* over bare chest, white to cream, purple-brown or saffron border, staff. Young horsemen: *chlamys*, *petasos*.
  Women: *peplos/chiton* + *himation* over head; red #9A4032, ochre, blue-green, violet-brown; patterned bands. Children short chiton. Many barefoot. Men bearded, except the young.
- One or two public archers ("Scythians", state slaves) in patterned trousers and pointed cap: presence B, outfit C.
- Tasks: chipping marble, punching leather, grinding, weaving (indoors), sweeping, carrying amphorae on shoulder, reading notices, weighing, roping a herm.
- **Animals**: donkeys ×3, mules ×2, ox pair ×1, lean smooth-coated dogs ×4, goats ×5 (by the altar), cavalry horses ×2 (small, 1.35–1.40 m, no stirrups/saddles) near the herms, hens ×8. Birds: swallows, swifts, house sparrows, crows, rock doves, kite overhead, little owl at dusk. Cats: none.

## 8. Sound
- Underfoot: gravel (square, streets), packed clay (all interiors), stone (steps, drain slabs, temple), marble chips (Mikion yard), dry grass (slopes).
- 06:30 cocks, swallows, distant cart, doors unbarred, water at the SE fountain. **09:15** market murmur loudest at (20–60, 40–90), coin clink, donkey bray, hammer on marble at (−55,184) in groups of 5–7, leather mallet at Simon's, flute far off, sparrows; cicadas start with heat (in planes).
  18:15 thinner voices, cicadas, swifts, dogs, lamps being set out; owl after dusk. Indoors: −8 dB, close reverb; Tholos long flutter (cone); Poikile soft.
- No bells from buildings, no amplified crowd chant.

## 9. Anachronism blacklist
Stoa of Attalos, Middle Stoa, South Stoa II, Metroon colonnade, Odeion of Agrippa, Temple of Ares and altar, SW Fountain House, Mint (c. 400), Square Peristyle, Library of Pantainos, Hadrianic library/arch, Tower of the Winds, Philopappos monument, Herodes Atticus odeion, stone Theatre of Dionysos tiers, Panathenaic stadium ·
Royal Stoa **wings** and law stelai (c. 410–399) · Tholos porch and central altar · long 4th-c. Eponymoi enclosure · Hephaisteion garden and axial stair · paved Panathenaic Way · finished Erechtheion, Karyatid porch under scaffold-free sky · white unpainted temples · ruins, broken columns ·
togas, laurel-crowned crowds, Corinthian-helmeted street guards, stirrups, horse collars, barrels, glass windows, coins with portraits, paper/books bound, chairs at dinner, lemons, oranges, tomatoes, peppers, maize, potatoes, prickly pear, agave, eucalyptus, bougainvillea, cats as street animal ·
Euphranor's paintings, Stoic philosophers in the Poikile, Plato's Academy crowd, water clock, kleroterion slabs, silver owls in heaps.

## 10. Uncertainties and how the build handles them
1. **Poikile identity and length.** Excavators favour Poikile; some say Stoa of the Herms. Length: at least 48 m; east end unexcavated. → 48.5 m, 11 inner columns, label B.
2. **Poikile paintings**: only descriptions. → generalised compositions, D, no claim of likeness.
3. **Stoa of Zeus**: begun c. 430, perhaps finished after 421. → complete, **without** Nike akroteria.
4. **Herm positions**: bases in front of the Royal Stoa are 4th c. or later; the concentration at the NW is textual and by finds. → clusters, C.
5. **Extent of damage**: Thucydides: "most" herms, faces; genitals only hinted in comedy. → faces always, genitals on a few.
6. **New Bouleuterion**: last quarter of 5th c., start date unknown. → men cutting the scarp, roped off, C. Easy to hide (flag `newBouleuterion`).
7. **Old Bouleuterion** interior and roof. → benches by analogy, C. Roof support of Tholos: outer/inner arrangement C; no oculus shown.
8. **Rectangular Peribolos** = Heliaia or Aiakeion. → open walled court, sign says both.
9. **Eponymoi c. 430–425**: foundation under later stoa; statue order and looks unknown. → generic bronzes, C.
10. **South Stoa upper storey**: possible, facing the S street. → closed shutters on S side only, C.
11. **Starting line or voting enclosure** (Camp 2015 found more posts, ≈ 12 × 15 m). → only bases with posts removed; label gives both.
12. **Erechtheion state in 415**: known from the 409/8 survey, start date debated (430s / 421 / later). → central walls and maidens' porch standing, no roof, scaffold, C.
13. **House C**: first-phase plan solid, room functions mostly Young's guesses; moved 110 m. → graded per room.
14. **Simon**: cup, hobnails, place = A; that he is Socrates' cobbler = Diog. Laert. 2.122, B.
15. **Plane trees**: planting attested, positions D. **Stall layout**: D.
16. **Levels**: few published; rest from modern SRTM minus fill. Good to ±1.5 m, feel right, not survey.
17. **Paint**: see rule in §3; offer a label at the Hephaisteion explaining traces versus transfer.

## 11. Texture shortlist (Poly Haven, CC0; thumbnails viewed, 1k diffuse averaged to set tints)
`gain` multiplies the tint (Color may exceed 1 in linear space) so the mean lands on the target.

| use | id | target | tint × gain | tile m |
|---|---|---|---|---|
| open square, yards | stadium_limestone_gravel_floor | #C9B690 | #FFFFEC × 1.26 | 2.0 |
| streets, Way | gravel_ground_01 | #B9A47E | #FFFCF3 × 1.69 | 3.0 |
| slope soil, pits | dirt_floor | #A98A63 | #EDFCFD × 1.0 | 2.07 |
| clay floors | clay_floor_001 | #BFA26B | #EDFDFF × 3.15 | 2.0 |
| stucco, lime wash | beige_wall_001 | #ECE2CC | #E2F4FF × 3.2 | 3.0 |
| poros ashlar (jointed) | sandstone_blocks_08 | #D3C29C | #F5FDFF × 1.9 | 3.0 |
| poros, plain (columns, steps) | worn_rock_natural_01 | #CDB78C | #EEF9FF × 1.8 | 2.0 |
| marble, all (fine grain + own faint vein map) | plastered_wall_04 | #EFE7D6 | #FFFCEE × 3.2 | 3.2 |
| rubble socles, house stone | stone_wall | #B0A58F | #EEF7FF × 1.4 | 2.0 |
| mud plaster, mudbrick | clay_plaster | #B08C60 | #FFFEFF × 2.6 | 2.0 |
| Acropolis/Areopagus rock | rock_boulder_dry | #A9A296 | #F0F9FF × 1.16 | 1.8 (×6 far) |
| dry grass slopes | withered_grass | #B8A06C | #FBFFD3 × 1.2 | 2.0 |
| doors, trestles, beams | weathered_planks | #7A6148 | #FFF1CD × 2.4 | 2.0 |
| awnings, cloth (source is blue: desaturate first) | rough_linen | #E6DCC4 | after desaturation × 1.5 | 0.27 |

Roof tiles: no suitable CC0 set (all are Roman/Spanish barrel tiles). Generate normal/height procedurally for the three forms in §3, albedo `sandstone_cracks` × #E2CCC9 (#B9805A). Bark: `bark_platanus` (1.5 m) × gain 4. No clean white marble exists in the library.

## 12. Sources opened
XIV Thompson & Wycherley, *Agora XIV* (1972), Pls 3–5, figs 19, 32–36, 40–41, 50 · III Wycherley, *Agora III* (1957) · XXVIII Boegehold et al., *Agora XXVIII* (1995) · S71 Shear, *Hesperia* 40 (1971) · S73 Shear, *Hesperia* 42 (1973) (excavations of 1971) ·
S75 Shear, *Hesperia* 44 (1975) · S84 Shear, *Hesperia* 53 (1984) · S93 Shear, *Hesperia* 62 (1993) · S70 Shear, *Hesperia* 39 (1970) (Eponymoi) · S69 Shear, *Hesperia* 38 (1969) (Mikion) · T68 Thompson, *Hesperia* 37 (1968) · Y51 Young, *Hesperia* 20 (1951) · C07 Camp, *Hesperia* 76 (2007) ·
PB8, PB12, PB20, PB27 *Agora Picture Books* · POLY22 Aggelakopoulou et al., *Heritage* 5.2 (2022) · AIO *IG* I³ 474 at atticinscriptions.com · KOULI12 (abstract) *Veget. Hist. Archaeobot.* 2012 · Andokides 1, Thucydides 6, Plutarch *Nikias* 13, Plato *Euthyphro* 2a at Perseus · ToposText 380237XPes (reports Camp, *Hesperia* 84, 2015; article itself not opened).
Not verified: Hephaisteion column height, climate normals, Promachos height (estimates 7.5–9 m from secondary pages), Parthenon/Propylaia coordinates (general knowledge, ±15 m).
