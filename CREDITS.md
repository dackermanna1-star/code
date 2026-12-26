# Credits

Everything third-party in this repository is CC0 1.0 (public domain) except planck.js (MIT) and the human motion below.

## Surfaces
Textures are built from [Poly Haven](https://polyhaven.com) scans (CC0) by `tools/build_textures.py`.

## Human motion
`tools/build_motion.py` averages, retargets and loops real motion capture; `tools/motion_list.py` names every take.

- Running, walking, jumping, crawling, getting up, waiting: *The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.* Free for research and commercial projects; the raw data may not be resold. BVH conversion by Bruce Hahne (cgspeed.com), no added restrictions, from the mirror https://archive.org/details/cmu-mocap-master.
- Slow, tired, limping, groping, crouched, backward and sideways walks, and some of the crowd: [100STYLE](https://doi.org/10.5281/zenodo.8127870) by Ian Mason, Sebastian Starke and Taku Komura, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed: strides averaged, mirrored, looped and retargeted.
- The wild half of her run, the low crouch, pushing, swimming, idle and a few reactions: the [Quaternius](https://quaternius.com) Universal Animation Library (CC0), fetched through the mirror `J-Ponzo/gltf-universal-animation-library` at commit `e24c23cf2a1323488a3faa226ea7ea21f644b73e`.

The bodies, clothes and hair are modelled in `tools/build_character.py`.

## Physics
[planck.js](https://github.com/piqnt/planck.js) 1.5.1, MIT. Licence in `vendor/`.

## Sound
`tools/build_audio.py` cuts, cleans, evens out and loops these recordings; its job list says which second of which one became what. Everything here is CC0 1.0 (public domain); the names are given because the people deserve it.
Nothing is synthesised except two things: the echo of each room (impulse responses computed in `src/audio.js` when the game starts; the same way of doing it puts `tannoy` in its far hall) and `hole`, the one low note. The words in `radio` and `tannoy` are cut into syllables and put back out of order, so that they say nothing.

### USC sound effect archive (CC0 1.0)
Digitised tapes of the University of Southern California's sound effects library, given to the public by Craig Smith; on the Internet Archive as the collection [usc-sound-effect-archive](https://archive.org/details/usc-sound-effect-archive).

| Recording | Item | Used for |
|---|---|---|
| R19-37-Steam Hiss | [Red_Library_Air_Industry](https://archive.org/details/Red_Library_Air_Industry) | hiss |
| R19-40-Steam Hiss | [Red_Library_Air_Industry](https://archive.org/details/Red_Library_Air_Industry) | hiss |
| R03-02-Helicopter Flying in Place | [Red_Library_Aircraft_Misc](https://archive.org/details/Red_Library_Aircraft_Misc) | helicopter |
| R10-03-Noisy Room Tone | [Red_Library_Ambience_2](https://archive.org/details/Red_Library_Ambience_2) | hush |
| R20-05-Distant Traffic in City | [Red_Library_Ambience_2](https://archive.org/details/Red_Library_Ambience_2) | traffic |
| R01-27-Great Horned Owl Hoot | [Red_Library_Animals_Birds](https://archive.org/details/Red_Library_Animals_Birds) | owl |
| R01-28-Pigeon Coos | [Red_Library_Animals_Birds](https://archive.org/details/Red_Library_Animals_Birds) | coo |
| R04-34-Bird Songs | [Red_Library_Animals_Birds](https://archive.org/details/Red_Library_Animals_Birds) | birds |
| R21-40b-Bird Wings Flapping | [Red_Library_Animals_Birds](https://archive.org/details/Red_Library_Animals_Birds) | pigeons |
| R30-38-Small Bird Calling | [Red_Library_Animals_Birds](https://archive.org/details/Red_Library_Animals_Birds) | birds |
| R01-13-Dog Whimpering | [Red_Library_Animals_Dogs](https://archive.org/details/Red_Library_Animals_Dogs) | whine |
| R01-52-Large Dog Barking | [Red_Library_Animals_Dogs](https://archive.org/details/Red_Library_Animals_Dogs) | bark |
| R01-63-Dog Snarling and Attacking | [Red_Library_Animals_Dogs](https://archive.org/details/Red_Library_Animals_Dogs) | growl |
| R11-45-Growling Dog | [Red_Library_Animals_Dogs](https://archive.org/details/Red_Library_Animals_Dogs) | growl |
| R24-17-Fast Dog Panting | [Red_Library_Animals_Dogs](https://archive.org/details/Red_Library_Animals_Dogs) | pant |
| R29-56-Large Dog Barks Outdoors | [Red_Library_Animals_Dogs](https://archive.org/details/Red_Library_Animals_Dogs) | bark |
| R18-28-Hospital Gurney Near to Far | [Red_Library_Carts](https://archive.org/details/Red_Library_Carts) | trolley |
| R20-27-Large Metal Cart | [Red_Library_Carts](https://archive.org/details/Red_Library_Carts) | cart |
| R20-21-Telephone Rings - Metal Bell | [Red_Library_Communications](https://archive.org/details/Red_Library_Communications) | phone |
| R27-24-Crashes - Wood and Glass | [Red_Library_Crashes](https://archive.org/details/Red_Library_Crashes) | slam |
| R26-05-Very Large Door Creaks | [Red_Library_Creaks](https://archive.org/details/Red_Library_Creaks) | creak |
| R28-03-Large Wood Ship Creaking | [Red_Library_Creaks](https://archive.org/details/Red_Library_Creaks) | rope |
| R29-31-Slow Wood Floor Creaks | [Red_Library_Creaks](https://archive.org/details/Red_Library_Creaks) | creak |
| R05-14-Indistinct Murmur | [Red_Library_Crowds_Indoor_1](https://archive.org/details/Red_Library_Crowds_Indoor_1) | murmur |
| R08-48-Crowd in Reverberant Space | [Red_Library_Crowds_Indoor_1](https://archive.org/details/Red_Library_Crowds_Indoor_1) | crowd |
| R09-01-Metal Door Slam | [Red_Library_Doors](https://archive.org/details/Red_Library_Doors) | shutter, slam |
| R09-39-Persistent Knocks | [Red_Library_Doors](https://archive.org/details/Red_Library_Doors) | knocks |
| R09-42-Unlocking a Door with Key Jingle | [Red_Library_Doors](https://archive.org/details/Red_Library_Doors) | keys |
| R09-46-Variety of Door Knocks | [Red_Library_Doors](https://archive.org/details/Red_Library_Doors) | knock |
| R18-08-Drawbridge Opens or Closes | [Red_Library_Doors](https://archive.org/details/Red_Library_Doors) | gate |
| R18-37-Sliding Metal Door Closes | [Red_Library_Doors](https://archive.org/details/Red_Library_Doors) | shutter |
| R26-04-Castle Door or Gate | [Red_Library_Doors](https://archive.org/details/Red_Library_Doors) | gate |
| R30-22-Wood Door Hardware Variety | [Red_Library_Doors](https://archive.org/details/Red_Library_Doors) | latch |
| R09-60-Furnace Flame | [Red_Library_Fire](https://archive.org/details/Red_Library_Fire) | furnace |
| R09-66-Close Up Burning Fire | [Red_Library_Fire](https://archive.org/details/Red_Library_Fire) | fire |
| R10-52-Large Object Dragged on Ground | [Red_Library_Foley_Props_1](https://archive.org/details/Red_Library_Foley_Props_1) | stonegrind |
| R16-13-Match Being Struck and Lit | [Red_Library_Foley_Props_1](https://archive.org/details/Red_Library_Foley_Props_1) | match |
| R22-38-Crush Leaves and Twigs | [Red_Library_Foley_Props_3](https://archive.org/details/Red_Library_Foley_Props_3) | x_leaf |
| R24-18-Tent or Tarp Whoosh | [Red_Library_Foley_Props_3](https://archive.org/details/Red_Library_Foley_Props_3) | tarp |
| R26-07-Large Wooden Object Dragged on Wood Floor | [Red_Library_Foley_Props_3](https://archive.org/details/Red_Library_Foley_Props_3) | suitcase |
| R26-10-Shaking Heavy Cloth | [Red_Library_Foley_Props_3](https://archive.org/details/Red_Library_Foley_Props_3) | cl |
| R04-32-Wood Sticks Break | [Red_Library_Foley_Props_4](https://archive.org/details/Red_Library_Foley_Props_4) | crack |
| R26-19-Foley Chains | [Red_Library_Foley_Props_4](https://archive.org/details/Red_Library_Foley_Props_4) | ch |
| R26-22-Hitting Objects on Stone Wall with Breakage | [Red_Library_Foley_Props_4](https://archive.org/details/Red_Library_Foley_Props_4) | rock, wh |
| R27-08-Snap and Break Large Stick or Limb | [Red_Library_Foley_Props_4](https://archive.org/details/Red_Library_Foley_Props_4) | crack, twig |
| R27-14-Break Sticks and Twigs | [Red_Library_Foley_Props_5](https://archive.org/details/Red_Library_Foley_Props_5) | twig |
| R30-08-Big Wooden Scrape and Quick Movement | [Red_Library_Foley_Props_5](https://archive.org/details/Red_Library_Foley_Props_5) | drag, suitcase |
| R10-10-Sliding Steps on Gravel | [Red_Library_Footsteps_1](https://archive.org/details/Red_Library_Footsteps_1) | x_loose |
| R10-31-Walking in Water | [Red_Library_Footsteps_2](https://archive.org/details/Red_Library_Footsteps_2) | w_wade |
| R10-40-Muffled Running or Jogging | [Red_Library_Footsteps_2](https://archive.org/details/Red_Library_Footsteps_2) | r_soft |
| R10-46-Running in Water | [Red_Library_Footsteps_2](https://archive.org/details/Red_Library_Footsteps_2) | r_wade |
| R10-53-Slow Deliberate Footsteps | [Red_Library_Footsteps_2](https://archive.org/details/Red_Library_Footsteps_2) | r_boot, w_boot |
| R10-54-Sliding Footsteps | [Red_Library_Footsteps_2](https://archive.org/details/Red_Library_Footsteps_2) | x_hard |
| R10-56-Footsteps on Metal Staircase | [Red_Library_Footsteps_2](https://archive.org/details/Red_Library_Footsteps_2) | r_metal, w_metal |
| R11-41-Walking Up Metal Stairs | [Red_Library_Footsteps_4](https://archive.org/details/Red_Library_Footsteps_4) | r_metal, w_metal |
| R20-06-Crowd Walks on Sidewalk | [Red_Library_Footsteps_4](https://archive.org/details/Red_Library_Footsteps_4) | shuffle |
| R27-45-Footsteps on Hard Surface | [Red_Library_Footsteps_4](https://archive.org/details/Red_Library_Footsteps_4) | r_boot, w_boot |
| R30-17-Slow Hard Footsteps in Small Room | [Red_Library_Footsteps_4](https://archive.org/details/Red_Library_Footsteps_4) | r_boot, w_boot |
| R19-29-Banging, Open and Close Large Metal Door | [Red_Library_Impacts](https://archive.org/details/Red_Library_Impacts) | shutter |
| R28-55-Thumps on Large Hollow Wooden Surface | [Red_Library_Impacts](https://archive.org/details/Red_Library_Impacts) | wh |
| R18-26-Open and Close Latches on Wooden Case | [Red_Library_Machines_2](https://archive.org/details/Red_Library_Machines_2) | latch, suitcase |
| R29-19-Conveyor Belt with Workers or Large Machine | [Red_Library_Machines_2](https://archive.org/details/Red_Library_Machines_2) | rail |
| R04-50-Metal Scraping | [Red_Library_Metal](https://archive.org/details/Red_Library_Metal) | dragm |
| R16-33-Chains Dragging | [Red_Library_Metal](https://archive.org/details/Red_Library_Metal) | ch, chainrun |
| R16-42-Metal Scraping and Screeching | [Red_Library_Metal](https://archive.org/details/Red_Library_Metal) | squeal |
| R16-43-Metal Rattling and Dragging | [Red_Library_Metal](https://archive.org/details/Red_Library_Metal) | dragm |
| R30-24-Rain on Roof and Concrete | [Red_Library_Nature_Rain](https://archive.org/details/Red_Library_Nature_Rain) | rainroof |
| R22-15-Noisy Dull Wind | [Red_Library_Nature_Wind](https://archive.org/details/Red_Library_Nature_Wind) | wind |
| R27-27-Blustery Whistling Wind | [Red_Library_Nature_Wind](https://archive.org/details/Red_Library_Nature_Wind) | windcity |
| R18-27-Classic Emergency Siren | [Red_Library_Sirens](https://archive.org/details/Red_Library_Sirens) | siren |
| R16-20-Train Wheels Clacking | [Red_Library_Trains](https://archive.org/details/Red_Library_Trains) | trainclack |
| R17-32-Inside A Train | [Red_Library_Trains](https://archive.org/details/Red_Library_Trains) | trainroll |
| R20-33-Train Cars Coupling | [Red_Library_Trains](https://archive.org/details/Red_Library_Trains) | couple |
| R15-24-Man Clearing Throat and Coughing | [Red_Library_Voices_Men_1](https://archive.org/details/Red_Library_Voices_Men_1) | cough |
| R15-25-Man Coughing Once | [Red_Library_Voices_Men_1](https://archive.org/details/Red_Library_Voices_Men_1) | cough |
| R21-29-Train Station Announcements | [Red_Library_Voices_Men_1](https://archive.org/details/Red_Library_Voices_Men_1) | tannoy |
| R21-33-Man Sobs | [Red_Library_Voices_Men_1](https://archive.org/details/Red_Library_Voices_Men_1) | plead |
| R28-33-Man Long and Short Yells | [Red_Library_Voices_Men_2](https://archive.org/details/Red_Library_Voices_Men_2) | shout |
| R23-15-Several Water Splashes | [Red_Library_Water_1](https://archive.org/details/Red_Library_Water_1) | sp |
| R23-24-Person Swimming | [Red_Library_Water_2](https://archive.org/details/Red_Library_Water_2) | swim |
| R23-25-Water Splash | [Red_Library_Water_2](https://archive.org/details/Red_Library_Water_2) | sp |
| R23-30-Water Bubbling | [Red_Library_Water_2](https://archive.org/details/Red_Library_Water_2) | bub, under |
| R23-40-Slow Waves | [Red_Library_Water_2](https://archive.org/details/Red_Library_Water_2) | wave |
| R23-43-Water Against Wood | [Red_Library_Water_2](https://archive.org/details/Red_Library_Water_2) | lap |
| R23-45-Jumping Into Water | [Red_Library_Water_2](https://archive.org/details/Red_Library_Water_2) | plunge |
| ALRMBell_Old style fire alarm bell; hand cranked | [SSE_Library_ALARMS](https://archive.org/details/SSE_Library_ALARMS) | alarmbell |
| ALRMSirn_Distant siren | [SSE_Library_ALARMS](https://archive.org/details/SSE_Library_ALARMS) | siren |
| ALRMSirn_Single air raid siren | [SSE_Library_ALARMS](https://archive.org/details/SSE_Library_ALARMS) | airraid |
| AMBPrisn_Interior prison background; mostly fan noise | [SSE_Library_AMBIENCE](https://archive.org/details/SSE_Library_AMBIENCE) | hall |
| BIRDMisc-WINGS_Bird wings flapping quickly; medium size | [SSE_Library_BELLS](https://archive.org/details/SSE_Library_BELLS) | pigeons |
| BIRDMisc_Raven scolding | [SSE_Library_BIRDS](https://archive.org/details/SSE_Library_BIRDS) | crow |
| COMRadio_Small transistor radio scanning the dial | [SSE_Library_COMMUNICATIONS](https://archive.org/details/SSE_Library_COMMUNICATIONS) | radio, tv |
| CREAMnstr_Deep throated growls of a big cat slowed | [SSE_Library_CREATURES](https://archive.org/details/SSE_Library_CREATURES) | beastbreath |
| DESTRClpse_Mine tunnel collapsing; wooden beams | [SSE_Library_DESTRUCTION](https://archive.org/details/SSE_Library_DESTRUCTION) | collapse |
| DESTRClpse_Wall falls down from fire damage | [SSE_Library_DESTRUCTION](https://archive.org/details/SSE_Library_DESTRUCTION) | collapse |
| DESTRClpse_Wooden building collapses quickly | [SSE_Library_DESTRUCTION](https://archive.org/details/SSE_Library_DESTRUCTION) | collapse |
| DOORPrisn_Jail door squeak; could be other large door | [SSE_Library_DOORS](https://archive.org/details/SSE_Library_DOORS) | gate |
| GLASCrsh_Large pane of glass breaks; dull; sweetener | [SSE_Library_GLASS](https://archive.org/details/SSE_Library_GLASS) | glassrain |
| HMNHart_Human heartbeat | [SSE_Library_HUMAN](https://archive.org/details/SSE_Library_HUMAN) | heart |
| MACHAmus_Wheel of fortune spins and stops; 2 takes | [SSE_Library_MACHINES](https://archive.org/details/SSE_Library_MACHINES) | flap |
| MACHElev_Elevator door open & close | [SSE_Library_MACHINES](https://archive.org/details/SSE_Library_MACHINES) | liftdoor |
| MACHHvac_Loud exhaust fan in large interior space | [SSE_Library_MACHINES](https://archive.org/details/SSE_Library_MACHINES) | vent |
| MACHInd_Generator building | [SSE_Library_MACHINES](https://archive.org/details/SSE_Library_MACHINES) | gen |
| MACHInd_Metallic pounding in factory | [SSE_Library_MACHINES](https://archive.org/details/SSE_Library_MACHINES) | industry |
| MECHSwtch_Footsteps; turning off several light switches | [SSE_Library_MECHANICAL](https://archive.org/details/SSE_Library_MECHANICAL) | torch |
| METLCrsh_Heavy metal objets crashing on stone floor; | [SSE_Library_METAL](https://archive.org/details/SSE_Library_METAL) | slam |
| METLCrsh_Two cars crash foley; good metallic bump | [SSE_Library_METAL](https://archive.org/details/SSE_Library_METAL) | carcrush |
| METLImpt_Metal foley for car crash; much crunching | [SSE_Library_METAL](https://archive.org/details/SSE_Library_METAL) | carcrush |
| METLMisc-CAR CRUSHER_Car body crushed by machine; leaks and moans | [SSE_Library_METAL](https://archive.org/details/SSE_Library_METAL) | carcrush |
| METLMvmt-GIRDERS_Steel girders wrench and tear; creaking metal | [SSE_Library_METAL](https://archive.org/details/SSE_Library_METAL) | groan |
| MOVECrwd_Large group marching | [SSE_Library_MOVEMENT](https://archive.org/details/SSE_Library_MOVEMENT) | march |
| ROCKCrsh_Heavy stone falling onto stone | [SSE_Library_ROCKS](https://archive.org/details/SSE_Library_ROCKS) | rock, stonegrind |
| TRNBrake_Train wheels stopping hard; rusty squeaks | [SSE_Library_TRAINS](https://archive.org/details/SSE_Library_TRAINS) | brake |
| TRNClak_Train coasts by at distance; then close; | [SSE_Library_TRAINS](https://archive.org/details/SSE_Library_TRAINS) | trainby |
| TRNMech_Freight train car bumps & couples; steam | [SSE_Library_TRAINS](https://archive.org/details/SSE_Library_TRAINS) | couple |
| WATRFlow_Gentle river or stream flowing | [SSE_Library_WATER](https://archive.org/details/SSE_Library_WATER) | river |
| WATRStm_Large burst of steam | [SSE_Library_WATER](https://archive.org/details/SSE_Library_WATER) | hiss |
| WATRStm_Steam or air hissing | [SSE_Library_WATER](https://archive.org/details/SSE_Library_WATER) | steam |
| WATRTurb_Flood waters big flood | [SSE_Library_WATER](https://archive.org/details/SSE_Library_WATER) | torrent |
| THUN_Rolling thunder rumble | [SSE_Library_WEATHER](https://archive.org/details/SSE_Library_WEATHER) | thunder |
| WHSTMech_English train long whistle | [SSE_Library_WHISTLES](https://archive.org/details/SSE_Library_WHISTLES) | whistle |
| WINDDsgn_Light wind with metal squeaks; sign or porch | [SSE_Library_WIND](https://archive.org/details/SSE_Library_WIND) | signwind |
| WIND_Whistling wind; good rumble | [SSE_Library_WIND](https://archive.org/details/SSE_Library_WIND) | howl |

### Freesound, through FSD50K (CC0 1.0)
Single clips of [FSD50K](https://zenodo.org/records/4060432) (E. Fonseca, X. Favory, J. Pons, F. Font, X. Serra). Only clips whose own licence is CC0 1.0 were taken.

| Clip | Author | Source | Used for |
|---|---|---|---|
| idling diesel loop.wav | cognito perceptu | https://freesound.org/s/21187/ | lorry |
| mud of jungle footsteps by paul.wav | aust_paul | https://freesound.org/s/30934/ | r_mud, w_mud |
| big_waterfall.wav | A.Deathy | https://freesound.org/s/44880/ | fall |
| pandora huuto2.wav | jukkis111 | https://freesound.org/s/45604/ | shout |
| footstepswetgrass.WAV | stomachache | https://freesound.org/s/48248/ | r_grass, w_grass |
| Footsteps on Tiles.wav | RutgerMuller | https://freesound.org/s/50725/ | w_tile |
| clothes into rucksack and zip up 001.WAV | uwesoundboiz | https://freesound.org/s/60380/ | clo |
| clothes into rucksack and zip up 002.WAV | uwesoundboiz | https://freesound.org/s/60381/ | clo |
| voice_male_radio_countdown_5_to_0.flac | qubodup | https://freesound.org/s/67628/ | radio |
| voice_male_radio_get_the_guy_in_the_field_2.flac | qubodup | https://freesound.org/s/67635/ | radio |
| voice_male_radio_auto_range_1.flac | qubodup | https://freesound.org/s/67650/ | radio |
| voice_male_radio_roger_6.flac | qubodup | https://freesound.org/s/67660/ | radio |
| voice_male_radio_who_to_engage_2.flac | qubodup | https://freesound.org/s/67669/ | radio |
| Walking by in the Rain Short.wav | RoofDog | https://freesound.org/s/79874/ | r_wet |
| freight09dec.wav | Heigh-hoo | https://freesound.org/s/87376/ | brake |
| distant cough.mp3 | TheWah | https://freesound.org/s/98676/ | cough |
| _boat_ prow_contact_small.wav | vnss | https://freesound.org/s/100400/ | rope |
| Jingle Keys.wav | cobrakissrock | https://freesound.org/s/102960/ | keys |
| forestwalk.wav | j1987 | https://freesound.org/s/106115/ | w_leaves |
| wood breaking.aiff | SoundCollectah | https://freesound.org/s/109359/ | twig |
| Frightened Breathing.aiff | nickrave | https://freesound.org/s/112557/ | bi_f, bo_f, gasp |
| Lift running - doors close and open.wav | soundmary | https://freesound.org/s/117620/ | lift |
| Dog Whine 3.wav | esperri | https://freesound.org/s/118968/ | whine |
| Footsteps; sloshing_1-2.aif | domrodrig | https://freesound.org/s/119086/ | r_wet |
| Singlekey_jingle.aif | kbnevel | https://freesound.org/s/119858/ | keys |
| birds-incl-woodpigeon-crow.wav | echobones | https://freesound.org/s/135777/ | crow |
| walking_footsteps_tennis_shoes_tile_floor_7.wav | daboy291 | https://freesound.org/s/138071/ | w_tile |
| Crack_of_branch.wav | Adam_N | https://freesound.org/s/144890/ | twig |
| Crack_of_branch_2.wav | Adam_N | https://freesound.org/s/144945/ | twig |
| Birds flap.mp3 | Kamyarbb | https://freesound.org/s/146328/ | pigeons |
| Birdsong at Equity Road, Leicester 29.04.11.wav | LeicesterSoundmap | https://freesound.org/s/148155/ | birds |
| Squelch_4.wav | Adam_N | https://freesound.org/s/148972/ | r_mud, w_mud |
| caralarm.wav | soundingoffagain | https://freesound.org/s/150981/ | carAlarm |
| Footsteps, Tile, Male Tennis Shoes, Fast Pace.wav | SpliceSound | https://freesound.org/s/170501/ | r_tile |
| Footsteps, Tile, Male Sneakers, Fast Pace.wav | SpliceSound | https://freesound.org/s/170505/ | r_tile |
| Running | WarcakeStudios | https://freesound.org/s/173596/ | r_wet, w_wet |
| Crunchy Footsteps On Leaves.wav | lolamadeus | https://freesound.org/s/179339/ | r_leaves |
| footsteps.ogg | weizjeidy | https://freesound.org/s/181728/ | w_leaves |
| bird chirps5.wav | keweldog | https://freesound.org/s/184870/ | birds |
| Wet Footsteps 1 Rear.wav | Starvolt | https://freesound.org/s/189229/ | w_wet |
| Glass smash under boot (+ footsteps) | peridactyloptrix | https://freesound.org/s/208696/ | w_glass |
| human grunts 3 | Halgrimm | https://freesound.org/s/218895/ | huh |
| Footsteps on Concrete.mp3 | harrietniamh | https://freesound.org/s/219673/ | w_conc |
| Footstep Drag Indoors .wav | abbahoot | https://freesound.org/s/221650/ | x_loose |
| Breath | mcroce | https://freesound.org/s/234335/ | bi_r, bo_r, gasp |
| Footsteps_Carpet.wav | mlsulli | https://freesound.org/s/234855/ | w_soft |
| whining01.wav | KFerentchak | https://freesound.org/s/235926/ | whine |
| walking fast on stones | hintringer | https://freesound.org/s/249922/ | r_rock, w_rock |
| WHIMPERING.wav | vmgraw | https://freesound.org/s/257711/ | plead |
| 20141119_stairs_H2nextXY.wav | SOUNDSCAPE_HUMFAK | https://freesound.org/s/258140/ | x_grate |
| Dog walking on laminate.wav | iccleste | https://freesound.org/s/260808/ | paw |
| Footsteps Undergrowth 01 | aglinder | https://freesound.org/s/264470/ | w_leaves, x_leaf |
| lino_11c_sneakers_run.wav | sturmankin | https://freesound.org/s/272547/ | r_tile |
| paving_05c_summershoes_run.wav | sturmankin | https://freesound.org/s/273103/ | r_conc |
| paving_14c_lightshoes_run.wav | sturmankin | https://freesound.org/s/273110/ | r_conc |
| paving_10c_startassneakers_run.wav | sturmankin | https://freesound.org/s/273113/ | r_conc |
| paving_11c_sneakers_run.wav | sturmankin | https://freesound.org/s/273115/ | r_conc |
| wood_10b_startassneakers_shuffle.wav | sturmankin | https://freesound.org/s/273384/ | x_hard |
| wood_14c_lightshoes_run.wav | sturmankin | https://freesound.org/s/273400/ | r_wood |
| wood_11c_sneakers_run.wav | sturmankin | https://freesound.org/s/273406/ | r_wood |
| wood_10c_startassneakers_run.wav | sturmankin | https://freesound.org/s/273407/ | r_wood |
| soil_11c_sneakers_run.wav | sturmankin | https://freesound.org/s/278925/ | r_dirt |
| soil_14c_lightshoes_run.wav | sturmankin | https://freesound.org/s/278926/ | r_dirt |
| Running Dirt Tennis Shoes.wav | worthahep88 | https://freesound.org/s/319225/ | r_dirt |
| Stick Snap 2.wav | worthahep88 | https://freesound.org/s/319230/ | twig |
| Stick Snap 1.wav | worthahep88 | https://freesound.org/s/319231/ | twig |
| Footsteps in Forest.wav | PapercutterJohn | https://freesound.org/s/320512/ | r_leaves |
| Footsteps with Concrete and Gravel | Alhoon | https://freesound.org/s/321543/ | w_dirt |
| Wading in a shallow river | macdaddyno1 | https://freesound.org/s/321594/ | r_wade, w_wade |
| Gedeon_Dog_Call and approching_int_woodfloor_01_150913_.wav | Peobass | https://freesound.org/s/321935/ | paw |
| hey_give_it_back.wav | dauser | https://freesound.org/s/328842/ | shout |
| wet_rubber_footsteps.wav | j1987 | https://freesound.org/s/335760/ | r_soft, w_soft |
| Glass Shattering and Falling | 221Beimesche | https://freesound.org/s/336425/ | glassrain |
| FOOTSTEPS_005.wav | rollingmill | https://freesound.org/s/340454/ | r_rock |
| SHOWER CURTAIN SLIDING.wav | metrostock99 | https://freesound.org/s/345102/ | curtain |
| Glass Break 001.wav | VSokorelos | https://freesound.org/s/346173/ | glassrain |
| Glass breaking.wav | fennelliott | https://freesound.org/s/347648/ | glassrain |
| open a sliding door.wav | ZoraGr | https://freesound.org/s/347790/ | shutter |
| Footsteps_6_Dirt_shoe.wav | monte32 | https://freesound.org/s/353799/ | w_dirt |
| breathing.wav | Unstoppable0 | https://freesound.org/s/361869/ | bi_c, bo_c |
| grass footsteps fast.mp3 | DSOADigital | https://freesound.org/s/362249/ | w_grass |
| Walk Gravel | alegemaate | https://freesound.org/s/364702/ | w_gravel |
| Footsteps on tile.wav | theshuggie | https://freesound.org/s/371015/ | w_tile |
| Footsteps on carpet.wav | theshuggie | https://freesound.org/s/371017/ | w_soft |
| F8_wind leaves.mp3 | Iamgiorgio | https://freesound.org/s/371719/ | leaves |
| throwing_out_glass.wav | Mystikuum | https://freesound.org/s/376463/ | w_glass |
| oblékání a svlékání bundy - dressing and undressing jackets.wav | 13FPanska_Prochazkova_Lucie | https://freesound.org/s/381656/ | cl, clo |
| Chain pulley 750kg - Pulled up 1 short | ldezem | https://freesound.org/s/386172/ | ch |
| Footsteps.wav | singingmonk02 | https://freesound.org/s/388504/ | w_wood |
| Footsteps2.wav | singingmonk02 | https://freesound.org/s/388509/ | w_wood |
| Footsteps; running; empty stairway; sneakers; distant.wav | TylerAM | https://freesound.org/s/389659/ | r_metal |
| Scary old rusty gate squeaking | ihitokage | https://freesound.org/s/394673/ | squeal |
| tlf-walking_running_gravel_02.wav | islandan | https://freesound.org/s/394859/ | r_gravel |
| Turn crank_Old_Metal_Machine_Loop.wav | AslakHostaker | https://freesound.org/s/395042/ | crank |
| Blackbird in Spring | waxsocks | https://freesound.org/s/397061/ | birds |
| dog - walking - towards.wav | Anthousai | https://freesound.org/s/398731/ | paw |
| footsteps - gravel 01.wav | Anthousai | https://freesound.org/s/398778/ | w_gravel |
| SFX_Steps_Gravel_Run.wav | GiocoSound | https://freesound.org/s/401346/ | r_gravel |
| walking on wet road.wav | Ethanred1 | https://freesound.org/s/404472/ | w_wet |
| breaking glass with feet.wav | squidge316 | https://freesound.org/s/404923/ | w_glass |
| 01_Barking b dog.wav | 14FPanskaZummer_Jakub | https://freesound.org/s/418156/ | bark |
| Running on concrete.WAV | 14FPanskaBubik_Lukas | https://freesound.org/s/418545/ | w_conc |
| Walk on a gravel.wav | 14FPanskaSilovsky_Petr | https://freesound.org/s/419931/ | w_gravel |
| Run along the road.wav | Magdaadga | https://freesound.org/s/420400/ | r_boot, w_boot |
| Footstep_Metal_1.wav | GiocoSound | https://freesound.org/s/421134/ | w_metal, x_grate |
| Jump_Metal_1.wav | GiocoSound | https://freesound.org/s/421141/ | r_metal |
| Footstep_Metal_Crouch_1.wav | GiocoSound | https://freesound.org/s/421147/ | x_grate |
| Walking through leaves | markbolden | https://freesound.org/s/421791/ | r_leaves |
| Crack and Crunch | Aurelon | https://freesound.org/s/422623/ | w_glass |
| Footsteps_Stone_2.wav | KieranKeegan | https://freesound.org/s/422756/ | w_rock |
| Scared Gasp.wav | thatkellytrna | https://freesound.org/s/425782/ | gasp |
| Grass.wav | MTJohnson | https://freesound.org/s/426315/ | r_grass |
| male grunt.wav | lipalearning | https://freesound.org/s/427972/ | huh |
| Walking on dust.wav | JanIsAGuy | https://freesound.org/s/431893/ | w_conc |
| Footsteps on concrete | callumgrgbrrgbrvb | https://freesound.org/s/431902/ | w_conc |

### npm package `com.mavrodiev.asset-library` 1.4.0 (each a CC0 recording on Freesound)

| Recording | Author | Source | Used for |
|---|---|---|---|
| Doors/Door-Creak-Short | JarredGibb | https://freesound.org/people/JarredGibb/sounds/219499/ | creakdoor |
| Doors/Door-Metal-Slam | Lunardrive | https://freesound.org/people/Lunardrive/sounds/48980/ | slamdoor |
| Doors/Door-Wood-Open-Close | amholma | https://freesound.org/people/amholma/sounds/344360/ | door |
| Footsteps/Footsteps-Carpet-Boots | jop9798 | https://freesound.org/people/jop9798/sounds/142008/ | w_soft |
| Footsteps/Footsteps-Grass-Boots | Fission9 | https://freesound.org/people/Fission9/sounds/521587/ | w_grass |
| Impacts/Glass-Break-Bottle | dasebr | https://freesound.org/people/dasebr/sounds/212698/ | glassbreak |
| Impacts/Metal-Hit | Anthousai | https://freesound.org/people/Anthousai/sounds/406562/ | metalhit |
| Impacts/Rubble-Debris-Crash | xkeril | https://freesound.org/people/xkeril/sounds/703247/ | crash |
| Impacts/Thud-Heavy-Dirt | leonelmail | https://freesound.org/people/leonelmail/sounds/504626/ | dirt |
| Interior/Light-On-Hall-Heavy | TILIADESIGN | https://freesound.org/people/TILIADESIGN/sounds/486536/ | hall1 |
| Interior/Light-Tube-Flicker-On | TemperMode | https://freesound.org/people/TemperMode/sounds/484157/ | flickon |
| Interior/Spark-Zap-Short | elliott.klein | https://freesound.org/people/elliott.klein/sounds/189630/ | spark |
| Interior/Switch-Breaker-Heavy | kyles | https://freesound.org/people/kyles/sounds/451933/ | breaker |
| Moments/Boom-Low-Distant | NenadSimic | https://freesound.org/people/NenadSimic/sounds/149966/ | boom |
| Moments/Whoosh-Stick | Dalesome | https://freesound.org/people/Dalesome/sounds/352719/ | whoosh |
| Train/Train-Horn-Locomotive | kangaroovindaloo | https://freesound.org/people/kangaroovindaloo/sounds/278176/ | horn |
| Train/Train-Pass-By-Close | felix.blume | https://freesound.org/people/felix.blume/sounds/237782/ | trainby |
| Weather/Thunder-Distant-Rumble | Kragnour | https://freesound.org/people/Kragnour/sounds/473864/ | swell, thunder |
| Weather/Thunder-Mid-Crack-Rumble | Fission9 | https://freesound.org/people/Fission9/sounds/534023/ | thunder |
| Weather/Wind-Gust-Corridor | joseph.larralde | https://freesound.org/people/joseph.larralde/sounds/352421/ | gust |
| Bed/Bed-Crickets-Night | sengjinn | https://freesound.org/people/sengjinn/sounds/175020/ | crickets |
| Bed/Bed-Forest-Birds-Wind | Nox_Sound | https://freesound.org/people/Nox_Sound/sounds/570492/ | birds |
| Bed/Bed-Room-Tone-Electrical-Buzz | Resaural | https://freesound.org/people/Resaural/sounds/626096/ | buzz |
| Bed/Bed-Room-Tone | Sheyvan | https://freesound.org/people/Sheyvan/sounds/570015/ | room |
| Bed/Bed-Storm-Rain-Thunder | FlatHill | https://freesound.org/people/FlatHill/sounds/237729/ | storm |
| Bed/Bed-Stream | Nox_Sound | https://freesound.org/people/Nox_Sound/sounds/548373/ | stream |
| Details/Detail-Drip | Legnalegna55 | https://freesound.org/people/Legnalegna55/sounds/543649/ | dr, drips |
| Details/Detail-Neon-Hum | ftpalad | https://freesound.org/people/ftpalad/sounds/119910/ | neon |
| Details/Detail-Tube-Buzz | Nox_Sound | https://freesound.org/people/Nox_Sound/sounds/553075/ | tube |
| Details/Detail-Tube-Flicker | LudwigMueller | https://freesound.org/people/LudwigMueller/sounds/202612/ | flicker |
| Mid/Mid-Rain-Indoor-Cabin-Roof | PhilllChabbb | https://freesound.org/people/PhilllChabbb/sounds/232731/ | rainin |
| Mid/Mid-Rain-Steady-Close | loopbasedmusic | https://freesound.org/people/loopbasedmusic/sounds/157487/ | rain |
| Mid/Mid-Train-Rumble-Loop | ProductionNow | https://freesound.org/people/ProductionNow/sounds/455045/ | rumble |
| Mid/Mid-Ventilation-Hum | moai15 | https://freesound.org/people/moai15/sounds/336387/ | machine |

### npm package `game-sound-effects` 0.2.6 (CC0 1.0)

- Freesound authors, through FSD50K: drip-1 (dr), drip-2 (dr), drip-3 (dr), drip-4 (dr)
- [Kenney](https://kenney.nl), Impact Sounds: impactMetal_heavy_000 (mh), impactMetal_heavy_001 (mh), impactMetal_heavy_002 (mh), impactMetal_heavy_003 (mh), impactMetal_heavy_004 (mh), impactPlate_heavy_000 (pl), impactPlate_heavy_001 (pl), impactPlate_heavy_002 (pl), impactPlate_heavy_003 (pl), impactPlate_heavy_004 (pl), impactSoft_heavy_000 (sf), impactSoft_heavy_001 (sf), impactSoft_heavy_002 (sf), impactSoft_heavy_003 (sf), impactSoft_heavy_004 (sf)
- [OpenGameArt](https://opengameart.org) authors, CC0: car_start-1 (car), chain-2 (ch), ground_slam-1 (slam), ground_slam-3 (slam), hiss-1 (hiss), hiss-4 (hiss), lever-1 (lever), lever-2 (lever2), splash-2 (sp), splash-3 (sp), splash-5 (sp), wrench-1 (wrench)

## Music (CC BY 4.0)

Real recordings by two composers, changed as said below (`tools/build_music.py`). Licence: <https://creativecommons.org/licenses/by/4.0/>. Whoever shows footage of the game with this music has to pass these credits on.

- Shadows and Dust by Scott Buckley – released under CC-BY 4.0. www.scottbuckley.com.au (overpass)
- Decoherence by Scott Buckley – released under CC-BY 4.0. www.scottbuckley.com.au (cistern)
- Memories Of Stone by Scott Buckley – released under CC-BY 4.0. www.scottbuckley.com.au (forest)
- Eyes In The Void by Scott Buckley – released under CC-BY 4.0. www.scottbuckley.com.au (camp)
- The Weight of Air – Katabasis I by Scott Buckley – released under CC-BY 4.0. www.scottbuckley.com.au (hole)
- The Weight of Air – Katabasis II by Scott Buckley – released under CC-BY 4.0. www.scottbuckley.com.au (climb)
- Balefire by Scott Buckley – released under CC-BY 4.0. www.scottbuckley.com.au (cordon)
- Machina by Scott Buckley – released under CC-BY 4.0. www.scottbuckley.com.au (city)
- Undertow by Scott Buckley – released under CC-BY 4.0. www.scottbuckley.com.au (home)
- Incantation by Scott Buckley – released under CC-BY 4.0. www.scottbuckley.com.au (flight)
- Hour Of The Witch by Scott Buckley – released under CC-BY 4.0. www.scottbuckley.com.au (run_dog)
- Nightfall by Scott Buckley – released under CC-BY 4.0. www.scottbuckley.com.au (run_crowd)
- Juggernaut by Scott Buckley – released under CC-BY 4.0. www.scottbuckley.com.au (run_long)
- "Ossuary 6 - Air" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/ (dream)
- "Deep Noise" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/ (baths)
- "Dark Times" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/ (estate)
- "SCP-x2x (Unseen Presence)" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/ (block)
- "Oppressive Gloom" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/ (queue)
- "Spider Eyes" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/ (dread)
- "Gagool" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/ (lost)
- "Decay" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/ (station)
- "Long Note Three" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/ (line)
- "Long Note Two" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/ (verge)
- "Unnatural Situation" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/ (hollow)
- "Interloper" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/ (run_thing)

Changed: a short passage of each, slowed down three to eight times by smearing, lowered, muffled and brought to one loudness (`tools/build_music.py`).
