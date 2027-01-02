// Walt's message board, 1997 to now. Compact format, one message per block:
//   # id [re] | date | who | subject (blank = "Re: " + the thread's subject)
// A line "link: url | text" puts a link under the message.
const WHO = {
  walt: ['Walt K8WLT', 'k8wlt@dxshack.org'], stan: ['Stan W8LKE', 'stan@ashtabulastan.com'], doris: ['Doris A., Fargo', 'doris.a@flatprairie.net'], harry: ['Harry VK7QT', 'harry_joan@lowhead.net'], len: ['Len F., Kemptville Ont.', 'lenf@kemptvillelen.ca'], bud: ['Bud in Amarillo', 'bud@longwirebud.com'],
  pieter: ['Pieter ZS6BOK', 'pieter@bushveldt.net'], arne: ['Arne LA5AX', 'arne@polarpost.no'], danny: ['Danny', 'dannysmom_carol@compuwave.net'], njar: ['nightjar_', ''], gil: ['Gil Pruitt', 'gil@tinrobotrecords.com'], ruth: ['Ruth Ansel (Pruitt)', 'ruth.ansel@compuwave.net'],
  death: ['DeathRay2000', 'deathray2000@blipmail.com'], orville: ['OrvilleTSpackman', 'orville@lunarhollow.org'], toast: ['midnight_toast', ''], ken: ['zamboni_ken', ''], kate: ['quietkate', ''], moth: ['moth_', ''], worm: ['half_a_worm', ''], eleanor: ['Eleanor', ''], josh: ['joshh_182', 'joshh_182@blipmail.com'], jenna: ['Jenna', 'jenna@staticandsignal.net'],
};
const SRC = `
# 1 | 1997-03-08 14:20 | walt | Testing
This is a test of the message board. If you can read this then it works. My grandnephew set it up, he is fourteen.

73, Walt
# 2 1 | 1997-03-11 19:02 | stan |
Received five by nine in Ashtabula. The wife wants to know who I am typing to. I said a fellow in Mapleton with a beam.
# 3 1 | 1997-03-12 18:04 | eleanor |
This is Walter's wife. I am at the computer in the den and he is out in the garage on the radio and he cannot hear me from the porch. If anybody reading this is talking to him, would you please tell him supper is on.
# 4 3 | 1997-03-12 18:11 | stan |
Told him on 40 meters just now. He says two minutes.
# 5 4 | 1997-03-12 18:13 | eleanor |
Thank you. He said two minutes at twenty to.
# 6 1 | 1997-03-13 05:10 | walt |
It was pork chops.

# 10 | 1997-08-19 21:30 | bud | stranded or solid
Settling an argument with my brother in law. For a long wire antenna is it stranded or solid. I say solid. He says stranded. I have 600 feet of fence to hang it on and I am not buying the wire twice.
# 11 10 | 1997-08-20 04:50 | walt |
Solid pulls truer but it will stretch and it work hardens where it flexes at the insulator, and that is where it lets go, generally in February. Stranded copperweld will outlive you. Electrically you will not hear a difference.
# 12 11 | 1997-08-20 20:15 | bud |
So solid.
# 13 12 | 1997-08-21 04:44 | walt |
I said stranded, Bud.
# 14 10 | 1997-08-23 11:08 | len |
I used barbed wire for two years. Works a treat. Loses a little on the high bands and you can't put your hand on it.
# 15 10 | 1998-02-09 19:40 | bud |
It broke at the insulator.
# 16 15 | 1998-02-10 04:51 | walt |
Well, you had a good six months out of it.

# 20 | 1998-01-23 10:12 | len | Power back on
Hydro came back at 4:10 yesterday afternoon. Seventeen days. Kemptville looks like somebody broke every tree in half by hand. We had the wood stove, and I ran the 40 meter rig off the tractor battery and passed about sixty messages out for people on the concession, mostly "we are fine" and "the cows are fine" and in one case "we are fine, the cows are not".

My dipole had an inch and a half of ice on it, all round. I measured it with the calipers because I knew Walt would ask.
# 21 20 | 1998-01-23 12:30 | walt |
I was going to ask.

Glad you are warm, Len. I heard you on the 11th, very weak, reading out somebody's grocery list to a fellow in Brockville. I did not break in.
# 22 21 | 1998-01-23 20:55 | len |
That was insulin and lamp oil for Mrs. Tackaberry. She got both.
# 23 20 | 1998-01-25 17:20 | stan |
Good work. I have sat through two bad ones on the lakes and both times it was some fellow with a battery and a cold kitchen on the other end.

# 30 | 1998-07-06 21:14 | doris | What is this noise
I am new here. My name is Doris, I don't transmit, I only listen. I have a tick on 4640. It is regular, about every second and a quarter, day and night, a dry sort of tick like a beetle. It comes up over everything from 3 to 6 megahertz. It started the last week of June. What is it?
# 31 30 | 1998-07-07 04:42 | walt |
Welcome Doris. Is it exactly regular? Time fifty of them with a wristwatch.
# 32 31 | 1998-07-07 12:30 | doris |
Fifty in sixty-three seconds. I did it twice.
# 33 30 | 1998-07-07 20:02 | bud |
Russians
# 34 30 | 1998-07-08 18:40 | stan |
Too slow for radar. Does it change when it rains?
# 35 34 | 1998-07-10 08:15 | doris |
It rained last night. It got worse. It got fatter.
# 36 30 | 1998-07-12 09:20 | len |
Shut your house off at the main and listen on a battery set. If it is still there it isn't yours.
# 37 36 | 1998-07-14 19:55 | doris |
I shut off the house. It isn't mine. Now all the clocks are blinking.
# 38 30 | 1998-07-16 04:40 | walt |
Take the portable outside and walk. Turn it on its side. When the tick goes weakest the end of the set is pointing at it.
# 39 38 | 1998-07-19 20:30 | doris |
I walked a mile and a quarter in my church shoes. It is Olaf Brandvold's new electric fence. He has it touching a thistle. I moved the thistle with a stick and it stopped, and I walked home, and it was so quiet on 4640 I could hear a man in Costa Rica clear his throat.

Thank you all. That was two weeks well spent.
# 40 39 | 1998-07-20 04:38 | walt |
That is as good a piece of direction finding as I have read. Please stay.

# 50 | 1999-09-21 20:10 | ruth | Mom
This is Ruth, Walt's daughter. I found this page open on the computer so I suppose you are the people he would want told.

Mom died on Sunday morning. It was her heart and it was quick. Dad is all right. He is out in the garage but he doesn't have anything turned on.

The service is Thursday at 11 at First Methodist in Mapleton. He won't ask you for anything so I am not either, I just thought you should know why he isn't answering.
# 51 50 | 1999-09-21 20:48 | stan |
Ruth, I am two and a half hours away and I will be there Thursday. She told me once to tell him supper was on. I have thought about that more than she would believe.
# 52 50 | 1999-09-21 21:30 | doris |
I am so very sorry. I never met her and I have known her two years.
# 53 50 | 1999-09-22 06:15 | harry |
Joan and I are thinking of him. We'll leave the set on 14.2 every morning our time in case he wants company and doesn't want to talk. He can just key it. We'll know.
# 54 50 | 1999-09-22 13:12 | len |
Same here, 40 metres, evenings. No need to say anything.
# 55 50 | 1999-09-24 19:20 | bud |
Sorry Walt. I'm no good at this. Sorry
# 56 53 | 1999-10-09 16:31 | harry |
For those wondering. This morning at ten past six somebody on 14.200 held the key down for about two seconds and let it go. Joan said "there he is."

# 60 | 1999-11-28 05:02 | walt | Back on
I want to thank everybody for the cards. There were sixty-one. Stan, thank you for the drive and for eating the casserole.

Twenty meters was open to the Pacific at 7 this morning and I thought somebody ought to know that.

73, Walt
# 61 60 | 1999-11-28 11:20 | doris |
Good to read you, Walt. Here I had a man selling tractors in Portuguese.
# 62 60 | 1999-11-28 18:45 | stan |
Five by nine.

# 70 | 2000-01-01 00:31 | walt | Everything still works
Midnight came and went. WWV did not miss a tick. Both receivers are fine, as vacuum tubes do not know what year it is. Ruth left me a bathtub full of water which I will now have to do something about.
# 71 70 | 2000-01-01 01:12 | len |
Lights on in Kemptville. Bit of a letdown really. I had the tractor battery charged and everything.
# 72 70 | 2000-01-01 03:20 | bud |
MY VCR SAYS 1972
# 73 72 | 2000-01-01 09:05 | doris |
Leave it. That was a good year.

# 80 | 2000-11-16 03:12 | njar | a report, from nobody in particular
hello. i don't have a license or a callsign, i have an old army receiver with a new dial lamp and a lot of night.

heard k8wlt on 7.026 at ten to three, calling cq. slow hand, very even. signal about 4, steady, no flutter. nobody came back to you that i could hear, so i thought i'd say somebody was there.

here it's minus 11, clear, calm. fox at the fence but not interested in me.
# 81 80 | 2000-11-16 04:35 | walt |
That is a better report than I get from most fellows with a license. Most of them only say "strong". I would like to send you a card. Where do I send it?

73, Walt
# 82 81 | 2000-11-16 05:40 | njar |
that's kind. there isn't really an address that stays put. send it to the general air and i'll keep an ear out. i'll send you one.
# 83 80 | 2000-11-16 18:22 | doris |
Hello to you. What does a fox do that time of night?
# 84 83 | 2000-11-17 02:08 | njar |
same as us. checks each thing in order, finds nothing changed, seems satisfied, goes round again.

# 90 | 2001-06-14 15:41 | death | HAM RADIO SUX
lol do u guys know theres this thing called THE INTERNET now. u can talk 2 any1 in the world 4 FREE. ham radio is 4 old ppl who smell like SOUP
# 91 90 | 2001-06-14 18:30 | stan |
What kind of soup?
# 92 91 | 2001-06-14 19:12 | doris |
I had split pea today, so he may have a point.
# 93 91 | 2001-06-15 04:42 | walt |
Bean and bacon here. I make it Sunday and it goes to Wednesday.
# 94 90 | 2001-06-14 19:40 | harry |
Pumpkin. Joan puts a bit of nutmeg in. Good morning young man, what's the weather like where you are?
# 95 90 | 2001-06-15 16:02 | death |
omg u guys are so LAME. its like 90 and im grounded
# 96 95 | 2001-06-15 18:20 | len |
What for?
# 97 96 | 2001-06-15 18:44 | death |
took apart the microwave
# 98 97 | 2001-06-15 18:59 | stan |
Did you discharge the capacitor first?
# 99 98 | 2001-06-15 19:03 | death |
the what
# 100 99 | 2001-06-15 19:06 | walt |
Son, stop what you are doing and read this twice. There is a can in the back of that oven the size of a soup can that will hold enough to stop your heart, and it will hold it with the cord out of the wall. Do not go back in there. Put the cover on. When you are not grounded, go to the library and ask for the amateur handbook, any year. It is about two inches thick. Start at the front.

If you want to take something apart in the meantime, a clock radio is a good place to begin. People give them away.
# 101 100 | 2001-06-15 21:30 | death |
ok
# 102 100 | 2001-06-19 15:20 | death |
my grandma had a clock radio. what are the little stripey things
# 103 102 | 2001-06-19 15:58 | doris |
Resistors, dear. The stripes are numbers. Black is zero, brown is one.

# 110 | 2001-12-02 20:14 | walt | Not radio. Accordion reed
This is off the subject. Does anyone here know accordions? I have a 120 bass that has been in the hall closet for two years and the D above middle C speaks late, and then it does not want to quit. It was my wife's. I would take it to a man but the man in Mansfield died.
# 111 110 | 2001-12-02 21:05 | doris |
My father's did that. It is usually a bit of fluff, or the leather has curled. Take the grille off. Find the D. Slide a strip of thin paper under the tongue of the reed and draw it out gently. Don't blow on it, you will put damp in.
# 112 111 | 2001-12-03 05:15 | walt |
It was a thread. Dark green. I know the sweater.

It speaks fine now. Thank you Doris.
# 113 112 | 2001-12-03 19:10 | stan |
Can you play it?
# 114 113 | 2001-12-04 04:50 | walt |
No. But I have got time.

# 120 | 2002-03-16 10:20 | danny | i am 9 how do i hear space
hi my name is danny i am nine. i have a radio from my uncle it has SW on it. how do i hear space. my mom is helping me type but i said all the words
# 121 120 | 2002-03-16 12:02 | walt |
Hello Danny. You can do it today. Turn the SW dial to where there is no station, only hiss. Most of that hiss is from lightning, all the lightning in the whole world, thousands of miles off. Some of it, a small part, is from the middle of the Milky Way. You can't tell which part. But it is in there and you are hearing it.
# 122 121 | 2002-03-16 12:40 | danny |
I HEARD IT
# 123 122 | 2002-03-16 13:15 | doris |
Oh, well done.
# 124 121 | 2002-03-16 19:02 | njar |
danny, some nights when i can't find anything good on i listen to that bit on purpose. you are in excellent company. try it with the lights off.
# 125 124 | 2002-03-17 09:30 | danny |
i did it with the lights off and i fell asleep and my mom had to turn it off
# 126 120 | 2002-04-02 16:45 | danny |
mr walt i made a card for you like the ones on your page. my mom mailed it. i dont have a call sign yet so i put danny radio

# 130 | 2002-12-11 02:26 | njar | what do you listen to when there's nothing on
minus 14, high cloud, a ring round the moon. the bands have been shut since about midnight, just the hiss and somebody's buzz on 49 metres.

it got me wondering. i've got a place i go on the dial when i want to rest my ears. do you all have one? not a station. where do you go when there's nothing on?
# 131 130 | 2002-12-11 04:38 | walt |
WWV on 5. I let it run while I make the coffee. It is not exactly nothing but it asks nothing of you.
# 132 130 | 2002-12-11 07:40 | stan |
500 kilocycles. The old ship calling frequency. They shut it down and there's not been a thing on it in years. I was forty years listening to that frequency and my ears still go there and wait for somebody.
# 133 130 | 2002-12-11 09:12 | doris |
Just above the top of the AM band at about 1720. If it's cold you can hear the railroad's something or other. It hums like a person doing dishes.
# 134 130 | 2002-12-11 20:30 | bud |
when theres nothing on I turn it off and go to bed
# 135 134 | 2002-12-11 20:52 | len |
That's the most sensible thing you've ever posted, Bud.
# 136 130 | 2002-12-12 06:05 | harry |
Out the back door, mate. No wireless. There's a masked owl. But if I had to say, around 6 megs at four in the arvo, there's a gap between two Chinese stations about as wide as a letterbox.
# 137 130 | 2002-12-12 02:50 | njar |
these are all wonderful. i've written them down.

mine's 6959. i have never once heard a thing on it, in years. you can hear how big the room is.

# 140 | 2003-02-14 05:52 | njar | goodnight, all
goodnight, all. leave a light on.
# 141 140 | 2003-02-14 06:08 | walt |
Goodnight Neil. Band was poor anyway. Dress warm.
# 142 140 | 2003-02-25 19:30 | doris |
We have not had a weather report in eleven days. Is anyone else worried or is it only me?
# 143 142 | 2003-02-26 04:40 | walt |
It is not only you.

I wrote to the weather service but without knowing which station there is not much they can do with "the fellow who works nights". The woman was nice about it.
# 144 142 | 2003-02-26 08:10 | stan |
A man who says goodnight has generally got somewhere to go. The ones you worry about don't say it.
# 145 140 | 2004-02-14 05:52 | walt |
A year. I called CQ on 7.026 at ten to three, slow, same as the first time. Nobody came back that I could hear.

The shop light is on. It is only 40 watts so it doesn't cost anything.

# 150 | 2003-05-04 20:40 | walt | Young people in the garage
Some of you have asked why I am not on evenings. My nephew Gil has a record company, which is him, and he has asked could some young people make their record in my garage because it is dead quiet and it is free. There are four of them and the drummer hugs everybody. They have hung blankets over the workbench. I may operate from midnight on, and I have been asked not to run the drill press.
# 151 150 | 2003-05-04 21:22 | stan |
What kind of music is it?
# 152 151 | 2003-05-05 04:45 | walt |
It is hard to say. The girl on the organ can play.
# 153 150 | 2003-05-06 10:12 | gil |
Uncle Walt is being modest. He fixed the organ, two amplifiers, a tape deck and the van. He also came in during a quiet part on Saturday to ask whether anyone wanted a sandwich and it's the best take we have, so there's a sandwich on the record. Track 2, right after the second verse. You have to know it's there.
# 154 153 | 2003-05-06 19:05 | doris |
What kind of sandwich?
# 155 154 | 2003-05-06 20:20 | gil |
Ham.
# 156 155 | 2003-05-06 20:31 | len |
Naturally.
# 157 150 | 2003-06-14 04:55 | walt |
They have finished and gone. They swept. It is very quiet out here now. I ran the drill press for a minute just to hear it.

# 160 | 2003-08-15 22:40 | stan | Lights out
Power failed 4:10 yesterday afternoon, all of Ashtabula and I gather most of everything from here to New York. Back at 6 tonight. Did anyone ELSE turn on a battery set about nine o'clock last night? I have not heard a band like that since I was a boy. No buzz. No dimmers, no TVs, no neon. Every station stood out like it was cut with a knife.
# 161 160 | 2003-08-16 04:41 | walt |
We kept our lights in Mapleton but the noise from up your way was gone and I noticed it right off. I worked a man in Togo on five watts.
# 162 160 | 2003-08-16 09:18 | len |
Out here too. I went outside to rig the battery and looked up and there was the Milky Way, from horizon to horizon. My neighbour's boy is seventeen and he asked me what it was. He thought it was smoke.
# 163 160 | 2003-08-16 20:10 | bud |
nobody told Texas. business as usual

# 170 | 2003-10-22 01:14 | orville | THE MOON (YOU ALREADY KNOW)
TO THE OPERATORS OF THIS "RADIO" BOARD. YOUR PEOPLE HAVE BEEN BOUNCING SIGNALS OFF THE MOON SINCE 1946. HAVE YOU ASKED YOURSELF WHY THEY BOUNCE? A SOLID BODY WOULD ABSORB. A HOLLOW BODY RINGS. I WOULD LIKE YOUR DATA. ALL OF IT.
# 171 170 | 2003-10-22 04:50 | walt |
Good morning Mr. Spackman. I have done moonbounce a few times, it is hard work. You send and then you hear yourself come back about two and a half seconds later, very faint and a little wobbly. I am sorry to say rock will reflect just as well as anything else. You are welcome to my notes. There are four pages.
# 172 171 | 2003-10-22 22:30 | orville |
TWO AND A HALF SECONDS. WHAT IS IT DOING IN THERE FOR TWO AND A HALF SECONDS.
# 173 172 | 2003-10-23 08:02 | stan |
Travelling, Orville.
# 174 170 | 2003-10-23 18:15 | doris |
I think it's nice that it sends it back at all.
# 175 174 | 2003-10-24 00:20 | orville |
I HAVE RECEIVED THE FOUR PAGES. YOUR HANDWRITING IS EXCELLENT. THANK YOU.
link: http://www.lunarhollow.org/ | LUNAR HOLLOW RESEARCH

# 180 | 2003-11-20 23:50 | death | hey its deathray (from 2001)
hey idk if anyone remembers me. i was the soup kid. im 16 now. i fixed up that clock radio and then a real one from a garage sale $8, a big green hollis. anyway i just heard ecuador. like the actual country. a guy was reading birthdays. its almost midnight and everybodys asleep and i didnt know who to tell
# 181 180 | 2003-11-21 04:36 | walt |
You told the right people. Write down the time and frequency and what he said, and mail it to them, and they will send you a card with a bird on it or a volcano. Put it where you can see it.

I remember you. I am glad you put the cover back on.
# 182 180 | 2003-11-21 08:20 | harry |
Good on you! What soup are you having?
# 183 182 | 2003-11-21 15:40 | death |
chicken noodle lol. from a can
# 184 180 | 2004-01-09 16:12 | death |
it was a volcano

# 190 | 2004-01-25 07:50 | walt | Road is closed
Route 4 is shut both ways and the drifts are up to the first crossarm. I have soup, coal, and 31 meters. If anybody wants me I am here all day.
# 191 190 | 2004-01-25 08:33 | doris |
Minus 31 in Fargo. I have put a sweater on the radio.
# 192 191 | 2004-01-25 09:01 | walt |
Does it help?
# 193 192 | 2004-01-25 09:04 | doris |
It helps me.
# 194 190 | 2004-01-25 11:16 | pieter |
It is 34 in the shade here. Bok has dug a hole and is lying in it. I will read you my thermometer on 15 metres at 1700 UTC if it will do any good.
# 195 194 | 2004-01-25 12:25 | walt |
It did some good. Thank you Pieter.

# 200 | 2004-07-08 09:20 | harry | A question about ears
Bit personal, this. I'm 81 in August and the doctor put me in a booth last week. He says I've got nothing left over about 2000 cycles. I'd thought the bands had gone quiet. I'd been telling people it was the sunspots.

I don't suppose there's a trick to it. Only I've been on every morning since 1938, bar the war.
# 201 200 | 2004-07-08 12:30 | doris |
Oh Harry.
# 202 200 | 2004-07-08 16:50 | walt |
There is a trick to it. You don't need 2000 cycles for code. Bring your pitch control down to 400, or 350 if it will go, and put a narrow filter in. You will have been tuning for a high note since you were a boy. Tune for a low one. I did this in 1998, from the lathe.
# 203 202 | 2004-07-09 07:14 | harry |
Just been out to try. 350. It sounds like a bullfrog. I CAN HEAR THE LOT. I worked Peru. I've just been sat in there being deaf at the top when there was a whole downstairs.
# 204 203 | 2004-07-09 08:00 | stan |
Welcome downstairs. We have a good crowd.
# 205 200 | 2004-07-09 15:30 | danny |
mr harry you can have my big headphones they are red
# 206 205 | 2004-07-10 06:50 | harry |
You keep those for when you get your ticket, mate. Then I'll want you on 14.2, and mind you send low.

# 210 | 2004-10-31 01:30 | worm | hi, is it ok to be here (i came from the basement)
hi. i don't know anything about radio. i heard your tape at the end of the paper satellites record and i read the letter about it. then i read the eleanor page and then it was 1 in the morning. i just wanted to say hi i guess. is there something i can listen to with just a regular radio
# 211 210 | 2004-10-31 05:44 | walt |
It is OK to be here. Yes there is. After dark tonight take a plain AM radio, the kitchen kind, and go slowly up the dial from the bottom. Stop anywhere it sounds far off and wait for the top of the hour when they have to say who they are. Write down the city. I got eleven states that way when I was a boy and it is free.
# 212 211 | 2004-11-01 00:12 | worm |
chicago. st louis. a hockey game in french. somebody in tennessee was giving away a ham. i did it under the blankets. i got FIVE STATES
# 213 212 | 2004-11-01 02:05 | toast |
If you got a slow voice out of Bismarck reading the lost pets, that was me. Put me down. That's six.
# 214 212 | 2004-11-01 11:40 | bud |
what kind of ham
# 215 210 | 2004-11-01 21:20 | jenna |
walt i'm so sorry, i only told like nine hundred people
# 216 215 | 2004-11-02 04:50 | walt |
They have been very well behaved. One of them asked me if I was "the tape".

# 300 | 2004-11-04 20:22 | doris | 6959 kHz at :15 - new numbers station?
I have kept this to myself because I thought I would work it out, and I haven't.

6959 kHz, AM, at a quarter past the hour. Not every hour. I get it best in the middle of the afternoon and again after two in the morning. It begins with a music box. Then a voice reads seven numbers, waits a little, and reads the same seven over. Then the music box again, and then nothing at all. No call sign, no carrier left up, nothing. It is as if somebody closed a lid.

Here is what I copied. I have copied it eleven times now and it has never been any different.

12 1 14 20 5 18 14

My logbook says I first noted it on February 16, 2003. Next to it I wrote "church??"
# 301 300 | 2004-11-04 21:50 | stan |
That's not proper numbers traffic. They send in groups of five figures and they go on for twenty minutes. This is seven numbers and they're not even the same length. Whoever it is never did it for a living.
# 302 300 | 2004-11-04 22:31 | len |
Agree with Stan. And not one of them's over 20. Real ones go 00 to 99. Odd.
# 303 300 | 2004-11-05 04:47 | walt |
Got it at 4:15 this morning, S5 with a slow fade. Copied the same as Doris. The music box comes up before the voice and again after. The voice could be a man or a woman or a machine, it is very patient. It is right on frequency, too. Somebody looks after that transmitter.

I will put the recorder on it this afternoon.
# 304 303 | 2004-11-05 17:02 | walt | Recording of 6959
Here is the recording. 4:15 this afternoon, that is 2115 UTC. Gil showed me over the telephone how to make a file of it. It runs about a minute.

If your computer plays pips where the voice should be, count the pips. Stan's does that and he got the same numbers.
link: http://www.dxshack.org/files/numbers_6959.wav | numbers_6959.wav (the recording, 1 minute)
# 305 304 | 2004-11-05 19:30 | bud |
Could be anything. Could be a fellas locker
# 306 304 | 2004-11-05 20:15 | danny |
i subtracted them from each other and got 11 13 6 15 13 4 and then i had to go to bed
# 307 300 | 2004-11-06 06:40 | harry |
Nothing at all here the first two days. Then this morning at quarter past five, very faint, just the musical box. I called Joan in. She said she nearly knew the tune, and then it stopped.
# 308 300 | 2004-11-06 12:12 | doris |
I have tried it as a telephone number, as hymn numbers (Lutheran and Methodist) and as a knitting pattern. It makes a very ugly sleeve.
# 309 300 | 2004-11-06 15:20 | stan |
Tried it as a position. 12 degrees 1 minute 14 seconds north, 20 degrees 5 minutes 18 seconds east. That's a dry field in Chad and you've got a 14 left over.
# 310 305 | 2004-11-07 21:10 | bud |
played it in the lotto sat night. 1 5 12 14 18 20. had three of em. $3
# 311 310 | 2004-11-07 21:33 | len |
First money anybody's ever made on this board.
# 312 300 | 2004-11-08 02:31 | kate |
I hope it's all right for a stranger to post. I heard it just now from Halifax, at 3:15 my time. About S7, hardly any fading. I had a pencil by me.

I haven't anything to add to what's here. I only thought I'd say I was listening too.
# 313 312 | 2004-11-08 04:52 | walt |
S7 in Halifax and S5 here. That tells us something. Thank you, and you are not a stranger now.
# 314 300 | 2004-11-09 04:38 | walt |
The magnetic storm is still on. K index of 9. At two this morning there was not one signal on the whole of shortwave, WWV was gone, all of it, just a sort of breathing. I sat there for the company.

At 2:15 there it was. Same seven numbers, clear as a bell. I do not have an explanation for that and I am not going to make one up.
# 315 314 | 2004-11-09 09:40 | orville |
IT IS COMING FROM INSIDE THE MOON.
# 316 315 | 2004-11-09 12:15 | doris |
It comes in better when the moon is down, Orville. I checked for you.
# 317 316 | 2004-11-09 23:58 | orville |
THANK YOU FOR CHECKING.
# 318 300 | 2004-11-11 02:40 | toast |
Our engineer owed me a favor so we took the loop up on the roof at 2:15 and turned it. From Bismarck it comes from a little north of east. Same bearing as the coffee place, if that helps, but a lot farther.
# 319 318 | 2004-11-11 04:49 | walt |
East and a little north from here also.
# 320 318 | 2004-11-11 18:25 | len |
Due east from Kemptville or near enough. Lay a ruler on all three and you run out of land.
# 321 320 | 2004-11-11 19:03 | stan |
A boat then. Or a rock with somebody on it.
# 322 300 | 2004-11-13 04:55 | walt |
I have been turning something over. Neil Jarrow, who used to post here, told us once that 6959 was the quietest place on the dial. He had never heard a thing on it. He went there to rest his ears.

I don't say it means anything. I only wonder what he would make of it.
# 323 322 | 2004-11-13 08:20 | doris |
I thought of that the first night, Walt. I didn't like to be the one to bring it up.
# 324 300 | 2004-11-14 03:16 | moth |
i leave the lamp on for it
# 325 300 | 2004-11-17 19:45 | stan |
Two weeks tomorrow. What have we decided?
# 326 325 | 2004-11-18 04:41 | walt |
We have decided it is on the air. Past that it could be anything.

Somebody goes to the trouble. I am content to listen.
# 327 300 | 2004-11-18 21:22 | doris |
Still there tonight. Same seven.

# 220 | 2004-11-08 05:30 | walt | Aurora last night, and dead bands
For the log. Big flare on the Sun on the 6th or 7th and it arrived here about suppertime on Sunday. By eight o'clock I had green in the north over the neighbor's barn and by ten it was red straight overhead, like looking up into a tent. I have seen that in Ohio perhaps five times. The neighbor girl was out in the road in her pajamas and rubber boots, looking up. Nobody was cold.

High frequency is finished for now. Try six meters, point north, and use code. Voice comes out like a man whispering through a fan.
# 221 220 | 2004-11-08 09:15 | arne |
Here in Tromso we have cloud. Naturally. 40 years I live under the northern lights and it goes to Ohio.
# 222 220 | 2004-11-08 12:02 | doris |
I stood in the yard until my tea froze.
# 223 220 | 2004-11-08 14:10 | ken |
Thunder Bay. Had the big doors open at the rink at 1 am and shut the lights off. You could see it on the ice. I didn't resurface till it was done.
# 224 220 | 2004-11-08 20:20 | death |
worked 3 states on 6m off the aurora!!! they all sounded like snakes. general class since june btw, kept forgetting to say
# 225 224 | 2004-11-09 04:30 | walt |
You kept forgetting to say.

Congratulations. What is the call?
# 226 225 | 2004-11-09 15:35 | death |
ends in SUP. i asked for it

# 230 | 2004-11-12 10:10 | len | Free to a good home
Forty-one years of radio magazines, 1958 to 1999, in milk crates, dry. About 300 pounds. Irene says they go or she goes and she's given me till Christmas. Pick up only, Kemptville. I will throw in the crates.
# 231 230 | 2004-11-12 19:44 | bud |
what would it cost to ship to Amarillo
# 232 231 | 2004-11-12 20:10 | len |
About what Irene would.
# 233 230 | 2004-11-15 16:20 | death |
my dad says we can drive up sunday after thanksgiving. ALL of them??
# 234 233 | 2004-11-15 18:31 | len |
All of them. Bring a truck and eat before you come, or don't, she'll feed you regardless.

# 240 | 2004-11-17 16:22 | danny | I PASSED
I PASSED I PASSED I PASSED. i am ELEVEN. i got 33 out of 35. i missed the one about the grounding rod and one about a repeater. my call sign comes in like 2 weeks. the man who gave the test had a beard and he shook my hand
# 241 240 | 2004-11-17 16:40 | doris |
DANNY! I have shouted so loud I frightened the cat.
# 242 240 | 2004-11-17 18:05 | stan |
Five by nine plus forty, young man.
# 243 240 | 2004-11-17 19:12 | harry |
Morning all! Danny, 14.2, the very minute it comes. I'll be sat there. Send low.
# 244 240 | 2004-11-18 04:36 | walt |
Well done, Danny. Eight feet, and bond it to the house ground, that was the grounding rod one.

I want to be first in your log, so when the letter comes do not wait for a good time. Call me. I am up at four.

73, Walt
# 245 244 | 2004-11-18 07:45 | danny |
my mom says not at four
# 246 240 | 2004-11-18 15:50 | death |
nice dude. get a clock radio

# 250 | 2004-11-16 19:30 | walt | VFW on the 27th
Saturday after Thanksgiving the young people who made the record here are playing at the VFW hall in Mapleton, with a local outfit before them that has a boy from our church in it. I am told seven o'clock. Anyone in driving distance is welcome at my place for coffee beforehand. I have ear plugs, the good foam kind from the plant, a whole drum of them.
# 251 250 | 2004-11-16 20:12 | stan |
I'll come down. Will there be a ham sandwich?
# 252 250 | 2004-11-16 21:40 | josh |
mr pruitt can i have some of the earplugs for our drummer. for everybody near our drummer
# 253 252 | 2004-11-17 04:44 | walt |
Come by any time. Take a coffee can full.
# 254 250 | 2004-11-18 13:05 | gil |
Everybody: Uncle Walt has agreed to run the door. Exact change, please. He counts it twice.

# 260 | 2004-11-19 04:31 | walt | This morning
Up at four. 29 degrees and a hard frost. 31 meters is wide open, I had Ecuador at twenty past and the fellow was reading birthdays.

Coffee is on.

73, Walt
`;
export const MESSAGES = [];
for (const b of SRC.split(/\n(?=# \d)/)) {
  const m = b.trim().match(/^# (\d+)(?: (\d+))? \| (\S+ \S+) \| (\w+) \|(.*)\n([\s\S]*)$/); if (!m) continue;
  const [, id, re, at, w, s, body] = m, up = re && MESSAGES.find(x => x.id === Number(re)), l = body.match(/^link: (\S+) \| (.+)$/m);
  MESSAGES.push({ id: Number(id), re: re ? Number(re) : null, at, by: WHO[w][0], email: WHO[w][1], subj: s.trim() || 'Re: ' + up.subj.replace(/^Re: /, ''), t: body.replace(/^link: .+$/m, '').trim(), ...(l && { link: [l[1], l[2]] }) });
}
const B = (w, re, ...t) => ({ by: WHO[w][0], email: WHO[w][1], ...(re && { re }), t });
export const BOTS = [
  B('kate', /\blantern/i, "Shh, %n.\n\n(Well done, though.)", "I saw this and thought I'd say hello before it scrolls away. I won't say anything about it. I'm only glad you had a pencil."),
  B('doris', /6959|numbers? station|music ?box|\b12 1 14\b|quarter past/i, "Still there this evening, %n. Same seven. I have started setting the kettle by it.", "Did you copy it yourself or from the recording? Either one counts. I do think it is better in the dark.", "I have had it as hymns, telephones and a sleeve. If you get anything out of it, %n, I hope you will at least tell me if I was warm."),
  B('walt', /eleanor|your wife|sorry (for|about) your/i, "That is kind of you, %n. She would have asked if you had eaten.\n\n73, Walt", "Thank you, %n. I am glad somebody reads that page.\n\n73, Walt"),
  B('danny', /\b(kid|i am (8|9|10|11|12)|years old|space|license|call ?sign|test)\b/i, "hi %n i passed mine!! you should do it. do the practice ones on the bus", "do you have your call sign yet? mine is coming in the mail. i check it every day and my mom says not to run"),
  B('orville', /\b(moon|hollow|alien|ufo|government)\b/i, "%n. YOU ARE ASKING THE RIGHT QUESTIONS. DO NOT ASK THEM ON A PUBLIC BOARD. (THE PEOPLE ON THIS ONE ARE ALL RIGHT.)"),
  B('bud', /\b(wire|antenna|aerial|long ?wire|dipole)\b/i, "Solid wire %n. don't let them tell you different", "how much fence do you have %n. thats the first question"),
  B('len', /\b(buy|cheap|sale|free|magazines?|used)\b/i, "Hamfests, %n. Go late in the day when nobody wants to carry it back to the truck. That's how I got three hundred pounds of magazines."),
  B('stan', /\b(sux|sucks?|stupid|lame|boring|dumb|old people)\b/i, "What kind of soup do you like, %n?"),
  B('harry', /\b(soup|weather|morning|hello|hi|hey|australia|tasmania)\b/i, "Good morning from Low Head, %n! Well it's morning here. Wind's in the west and Joan has the pumpkin soup on. What's it doing where you are?", "Hello %n! Always good to see a new name. You'll find we're a slow lot but we get there."),
  B('toast', /\b(song|music|am radio|station|record|band)\b/i, "If you're up late, %n, go slowly up the AM dial after midnight. Bismarck. I'm the slow one. I do the lost pets at ten past two. Somebody has to."),
  B('death', /\b(solder|fix|resistor|capacitor|broke|microwave|repair)\b/i, "%n DISCHARGE THE CAPACITOR FIRST. trust me", "get a clock radio %n. take it apart. everybody starts w/ a clock radio"),
  B('walt', null, "Good to hear from you, %n. Received five by nine in Mapleton.\n\n73, Walt", "Thank you for posting, %n. Somebody here will know more about it than I do. Give it a day or two, we are not fast.\n\n73, Walt", "I read this over my coffee, %n. Let us know how you get on.\n\n73, Walt"),
  B('stan', null, "Five by nine, %n.", "Hello %n. Received in Ashtabula. Blowing a bit off the lake tonight."),
  B('doris', null, "Hello %n. I don't know the answer but I did enjoy the question.", "Welcome, %n. I only listen, myself. It's allowed."),
  B('bud', null, "could be anything %n"),
  B('pieter', null, "Received in the bushveld, %n. Bok says hello. He is a dog."),
];
export const FAQ = `<dl>
<dt><b>How do I post?</b><dd>There is a form at the bottom. Fill in all of it. Press the button one time.<p>
<dt><b>My message is not there.</b><dd>Press Reload. If you pressed the button nine times then it is there nine times and I will take eight of them off in the morning.<p>
<dt><b>Do I need a license to post here?</b><dd>No. You need one to transmit. To listen you need a radio, and to post you need something to say, and we are not strict about the second one.<p>
<dt><b>What do all the numbers mean?</b><dd>5 by 9 means I can read all of it and it is strong. 73 means best regards. 88 is love and kisses and is not used on this board, Bud.<p>
<dt><b>Is there a question too simple to ask?</b><dd>I have not seen it yet. Doris asked what a noise was in 1998 and it took us two weeks.<p>
<dt><b>What if somebody is rude?</b><dd>Ask him what kind of soup he likes.<p>
<dt><b>Do you take old messages down?</b><dd>No.</dl>`;
