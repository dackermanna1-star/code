import { thread as T } from './hardreset-parse.js';
const R = String.raw;
export const SW = [

// ── Casement & operating systems ─────────────────────────────────
T(60, 7, 'Service Pack 2: install it or not?', 7702, R`
@lan_before_time 2004-08-14 12:20
Casement XP SP2 is out. 266 megs. I have 9 machines in the house and a wife. Is anybody brave?
@raid_zero_hero +18
Installed on 2. First one fine. Second one now takes 6 minutes to boot and thinks it's in Korea.
@Captain_Quark +25
Read before installing. Uninstall your old firewall. Clean out any spyware *first*, because several of the common ones will stop it from booting afterwards. Update your BIOS if you have a Prescott. Then install it. The people who say they will wait and see are waiting to see what it is like to be on the news.
@bandwidth_bill 2004-08-16 19:30
I do dial-up support. 266 megs at 46k is about 14 hours. I had a man do it over three nights. He called me at the end to tell me. I'd never spoken to him before, he just wanted someone to know.
@IWTeamFan_Gord 2004-08-17 08:15
Flawless on all four of mine. The new Security Center is a real step forward and Internet Wanderer now blocks pop-ups, which I would point out to certain people in the browser forum.
@ph34rb0t +40
only took them 9 years
@beige_ron 2004-08-20 22:00
SP2 broke my scanner, my old scanner driver, and my relationship with my brother in law who told me to install it
@newbuild_nate 11-14 10:10
New build so I did it from the start off a disc. It's nagging me that I have no antivirus. I DO have antivirus. It nags me about the antivirus and then the antivirus nags me about it.
@fps_or_die 11-15 16:20
it turned on a firewall and i couldnt host and i thought nobody liked me for 2 days
@Captain_Quark +30
Of 60 machines at work, 57 went without incident. I would take those odds on a bus.
`, { poll: { q: 'Casement XP Service Pack 2', o: [['Installed, fine', 412], ['Installed, regret it', 97], ['Waiting', 203], ['Still on Casement 98 and happier than you', 141]] } }),

T(61, 7, 'I switched my mom to Linux. A diary.', 15330, R`
@hexdumpling 2004-09-04 03:20
My mother has had three viruses since June. I live in a different country from her computer. Last week I was home, so I wiped it and put Linux on it. I told her "it looks a bit different now". I flew back on Sunday.

Day 1: She has not called. I can't decide if this is good.
@prescott_hotplate +30
she cant call the modem driver didnt work
@hexdumpling +8h
It did. I checked four times.

Day 2: She called. She asks where the blue E went. I said click the other one. She said "this one is a ferret". I said yes. She said "I don't want to click on a ferret."
@Captain_Quark +1h
Rename the icon to "Internet". I did this for my ex-wife's parents. It has run since 2001 and they believe it is Casement 2001.
@hexdumpling 2004-09-07 05:10
Day 4: Done remotely. It says Internet and it has a picture of a blue E that I drew. I feel like a forger. She says "oh good you fixed it".
@ph34rb0t +2h
this is a betrayal of everything
@hexdumpling 2004-09-13 04:00
Day 10: She found the solitaire. There are 24 kinds of solitaire. I may have lost her.
@solder_sue +10h
My mother in law is the same but on a 486. The day it dies I'm going to have to buy a deck of cards.
@hexdumpling 2004-10-05 06:30
Day 32: The neighbour's son came over to "look at it" and couldn't find the Control Panel and left. She was very proud. She told him it was "a special one".
@bandwidth_bill 2004-10-06 20:10
She sounds wonderful. Is she single, and does she ever need to call technical support. I'm asking because I'd like one of those.
@hexdumpling 11-17 05:45
Day 75: No viruses. She phoned last night because she wanted to change the background to a picture of my sister's baby. Before I could start explaining she said "no I did it already, I'm only telling you."
@Captain_Quark +4h
You may consider the migration complete.
`),

T(62, 7, 'What is svchost.exe and why do I have FIVE', 24090, R`
@newbuild_nate 11-16 20:20
Ctrl alt delete shows five svchost.exe. I ended one and the PC said it was shutting down in 60 seconds and then it did. Is it a virus?
@raid_zero_hero +6
No. Well. Sometimes.
@Captain_Quark +14
It is a container. Parts of Casement are written as libraries rather than programs, and something has to load them: that is svchost. Five is normal. To see what is inside each:

[code]
tasklist /svc
[/code]

A virus that wants to hide will use a name one letter off: scvhost, svch0st, svhost. Read carefully. If it is spelled right *and* lives in system32, leave it alone.
@newbuild_nate +20
Mine are all spelled right. What was the one I killed?
@Captain_Quark +3
Everything, more or less.
@thermal_paste_eater 11-17 11:30
i have had a svhost for a year and i was proud of having only one
@Captain_Quark +6
Please go to the forum marked Viruses. Walk, do not run.
`),

T(63, 7, 'How do I get rid of the dog', 3312, R`
@BeigeIsBest 2004-05-20 06:12
When I search for a file there is a dog. He's animated. He digs. He looks at me. I want to find a file, I don't want a relationship.
@lan_before_time +2h
In the search panel, "change preferences", "without an animated screen character". Then he walks away.
@BeigeIsBest +40
He WALKS AWAY? He turned round and looked back.
@BeigeIsBest 2004-05-22 05:00
I've put him back.
@IWTeamFan_Gord +6h
His name is Rover, by the way. He's been in since Bob.
@solder_sue 11-12 16:50
I came here to get rid of the dog and now I can't
`),

T(64, 7, 'Registry cleaners do nothing. Stop it.', 8118, R`
@Captain_Quark 2004-07-11 10:00
I have been asked about this four times this week, so I will say it once here and link to it.

The registry on a typical XP machine has several hundred thousand entries. A "cleaner" finds six hundred orphaned ones and removes them, which saves about as much as removing six hundred grains of sand from a beach. In exchange you have let a program you got from a banner ad perform surgery on the one file without which the computer will not start.

It does not make it faster. It has never made it faster. What you felt was the restart.
@fps_or_die +7h
mine went faster
@Captain_Quark +5
Did you restart?
@fps_or_die +2
ya
@cat_on_keyboard +3h
so how DO you make it faster
@Captain_Quark +15
Memory. Then uninstall everything by the company whose name is on the front of your computer. Then look at what is in the tray next to the clock and ask each one what it has done for you lately.
@bandwidth_bill 2004-07-12 19:00
Caller last week had 31 icons in the tray. It went two thirds of the way across. I asked him what the third one from the left was and he said "that's the one that tells me how many there are."
@prescott_hotplate +30
i dont believe you and i love you
@beige_ron 11-15 21:45
Ran one before finding this thread. Now my printer introduces itself every morning
`),

T(65, 7, 'Anyone else miss 98SE?', 2945, R`
@BeigeIsBest 11-01 04:30
I've a partition with 98 Second Edition on it, for DOS games. I booted it last night for the first time in a year. Eleven seconds to the desktop. Nothing in the tray. It asked me nothing. I sat there a while.
@solder_sue +5h
It's like visiting a house you used to live in.
@raid_zero_hero +1h
And then it blue screened?
@BeigeIsBest +20
And then it blue screened, aye. In the old font.
@Captain_Quark +2h
I do not miss it. I have a graph of how much I do not miss it.
@zerocool_jr 11-03 15:40
98 is the most secure OS because nobody makes viruses for it anymore. think about it
@Captain_Quark +50
I have thought about it. No.
@K8WLT +14h
Still running it in the shack for the logging program. It has no reason to know what year it is.
`),

// ── Browsers ─────────────────────────────────────────────────────
T(70, 8, 'FireFerret 1.0 IS OUT', 11240, R`
@ph34rb0t 11-09 04:02
1.0!!!!!!!!!!!!!! IT'S 4 IN THE MORNING AND THE MIRRORS ARE MELTING

GET IT: http://www.filebarn.com/file/fireferret

TELL EVERYONE. TELL YOUR TEACHERS
@modemgirl +6
got it at 11kb/s. worth it
@hexdumpling +1h
Congratulations to everyone who filed bugs. I filed one about the tab key in 2003. It's fixed. I pressed the tab key a few times just now.
@Captain_Quark +4h
I have been using it since 0.6, when it had a different name, and before that when it had a different different name. I would recommend it to anyone. I have put it on every desktop at work and told them it is an update, which is true.
@cat_on_keyboard +3h
TABS. how did i live
@BeigeIsBest +1h
Runs on my P166. Takes a minute or so to open but then so do I.
@IWTeamFan_Gord +2h
I'll keep an open mind but I'd observe that a browser with a version number of 1.0 is being compared to one with a version number of 6.
@ph34rb0t +3
GORD
@FragMaster_Pete 11-10 21:20
put it on the demo machines at work. manager hasnt noticed. one old lady said "ooh it has a little animal"
@ph34rb0t 11-18 17:30
5 million downloads in 9 days. i emailed our principal and he emailed back "Who is this"
`),

T(71, 8, 'IW vs FireFerret: the CONTAINMENT THREAD', 40233, R`
@gantry 11-03 20:00
All of it goes in here. If I see one more "M$ IW sux" in the printer threads I'm closing the browser forum and turning it into a parking lot.
@ph34rb0t +2
IW6 hasnt been updated since 2001. THREE YEARS. there are more holes in it than website
@IWTeamFan_Gord +25
It hasn't been updated because it was finished.
@ph34rb0t +1
OH MY GOD
@IWTeamFan_Gord +11
I have used Internet Wanderer since version 2. I ran a small business on it for eight years (signs and awnings). It opens every page I have ever asked it to. My bank requires it. My curling club requires it. If your ferret cannot open my curling club it's not a better browser, it's a hobby.
@Captain_Quark +30
Gord, in fairness to the ferret, the reason your curling club requires it is that somebody's nephew wrote the page for it and nothing else. That is a fault in the nephew.
@IWTeamFan_Gord +14
It's my nephew.
@hexdumpling +3
Ha
@webmaster_ray 11-04 09:12
Hello all. I am not a regular here. I teach HTML to beginners and I would just like to say that if you close your tags properly your page will look very nice in BOTH browsers. I test on both, and also on my wife Doreen's computer. Regards, Ray
@ph34rb0t +6h
ray is the only professional in this thread
@modemgirl +2h
at work i file the same css bug for IW every release and they close it as "by design". the box is the wrong width. by design. i want to meet the designer
@fps_or_die +40
which one gets more fps
@Captain_Quark +5
Neither.
@zerocool_jr 11-05 15:55
i use a browser i made myself. its called ZERONET. it doesnt show pictures because pictures are how they track you
@Captain_Quark +35
That is a text file, Brandon.
@zerocool_jr +4
its an html text file
@IWTeamFan_Gord 11-09 19:40
Alright. In the interest of fairness I installed 1.0 tonight. Notes as I go:

1. It imported my favourites without being asked. Polite.
2. It didn't ask to be the default until the second time. Less polite.
3. Tabs. I don't see the point. I have a taskbar.
4. The bank doesn't work.
@ph34rb0t +3
GORD INSTALLED IT. SCREENSHOT THIS
@IWTeamFan_Gord +50
5. My homepage loaded in two seconds and there was no pop-up for the casino. I had thought the casino was part of my homepage.
@Captain_Quark +4
Gord.
@IWTeamFan_Gord +6
I'm just reporting what I see.
@prescott_hotplate +2
this is the best tv show
@IWTeamFan_Gord 11-10 07:50
Uninstalled it this morning. I felt disloyal, and I missed the noise it makes when you click.
@ph34rb0t +7h
noooooooo
@solder_sue +1h
He's allowed, ph34r. Man's got a right to like a click.
@lan_before_time 11-12 21:00
For the record I use both, at the same time, on two monitors, for different things, like an adult with a problem
@bandwidth_bill 11-15 19:22
Nobody I talk to all day knows they have a browser. They have "the internet". It's in the corner. It's blue.
@Captain_Quark +45
That is the whole argument, I am afraid, and it will be settled by whoever is in the corner.
@ph34rb0t 11-17 16:40
1100 people at my school use IW. i am going to do them one at a time
@IWTeamFan_Gord 11-18 19:05
For anyone keeping score: my nephew has fixed the curling page. It now works in "the other one". He said some guy from Moncton emailed him a very nice note about closing his tags.
@webmaster_ray +1h
Good for him! It is a lovely page. I had no idea about the third sheet. Regards, Ray
@Captain_Quark +22
I am going to suggest that we all stop here, while it is like this.
@fps_or_die +6
so which one won
`, { sticky: 1 }),

T(72, 8, 'Pop-up appears with NO BROWSER OPEN???', 3877, R`
@newbuild_nate 11-18 18:20
I was in the KITCHEN. I came back and there's an ad on my screen saying I am the 999,999th visitor. Visitor to what? I wasn't on the internet.
@raid_zero_hero +8
You're always on the internet now. That's what the cable guy did.
@Captain_Quark +10
If it is a plain grey box titled "Messenger Service", that is a different problem, and SP2 turns it off. If it has pictures and blinks, something is installed. What did you download this week?
@newbuild_nate +6
Nothing. A screensaver. And a thing that puts the weather by the clock. And a cursor.
@solder_sue +2
There it is. And there it is. And there it is.
@FragMaster_Pete +30
dont click the winner one. we had a guy come in to the store asking for his ipod. with a printout
@newbuild_nate +5
I might have clicked it a little
@Captain_Quark +8
See the sticky in the Viruses forum. Do all nine steps, in order. Do not skip step six because it is boring.
`),

T(73, 8, 'FireFerret extensions worth having', 2602, R`
@modemgirl 11-11 03:30
post the ones you actually kept. i've kept four:
- the one that blocks flash until you click it
- the one that lets you draw with the mouse to go back
- the web developer toolbar
- a little one that shows the weather, which i know, but i like it
@ph34rb0t +5h
ad blocking!!!! load a filter list and the internet is just WORDS
@hexdumpling +3h
The one that reopens the tab you just closed by accident. It has saved my marriage and I'm not married.
@cat_on_keyboard +6h
theres one that makes it look like a cat
@webmaster_ray 11-13 10:00
The HTML validator one puts a small green check mark in the corner if the page is correct. I have seen it eleven times so far. Regards, Ray
@IWTeamFan_Gord +2h
Is there one that makes the click noise?
@ph34rb0t +1h
...gord. there is. do you want the link
@IWTeamFan_Gord +3
I'm only asking.
`),

// ── Networking ───────────────────────────────────────────────────
T(80, 9, 'my neighbor named his network "STOP STEALING MY WIFI STEVE". my name is Steve', 19870, R`
@lan_before_time 11-14 20:15
Like the title says. I run my own network. I have never touched his. I have nine machines and two switches and a patch panel. I'm being slandered by a beacon frame.
@prescott_hotplate +4
steve
@raid_zero_hero +1
steve no
@lan_before_time +8
I DIDN'T DO IT
@hexdumpling +20
Is there another Steve?
@lan_before_time +5
There's a Steve across the road. He's 70. He has a phone with a cord.
@Captain_Quark +15
I would look at whether any machine in your house is set to join "any available network". The default in XP is to do so cheerfully and without mentioning it.
@lan_before_time +45
...

My wife's laptop. Since March.
@prescott_hotplate +1
STEVE
@lan_before_time 11-15 19:00
I went over with a bottle of wine. His name is Paul. He said he'd been so angry at me he'd been parking six inches onto my driveway since April. I hadn't noticed. We both felt terrible. I'm redoing his cabling on Saturday.
@solder_sue +1h
There are wars that could've been settled this way.
@lan_before_time 11-18 21:30
He's changed it. It now says "THANK YOU STEVE". My wife's laptop won't connect to ours anymore because it likes his better
`),

T(81, 9, 'Post your connection: price / speed / who do you hate', 5533, R`
@fps_or_die 10-03 15:30
comcast 3mbit/256k $45 ping 22. i hate my sister
@lan_before_time +2h
Cable, 4M/384k, $52. I hate the modem. It has one light and the light lies.
@TechnoViking_Lars +9h
10 megabit both ways, 230 kronor (30 dollars). In Sweden it is in the wall, like water.
@prescott_hotplate +3h
lars get out
@BeigeIsBest +1h
BT 512k, £20. They rang to offer me 1 meg. I said what would I do with it.
@bandwidth_bill +12h
I work for CompuWave so I get it free. 52k. It's what it's worth.
@hexdumpling +6h
3 Mbit. They have offered 100 by next year. I don't believe there are 100 megabits of things to look at.
@n00b_slayer_x 10-05 16:10
COMPUWAVE. 500 HOURS FREE. I GOT 11 OF THE DISKS SO 5500 HOURS
@bandwidth_bill +3h
That's not how it works buddy. Actually you know what, technically nobody has ever tried.
@Captain_Quark +40
1.5M/768k DSL from a local company of six people. When it goes down I telephone and a man named Terry says "yeah I see it". I would pay double.
@dave_betweenjobs 11-16 13:30
My parents' DSL. 768k. I configured the router and my father thinks the internet lives in it. He dusts it. He's the only one in the house with an uptime.
@gantry +7h
The whole forum runs on SDSL 1.1M, $140 a month. So when you all post a 2 meg picture of your keyboard, think of me
`),

T(82, 9, 'Router only works when I hold it', 1480, R`
@beige_ron 11-13 11:00
WRT54G. Wireless drops every few minutes unless I have my hand on it. I'm typing this with one hand. I'm not joking.
@Captain_Quark +12
I believe you. You are either acting as an antenna, a heat sink, or you are pressing on a loose connector. Put a cold can of soda on it. If it works with the can, it is heat.
@beige_ron +25
Works with the can.
@solder_sue +5
Get it off the carpet, off the top of the cable modem, and stand it up on edge.
@beige_ron 11-13 13:40
It's been two hours. No drops. I drank the can, it was warm.
@lan_before_time +3h
I have a customer who's had a bag of frozen peas on his switch since June. I've told him. He rotates two bags.
@TechnoViking_Lars +10h
I can make a small block for it
@Captain_Quark +5
Lars, you are on a break.
@beige_ron 11-18 20:15
Standing on edge, uptime 5 days. I still pat it on the way past.
`),

T(83, 9, 'Wireless in the bathroom (legitimate question)', 2071, R`
@mr_kettering 11-10 22:30
House from 1931. Signal is excellent everywhere except the upstairs bathroom, where it is zero. Not weak. Zero. I read the news in there.
@raid_zero_hero +11
Tile?
@Captain_Quark +9
Plaster on metal lath, with tile over it, and a cast iron tub, and a mirror. You have built a Faraday cage and put a toilet in it.
@mr_kettering +6
I didn't build it
@hexdumpling +20
Some people would pay for a room like that.
@lan_before_time +15
Leave the door open?
@mr_kettering +3
I have a mother in law.
@solder_sue +30
Hole behind the medicine cabinet, one cable, one cheap access point in the cabinet with the aspirin. Done it twice.
@mr_kettering 11-17 21:50
Did it. Five bars. When you open the medicine cabinet there are blue lights. My mother in law thinks it's for the medicine.
`),

// ── Viruses, spyware ─────────────────────────────────────────────
T(90, 10, 'READ BEFORE POSTING: the nine steps', 77402, R`
@Captain_Quark 2004-03-20 09:00
Before you ask for help here, do these. In this order. All of them.

1. Unplug the network cable. Yes, now. Print this page first.
2. Control Panel, Add/Remove Programs. Remove anything with "bar", "buddy", "savings", "weather", "cursor", "deal" or "smiley" in the name. If it asks "Are you sure?" in a sad tone of voice, you are on the right track.
3. Reboot into Safe Mode (F8, and tap it, do not hold it).
4. Empty the temporary internet files. Not the cookies dialog, the files.
5. Run the first scanner. Remove everything.
6. Run the second scanner. *Yes, a second one.* Each of them misses a third of what is there, and it is a different third.
7. Reboot normally, plug in the cable, run all Casement updates.
8. Install a different browser.
9. Change your passwords, from a *different* computer.

If it is still there after step nine, post your scan log between code tags, and someone will read it. Usually me. I read about six a night. I find it restful.
@IWTeamFan_Gord +4h
Step 8 is editorializing.
@Captain_Quark +6
It is step 8.
@mom_of_3_in_yuma 2004-09-12 21:10
I did all nine and it took me until 1 in the morning and it WORKED. I have never felt so powerful. My 11 year old has lost the computer until he's 30
@Captain_Quark +10h
Excellent work. That was the long way and you did it properly.
`, { sticky: 1 }),

T(91, 10, "Grandma's PC: 41 toolbars. Is this a record?", 16540, R`
@cat_on_keyboard 11-14 15:22
Visiting my grandma. She said the computer's "gotten short". I didn't understand. I do now.

[img]toolbars.gif[/img]

The web page is two lines high. She scrolls. She's been reading the news like that through a mail slot. She thought it was her glasses.
@prescott_hotplate +3
OH MY GOD
@hexdumpling +2
That is a picture of hell with a search box in it. With nine search boxes.
@cat_on_keyboard +11
I counted. 41 if you count the one that is just a picture of a parrot
@Captain_Quark +20
Sticky, steps one through nine, and then post the log. I will stay up.
@cat_on_keyboard 11-14 19:55
First scanner: 1,874 items. Second scanner: another 611. Log is here, I cut out the boring bits

[code]
Logfile of ScanThis v1.98.2
Platform: Casement XP SP1

R0 - Start Page = http://find4u-now-search.biz/
O2 - BHO: (no name) - C:\WINDOWS\system32\wuauclltt.dll
O2 - BHO: SmileyBuddy - C:\PROGRA~1\SMILEY~1\sb.dll
O3 - Toolbar: BargainPal - C:\PROGRA~1\BARGAI~1\bpal.dll
O3 - Toolbar: BargainPal (2) - C:\PROGRA~1\BARGAI~2\bpal.dll
O3 - Toolbar: My Prayer Bar - C:\PROGRA~1\PRAYER\pbar.dll
O4 - HKLM\..\Run: [WeatherPup] C:\PROGRA~1\WEATHE~1\pup.exe
O4 - HKLM\..\Run: [svhost] C:\WINDOWS\svhost.exe
O4 - HKLM\..\Run: [PuppyScreensaver] C:\PUPPY\PUPPY.EXE
O4 - HKCU\..\Run: [Recipes] C:\My Documents\RECIPES.DOC
[/code]
@Captain_Quark +28
Thank you. Reading it now.

Fix: the R0, both BHOs, both BargainPals, WeatherPup, and svhost (note the missing c). Then delete those files in Safe Mode, by hand, because wuauclltt will have put itself back.

Leave the Prayer Bar. It is what it says it is, and I expect she knows it is there.

Leave the last one too. That is not malware. Someone has put her recipes in the startup folder so that they open when she turns the computer on, and whoever did that was thinking about her.
@cat_on_keyboard +6
that was my grandpa

he's been gone two years. i always wondered why the recipes come up
@solder_sue +4
Oh.
@cat_on_keyboard 11-14 22:40
All clean. It boots in 50 seconds, the web page goes all the way to the bottom of the screen. She said "look at the size of it". Recipes still open.

She made me a plate. I've been fixing computers for her for years and I've never once seen her desktop, it's a picture of me.
@Captain_Quark +15
Good. Put her on a limited account before you leave. And thank you for the log. It was a very clean log.
@modemgirl 11-18 04:20
41. we had someone at the office with 22 and i thought that was art
`),

T(92, 10, 'My homepage is a search page I did not pick', 2930, R`
@gus_from_accounting 11-09 20:20
I change it back, I restart, it's back to "find4u". Did the scanners. Help.
@raid_zero_hero +10
Nine steps?
@gus_from_accounting +6
I did seven of them
@Captain_Quark +12
Which two did you skip?
@gus_from_accounting +3
Safe mode and the second scanner
@Captain_Quark +1
So, the two that matter.
@gus_from_accounting 11-10 22:15
Did them. Fixed. I want it noted that I came back and said how.
@Captain_Quark +20
It is noted, and I have moved your post count up by one. That is a joke. I cannot do that.
`),

T(93, 10, 'zerocool_jr here offering my SERVICES (white hat)', 1610, R`
@zerocool_jr 11-15 15:45
i am now a WHITE HAT. if u need ur security TESTED i will do it for free. just post ur ip address and ur mothers maiden name
@Captain_Quark +30
Why the maiden name?
@zerocool_jr +2
for the report
@hexdumpling +10
127.0.0.1. Do your worst.
@zerocool_jr +25
ok im in

theres like a folder of homework. wait
@prescott_hotplate +2
LMAO
@zerocool_jr +3
WHO PUT HEX'S COMPUTER ON MY COMPUTER
@Captain_Quark +8
I am going to explain this to you properly, Brandon, because I think you would actually be good at it. 127.0.0.1 is the address every machine uses for itself. You have just successfully broken into your own bedroom. Look up "loopback", then look up how a subnet mask works, and then come back and tell me what a /24 is. If you can, I will send you a book.
@zerocool_jr 11-17 15:50
a /24 is 256 addresses but u can only use 254 cause one is the network and one is for yelling
@Captain_Quark +1h
"For yelling" is the best description of a broadcast address I have read. Send me your mailing address. Have a parent do it.
@n00b_slayer_x +40
WHAT DO I GET
@Captain_Quark +3
You are getting a video card. Do not push it.
`),
];
