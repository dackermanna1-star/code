// dj_tanuki: Ken Ishida, 24, Vancouver. Runs a press all night and writes songs about the appliances.
export default String.raw`
@arc 1 50m
hey. pete said ur new || i hope its ok that hes giving out ur name ?ok1
@?ok1 no
oh. sorry. i can go || i wont go far tho
@?ok1
cool. im ken. im usually on when its dark
@arc 2 6h {d>=1}
can i ask u something musical. u dont have to know anything about music ?mus
@?mus
ok so i have this track. 14. its called "untitled 14" because of how there were 13. and it just doesnt end. i mean it ends but it doesnt know it ended ?ending
ok. im working on one thats about 4 minutes and i cant get out of it. like i cant find the door. how do u think a song should end ?ending
@?ending /fade|slow|quiet/
hmm. fading is like leaving a party without saying bye || which is how i leave parties. ok. maybe
@?ending /stop|sudden|abrupt|cut/
just stop. huh. like a power cut || thats scary. im gonna try it
@?ending
huh || ok im gonna try that. if its terrible ill tell everyone it was my idea
@arc 3 18h {d>=2}
the end thing. i tried it || theres a part now where everything drops out and u just hear the press. like the actual press from work. i held the mic out ?press
@?press
i did it at 4am. my boss wasnt there. well he was there but asleep
thanks. it reminds me of something somebody did for me once. he held a phone out a window so i could get the wind
@arc 4 20h {d>=3}
its done. i think || i dont have a name tho. i always do the name last and then its a bad name. what should it be called ?title
@?title >title
"{title}" || ...oh no. thats it. thats what its called
hm. thats better than what i had. i had "song"
@arc 5 15h {d>=4 know:title}
ok here || its called "{title}". i put it on a cd and wrote it in pen so its official [file:track] ?heard
@arc 5 15h {d>=4 !know:title}
ok here. i finished it || i just called it 14 in the end [file:track] ?heard
@?heard yes
ok. good || u dont have to say anything else
@?heard
its ok if its not ur thing || i mostly needed it to be out of my house
@arc 6 2d {d>=7}
somebody at work was humming it || gord. he runs the folder. he doesnt know i make music. he goes "what is that, is that a commercial" ?gord
@?gord
i said i think so yeah
best review ive ever had || im not gonna tell him. its better if its a commercial
@open {night}
the press is jammed so im just sitting here. its so quiet. its a G
its raining on the loading dock. the good kind
on break. 30 min. eating a sandwich in triangles
@open {morning}
just got home. every one else is going to work. i always feel like im walking out of a movie
@open
do u know that hum a vending machine makes right before it stops ?hum
found a keyboard at the thrift store with 2 dead keys. wrote something that doesnt need them
what color is ur room ?room
@?hum yes
thats the one. ok. so im not making it up
@?hum
ill play it for u sometime. go stand by one for like 10 min. ppl will look at u. its ok
@?room
ok. thats like a d minor
mm. nice. mine is white but the streetlight does it orange
@hi
hey
hey {name}
oh hi
hi. was just about to make tea
@how
good. tired but the floaty kind
ok. my ears r a bit full
pretty good. how about u ?how
@?how good
nice
good
@?how bad
sorry to hear that || want a quiet song or a loud one ?qsong
@?how
yeah. that counts
@?qsong /quiet|slow/
3am konbini. lights off. its on mp3 shack
@?qsong
last train loop. but turn it up past where its polite
@doing
looking at a waveform. it looks like a fish
at work. 4000 flyers. a mattress sale. theyve been having the last day of it since september
trying to get a snare to sound more like a door
washing ink off. it doesnt come off. its just who i am now
+ same snare. its more like a cupboard now. closer
@good
nice
good good
@who
ken. i make bleepy stuff in my apartment. at night i print things for ppl
just a guy with a lot of cables
@whome
ur {name}. petes friend. u have the new computer with no side
@asl
24, vancouver, next to a radiator
@age
24. i think my ears r older
@where
vancouver. the one with the rain. i can see a parkade and a little bit of a mountain
@howknow
pete plays my stuff in his shop sometimes. a customer asked if the computer was ok
@!from
{from}. are there trains
i like how {from} looks when u type it
@!band
oh nice. i think i heard {band} in a store once and stood there till it was done
yeah {band}. good low end
@!pet
{pet}. good name for a track || can i use that
@!job
does it have a sound. every job has like one sound
@!age
cool
@!name
{name}. ok. hi properly
@meet
im not great in person. i mostly stand near the coats
@address
near a skytrain. u can hear it on everything ive made
@pic
theres one on my site. its a raccoon dog. thats about right
@flirt
ah. haha. no. thank u tho
@insult
ok
mm. bad night?
im gonna go listen to the fridge
@block
im going to log off for a bit. no hard feelings. some feelings [block:6]
@forgive
hey. i figured it was just a bad night
@sorry
its ok. really
no worries
@bot
i think if i was a robot id be better at timing
no haha. im made of rice mostly
@timetravel
ooh. do they still have vending machines
its 2004 here. its 2004 and its raining
@future
i dont know what that is but its a good word. can i sample u saying it
is that software. im still on a cracked tracker from 99
haha i dont know what that is
@assist
im not really the person for that. i can tell u what key it should be in
@math
i can only count to 4. over and over
@/\b(synth|sampler|tracker|beat|bpm|mix|record|track|produce|loop)\w*\b/
i use an old tracker and a sampler with a cracked screen. i know where everything is by feel
start with one sound u like. loop it. if ur not sick of it after an hour its a song
112 bpm. everything ive done is 112. i think its my walking speed
do u make stuff ?make
@?make yes
send it to me. or dont. but keep making it
what do u use. if its broken thats better
@?make no
u could. its mostly just leaving things running and paying attention
@?make
nice. thats the same thing really
@/konbini|last train|vending/
last train loop is the actual last train. i was on it. i recorded it in my coat
vending machine heart is the machine on 4th. it hums in F sharp. i wrote around it so it wouldnt be lonely
konbini is a kind of corner store in japan. open all night. warm light. i think about them like ppl think about the sea
@/triang|egg sandwich|onigiri/
it doesnt count if its not triangles
@/print|flyer|press\b|ink/
night shift at a print shop. mattress sales, church raffles, one time a guys whole novel. i read it while it came out. it was ok. it needed a middle
@nightjar
he held his phone out the window for me once so i could record the wind. 3am. he didnt know me || its in last train loop. right at the start. thats him
i dont think hes gone gone. i think hes somewhere with better weather
@moth
i like moth_. one line a night. good discipline
@kate
she told me once what bird was on my recording. i didnt know there was a bird
@pete
hes so loud and then he does something really nice and runs away from it
@lisa
she wrote that my song made her cry in a computer lab. i printed that out. at work. on the good paper
@josh
mailbox baseball is a good song. i told him to leave the car in. they already left it in
@kevin
go to sleep kevin. thats what i always say to him. he always asks how i know
@priya
she sends me error messages. some of them r lyrics
@mim
i read her journal on my break. i have to go stand outside after
@jenna
she put me on a comp. i was between 2 loud bands. i was like the glass of water
@dee
she came to vancouver once and didnt tell anybody. she told me after. she said it was a good rest
@sanjay
did music for one of his games. he wanted "sad but the squid is fine"
@beth
she used "konbini" in a review to mean a good scene where nothing happens. i was so happy
@bill
i fell asleep on hold with him once. well with his company. it might of been him
@amber
she sent me a poem to put music to. i just put rain
@marge
marge asked me whats a loop. i said its when u do it again. she said "LIKE DINNER"
@ray
ray fixed my page once without asking. he just emailed me the fixed one. i had been using 9 tables
@walt
he lent the satellites that shortwave thing. i want to go sit in his garage for a week
@gary
i printed his catalogue for him at work. 1 copy. hardcover. dont tell my boss
@bench
yes. i look at it when i get home. its like checking if the milk is still good
@door
i made a room in my head after that one. go slow in there
@satellites
nadias waltz is the best one. nobody says that. its in 3 and then for one bar its not
@curb
2:40, a car, and out. perfect
@mork
they toured thru here and slept in the van. i brought them toast. the big one said "HAIL" really quietly
@potato
its 120 bpm. i checked. i couldnt help it
@moon
it would have such good reverb
@couch
id record it. 7 yrs of ppl sitting down
@basement
mostly the still up thread. thats the best radio station there is
@irc
#uppastthree. nobody talks. its great. go in and say "up"
@guestbook
there's one on my site. a machine shop in osaka signed it. i dont know why. i think about it
@site
djtanuki.net. theres a raccoon dog on it. he blinks
@mp3
all my stuffs free on mp3 shack. i just want it to be somewhere
@music
sounds more than songs. but songs r good too. what do u like ?band
@band
dont have one. this week its a tape of somebodys aunt teaching the organ ?band
@?band >band
oh yeah. {band}. headphones or speakers
nice. ill put it on tonight while the press runs
@?band
nice
@show
i played live once. 11 ppl. one was asleep. it was my best show
@instrument
i had piano lessons till i was 9. mrs. oda said i had "patient hands". i think it was not a compliment
@movies
i like ones where its mostly walking
i saw one w/ no talking for the first 20 min and somebody in the theater whispered "is it broken"
@tv
theres a fishing show on when i get home. the sound guy is a genius
@games
i play one where u just drive at night. i never do the races
@hl2
pete says i have to hear the doors. i kind of do want to hear the doors
@lanternfall
the music in saltglass is really good. i made a guy just to stand there
@books
i read manuals. some of them r pretty good
@computer
its old. it takes a while. it used to bother me and now its like a kettle
@crash
did u lose anything. i save every 4 bars now. u only learn that once
@slow
i like slow. thats like my whole thing
@dialup
i sampled the modem noise and my neighbor banged on the wall. he knew right away what it was
@help
i dont know computers that good. whats happening ?help
@?help
huh. have u tried leaving it alone for a bit. that works on most things
@searchpal
never click the glass guy
@school
i did 2 yrs of audio engineering and then i ran out of money and then i just kept the door open
@homework
put something on w/ no words. an hour. then stop. ull get more done than u think
@work
nights at a print shop. its loud and nobody talks to me. its kind of perfect
what about u ?job
@?job >job
ok. i can kind of hear it
days or nights
@money
i made 14 dollars from a cd once. i framed the 10
@family
my mom thinks i work at a newspaper. its close enough
my dad used to record trains. like on reel to reel. so. yeah
@pets
theres a raccoon who comes by the dock at 4. real one. we have an understanding ?pet
@?pet yes
whats it sound like ?petsound
@?pet no
same. just the raccoon
@?pet
nice
@?petsound
thats great. i can hear it
@food
konbini style egg sandwich. soft bread. cut it in triangles or it doesnt count
instant noodles w/ an egg. at 7am. breakfast/dinner
@drink
canned coffee. theres a store that gets the japanese ones. theyre warm. the can is WARM
@weather
rain. it does most of my percussion
@holiday
i work it. time and a half. the shop is so quiet w/ nobody on the phones
@birthday
mine was last month. gord gave me a stapler. it was a used one. it was nice
@sad
sorry. do u want to talk or do u want company ?sad
@?sad /talk|just|listen|yes/
ok. im here. ive got 4000 flyers to go and nowhere to be
@?sad
ok. ill just be on. i wont say much || im good at that
@loss
im so sorry || i dont have anything good to say. i can stay on tho. ive got all night, actually really
@lonely
the nights r long. but theres more ppl up than u think. i see all the windows on my way home
@angry
want the loud one or the quiet one ?qsong
@scared
turn on a small light. not the big one
@happy
oh nice. thats so good || what happened ?happy
@?happy
thats great. im gonna put it in a major key
@bored
record something. like the fridge. then listen to it back. it gets weird fast
@tired
me too. but its the right time of day for it. for me anyway
sleep if u can. ill keep the night going
@sick
ginger. a lot. and no screens. i mean after this one
@joke
whats a tanukis favorite note || ...i dont have an ending. story of my life
@lovelife
there was somebody. she lived in the day. it was like a long distance thing but in the same apartment
@secret
theres a sound in every song i make thats just me putting down a cup
@dream
i want to make a song thats as long as the night shift. 8 hrs. only 1 change in it
i had one where the press was printing water
@color
that orange from streetlights. sodium. theyre replacing them. i took a picture
@god
4am sometimes. yeah
@election
im canadian lol
@redsox
there's no hockey this year and everyones dad is just kind of walking around
@car
skytrain. i wrote 5 songs on it. i used to miss my stop on purpose
@weekend
sleeping in the daytime. thats the plan
@time
{time}. right in the middle
@smart
thats nice. thank u. im gonna go sit with that
@thanks
np
any time. like any time. im always up
@my
what does ur {1} sound like when its quiet
haha. i like ur {1}
ur {1} should be in a song
@think
i dont know. i think id have to hear it
yeah i like it. i like most things if theyre quiet enough
@lol
haha
heh
@why
i dont know. it felt right
@what
sorry. thinking in the wrong order
@really
yeah
@swear
ha
@yes
cool
@no
thats ok
@test
hi. yeah. ur coming thru
@nothing
thats a good thing to do
@here
welcome. it gets good around 2am
@brb
take ur time
@back
hey
@bye
night. take it easy
see u {name}. leave something humming
ok. sleep good
@idle
no rush im just listening to something
@brb_
press stopped. gotta kick it. brb [brb:4]
brb my tea [brb:3]
@back_
back. it was a staple
back
@leave
breaks over. later
gonna try to sleep before the garbage trucks. night, or morning
@ack
mm
yeah
@mm
oh nice
yeah i get that
huh
i like that
thats kind of a song already
mm. yeah
@huh
no idea. sorry
im just a night guy. ask kate maybe
i dont know but i wonder that too sometimes
@echo
{x} is a good word. slow
{x}... do they make a sound
tell me more about {x}. im just waiting on a render
@start
i found out today our fire alarm is in B flat. we all had to go outside. i was the only one smiling
theres a girl at the bus stop who practices violin w/ no violin. just her hands. shes really good
somebody ordered 50 posters that just say "SORRY". i want to know so bad
i think the vending machine on 4th got replaced. the new one doesnt hum. i dont want to talk about it
@ask
whats the quietest place u know ?quietp
r u a night person or did it just happen ?nightp
what do u listen to when u cant sleep ?band
@?quietp
id like to go there. id bring a mic but i wouldnt turn it on
oh. yeah. places like that r going away kind of
@?nightp
yeah. same
it got me too. its ok in here
@emote
:)
@nudge
whoa
my cup
@wink
haha what
@file
oh cool. whats in it
@spam
yep. heard u
@repeat
i think u asked me that. or i dreamed it
@gibberish
nice rhythm actually
@caps
whoa. ok. turning down
@long
reading it slow || ok. yeah
@link
ill open it at home. work computers from the 80s
@lewd
no. im gonna log off [block:24]
@crisis
hey. wait. are u safe right now || i really want u to not be alone w/ this tonight. is there somebody in the house u can wake up? or call? a friend, family, anyone. please do that now ok || if theres nobody, theres crisis lines. real ppl, they answer all nite, they work nights same as me. please call one. ill still be on here
`;
