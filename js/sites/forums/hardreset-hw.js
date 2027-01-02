import { thread as T } from './hardreset-parse.js';
const R = String.raw;
export const HW = [

T(1, 1, 'READ THIS FIRST: Forum Rules (rev. 14)', 88213, R`
@gantry 2001-03-04 10:12
Ok we have enough people now that there have to be rules. Here they are.

1. Search first.
2. Post your specs. All of them. "a dell" is not specs.
3. One topic per problem. One problem per topic.
4. No warez, no cracks, no "backup copies", no asking where to get them, no asking in a PM either.
5. Signatures: 4 lines max, one image max 400x75. My server is in a closet and my closet is on DSL.
6. Don't be a jerk. I decide what a jerk is.
7. If you fix it, come back and say HOW.

Ron (gantry)
@Captain_Quark 2001-03-04 11:40 edit
I have added the following, with Ron's permission.

2a. "Specs" means CPU, motherboard *with revision number*, memory (brand, speed, count), video card, power supply (brand, and no, the sticker on the side of the case is not the brand), operating system and service pack.
3a. A topic title should describe the topic. "HELP!!!!!" describes the author.
7a. "nvm fixed it" is not an acceptable way to end a thread. Threads are read by the next person who has your problem. You will be the next person some day.
8. "Alot" is not a word.
@gantry 2001-03-04 12:05
I did not approve 8
@Captain_Quark 2001-03-04 12:06
It is nevertheless true.
@gantry 2004-11-02 20:30
rev 14, Nov 2004:

9. The election. No. Not here, not in your sig, not "just a joke". I have a full time job. There were 41 reported posts last night, I deleted all of them without reading which side they were on.
10. Freon is not a beverage. This came up.
`, { announce: 1, locked: 1 }),

T(2, 1, 'Server move Saturday Nov 13. Expect downtime', 3120, R`
@gantry 11-10 21:15
I am moving the board off the dual P3-600 (RIP almost) and onto a real machine on Saturday. We will go down around 10am Mountain and we will be back when we are back.

New box: dual Opteron 244, 2 gig ECC, mirrored 36 gig SCSI. Paid for by donations plus about $700 of me. Thank you to the 58 people who donated and a special look at the 30,000 who did not.
@solder_sue +35
What happens to the old one? I'd like to give it a decent home.
@gantry +6
It has run since March 2001 with the side panel off and a desk fan pointed at it. I think if anyone moves it, it will die. It's going to stay on the shelf and do DNS.
@TechnoViking_Lars 11-11 03:02
If you want water cooling on the new server I can come. It is only 8400 km.
@gantry 11-13 10:02
Going down. See you on the other side.
@gantry 11-13 23:48
We're back.

Things that went wrong: the rails were for a different rack. I don't have a rack. The RAID card wanted a driver floppy, and I have not owned a floppy drive since I told you all in 2002 that nobody needs one. CompuHut closes at 9. I bought a floppy drive at 8:52pm.

If you posted between 9:40 and 10:02 this morning it's gone. Sorry. It was mostly fps_or_die.
@fps_or_die +4
that was my best one
@Captain_Quark +11
The time on the new server is four minutes slow. I mention it because the edit window is now four minutes longer than documented.
@gantry +3
Fixed. I have been awake 19 hours Doug
`),

T(3, 1, 'Search works again. USE IT.', 9402, R`
@Captain_Quark 11-14 09:30
The search index was rebuilt overnight. It covers every post since March 2001. I tested it with the following queries:

"cmos battery": 311 threads.
"no video on boot": 1,206 threads.
"is my power supply big enough": 2,940 threads. The answer in 2,911 of them is "what brand is it".

There is a link at the top of every page. It is the one marked Search.
@prescott_hotplate +40
searched "girlfriend", 4 results, all about case window kits
@gantry +2
locking this while it's ahead
`, { locked: 1, sticky: 1 }),

// ── CPUs & Overclocking ──────────────────────────────────────────
T(10, 2, 'Dual core in 2005?? what do we actually know', 2841, R`
@overclocked_otter 11-15 19:20
Trying to sort the real information from the forum soup, because I need to decide whether to build now or wait.

What I have:
- AMD showed a 4-way Opteron box running dual core chips at the end of August. Real silicon, people were in the room.
- Intel says dual core desktop parts "in 2005" and has cancelled the 4GHz P4, which they never cancel anything.
- Somebody's cousin says both of these will need new motherboards.

What I don't have: any idea what a normal person would DO with two cores.
@fps_or_die +9
twice the fps obviously
@Captain_Quark +7
No. A game written as a single thread will run on one core while the other core watches. Unless the software is written to divide its work, and almost none of it is, a second processor gives you exactly what it gives those of us who already run dual processor machines: a computer that stays responsive while something else is misbehaving.

That is worth having. It is not worth having for the reason you will be told.
@hexdumpling +22
I have run dual P3 at home for three years. What it does is: when one program hangs, your mouse still moves, so you can hate it properly.
@prescott_hotplate +5
two prescotts in one package. they can put it in the oven aisle at sears
@overclocked_otter +12
Serious question though. If the clocks are lower (and everything I read says they will be, for heat), then for the first year dual core is SLOWER for everything anyone runs today?
@Captain_Quark +15
Correct. I expect two years of people on this board telling each other it is a gimmick, followed by everybody having always believed in it.
@TechnoViking_Lars 11-16 02:40
Double core is double heat is double radiator. I am for it
@lan_before_time 11-16 08:11
My take is that by the time it's cheap it'll be 2007 and there will be something else. I've been about to upgrade since 1999.
@PCI_Slot_Machine 11-16 23:50
The slot floor controllers at work are going dual core next fall, vendor told us so under NDA. So now you are all under NDA
@Captain_Quark +9h
That is not how that works.
@fps_or_die 11-17 16:30
ok but what if they made like 4
@prescott_hotplate +3
then you'd need 4 mice
@overclocked_otter 11-18 20:14
Update: I've decided. Socket 939, a Winchester 3000+ now, and if the dual cores really do drop into the same socket like the slide says then I'm a genius, and if not I still have a computer. Parts ordered tonight. My advisor thinks I'm writing chapter 3.
@hexdumpling +26
Chapter 3 will compile faster.
`),

T(11, 2, 'The Official 3.6 Club. Post your screenshot', 14022, R`
@TechnoViking_Lars 2003-08-19 20:00
Welcome to the club! Rules are simple:

1. 3.6 GHz or more. P4 only, sorry, AMD people have own club where they count in "plus"
2. Must be stable: 12 hours Prime. Not "it booted and I took picture fast"
3. You must say what cooling. I will be happy for you also if it is air

Mine: 2.4C @ 3612, 1.625 V, water. 38 degrees load. Here is photo of the inside.

[img]lars_rig.jpg[/img]
@prescott_hotplate 2003-08-19 21:30
2.6C @ 3.58. do you round up
@TechnoViking_Lars 2003-08-19 21:34
No
@prescott_hotplate 2003-08-24 02:12
3.604, 1.7v, 14 hrs prime, stock cooler with a 120mm fan zip tied to it. i can hear it from the yard
@TechnoViking_Lars 2003-08-24 08:00
WELCOME!!! You are number two. I have put you on the list.
@raid_zero_hero 2003-12-02 18:44
2.8C @ 3.65. Air. Case open. Window open. It's December in Winnipeg.
@Captain_Quark 2003-12-02 19:10
I do not believe the weather counts as air cooling.
@TechnoViking_Lars 2003-12-02 19:21
In Gothenburg we say it does. Number three!
@overclocked_otter 2004-04-10 12:31
3.0C @ 3.72 on a bath of dry ice and acetone in a copper pot, for eleven minutes. I know it doesn't count, there's no way to Prime it for 12 hours unless I buy a LOT of dry ice. I just wanted somebody to know. My roommates were not interested.
@TechnoViking_Lars 2004-04-10 13:02
Honorary member!! With a gold star. Number three and a half
@fps_or_die 11-08 17:20
3.4 EE here @ 3.8!!! my dad got it from work
@TechnoViking_Lars 11-09 01:15
This is great. Prime screenshot please?
@fps_or_die 11-09 16:02
it says rounding error 0.5 is that the score
@Captain_Quark +20
It is, in a sense.
`, { sticky: 1 }),

T(12, 2, 'mobile barton 2500+ wont go past 2.2, what am I doing wrong', 1377, R`
@cat_on_keyboard 11-12 22:08
Specs (see I read the rules)
XP-M 2500+ IQYHA week 0407
NF7-S rev 2.0
2x256 Corsair 3200LL
SLK-900U with an 80mm
Generic 400w psu
9600XT

Everybody gets 2.4 to 2.5 out of these. I get 2.2 (11 x 200) at 1.70 and anything over that fails Prime in under a minute. Tried 1.85v. Same. Temps are 44 load so its not heat.
@Captain_Quark +13
"Generic 400w psu."
@cat_on_keyboard +4
its been fine for two yearsssssssssssss;;;;;;

sorry. cat
@solder_sue +30
What does the 12V line read at load, and please use a meter and not the motherboard's opinion.
@cat_on_keyboard 11-13 13:40
bought a meter ($9). Idle 11.9. Under Prime 11.31.
@solder_sue +8
There's your 200 MHz. Board makes Vcore from 12V on that one if the 4 pin is plugged in, and it's being fed soup.
@TechnoViking_Lars +45
Also check that 4 pin is plugged in. I do not say this to be rude. I have done it on two machines this year
@cat_on_keyboard +11
it was not plugged in

i didnt know what it was for, i thought it was spare
@TechnoViking_Lars +2
You are number three!
@cat_on_keyboard 11-13 15:02
ok. 4 pin in. 12v is now 11.7 at load. 12 x 200 = 2.4 at 1.75, been priming an hour. i feel like an idiot and also like a king
@Captain_Quark +25
Please leave the thread title as it is. People will search for it. And buy a power supply.
@cat_on_keyboard 11-18 19:33
12.5 x 200 = 2.5, 1.80v, 14 hours prime, new 430w Antec. Im done. cat is asleep on the case because its warm. This has been the best week
`),

T(13, 2, 'The pencil trick, by someone who used the wrong pencil', 2210, R`
@thermal_paste_eater 2003-02-16 15:22
For anyone unlocking an old Thunderbird or Duron with the famous pencil trick. You join the L1 bridges on top of the chip with graphite so you can change the multiplier. All the guides say "use a #2 pencil".

I used what was in the mug by the phone. It was a blue pencil. Colored pencil is WAX. It does not conduct. I coloured in my processor, very carefully, with a magnifying glass, for forty minutes.

It looks nice.
@prescott_hotplate +14
please post a picture of your blue cpu
@thermal_paste_eater +25
[img]blue_cpu.jpg[/img]
@Captain_Quark +30
Isopropyl alcohol and a soft eraser. Then a mechanical pencil, HB, and connect each bridge to its own partner only. If you connect a bridge to its neighbour you will find out why everyone says not to.
@thermal_paste_eater 2003-02-16 20:10
Done. 750 @ 950. Thank you. I left one corner blue.
@BeigeIsBest 2003-11-08 11:02
Nine months later and I'd like it known I have just done precisely the same thing with a green one. I had even read this thread. I thought you meant only blue.
@Captain_Quark 2003-11-08 13:15
I have edited the sticky to say "graphite". I would not have thought it necessary.
@K8WLT 2004-06-20 08:30
Grandson in law showed me this. For what it is worth a soft lead pencil has been used to trim resistors since before I was in the service. Measure as you go. If you go too far use an eraser. Same as anything. 73 Walt
`),

T(14, 2, 'Prescott 3.0E idles at 68C. Is this ok', 1904, R`
@newbuild_nate 11-17 18:05
First build. P4 3.0E (the new kind), stock fan, Intel board, 1 gig, X600, MidTower with a window. BIOS says 68C and it isn't doing anything. It's just sitting there in the BIOS. Is this ok?
@prescott_hotplate +4
68? did you buy the winter edition
@Captain_Quark +9
It is not ok. It is high even by the standards of a part that was designed by someone who was cold. Two questions: Did the heatsink come with a grey pad on the bottom, and is there a clear plastic film on that pad?
@newbuild_nate +7
hang on
@newbuild_nate +31
There was a clear plastic film on that pad. It is partly IN the pad now.
@solder_sue +5
Alcohol, coffee filter, take your time. Then paste. An amount like a grain of rice. Not a grain of risotto.
@thermal_paste_eater +6
or a little more for yourself
@newbuild_nate 11-17 21:40
No paste in the house and everything is closed. Can I use anything else? People on another site say toothpaste or diaper cream.
@Captain_Quark +8
You can wait until the stores open at ten. That is the correct thermal interface material.
@newbuild_nate 11-18 17:12
CompuHut guy sold me silver paste and said "was it the plastic film?" before I even finished talking. Idle 49, load 63.
@FragMaster_Pete +38
lol that was me
`),

// ── Video cards ──────────────────────────────────────────────────
T(20, 3, 'HL2 PERFORMANCE THREAD: card / res / settings / fps', 6650, R`
@fps_or_die 11-16 15:55
ITS OUT. post like this

card:
cpu:
res:
settings:
fps:

mine: says servers are too busy. 0 fps
@FragMaster_Pete +25
Same here lol. we had 31 people outside compuhut at 8am, opened the doors, they all ran home and now they're all staring at a progress bar. 3 already came back to ask ME why steam is down
@fps_or_die 11-16 21:12
OK IM IN
card: 6800 GT 256
cpu: 3.4 EE
res: 1600x1200
settings: all high
fps: 70ish but it stutters whenever somebody talks to me
@raid_zero_hero +30
card: X800 Pro
cpu: A64 3200+
res: 1280x1024 4xAA
fps: 90s
Same stutter. Sound loops for half a second like a CD skipping. Not the card, everybody has it.
@BeigeIsBest 11-17 04:20
card: Ti4200 128
cpu: XP 1800+
res: 1024x768
settings: medium, water on "simple", which is fine as I have seen water
fps: 45
It looks superb. I do not understand what the fuss is about needing a new machine. The case, before anybody asks, is from 1996.
@n00b_slayer_x 11-17 15:31
CARD: MX440
CPU: PENTIUM
RES: SMALL
SETTINGS: ON
FPS: 9
ITS SO GOOD
@Captain_Quark +12
I want to be clear that I am not making fun of you when I ask this. Nine?
@n00b_slayer_x +4
SOMETIMES 11 IF I LOOK AT THE FLOOR
@FragMaster_Pete +16
kevin come by the store saturday i have a 9600 pro from a trade in just sitting in my drawer. bring ur mom so its not weird
@n00b_slayer_x +3
FOR REAL???????????
@FragMaster_Pete +2
for real. stop typing in caps tho
@n00b_slayer_x +1
ok
@overclocked_otter +50
card: 6600GT (PCIe)
cpu: 3.0C... no wait that's the other one. A64 3000+ when it gets here. For now the lab machine, don't tell
res: 1280x960
fps: 60-80
The water. I stood on a beach for ten minutes looking at water, in Iowa.
@TechnoViking_Lars 11-18 02:30
card: 6800 Ultra, water, 480/1230
cpu: 3.6 (see club)
res: 1600x1200 8xAF 4xAA
fps: 85
I would play more but I have a small situation in the cooling forum
@modemgirl 11-18 04:05
card: 9500 softmodded to 9700 (it took)
res: 1152x864
fps: 50
That stutter is the sound cache, it's loading the file the first time it plays each line. I do QA for a living and I've been up since yesterday and I am going to write them such a beautiful bug report.
@fps_or_die 11-18 15:45
average of this thread is 58.4 fps. without n00b its 64
@n00b_slayer_x 11-18 16:20
still counts
`),

T(21, 3, '6800 LE pipe unlock. Success/fail list', 3016, R`
@raid_zero_hero 10-22 19:02
The LE is a 6800 with half the pipelines switched off (8 of 16). You can switch them back on in software. Sometimes they were switched off because they're broken. Post brand, how many you got, and if it survived.

Leadtek: 16/6, no artifacts, 340/770. Winner.
@prescott_hotplate +3h
Aopen. 12 fine. 16 gives me pink triangles on everyones face
@overclocked_otter +2h
That's a quad with a dead pipe. You could stay at 12 and be happy.
@prescott_hotplate +10
i could. but i know theyre there
@hexdumpling 10-24 07:30
Leadtek: 16/5, one vertex unit bad. Running fine on 12/5. I tested each quad individually with a small script and a picture of a white wall. Results are attached to this post in the form of me telling you they were fine.
@fps_or_die 10-29 16:48
unlocked 16 and it worked for a hour then it didnt work. also now it doesnt work at 8
@Captain_Quark +25
What temperature?
@fps_or_die +6
idk it smelled like 90
@FragMaster_Pete 11-04 20:20
PSA from the returns counter: if you bring one back and the bios still says 16 pipes we KNOW
@raid_zero_hero 11-18 12:10
Tally so far: 19 reported. 16 pipes ok: 11. 12 ok: 5. Dead: 3, of which one is fps_or_die so call it 2.
`),

T(22, 3, 'Is my 9800 Pro dying or is it the game (pics)', 1121, R`
@lan_before_time 11-16 23:10
Green checkerboard on walls after about 20 minutes. Only in games. Desktop is fine. It's 14 months old so naturally the warranty was 12.

[img]artifacts.jpg[/img]
@solder_sue +12
That's memory. Take a finger and, gently, tell me how hot the RAM chips on the back of the card are. They get no cooler at all on that model.
@lan_before_time +18
"ow"
@solder_sue +3
Right. Underclock the memory 20 MHz. If the squares go away you've got your answer and you can glue little heatsinks on.
@lan_before_time 11-17 00:30
Squares are gone at 325. 340 stock. So it's slowly dying?
@solder_sue +9
We all are. It'll do another two years at 325 with a fan over it.
@Captain_Quark 11-17 08:15
I would also check the 12-volt Molex to the card. If it is sharing a line with four drives and a cold cathode, as I can see from your signature that it is, give it its own.
@lan_before_time 11-17 19:40
Own line + four ram sinks from Sue's link + side fan. Back to 340 and an hour of no squares. I'm leaving the cold cathode. I know what it does to the voltage. It's how I find the bathroom.
`),

T(23, 3, 'AGP is dead / long live AGP', 1733, R`
@newbuild_nate 10-30 14:14
Do I HAVE to get PCI express? Salesman says AGP is a dead end and I'd be crazy. His words.
@raid_zero_hero +20
It's twice the bandwidth nobody is using.
@BeigeIsBest +35
I have a PCI Voodoo2 in the machine I am typing on and it is not dead. It's having a lie down.
@FragMaster_Pete +3h
as a guy who sells them: nobody at the store knows what it does either. there was a one page pdf. it had a picture of a highway
@Captain_Quark +40
Here is the useful version. The slot does not make today's cards faster. But the two card companies will launch on PCI Express first from now on, and eventually only. If you are buying the whole machine today, buy the new slot. If you already own a good AGP board, do not let a highway frighten you.
@prescott_hotplate 10-31 01:10
cmon doug that was almost friendly
@Captain_Quark +7h
It was not intended to be.
@newbuild_nate 11-02 18:33
Got the PCIe board. Salesman shook my hand. I think he makes commission.
@fps_or_die 11-05 17:00
agp 4 life (until xmas)
`),

// ── Cooling & silence ────────────────────────────────────────────
T(30, 4, 'There is water on the floor', 21877, R`
@TechnoViking_Lars 11-16 16:41
Hello friends. I have come home from work and there is a small water on the floor beside the computer. Maybe a cup.

The computer is still running. It is playing music. 38 degrees. What would you do first?
@prescott_hotplate +3
TURN IT OFF
@raid_zero_hero +1
OFF. WALL. NOW.
@Captain_Quark +1
Unplug it at the wall. Do not touch the case first. Then come back.
@TechnoViking_Lars +9
Yes of course. It is off now. I am on the laptop of my sister.

It was distilled water with a little antifreeze so it is not so dangerous to electronics. But I can see now it is also under the sofa, so it is not one cup, it is more like one Lars.
@solder_sue +6
Where's it coming from? Get a torch, dry everything you can see with toilet paper, and then look where the paper gets wet again. Top to bottom, water only goes one way.
@TechnoViking_Lars +22
Okay. Report.

CPU block: dry
GPU block: dry!! (I kissed it)
Northbridge block: dry
Pump: dry
Reservoir: the level is at 20%. It was at 90% on Sunday
Radiator: it hangs outside the window so I can not see it so good, it is dark and it is -4
@Captain_Quark +5
Lars. Your radiator is outside, and it is minus four, and you have a little antifreeze. How much is a little?
@TechnoViking_Lars +3
Like a little
@Captain_Quark +1
In percent.
@TechnoViking_Lars +4
I think 5? It was what was left in the bottle from the Volvo
@hexdumpling +6
Oh no.
@prescott_hotplate +2
he froze it. he froze his computer. after all those years of me on fire, lars froze his
@overclocked_otter +12
Five percent glycol freezes at about -2. While the PC was on, the loop was warm and moving, so it was fine. When did it turn off last?
@TechnoViking_Lars +5
There was a power cut this morning. My clock in the kitchen is blinking.

So it was off from maybe 7 to 10 and then it started again by itself because I told BIOS to always start again. I was so proud of that setting
@overclocked_otter +3
So it froze at breakfast, split the radiator, thawed when the power came back, and has been politely pumping itself onto your floor ever since.
@TechnoViking_Lars +2
This is the most beautiful explanation. I am so sad
@fps_or_die +7
did the 6800 ultra make it
@TechnoViking_Lars +4
I think everything inside made it. It is only the floor. It is oak. It is the landlord's oak
@solder_sue +10
Towels under the sofa. Fan on the floor, not the heater, you don't want it to cup. And open the case and leave it until tomorrow night AT LEAST. I don't care how dry it looks. I have buried people's amplifiers.
@TechnoViking_Lars 11-16 18:35
I have all the towels down. Also bath mat. Also the curtain from shower. I will sleep now.

My downstairs neighbour is Mrs Lindgren, she is 80. I am listening if I can hear dripping from her. I hear only TV
@TechnoViking_Lars 11-17 01:12
GOOD MORNING. Day 2.

Floor: mostly dry. Radiator: I took it in from the window. It has a split like a little mouth, 3 cm.

[img]lars_radiator.jpg[/img]

Mrs Lindgren: she came up at 7. I thought now it comes. But she asked only if I had been sick because she heard me walking with towels all night. I told her the computer leaked. She said "they do that?"
@prescott_hotplate +30
every day i like this woman more
@Captain_Quark +45
You were lucky. For the next loop: thirty percent glycol if any part of it will see a winter. Forty in Gothenburg. I am also going to suggest that the radiator live indoors, like everyone else.
@TechnoViking_Lars 11-17 06:20
But Doug it is free cold. It is just outside there. For nothing
@Captain_Quark +8
I live in Minneapolis. I am aware of it.
@gantry 11-17 08:02
This is now the most viewed thread of the month and it beat the HL2 thread. I've moved two people's "what about nitrogen" posts to the trash. Carry on
@TechnoViking_Lars 11-17 16:10
24 hours. I have looked in every corner with a lamp. I have smelled it. It smells like computer.

I will now start it, without water, only to BIOS, 10 seconds. Everybody hold hands
@raid_zero_hero +1
holding
@solder_sue +1
Holding. Finger on the switch, please.
@modemgirl +1
it's 4pm here and i'm holding
@TechnoViking_Lars +6
BEEP

ONE BEEP

THE GOOD BEEP
@prescott_hotplate +1
YESSSSS
@hexdumpling +1
I said something out loud on a bus.
@overclocked_otter +2
ONE BEEP :D :D
@TechnoViking_Lars +9
Everything is there. 6800: there. Raptor: there. Memory: both. I turned it off again because it has no cooling at all now and it went 40, 52, 61 in ten seconds, like a taxi meter.

I am drinking a light beer and looking at it. Thank you, all of you. I would have turned it on last night if I was alone
@Captain_Quark +14
That is the reason not to be.
@TechnoViking_Lars 11-18 12:55
Day 3 I think. I have a radiator from a Volvo 240 at the scrapyard, 60 kronor. It is as big as a door. My colleague will solder fittings. It will live INSIDE.

I brought Mrs Lindgren a cake for the noise. She asked how is the computer. I said it will be okay. She said good, and give it something warm.
@solder_sue +20
Forty percent, Lars.
@TechnoViking_Lars +3
Forty percent! I have written it on the wall
`, { sticky: 1 }),

T(31, 4, 'Lapping a heatsink: guide for patient people', 5230, R`
@hexdumpling 2003-06-07 05:10
Lapping means sanding the bottom of your heatsink flat. They are not flat. Put a razor blade across yours and hold it to the light, you will see daylight and lose respect for the manufacturer.

You need: a pane of glass (flat), wet/dry paper 400, 600, 800, 1000, 1500, a few drops of dish soap, one evening, a radio.

Tape paper to glass. Water, soap. Move the heatsink in figure eights. Do not press. Turn it 90 degrees every 20 strokes. When all the scratches go the same way, next paper.

It took me 3 hours. Result: 4 degrees. It's now a mirror.

[img]lapped.jpg[/img]
@overclocked_otter +3h
4 degrees for the price of sandpaper is ridiculous. Doing this tonight.
@prescott_hotplate +1h
i used the belt sander
@hexdumpling +8
No.
@prescott_hotplate +5
it is flat in two directions
@Captain_Quark 2003-06-08 09:00
An excellent guide. One correction: 1500 grit is for looks. The improvement stops around 800. But I also went to 1500.
@dr_dremel 2004-02-11 21:15
Dentist here. We have polishing paste that goes to about half a micron. I did my Zalman with it on my lunch hour. I can see the back of my own teeth in it. They're excellent.
@newbuild_nate 11-18 21:02
Halfway through 600. My hand hurts. My wife came down and watched for a while and then asked who it was for.
`),

T(32, 4, 'Quiet PC thread. shhh', 4114, R`
@quiet_please 2004-09-14 20:02
I make radio plays. My microphone is four feet from my computer because that is how big the room is. In the last one, a story set in the Arctic in 1910, a listener wrote to ask what the ship's engine was. There is no engine. It is my PC.

Budget about $250. What makes the most difference first?
@Captain_Quark +25
In order: the power supply fan, the CPU fan, the video card fan, the hard drive, the case fans, the fan you forgot about on the northbridge. Stop each one with a finger on the hub for two seconds and listen. Start with whichever makes you say "oh".
@quiet_please +40
Northbridge. "Oh."
@solder_sue +15
Those little 40mm ones are always the screamers. Pull it, put a passive sink on. $6.
@dj_tanuki 2004-09-15 04:20
hi. i record at home too. what worked for me was hanging the hard drive from elastic (the kind for sewing) inside the drive bay. it stops the whole case from humming. looks like a hammock. also i moved the pc into the closet and ran long cables, which cost 20 dollars and is better than everything else i did
@quiet_please +5h
The hammock!! I did it with the elastic from an old pair of pajama pants. It's astonishing. The hum is just gone.
@TechnoViking_Lars 2004-09-16 01:30
Water is also quiet
@prescott_hotplate 11-17 02:10
"water is also quiet" well that aged well
@TechnoViking_Lars 11-17 07:20
It was VERY quiet. That is why I did not notice
@quiet_please 11-18 10:15
Final report. Passive northbridge, 120mm fan at 5 volts, PSU with a slow fan, hard drive in pajamas. Total $118. I recorded an entire scene of two people not speaking to each other last night, and you can hear them not doing it.
@dj_tanuki +16h
thats lovely. send me the play when its done
`),

T(33, 4, 'Mineral oil PC, day 1 (do NOT say deep fryer)', 3390, R`
@PCI_Slot_Machine 10-31 03:12
Ten gallon aquarium. Eight gallons of mineral oil from a feed store, where they asked about my horse. An old P3-800 system, everything in except the hard drive and the PSU.

It's running. Under there. With bubbles from the aquarium pump. It's the prettiest thing I have ever done.

[img]oilpc.jpg[/img]
@thermal_paste_eater +6h
deep fryer
@PCI_Slot_Machine +9h
I asked for one thing
@Captain_Quark +30
Mineral oil will soften the plasticizer in your cable insulation over some months and it will wick up any cable that leaves the tank, including the monitor cable, into the monitor. Put a drip loop on everything that goes over the edge.
@PCI_Slot_Machine 11-07 04:40
Day 7. Doug is right. There's oil on the desk. It climbed out along the keyboard wire. It's IN the keyboard. The keys are very smooth.
@hexdumpling +5h
My keyboard has never been smooth and I've never been in a tank. Consider the trade.
@prescott_hotplate 11-10 22:00
fries?
@PCI_Slot_Machine 11-18 03:55
Day 18. Oil temp 46C after a full day. Uptime 11 days. My niece put a plastic diver in it and I've decided he's staying. If I ever have to change a part I'm moving house instead.
`),

// ── Boards, memory, power ────────────────────────────────────────
T(40, 5, 'HOW DO I DOWNLOAD MORE RAM', 61209, R`
@n00b_slayer_x 2003-07-22 14:02
I HAVE 64. MY COUSIN SAYS U CAN DOWNLOAD MORE RAM ON THE INTERNET. WHERE IS IT. I HAVE DIAL UP SO NOT TO BIG
@prescott_hotplate +3
get the 128, its only a couple minutes longer
@raid_zero_hero +2
Make sure you have room for it.
@n00b_slayer_x +4
I HAVE 2 GIGS FREE
@FragMaster_Pete +9
make sure u unplug the old ram first so it has somewhere to go

(DONT actually do this)
@n00b_slayer_x +22
I UNPLUGGED IT NOW IT JUST BEEPS
@FragMaster_Pete +1
OH NO
@FragMaster_Pete +1
kevin put it BACK. push till it clicks. both sides
@Captain_Quark +12
RAM is a physical object. It is a small green board with chips on it, and you have just had it in your hand. It cannot be downloaded. Anything that says otherwise is either compressing your memory badly or is a virus. I am asking the rest of you to stop.

n00b_slayer_x: is it back in, and has the beeping stopped? What is written on the sticker?
@n00b_slayer_x +16
ITS ON AGAIN. IT SAYS PC100
@Captain_Quark +7
A 128 megabyte stick of PC100 costs about fifteen dollars. If your computer has an empty slot next to the one you have just been pulling at, it goes there.
@n00b_slayer_x +3
SO ITS NOT FREE
@Captain_Quark +1
It is not free.
@n00b_slayer_x +5
THIS FORUM IS A RIP OFF
@gantry 2003-07-22 18:40
ok this is going on the front page
@zerocool_jr 2003-07-23 15:10
im the cousin. i was talking about a PAGE FILE. he always does this. im a l33t coder i know what ram is
@Captain_Quark +30
Your page file explanation is not wrong. It is the first one of yours that is not. Well done.
@solder_sue 2003-08-02 11:10
Kevin, I have a drawer of PC100. What's your mother's address? Have HER email me.
@n00b_slayer_x 2003-08-11 16:00
I GOT 2 IN THE MAIL FROM A LADY. IT GOES WAY FASTER. 320 NOW

THX SUE
@Captain_Quark 2003-08-11 16:20
This is the outcome I prefer. Leaving the thread open.
@prescott_hotplate 2004-02-18 22:30
typed "download ram" into pigeon and this is the first hit. we did it everybody
@marge_in_tulsa 2004-08-09 09:12
HELLO... MY GRANDSON SAYS MY COMPUTER NEEDS MORE RAM AND A SEARCH SENT ME HERE... IS THIS THE PLACE... I HAVE THE DIAL UP ALSO... THANK YOU ... MARGE
@Captain_Quark +40
Madam, it is not, but you are welcome. Is the number on the front of the computer a Dell Dimension by any chance? If you tell me the model I will tell you exactly what to ask the store for, and what not to let them sell you.
@marge_in_tulsa +2h
WHAT A NICE YOUNG MAN...
@FragMaster_Pete 11-17 20:45
saturday kevin is getting a 9600. end of an era. he'll want to know where to download the fan
@n00b_slayer_x +9
i know what a fan is pete
`),

T(41, 5, 'Random reboots, but only at night. SOLVED, read to the end', 33018, R`
@darrellk 2004-09-20 23:58
Hello, first post. I have read the rules.

AMD XP 2200+, ECS K7S5A, 512 Crucial PC2100, GeForce4 Ti4200, 300W Sparkle, XP SP1 (Casement). Built it two years ago, never a problem. Moved to a new apartment Sept 1. Since then it reboots. No blue screen, no error, just off and on again. It's happened about a dozen times and always in the late evening when I'm finally sitting down.

I've run memtest overnight (ok), swapped the RAM (same), cleaned the heatsink.
@raid_zero_hero +14
K7S5A + 300W. PSU.
@darrellk +7
It was the same PSU for two years though.
@Captain_Quark +20
Raid_zero_hero is guessing, and it may be a good guess, but the interesting word in your post is "always". Is it the time of day, or is it that the evening is when you use it? Leave it running all day tomorrow with the screen off and write down the time of every restart. The system event log will have them: look for event ID 6008, "the previous system shutdown was unexpected".
@darrellk 2004-09-21 23:40
I didn't know about the log. This is great. Here's all of them since I moved in:

[code]
Thu Sep 02  11:44 PM
Fri Sep 03  11:46 PM
Tue Sep 07  11:43 PM
Wed Sep 08  11:44 PM
Thu Sep 09  11:47 PM
Sat Sep 11  11:45 PM
Tue Sep 14  11:44 PM
Fri Sep 17  11:45 PM
Sat Sep 18  11:43 PM
Mon Sep 20  11:46 PM
[/code]

That is not what I thought it would look like.
@overclocked_otter +6
WHOA
@hexdumpling +4
That is not hardware. That is an appointment.
@fps_or_die +3
its a virus. its a virus with a schedule
@Captain_Quark +12
Scheduled Tasks: Control Panel, Scheduled Tasks. Tell us everything in there. Also your antivirus, and what time it updates. Although I would expect a program to be more punctual than that. Four minutes of scatter is a *person*.
@darrellk 2004-09-22 00:10
Scheduled tasks is empty. Antivirus is at 3 AM.

Tonight it didn't do it. It's ten past.
@prescott_hotplate +5
it knows we're watching
@solder_sue +9
Forget the computer. It's the wall. Something in your building starts up at a quarter to twelve and drags the line down, and an old 300W with tired caps can't ride through it. What's on the same circuit? Fridge? Do your lights flicker?
@darrellk 2004-09-22 23:51
11:44 tonight. I was sitting here with the lamp on. THE LAMP BLINKED. I have goosebumps.

Fridge is on the other side of the kitchen and I unplugged it at 11:30 to be sure.
@K8WLT 2004-09-23 07:55
Retired machinist. That is a motor starting, a big one, compressor or mixer or a lift. When a large induction motor starts it will draw five or six times its running current for a second or so. What is in the building besides apartments? And are any nights missing from your list because of YOU, or because of IT? Nights you were home and it behaved. That is the most valuable thing you have. 73 Walt
@darrellk 2004-09-23 20:14
Walt, good question. I was home every night except the 4th and 10th (girlfriend's). So nights it was on and DIDN'T reboot:

Sun 5, Mon 6, Sun 12, Mon 13, Sun 19, Tue 21. Plus Wed 15 and Thu 16 when I had it turned off to clean it.
@overclocked_otter +8
Every Sunday. And two of the three Mondays, but Mon 20 it did reboot.
@lan_before_time +11
Sept 6 was Labor Day.
@overclocked_otter +3
So: never Sundays, not Labor Day, and one random Monday and one random Tuesday off. What doesn't work Sundays and holidays?
@solder_sue +2
Darrell honey what's on the ground floor.
@darrellk +6
oh my god
@darrellk +1
It's a bakery
@hexdumpling +1
IT'S A BAKERY
@prescott_hotplate +1
IT'S A BAKERY!!!!!
@TechnoViking_Lars +15
I was eating bread when I read this
@Captain_Quark +10
Sunday night there is no baking because they are closed on Monday, I assume. What about the 13th?
@darrellk 2004-09-25 11:30
I went down this morning and asked. I didn't know how to start so I said "do you turn something on at a quarter to twelve."

His name is Anton. It's the big dough mixer. Forty quart, from 1961, it was his father's. He comes in at 11:30, has a coffee, weighs the flour, and switches it on. Every night except Sunday. On the 13th his daughter had a recital and his cousin did the baking and the cousin does it by hand because he's scared of the mixer. On the 21st he'd had a tooth out.

He took me in the back and turned it on for me. The lights went brown.
@overclocked_otter +12
His daughter had a RECITAL. I'm crying at work.
@Captain_Quark +20
This is the best root cause analysis this forum has produced. Two things. First, buy a small UPS, which will settle the computer immediately. Second, and please do not skip this: lights going brown in an apartment when a motor starts downstairs can mean a loose or undersized shared neutral. That is how buildings catch fire. Tell the landlord, in writing, and use the word "neutral".
@darrellk 2004-10-19 21:05
Update, and I know rule 7.

UPS: bought, 500VA. It clicks at 11:45 every night and nothing else happens. I've started to wait for it.

Landlord sent an electrician. Loose neutral in the basement panel, the screw was black. He said, and I wrote it down, "another winter and you'd have been on the news." Bakery's on its own feed now. Lights don't blink any more.

Anton won't let me pay for bread. I tried. There is a loaf outside my door on Saturdays. I told him a whole lot of people on the internet worked it out and he said then you should all come.

Thank you. Walt, Sue, Captain, everybody.
@K8WLT +11h
Very glad to hear it. That screw could have cost lives. Take him a card. 73
@prescott_hotplate +2h
rename the forum to bakery
@solder_sue 11-17 19:00
I send this thread to every apprentice I get.
@darrellk 11-18 23:50
It's 11:50. He's down there. It doesn't click since the electrician but I still look up.
`, { sticky: 1 }),

T(42, 5, 'Swollen capacitors: the LIST (board, date, brand)', 18444, R`
@solder_sue 2003-03-15 12:00
If your machine's gone flaky and it was made between 1999 and about now, get a light and look at the capacitors around the CPU. They're the little cans. The tops should be FLAT. If they're domed, or there's brown crust like old coffee, that's your problem and no amount of reinstalling will help.

[img]badcaps.jpg[/img]

Somebody somewhere made a great deal of bad electrolyte. Post board model, date, brand on the can, and how many were bad.
@raid_zero_hero +5h
Abit KT7A, 2000. JACKCON. 9 of 14.
@BeigeIsBest 2003-03-16 05:30
ABIT BP6, 1999. Three of them, one had popped its hat right off and it was sitting on the sound card.
@lan_before_time 2003-03-18 22:12
MSI K7T Pro2. Tayeh. 6. One made a noise like a bottle rocket and the dog has not come back into the office.
@Captain_Quark 2003-04-02 10:15
At work: 14 of 60 identical small-form-factor desktops, bought the same week in 2001. All GSC. I have a shoebox of them. I have found that putting the shoebox on a vice president's desk is more persuasive than a memo.
@K8WLT 2003-09-09 09:20
Good day. My grandnephew's machine had seven of these. I replaced them with good quality Nichicon low ESR, 105 degree, from a mail order house. $4.20 total and twenty minutes. Notes for anyone trying it. Put a bit of fresh solder on the old joint first, it helps the old flow. Mark the stripe side before you pull it. The ground side takes more heat, be patient with it. He asked where I learned this. I said 1951. 73 de K8WLT
@solder_sue +3h
Walt that's the best short description of a recap job I've ever read. I'm pinning it over my bench.
@K8WLT 2003-09-10 08:02
Thank you Sue. What are you running for an iron?
@solder_sue +2h
Weller WES50. You?
@K8WLT +1d
American Beauty, 1962. I have had to replace the cord.
@cat_on_keyboard 2004-07-20 23:10
Epox 8KHA+. 5 bad. I did it!!! I recapped it! It took 3 hours and i burned the desk but it WORKS. I've never fixed a thing in my life before
@solder_sue +9h
Nobody forgets the first one. Congratulations.
@dave_betweenjobs 11-16 14:20
Dell OptiPlex GX270 x1, the one I was allowed to "keep" in lieu of my last two weeks. 11 bad. So that's what those weeks were worth.
@solder_sue 11-18 08:40
Running total: 212 boards, 1,604 capacitors. I stopped counting what it cost everybody. If you're near Albuquerque bring it by, I charge a six pack or a good story.
`, { sticky: 1 }),

T(43, 5, 'Via KT266A + SB Live = vanishing IDE controller, error 0x7B, ONLY after warm reboot', 47310, R`
@mrpibb77 2002-02-11 19:14
Ok this is a weird one. Epox 8KHA+ (KT266A), XP1600+, 512 PC2100, SB Live 5.1, Maxtor 40gb on primary master.

Cold boot: perfect. Warm reboot: 0x0000007B inaccessible boot device. Every time. Take the SB Live out and its fine. Put it in any other slot and its the same. Different SB Live, same. Newest 4in1 drivers, newest bios, tried older bios. Anybody ever seen this??
@Captain_Quark +35
That is unusual and very well described, thank you. Have you tried the PCI latency patch, and have you disabled "PCI Delay Transaction" in the BIOS?
@mrpibb77 2002-02-12 18:20
Tried both, no change. Going to try a couple more things tonight.
@mrpibb77 2002-02-12 23:51
nvm fixed it
@Captain_Quark 2002-02-13 08:02
How?
@Captain_Quark 2002-02-20 08:00
For the benefit of anyone who finds this thread: how?
@gus_from_accounting 2002-06-03 21:30
I have this EXACT problem. Same board, same card, same error. mrpibb how did you fix it??
@raid_zero_hero 2002-08-19 17:45
Same here. KT266A, SB Live, 7B on warm boot. Please.
@overclocked_otter 2002-11-30 02:14
me too. hello? mr pibb?
@gus_from_accounting 2003-02-11 19:14
One year today.
@lan_before_time 2003-05-07 20:20
I emailed the address in his profile and it bounced. Then I found a mrpibb77 on a fishing board in Georgia. He says he's not him but he would say that.
@hexdumpling 2003-10-11 06:00
I have now tried 31 combinations of BIOS version, driver version and slot and made a table. None of them fix it. I am beginning to think he didn't either.
@Captain_Quark 2003-10-11 09:12
"Nvm fixed it" has been viewed eleven thousand times. I have been asked to lock this thread twice. I will not. It should stay here with the light on, as an example.
@gus_from_accounting 2004-02-11 19:14
Two years. I sold that computer in August and I still check.
@thermal_paste_eater 2004-06-02 13:30
my theory is the "couple more things" was hitting it
@stitchwitch_pam 2004-10-12 10:40
Hi, a search brought me here, I have a completely different problem but I read the whole thing and now I need to know too
@mr_kettering 11-17 01:22
I registered to say I have this board and this card and this error. Found them both at a yard sale. I'm a grown man. Please.
@gus_from_accounting +8h
Welcome. We meet here every February.
`),

T(44, 5, 'Post your worst power supply', 2760, R`
@FragMaster_Pete 11-09 21:10
guy comes to the counter today with a 500 WATT no name psu. it weighs less than my lunch. i open it up. there is a brick in it. not like a power brick. a piece of BRICK. for weight
@prescott_hotplate +5
was it a good brick
@FragMaster_Pete +2
honestly cleaner output than what was in there
@solder_sue +25
I've had one with a resistor soldered across nothing at all. Both ends to the same pad. It was there so there'd be one.
@BeigeIsBest +3h
Mine came with a case called "Tornado Dragon" and on its first evening it produced a small tornado. No dragon.
@Captain_Quark +1h
Weigh it. That is the whole test. A heavy one may still be bad but a light one is never good.
@bandwidth_bill 11-11 18:40
Customer's went bang while I was on the phone with him. I heard it. Long silence. Then he said "okay, it says press any key."
@FragMaster_Pete +12
NO
@n00b_slayer_x 11-17 17:10
how much does mine weigh
@FragMaster_Pete +4
kevin we'll look at it saturday
`),

// ── Storage ──────────────────────────────────────────────────────
T(50, 6, 'click... click... click (75GXP support group)', 9120, R`
@raid_zero_hero 2001-09-18 20:11
Hi. My name is Dan and I bought a 75 gig Deskstar.

Post the date you heard it.
@BeigeIsBest +2h
Hello Dan. June.
@lan_before_time +3h
Hi Dan. Two of them. In RAID. I was being careful.
@raid_zero_hero +6
RAID 0?
@lan_before_time +2
I don't want to talk about it.
@Captain_Quark 2001-09-19 08:30
Anyone who hears it: stop using the drive at once, and do not run a disk checking utility on it. Every pass is another scrape.
@prescott_hotplate 2002-01-07 23:10
mine doesnt click it sings
@thermal_paste_eater 2002-01-08 12:00
i put mine in the freezer in a ziploc for a night, people say it works. it DID work. for 22 minutes. i got my essay off it. it was a bad essay
@gus_from_accounting 2002-11-02 20:45
I have a clicking one and I don't even have the computer plugged in. My wife says it's the baseboard heater. I know what I heard.
@raid_zero_hero 2003-09-18 20:11
Two years. 61 dead drives between us. Somebody brought a cake shaped like one to the Winnipeg LAN. Nobody would cut it, we just listened to it.
@fps_or_die 11-06 15:15
whats a deskstar
@raid_zero_hero +5
I'm so happy for you
@modemgirl 11-18 05:30
november. the 75GXP i bought used in 2002 as a joke. it made it three years. it clicked and then it did the thing where it spins down like it's sighing.
@Captain_Quark +4h
I am sorry for your loss. You had backups?
@modemgirl +11h
of everything but the soup recipes
`),

T(51, 6, "my father's hard drive", 12530, R`
@jeanie_b 2004-10-14 20:40
Hello. I hope this is the right place. My son says you know about hard drives.

My father passed in September. He was not a computer person but about five years ago he bought a digital camera and he took pictures every single day, mostly around the farm, and he kept them all on his computer. He didn't print them. He didn't make copies, I don't think he knew you were supposed to.

When I turned it on last week it made a ticking sound and said no operating system. A store in Rapid City said it would be $1,900 to send away and they couldn't promise.

I don't know the specifications. It is a Gateway. I'm sorry, I know you have a rule.
@Captain_Quark +12
You do not need the specifications, and you have done the right thing by turning it off. Please do not turn it on again, and please do not let anyone at a store "just have a look".

Is it a steady tick, like a clock, or a few ticks and then a pause?
@jeanie_b +9
A few ticks and then a pause. Then again. Then it stops trying.
@solder_sue +15
I'm so sorry about your dad.
@jeanie_b +4
Thank you. He'd have liked this place, he liked anybody who knew how to fix a thing.
@Captain_Quark +31
Jeanie, I have sent you a private message.
@TechnoViking_Lars 2004-10-15 02:12
I hope it goes well Jeanie
@jeanie_b 2004-10-19 18:30
I mailed it to Minneapolis yesterday. I won't say more than that because he asked me not to make a fuss. I wrapped it in one of Dad's shirts.
@prescott_hotplate +1h
wait. doug is doing it??
@gantry +20
Leave it.
@jeanie_b 2004-11-06 19:22
I don't know if I'm allowed to post this but I'm going to.

He found one just like it at a surplus auction and used the inside parts from that one. It took him two weekends. He wouldn't take any money. He asked if I'd mind telling him what kind of beer my father liked, and I said Grain Belt, and he said "Good."

There were 1,940 pictures. He got 1,911.

It's the same hill, a lot of them. I didn't know that. He took the same hill out the kitchen window every morning for four and a half years. Some of them have the dog in.
@solder_sue +25
Oh, Jeanie.
@overclocked_otter +30
I had to go stand in the hallway.
@TechnoViking_Lars +6h
This is very beautiful
@hexdumpling +1h
I made a backup tonight of everything I have. Then I called my dad. It was four in the morning there. He was annoyed.
@Captain_Quark 2004-11-07 09:05
The remaining 29 files are damaged but not entirely gone, and in several of them you can see the top of the hill. I have put them in a separate folder. It was no trouble.

To everyone else reading this: a CD-R costs thirty cents. Please.
@jeanie_b 11-17 20:15
We put them in order on the big TV at my brother's, all of them, one a second. It takes half an hour. The snow comes and goes. Nobody said anything the whole time and then my brother said play it again.

Doug, there's a box coming to you. It's only jam.
@Captain_Quark +40
Thank you. I am fond of jam.
`),

T(52, 6, '16x DVD burner: which media is not a coaster', 1840, R`
@cat_on_keyboard 11-08 21:00
Got the NEC 3500. Burned 5 discs of the cheap stuff, 4 coasters. What do you all buy
@raid_zero_hero +30
Verbatim +R 8x, burn at 12. Zero coasters in 50.
@hexdumpling +3h
Taiyo Yuden. They're more money. They're unbranded in a plain white wrapper like something from a pharmacy. Never lost one.
@FragMaster_Pete +40
i sell the cheap ones and i would not put my HOMEWORK on the cheap ones
@Captain_Quark +20
Do not buy by brand on the spindle. Read the media code with a disc identifier. The same brand has been three different factories since spring. And burn at half the rated speed if it matters to you. You are saving four minutes of a thing you plan to keep for ten years.
@lan_before_time 11-10 08:20
I use the coasters as coasters. I've got a set of 8, they're Casement 2000 themed
@cat_on_keyboard 11-16 20:11
Verbatim. 25 for 25. I have backed up the entire cat
`),

T(53, 6, 'RAID 0: how long did yours last', 2093, R`
@raid_zero_hero 10-12 18:00
Poll time. Two Raptors striped is the fastest thing you can put in a PC and I stand by it. How long did your array live?
@Captain_Quark +15
Half as long as one drive, on average. That is what the 0 refers to: the number of files you will have.
@raid_zero_hero +6
See now that's just mean
@fps_or_die +2h
3 days. i unplugged one to see what would happen
@lan_before_time +1h
See the other thread. I still don't want to talk about it.
@TechnoViking_Lars +9h
Two Raptors, 14 months, also it survived the flood now. I will have it framed
@solder_sue +4h
None. I like to keep one of everything, and then another one of it.
@raid_zero_hero 11-17 21:30
Ok so. Hm. Uh. Does anyone know what it means when it says "array: degraded" but it's a RAID 0
@Captain_Quark +9
Yes.
@prescott_hotplate +1
yes
@solder_sue +3
Yes, love.
@raid_zero_hero +4
I had the backups from Sunday. I HAD THE BACKUPS. I did it after the jeanie thread. I'm just going to lie on the floor a minute
@Captain_Quark +6
Then the thread has done what it was for. Well done, Dan.
`, { poll: { q: 'How long did your RAID 0 last?', o: [['Still going!', 88], ['Over 2 years', 31], ['6 months to 2 years', 64], ['Under 6 months', 57], ['It died while I was reading this poll', 19]] } }),
];
