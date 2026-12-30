// The authored evening. Used whole when no language model is available, and for the moments between the guest's turns
// when one is. Format:
//   == id | phases | triggers (space = and) | conditions | weight
//   A tone >to ^ .5: words #action,action       A Adrian, L Lauren; > P guest, A, L, S self; ^ cuts in; .5 pause
//   ! wait                                       what follows is played only if the guest stays quiet
//   ! set job=2    ! feel A anger+.1 L sadness+.1    ! guest A+.1    ! later L 3 about    ! end goodnight
export const SCRIPT = String.raw`
== muffled | 0 | muffled | | 1
L sharp >A: No, because you do this, you do it every single time somebody's about to walk in.
A flat >A: I asked you where the corkscrew was.
L bitter >A: You asked me in that voice.
A cold >L: I only have the one voice, Lauren.
L tired >A .8: Fine. Smile, then. You're good at that.

== muffled_hush | 0 | knock | | 1
A nervous >L: That's them. That's the door.
L flat >A: Then open it.

== greet | 0 | opened | | 1
A bright >P: There you are. {name}. God, look at you, you're soaked. #go:door
L bright >P: Is that them? Is it? Oh my God, come here, come in. #go:hall
A warm >P: Fourteen months. I counted. Lauren said a year, I said fourteen months.
L dry >P: He did count. He made a small noise when he got to fourteen.
! guest A+.05 L+.05
! wait
A warm >P: Come through, come through. There's wine open that I'm frankly afraid of. #go:island
L warm >P: Don't stand in the hall with him, he'll start telling you about the light fittings. #go:living

== hall_suitcase_note | 0-1 | | | 3
L nervous >P: Mind the suitcase. It's for charity. It's been for charity for a month.
A amused >L: I keep offering to take it.
L flat >A ^: I know you do.

== pour_first | 0-1 | | !drink | 9
A bright >P: Right. This is a two thousand and nine. You're not to look it up. #pour:player,go:player
L dry >P: He wants you to look it up.
A amused >L: I want {name} to enjoy it in ignorance, like I did, for about nine seconds.
! set drink=1
! wait
A warm >P: To old friends. Who come out in the rain. #sip
L soft >P: To witnesses. #sip
A amused >P: She means the wedding. You signed the thing. You're legally implicated.

== jacket | 1 | | | 5
A dry >P: Notice that my wife is dressed to leave at any moment. Boots. In her own living room.
L amused >A: They go with the dress.
A amused >L: They go with a motorbike.
L dry >P .5: I like to feel ready. For what, he never asks. #sip

== how_met | 1 | | | 6
A amused >P: You were there. You settle it. The party. She came over and insulted my shoes.
L amused >A ^: I asked where you got them.
A warm >P: In a tone.
L warm >P: He'd put himself next to the bookshelf so somebody would find him interesting.
A soft >L .6: Somebody did.
L soft >S .9: Yeah. Somebody did.
! feel A affection+.05 L affection+.05 sadness+.04

== work_smalltalk | 1-2 | | job=0 | 6
L bright >P: Ask Adrian about work.
A dry >L: Nobody wants to hear about work.
L flat >P: He used to love being asked about work.
A nervous >P: It's drawings. It's a great many drawings of the same staircase. How's yours? #sip
! feel A anxiety+.10 L frustration+.05
! set asked_work=1

== lamps | 1-2 | | | 6
A amused >P: Lauren shot a lamp this week that apparently has a personality.
L dry >P: It was a side table. The lamp was last week.
A bright >P: It's a very good catalogue. People keep it in the bathroom.
L cold >A .7: He tells that one a lot.
! feel L frustration+.10 resentment+.05
! later L 4 the crack about the catalogue

== print_story | 1-2 | | !crop | 6
L soft >P: That was the last thing I took that I'd call mine. The pier. #go:print
A warm >P: It's the best thing in the flat. I had it framed for her thirtieth.
L flat >P: He had it cropped. To fit the frame.
A dry >L: By four centimetres.
L bitter >A .5: There was a man in those four centimetres, Adrian.
! set crop=1
! feel L resentment+.08 sadness+.06 A embarrassment+.08

== risotto | 1-2 | | !risotto | 4
A nervous >S: Does anyone else smell that? #go:stove
L amused >P: That's dinner. It's been twenty minutes away for an hour.
A dry >P: It's a process.
L dry >P: It's rice. #sip
! set risotto=1

== marianne | 1-2 | topic:parents | | 3
A dry >P: The whale is from my mother. It came in its own crate.
L amused >P: She asks after it before she asks after me.
A amused >L: She's known it longer.
L flat >A .6: She called on Tuesday. You were at work.
A nervous >L .8: Was I. Yes. What did she want?
L cold >A: To know if you were all right. I said, why wouldn't he be?
! feel A anxiety+.12 L frustration+.06
! set job_scent=1

== clock_beat | 1-2 | | !clock | 3
A dry >P: Don't trust the clock. It's been three o'clock since we moved in.
L dry >P: It was a wedding present. It stopped, and we both keep saying we'll take it somewhere.
A amused >P: It's right twice a day, which is better than me. #sip
! set clock=1

== phone_buzz | 1-3 | | !phone,job=0 | 5
A nervous >S: Sorry. That's mine. That's nobody. #brow
L flat >A: On a Friday night?
A nervous >L: It's work.
L cold >A .8: Is it.
A flat >P: They can manage. Tell us something. Anything. Tell us about you.
! set phone=1
! feel A anxiety+.14 L frustration+.08 sadness+.05

== chess_beat | 1-2 | | !chess | 3
L amused >P: It's his move. It's been his move since April.
A dry >L: I'm thinking.
L flat >A .7: I know you are.
! set chess=1
! feel L sadness+.05

== refill | 1-3 | | drink | 2
A warm >P: You're empty. Nobody's empty in this house. #pour:player
L dry >A: You're going to finish that bottle before dinner exists.
A dry >L: Then dinner will have been worth waiting for.

== price | 2 | | !price | 6
L nervous >A: What did that bottle cost?
A dry >L: It's rude to ask in front of it.
L cold >A: I'm asking what it cost.
A flat >L .6: Less than the look you're giving me.
L tired >P: See, that's quite funny. That's the problem. It's always quite funny.
! set price=1
! feel A anger+.06 anxiety+.10 L frustration+.12

== referee | 2-3 | | | 5
A dry >P: Can I ask you something as a neutral party?
L flat >P: Don't answer. There isn't one.
A flat >P: If somebody says "it's fine", in your experience, is it fine?
L bitter >P: If somebody has to ask a guest, in your experience, do they already know?
! feel A frustration+.08 L frustration+.06

== catalogue_returns | 2-3 | | crop | 5
L hurt >A: You do it to every one of my things. You make it small and then you make it charming.
A sharp >L: I hung it over the sofa. It's the first thing anyone sees.
L cold >A: It's the first thing anyone sees with the edge cut off.
A cold >P .7: And there it is. Four centimetres. We'll be buried with those four centimetres.
! feel L anger+.12 resentment+.08 A anger+.10 embarrassment+.06

== lisbon_first | 2-3 | | lisbon=0 | 7
L soft >P: I was offered something once. Did he ever tell you? Two years ago.
A nervous >L ^: Lauren.
L flat >P: A fellowship. Eleven months, a studio, a wage. In Lisbon.
A flat >P: We talked about it. We decided together that the timing was wrong.
L cold >A .6: You were up for partner. So the timing was yours.
A flat >L 1.2: Yes. Well. Neither of us got anything out of it, did we. #sip
! set lisbon_old=1
! feel L resentment+.12 sadness+.08 A embarrassment+.12 insecurity+.10

== calls_office | 2-3 | | job=0,asked_work | 5
L flat >A: How's David?
A nervous >L: David?
L flat >A: From your office. With the twins.
A dry >L: He's David. He's tired. He has twins.
L cold >A 1: Mm. #sip
A nervous >P: More wine? You should have more wine.
! set job_scent=1
! feel A anxiety+.16 L sadness+.08 frustration+.08

== tender_glance | 2-4 | | | 3
A soft >L: You're cold. You've got your shoulders up.
L soft >A .5: I'm all right.
A soft >L: You get cold when it rains. She gets cold when it rains, she always has. #touch
L tender >A 1: Don't be nice to me right now.
! feel L affection+.08 vulnerability+.12 A affection+.06

== door_note | 2-3 | | room=0 | 4
L nervous >P: Bathroom's on the left. The other one. Not the closed one.
A flat >P: That's storage.
L hurt >S .9: Storage.
! set room_scent=1
! feel L sadness+.14 A anxiety+.12

== test_him | 3 | | job<2 | 8
L flat >A: What time did you leave this morning?
A dry >L: Ten past eight. As ever. Why?
L cold >A: And how was it?
A nervous >L: How was what?
L flat >A .6: The office, Adrian. How was the office today?
A flat >L 1.4: It was fine. Long.
L hurt >P .9: He's very good. Isn't he? You'd never know.
! set job=1
! feel A anxiety+.2 insecurity+.12 L sadness+.14 resentment+.10

== not_equal | 3 | | | 5
A bitter >P: You know what she does? She waits. She lets you walk all the way down the wrong road, and then she tells you she had a map.
L sharp >A: I ask you things. I ask you things constantly.
A sharp >L ^: You ask me things you already know.
L cold >A 1: So tell me something I don't.
! feel A anger+.12 L anger+.10

== suitcase_beat | 3 | | lisbon<2 | 7
A flat >L: I picked up that suitcase this morning.
L nervous >A: Why?
A flat >L: To take it to charity. It's heavy, Lauren. It's folded. Nobody folds for charity.
L nervous >A 1.2: I'm a tidy person.
A cold >P: She is not a tidy person.
! set lisbon=1
! feel A anxiety+.16 insecurity+.14 L anxiety+.18

== quiet_admission | 3 | | | 5
A soft >P: Do you ever find you've been doing an impression of yourself? For, I don't know. Weeks.
L soft >A .6: What did you say?
A nervous >L: Nothing. The wine said it. #sip
L pleading >A: No. Say it again.
A flat >L 1: Dinner's burning. #go:stove
! feel A vulnerability+.18 anxiety+.08 L affection+.06 sadness+.10

== my_idea | 3-4 | | !invite | 4
A dry >P: I said to Lauren, let's have {name} over. Like the old days. My idea.
L flat >P: It was his idea.
A flat >L .8: Why did you say it like that?
L nervous >A: Like what?
A cold >L: Like you were patting a dog.
! set invite=1
! feel A insecurity+.12 anger+.06 L embarrassment+.08

== job_out_lauren | 4-5 | | job<2,boil,dare | 10
L angry >A: I rang them!
A flat >L: You rang who?
L hurt >A: You left your phone here. In the second week. I rang the office to tell you, and a boy on reception told me you didn't work there any more.
A flat >L 2: That was
L hurt >A ^: Five weeks ago. I've been saying "have a good day" to you for five weeks.
A hurt >L 1.8: You let me put a tie on. #brow
L pleading >A: I was waiting for you to tell me. I waited every single night. I made it so easy.
! set job=2 job_by=lauren
! feel A embarrassment+.3 anger+.12 vulnerability+.2 L anger+.1 sadness+.2 vulnerability+.15

== job_out_adrian | 4-5 | | job<2,soft | 11
A flat >L: I don't work there any more.
L soft >A 1.2: Say that again.
A hurt >L: Pell and Marsh. Seven weeks ago. It took eleven minutes, there was a box. I've been going to the library. #sit:sofa
A bitter >P .8: There's a man there who does the crossword out loud. We nod.
L tender >A 1.4: I know.
A hurt >L 1.5: What do you mean, you know?
L hurt >A: I rang the office. I've known for five weeks. I wanted you to be the one to say it.
! set job=2 job_by=adrian
! feel A vulnerability+.3 embarrassment+.2 L affection+.15 sadness+.15 trust+.15

== why_not_tell | 4-5 | | job=2,lisbon<2 | 7
A sharp >L: Five weeks. You watched me do it for five weeks. What was that, an experiment?
L hurt >A: It was hope, actually.
A bitter >P: You hear that? I was being hoped at.
L cold >A 1: Make it funny. Go on.
A flat >L 1.6: I can't.
! feel A anger+.10 vulnerability+.12 L sadness+.10

== lisbon_out | 4-5 | | lisbon<2,job=2,brave | 9
L nervous >A: There's something else. I have to say it while {name}'s here or I won't.
A flat >L .8: The suitcase.
L hurt >A: I applied again. To Lisbon. In the spring. I got it.
A flat >L 1.6: When?
L hurt >A: Nineteen days.
A flat >L 2: Nineteen days until you decide.
L soft >A 1: Until I go.
! set lisbon=2 lisbon_by=lauren
! feel A sadness+.3 insecurity+.2 anger+.1 L sadness+.15 anxiety+.1 vulnerability+.25

== lisbon_out_angry | 4-5 | | lisbon<2,job<2,boil,dare | 7
A sharp >L: What's under the fruit bowl?
L nervous >A: What?
A cold >L: You've moved that bowl three times tonight. I live here too. What is it?
L hurt >A 1.2: It's from Lisbon.
A flat >L 1.4: You turned Lisbon down.
L cold >A: I turned it down for you. This time I didn't ask.
A hurt >L 1.8: How long?
L hurt >A: I fly in nineteen days.
! set lisbon=2 lisbon_by=adrian
! feel A sadness+.25 anger+.2 insecurity+.2 L anger+.08 sadness+.15 vulnerability+.15

== used_guest | 4-5 | | !used | 5
A cold >L: Is that why {name}'s here? So I'd behave?
L hurt >A: So one of us would.
A bitter >P: I thought it was my idea. That's rather good. I bought wine.
L soft >P .6: I'm sorry. I should have told you what you were walking into.
! set used=1 invite=1
! feel A embarrassment+.14 anger+.08 L embarrassment+.12

== two_years | 5 | | lisbon=2 | 7
A hurt >L: I'd have said go. If you'd told me, this time, I'd have said go.
L hurt >A 1: Would you?
A flat >L 1.4: No. I'd have said something clever. And then I'd have said go.
L tender >A .8: That's the first true thing you've said since April.
! feel A vulnerability+.2 L affection+.14 trust+.12

== room_out | 5-6 | | room<2,job=2,lisbon=2,open | 9
L soft >A 1.5: You painted it yellow. #go:little_room
A flat >L: Don't.
L hurt >A: You painted it in one weekend and you had it in your hair. And then it was over, and two days later you went back to work.
A hurt >L 2: I know what I did.
L hurt >A: I was in the bed. I heard you iron a shirt.
A hurt >L 2: I used to cry in the car. Every morning, outside the office, twenty minutes. I didn't want you to have to look after me as well.
L tender >A 2: You never said.
A tender >L 1: No.
! set room=2
! feel A vulnerability+.35 sadness+.3 anger-.3 L vulnerability+.35 sadness+.3 anger-.3 affection+.2 trust+.25

== almost | 5-6 | | job<2,lisbon<2 | 7
L soft >A: Adrian.
A nervous >L .8: Mm?
L soft >A 1.6: Nothing. Is there any more bread?
A soft >L 1: I'll look. #go:island
! feel L sadness+.14 A anxiety+.10

== almost_him | 5-6 | | job<2 | 6
A soft >P: I was going to say something earlier. I've lost it now.
L soft >A 1: Was it to me?
A flat >L 1.4: No. No, it was about the staircase.
! feel A anxiety+.14 sadness+.08 L sadness+.12

== photo_album | 5-6 | | job<2,lisbon<2 | 5
A bright >P: You should come in the summer. When you can sit out on the roof.
L flat >S .8: In the summer.
A nervous >L: If it's dry.
! feel L anxiety+.1

== library | 5-6 | | job=2 | 5
L soft >A: What do you do all day? In the library.
A soft >L .8: I draw. Small houses, mostly. For nobody. They're the best things I've done in years.
L tender >A 1: Can I see them?
A nervous >L 1: They're in my coat.
! feel A vulnerability+.15 satisfaction+.08 L affection+.12

== nineteen | 6 | | lisbon=2 | 6
A soft >L: Nineteen days. That's quite a lot of breakfasts.
L tender >A 1: It's nineteen.
A tender >L: I'll drive you. To the airport. If you want driving.
L hurt >A 1.4: I don't know what I want. I want it to be not tonight.
! feel A affection+.1 sadness+.1 L affection+.12 sadness+.08

== chess_move | 6 | | chess | 5
A soft >S: Hm. #go:tv
A flat >L 1: Knight to f6. Your move.
L tender >A 1.2: Eight months. For knight to f6.
A dry >L: I was considering my options.
! feel L affection+.1 A comfort+.1

== late | 6 | | | 4
L tired >P: It's so late. You must want your bed.
A tired >P: You've been very decent. You've been far too decent. There's still no dinner.
L amused >P .6: There was never going to be dinner.
! wait
A soft >P: I'll see you out. Whenever you like. No rush. #go:hall
! set can_go=1

== hollow_late | 6 | | job<2,lisbon<2 | 8
A bright >P: Well! Look at the time. This was lovely.
L flat >P: It was lovely.
A bright >P: We should do it again. Before another fourteen months.
L cold >S .9: Yes. We should put it on the calendar.
! wait
A nervous >P: I'll get your coat. Did you have a coat? #go:hall
! set can_go=1

== lauren_goes | 5-6 | | lisbon=2,cold,nerve | 8
L cold >A: I can't sleep here tonight.
A flat >L 1: Lauren.
L tired >A: It's packed. It's been packed for a month. I'll go to Nina's. #go:suitcase
A pleading >L 1: You don't have to do it tonight.
L hurt >A 1.2: If I don't do it tonight I'll do it nicely, and it'll take us two more years.
L soft >P .8: I'm sorry. Thank you for coming. Really. Look after him for ten minutes, will you? #leave
! set gone=lauren can_go=1
! feel A sadness+.3 anger-.2

== adrian_goes | 5-6 | | job=2,hot,nerve | 8
A cold >L: I need some air.
L sharp >A: You're not going to walk out. Not in the middle of
A angry >L ^: I'm going to walk around the block, Lauren, it's the only commute I have left. #go:door
L hurt >A 1: Take a coat.
A flat >P 1: Enjoy the wine. It's paid for. More or less. #leave
! set gone=adrian can_go=1
! feel L sadness+.25 anger-.1 anxiety+.1

== alone_lauren | 5-6 | | gone=adrian | 9
L tired >P: He won't have taken a coat. #go:window
L soft >P 1.2: You know the awful part? When he said the library, I thought, I like him. For the first time in months I just liked him.
L tired >P 1.5: You should go home. I'm all right. I'm going to sit here and be all right.
! set can_go=1

== alone_adrian | 5-6 | | gone=lauren | 9
A flat >P: I always thought it would be louder. #sit:sofa
A soft >P 1.4: She folded everything. I picked it up this morning and I thought, she's folded it.
A tired >P 1.5: Go home. I'll be fine. I have a library to get to in the morning.
! set can_go=1

== r_greet | 0-1 | act:greet | | 2
L warm >P: You sound the same. Say something else so I can hear it.
A amused >P: She's been excited since Tuesday. She vacuumed a ceiling.
L amused >A: That was one cobweb.

== r_greet2 | 1-6 | act:greet | | 1
A amused >P: Hello. Again.
L warm >P: Hi. You're still here. That's nice of you.

== r_howare | 0-2 | act:greet q | | 3
A bright >P: We're good. We're really good, actually.
L dry >P: He said "actually".
A dry >L: It's a word, Lauren.
! feel A anxiety+.05

== r_thanks | 0-6 | act:thanks | | 1
L warm >P: Stop it. You brought yourself. #nod
A dry >P: And no wine, I notice. I'm joking. I'm mostly joking.

== r_wine | 0-3 | topic:wine | | 1
A bright >P: It's the Marbeuf. It should have been left alone for another ten years, but who has ten years.
L dry >P: He read that aloud to me from the back of the bottle.
A amused >L: From the internet. Give me some credit.

== r_wine_money | 1-4 | topic:wine topic:money | | 3
A nervous >P: It was a gift. More or less. From me.
L cold >A: From us, then.
A flat >L .8: From us.
! feel A anxiety+.12 L frustration+.08

== r_money | 1-5 | topic:money | | 2
A dry >P: We're fine for money. People who say that are always fine for money.
L flat >A .7: Are we?
A flat >L: Yes.
L cold >A 1: Okay.
! feel A anxiety+.12 L sadness+.06

== r_food | 1-4 | topic:food | | 2
A nervous >P: It's under control. #go:stove
L amused >P: I'd eat the bread. If I were you, I'd really commit to the bread.

== r_work_A | 1-3 | topic:work to:A | job=0 | 3
A nervous >P: Busy. Good busy. There's a staircase that won't behave.
L flat >A: Which staircase?
A nervous >L .8: The library one.
L cold >S 1: The library one.
! set asked_work=1 job_scent=1
! feel A anxiety+.16 L sadness+.08 frustration+.06

== r_work_L | 1-3 | topic:work to:L | | 3
L dry >P: I photograph furniture so that people can see it's furniture.
A warm >P: She's very good at it.
L flat >A .6: That's worse, you know. When you say that.
! feel L frustration+.08 A embarrassment+.05

== r_work_any | 1-3 | topic:work | job=0 | 2
A nervous >P: Work's work. It's Friday. Isn't there a rule?
L dry >P: There's a new rule, yes.
! set asked_work=1
! feel A anxiety+.12

== r_work_late | 4-6 | topic:work | job=2 | 3
A tired >P: I'm between staircases.
L soft >A .6: You could just say it.
A flat >L 1: I'm unemployed. There. It's got a lot of syllables.
! feel A vulnerability+.12 embarrassment+.06

== r_photo | 0-3 | topic:photography | | 2
L soft >P: Thank you. Nobody's asked me about it in a while. They ask about the frame.
A amused >P: It's a good frame.
L flat >P: There used to be a man on the left. Under the lamp post.
! set crop=1
! feel L affection+.03 vulnerability+.10 sadness+.05 A embarrassment+.06

== r_photo2 | 1-4 | topic:photography act:compliment | crop | 3
L tender >P: You always said that. You said it when it was still wet.
A dry >P: I say it too. It doesn't seem to count when I say it.
L soft >A .7: Say it without the joke, then.
A nervous >L 1: It's beautiful. It's always been beautiful.
! feel L affection+.10 vulnerability+.08 A vulnerability+.10

== r_photo_press | 1-5 | topic:photography act:press | | 3
L nervous >P: I don't, really. Not for myself. There wasn't a day I stopped. There was just a shelf.
A soft >L: You could start again.
L cold >A .8: Could I? When would be good for you?
! feel L resentment+.08 sadness+.08 A embarrassment+.08

== r_past | 1-4 | topic:past | | 2
A warm >P: You had that terrible coat.
L amused >P: You had that wonderful coat. He tried to buy it off you.
A amused >L: To burn.
L warm >P 1: We were fun, weren't we? I'm not imagining it. We were all quite fun.
! feel L sadness+.07 affection+.05 A affection+.05 comfort+.05

== r_wedding | 1-4 | topic:wedding | | 2
L amused >P: It rained then as well.
A warm >P: She laughed all the way through the vows. I thought she'd changed her mind.
L soft >P: I was happy. It came out as laughing.
A soft >L .9: I remember.
! feel A affection+.08 sadness+.04 L affection+.08 sadness+.06

== r_wedding_late | 4-6 | topic:wedding | | 3
L hurt >P: You signed it. You were right next to us. Did we look like people who'd end up here?
A soft >P 1: Don't answer that.
! feel L sadness+.1 A sadness+.08

== r_music | 1-6 | topic:music | | 2
A bright >P: At last, a sensible suggestion. #record:play
L soft >P: He used to make me dance in the kitchen. In socks.
A dry >L: You led.
L amused >A: Somebody had to.
! feel A comfort+.08 L affection+.06

== r_weather | 0-3 | topic:weather | | 2
A dry >P: It's been doing that since Wednesday. I find it companionable.
L soft >P: I like it. You can't hear the neighbours. They can't hear us.

== r_parents | 1-4 | topic:parents | | 2
A dry >P: My mother is well. My mother will outlive the whale.
L dry >P: She sends me articles. About iron.
A soft >L: She means it kindly.
L flat >A .7: I know how she means it.
! feel L frustration+.06

== r_chess | 1-5 | topic:chess | | 2
L amused >P: Don't touch it, he's concentrating. #nod
A dry >P: She's got me in four. I've known since the spring. I'm just enjoying not having lost yet.
L soft >A 1: Is that what you're doing?
! set chess=1
! feel A vulnerability+.08 L sadness+.06

== r_flat | 0-3 | topic:flat | | 2
A bright >P: We did the green ourselves. By which I mean I did the edges and Lauren did the wall.
L amused >P: By which he means he did a lot of standing back.

== r_clock | 1-5 | topic:clock | | 2
L soft >P: It stopped the week we moved in. I thought, that's lucky. That's a good time to stop.
A dry >P: Three o'clock. Nothing good has ever happened at three o'clock.

== r_sleep | 1-5 | topic:sleep | | 2
A dry >P: I'm sleeping beautifully.
L flat >P: He's sleeping on the sofa.
A cold >L .8: Because of my back.
L cold >A: Because of your back.
! set apart=1
! feel A embarrassment+.14 anger+.06 L embarrassment+.05 resentment+.05

== r_suitcase | 1-4 | topic:suitcase | lisbon<2 | 3
L nervous >P: It's for charity.
A flat >P: It has been for charity since the clocks went back.
L nervous >A: I'll take it Monday.
A flat >L .9: Leave it where it is. I've got used to walking round it.
! feel L anxiety+.14 A anxiety+.06 insecurity+.06

== r_suitcase_late | 4-6 | topic:suitcase | lisbon=2 | 3
L soft >P: I packed it the night I got the letter. Then I couldn't work out where to put it, so I put it where he'd see.
A hurt >L 1: I did see.
! feel A sadness+.1 L vulnerability+.1

== r_marriage_early | 0-2 | topic:marriage | | 2
A bright >P: Us? We're a well-oiled machine.
L dry >P: He's the machine.
A nervous >P: Why? Do we look like we need oiling?
! feel A anxiety+.10 L vulnerability+.05

== r_marriage_mid | 3-4 | topic:marriage | | 3
L hurt >P: We're polite. You've no idea how polite we are. It's like living in a hotel with somebody you used to know.
A cold >L: I didn't realise the service was a problem.
L sharp >A: There. That. That's what I mean.
! feel L sadness+.12 anger+.06 A embarrassment+.12 anger+.08

== r_marriage_late | 5-6 | topic:marriage | | 3
A soft >P: I don't know. I don't think I've known for a while. I was hoping it didn't show.
L soft >A .8: It showed.
A tender >L: Yes. I'm getting that.
! feel A vulnerability+.15 L affection+.08

== r_kids | 0-4 | topic:room | room=0 | 5
A flat >P: No.
L nervous >P: No, we haven't. It's not something we
A flat >P ^: Let me top that up. #pour:player
L hurt >S 1.5: It's all right. They didn't know.
! set room=1
! feel A anxiety+.2 sadness+.15 L sadness+.25 vulnerability+.1

== r_kids_again | 1-4 | topic:room | room=1 | 5
A cold >P: You've asked once. I'd be grateful if you didn't ask again.
L hurt >A: They're allowed to ask. Somebody's allowed to say it out loud.
A flat >L 1.4: Not tonight.
L cold >A: It's never tonight.
! feel A sadness+.15 anger+.12 L sadness+.2 resentment+.1

== r_kids_gentle | 2-5 | topic:room act:comfort | room>0,room<2 | 7
L hurt >P 1: Thank you. People don't say anything. They go quiet, and then they talk about the parking.
A hurt >S 1.2: It was three years in October.
L soft >A 1.4: You know the date.
A hurt >L 1: Of course I know the date.
! feel A vulnerability+.3 sadness+.15 anger-.15 L vulnerability+.2 affection+.18 trust+.15
! guest A+.08 L+.12
! set room_soft=1

== r_room_late | 5-6 | topic:room | room=2 | 3
L tender >P: We never let anybody in there. It isn't a secret. It's just a very small room.
A soft >L 1: We could open the window. In there. Just that.
L tender >A 1.2: We could do that.
! feel A affection+.1 L affection+.12

== x_job_player | 1-6 | reveal:job | job<2 | 12
A flat >P 1.5: Who told you that?
L hurt >A 1: Nobody had to tell anybody, Adrian.
A cold >L: What does that mean?
L hurt >A: It means I rang your office. Five weeks ago. You'd left your phone here.
A hurt >L 2: Five weeks.
L pleading >A: I kept waiting for you to say it. Every night. And now {name} has.
! set job=2 job_by=player
! feel A embarrassment+.3 anger+.2 insecurity+.2 L sadness+.2 vulnerability+.15
! guest A-.15

== x_lisbon_player | 1-6 | reveal:lisbon | lisbon<2 | 12
L nervous >P: {name}. Don't.
A flat >L 1.2: Don't what?
L hurt >A 1: I got the fellowship. I applied again, and I got it.
A flat >L 1.6: Everybody in this room knew that before me.
L hurt >A: I fly in nineteen days. I was going to tell you tonight. I had a sentence ready.
A hurt >L 1.6: What was the sentence?
L hurt >A 1: It started with "I love you, but".
! set lisbon=2 lisbon_by=player
! feel A sadness+.3 embarrassment+.15 insecurity+.2 L anxiety+.15 sadness+.2 vulnerability+.2
! guest L-.08

== x_tell_her | 2-5 | act:mediate to:A | job=1 | 8
A nervous >P: Tell her what?
L soft >A 1: Go on.
A flat >L 1.8: It's nothing. It's
A hurt >L 1.5: I lost my job.
L tender >A 1.6: Okay.
A hurt >L: Seven weeks ago. I've been going to the library. In a tie.
L tender >A 1: I know you have.
! set job=2 job_by=adrian
! feel A vulnerability+.35 embarrassment+.2 L affection+.2 trust+.2 sadness+.1
! guest A+.1 L+.12

== x_tell_him | 2-5 | act:mediate to:L | lisbon<2 | 7
L nervous >P: You make it sound easy.
A flat >L .8: Make what sound easy?
L hurt >A 1.5: I'm going to Lisbon.
A flat >L 1.2: For a job? For a weekend?
L hurt >A: For eleven months. I said yes. I said yes in the spring and I've been carrying it about like a stone.
! set lisbon=2 lisbon_by=lauren
! feel A sadness+.3 insecurity+.2 L vulnerability+.3 sadness+.15 anxiety-.1
! guest L+.08

== i_insult_A | 0-6 | act:insult to:A | | 3
A cold >P: Well. That's one way to sing for your supper.
L sharp >P: Hey. No. I get to say that. You don't.
A dry >L .8: Thank you. I think.
! feel A anger+.12 L affection+.05
! guest A-.12 L-.08

== i_insult_L | 0-6 | act:insult to:L | | 3
L flat >P 1: Wow.
A cold >P: You're going to want to take that back.
L cold >A: I don't need you to do that.
A sharp >P: I know she doesn't. Take it back anyway.
! feel L anger+.15 sadness+.08 A anger+.15 affection+.06
! guest A-.14 L-.16

== i_insult2 | 0-6 | act:insult | insulted>2 | 6
A cold >P: I think you've had enough of my wine.
L cold >P: I think so too. I didn't invite you here to be spoken to like this. In my own house.
A flat >P 1: I'll get the door. #show_out
! set thrown=1 can_go=1
! end thrown_out

== i_insult | 0-6 | act:insult | | 2
L sharp >P: Sorry, what?
A dry >P: I believe {name} is warming up.
L cold >P .7: Don't. We've got plenty of that without help.
! feel A anger+.08 L anger+.08
! guest A-.08 L-.08

== i_crit_A | 0-3 | act:criticise to:A | | 2
A dry >P: Is it my turn? I hadn't realised we were taking turns.
L soft >A: They might have a point.
A cold >L .7: I'm sure they have several.
! feel A embarrassment+.10 anger+.08 L satisfaction+.03
! later A 3 what the guest said about him

== i_crit_A2 | 3-6 | act:criticise to:A | | 3
A sharp >P: Do you think I don't know that? Do you think there's an hour of the day I don't know that?
L soft >A 1: Adrian.
A flat >P 1: Sorry. You're right. It's just rather awful to hear it in someone else's voice.
! feel A vulnerability+.15 embarrassment+.1

== i_crit_L | 0-3 | act:criticise to:L | | 2
L cold >P: That's interesting. You've been here, what, an hour?
A nervous >P: She takes notes very well. I can't think why you'd
L sharp >A ^: Don't translate me.
! feel L anger+.10 frustration+.08
! later L 3 being told what to do by a guest

== i_crit_L2 | 3-6 | act:criticise to:L | | 3
L hurt >P: Yes. All right. I should have said it months ago. I know what I did, I did it on purpose, I just called it waiting.
A soft >L 1: So did I.
! feel L vulnerability+.15 embarrassment+.1 A affection+.08

== i_flirt_L | 0-3 | act:flirt to:L | | 3
L amused >P: How many of those have you had?
A dry >P: Go on. I'll time you.
L dry >A .6: It's nice to be looked at. You could write that down.
! feel A insecurity+.16 anger+.08 L embarrassment+.05 comfort+.03
! later A 3 the guest flirting with Lauren

== i_flirt_A | 0-3 | act:flirt to:A | | 3
A amused >P: I'm flattered. I'm also extremely tired.
L dry >P: Take him. He comes with a whale.
! feel A embarrassment+.06 comfort+.06 L insecurity+.05

== i_flirt_late | 3-6 | act:flirt | | 4
L cold >P: Not tonight. Read the room.
A cold >P: There's a room to read, you see. It's quite a long one.
! feel A anger+.14 L anger+.12
! guest A-.12 L-.12

== i_comfort_A | 1-6 | act:comfort to:A | | 2
A nervous >P: That's kind. Please don't be too kind, I've no idea where to put it.
L soft >P: That's true. He hasn't.
A soft >P 1.2: Thank you, though.
! feel A vulnerability+.14
! guest A+.08

== i_comfort_L | 1-6 | act:comfort to:L | | 2
L soft >P 1: Don't. I'll cry, and then he'll go and get me a glass of water.
A soft >L: I would, yes.
L tender >S .7: He always lets the tap run cold first.
! feel L vulnerability+.14 affection+.06 A affection+.05
! guest L+.08

== i_comfort | 1-6 | act:comfort | | 1
L soft >P: You're nice. I'd forgotten how nice you are, it's quite hard to be around.
A dry >P: She means stay.
! guest A+.05 L+.06

== i_mediate | 2-6 | act:mediate | | 2
A flat >L: After you.
L flat >A: No, no. After you.
A cold >P .8: You see, we're very well mannered.
L tired >P 1: Keep doing that, though. Asking. It's more than we do.
! feel A anger-.08 L anger-.08 trust+.04
! guest L+.05

== i_mediate2 | 3-6 | act:mediate | | 2
L tired >A: All right. I'll go first. I'm lonely. In here. With you in the next chair.
A hurt >L 1.6: I know. I hear you being quiet.
L hurt >A: Then why don't you say anything?
A hurt >L 1.2: Because it would have to be the right thing.
! feel A vulnerability+.2 L vulnerability+.2 anger-.1 affection+.08

== i_provoke | 0-3 | act:provoke | | 2
A amused >P: Oh, you've come to stir. Good. I was worried it would be sincere.
L dry >P: Careful. He likes it.
! feel A frustration+.06 L anxiety+.06

== i_provoke2 | 3-6 | act:provoke | | 3
L sharp >P: Are you enjoying this?
A cold >P: It's a fair question. Are you?
L tired >P .9: Because it isn't a show. I know it looks like one.
! feel A anger+.1 L anger+.1
! guest A-.08 L-.08

== ok_L | 0-2 | topic:ok to:L | | 2
L bright >P: Me? Yes! God, yes. I'm just tired. It's a good tired.
A amused >P: She's been a good tired since about March.
L flat >A: Has it been since March.
! feel L anxiety+.05

== ok_A | 0-2 | topic:ok to:A | | 2
A bright >P: Never better. Ask anyone. Don't ask Lauren.
L dry >P: Ask Lauren.
! feel A anxiety+.05

== ok_both | 0-3 | topic:ok | | 1
A bright >P: Us? We're marvellous. We're in the brochure.
L dry >P: He wrote the brochure.

== ok_L_mid | 3-4 | topic:ok to:L | | 2
L soft >P: No. Not very. Thanks for asking it like that, though.
A nervous >L: Since when?
L flat >A 1: Have a guess.
! feel L vulnerability+.1 A anxiety+.1
! guest L+.06

== ok_A_mid | 3-4 | topic:ok to:A | | 2
A dry >P: I'm fine. I'm told I say that a lot.
L soft >A: You do say it a lot.
A soft >P 1: Then I'd better stop saying it.
! feel A vulnerability+.1
! guest A+.06

== ok_late | 5-6 | topic:ok | | 2
L soft >P: Not yet. Not tonight. But I think I'm less not all right than I was at seven o'clock.
A soft >P: That's a very good sentence. I'd like to borrow it.
! feel L comfort+.08 A comfort+.05

== r_window | 3-5 | topic:room topic:weather | room=1 | 4
A flat >P: It sticks. That window.
L flat >A: It doesn't stick. Nobody's tried it.
! feel L vulnerability+.1 A anxiety+.1

== r_window_late | 5-6 | topic:room topic:weather | room=2 | 4
L soft >P: It's painted shut.
A soft >L .8: It isn't. I did the window last. I ran out of yellow before I got to the window.
L tender >A 1.4: You never said.
! feel L vulnerability+.08 affection+.08 A vulnerability+.08 affection+.06

== i_press | 0-2 | act:press | | 2
L bright >P: Nothing! Nothing's going on. Why?
A bright >P: It's the rain. Everyone looks guilty in the rain.
L flat >S 1: I hate that. When we do that together.
! feel L anxiety+.08 vulnerability+.08 A anxiety+.08

== i_press2 | 2-4 | act:press | | 2
A flat >P: You're asking like someone who's going to remember the answer.
L soft >P: Ask him again. Ask him the same thing again.
A cold >L .8: Don't do that.
! feel A anxiety+.14 anger+.05 L frustration+.05

== i_press3 | 4-6 | act:press | | 2
L tired >P: What's wrong is that we've each been waiting for the other one to go first.
A flat >P .8: For about three years.
! feel A vulnerability+.1 L vulnerability+.08

== i_sideA | 1-6 | act:sideA | | 2
L cold >P: Of course he is. He's always right, it's his best quality.
A nervous >P: I'd stop there, if I were you. I'm enjoying it, but I'd stop.
! feel L resentment+.10 A comfort+.05
! guest L-.08 A+.06
! later L 3 the guest taking Adrian's side

== i_sideA2 | 2-6 | act:sideA | | 1
L hurt >P: You've known me nine years as well, you know.
A soft >P: She's right. Don't make me the reasonable one. I'm really not.
! feel L sadness+.1 A vulnerability+.08

== i_sideL | 1-6 | act:sideL | | 2
A cold >P: There we are. Two against one, and I'm paying for the wine.
L sharp >A: Nobody's against you.
L flat >P .6: And don't agree with me like that. I'm not a cause.
! feel A insecurity+.14 anger+.08 L frustration+.03 comfort+.04
! guest A-.08 L+.04

== i_sideL2 | 2-6 | act:sideL | | 1
L soft >P: Thank you.
A flat >P 1: No, go on. She doesn't hear it from me. She ought to hear it from somebody.
L hurt >A .9: That's nearly the saddest thing you've said all night.
! feel A sadness+.1 vulnerability+.08 L vulnerability+.1

== i_compliment | 0-3 | act:compliment | | 1
A bright >P: Finally, a person of taste.
L warm >P: You can stay. You can have the good chair.
! guest A+.05 L+.05

== i_compliment_late | 4-6 | act:compliment | | 1
L soft >P: That's a strange thing to hear just now. Nice. Strange.
! guest L+.04

== i_sorry | 0-6 | act:apologise | | 2
L soft >P: It's all right. It's not you. It was here when you got here.
A dry >P: We'd have been doing this to the furniture.
! feel A anger-.06 L anger-.06
! guest A+.05 L+.05

== i_change | 1-3 | act:change | | 1
A bright >P: Yes. Good. Let's do that. Let's have a completely different conversation.
L dry >P: He's got a list of them.
! feel A comfort+.05 L frustration+.06

== i_change_late | 3-6 | act:change | | 2
L flat >P: No. Sorry. I know that's what one does. But no.
A tired >P .8: It was a good try. I'd have gone with it.
! feel L frustration+.05

== i_joke | 0-6 | act:joke | | 1
L amused >P: God. That's terrible. I've missed that. #laugh
A amused >P: Fourteen months, and that's what you've been working on.
! feel A comfort+.06 L comfort+.06 anxiety-.05
! guest A+.04 L+.04

== i_agree | 1-6 | act:agree | | 1
A dry >P: You see? Reason. In my own home.
L dry >A: They were agreeing with me.

== i_disagree | 1-6 | act:disagree | | 1
L amused >P: Good. Somebody say no to someone.
A dry >P: On what grounds? I'm genuinely asking. I collect them.

== i_leave_early | 0-2 | act:leave | | 4
A bright >P: You've just got here! You haven't even seen dinner fail.
L nervous >P: Stay. Please. Another half an hour. I'd really like you to be here.
A flat >L .8: She'd really like you to be here.
! set can_go=1
! feel L anxiety+.12

== i_leave_mid | 3-4 | act:leave | | 4
L pleading >P: Don't go yet. I know it's horrible. If you go, we'll just tidy up.
A flat >P: Let them go, Lauren. It's not their
L hurt >A ^: We'll tidy up, and we'll go to bed, and it'll be Saturday.
! set can_go=1
! feel L vulnerability+.12 anxiety+.1

== i_leave_late | 5-6 | act:leave | | 5
A soft >P: Yes. Of course. Thank you. I don't know what one says. Thank you for coming. #go:hall
L tender >P: Come here. Ring me tomorrow. Even if it's just to say it was awful. #go:hall
! set can_go=1

== i_shy | 0-6 | short | | 1
L amused >P: You've gone quiet on us.
A dry >P: They're choosing their words. I respect it. #nod

== i_ask_A | 0-6 | act:ask to:A | | 1
A dry >P: That's a very direct question for a Friday.
L dry >P: He's buying time. Watch, he'll drink now.
A amused >L .5: I resent how well you know me. #sip

== i_ask_L | 0-6 | act:ask to:L | | 1
L soft >P: Honestly? I don't know. Ask me when I've finished this. #sip
A soft >L: She usually knows.
L dry >A: I usually wait.

== i_ask_late | 3-6 | act:ask | | 1
L tired >P: I don't know. I used to have an answer for that, it was quite a good one.

== i_state1 | 0-2 | act:state | | 0
L warm >P: I've missed that. You just say things.
A amused >P: We've been practising not doing that.

== i_state2 | 0-3 | act:state | | 0
A dry >P: Is that so.
L amused >P: That's his interested voice. It's hard to tell.

== i_state3 | 2-6 | act:state | | 0
L soft >P: Yeah. Yeah, I suppose so.
A flat >P .7: You're very calm. How do you do that?

== i_state4 | 3-6 | act:state | | 0
A tired >P: Say that again, slowly, for the people who live here.
L soft >P: I heard it.

== i_state5 | 1-6 | act:state | | 0
L flat >P: Do you think so?
A dry >L: They wouldn't have said it otherwise. Some people don't.
L cold >A .6: Some people don't.
! feel A anxiety+.05 L frustration+.05

== odd1 | 0-6 | weird | | 3
A nervous >P: Are you feeling all right?
L amused >P: Leave them alone. It's the most normal thing that's happened today.

== odd2 | 0-6 | weird | | 2
L nervous >P: What are you doing?
A dry >P: I believe that's performance.
! guest A-.02 L-.02

== shout | 0-6 | shout | | 4
A nervous >P: The neighbours have a baby.
L hurt >S 1: They do. They do have a baby.
! feel L sadness+.12 A anxiety+.1

== touch_guest | 0-6 | act:touch | | 4
L soft >P 1: Oh. Okay. Thank you. I didn't know I needed that.
A soft >P: You never used to be a hugger.
! feel L vulnerability+.12 comfort+.06 A comfort+.03
! guest A+.05 L+.08

== u_print | 0-6 | use:print | | 4
L soft >P: Low tide. Six in the morning. I'd been up all night and I didn't care.
A amused >P: She was knee deep. In February.
L flat >P .8: It's been trimmed. Look at the left.
! set crop=1
! feel L vulnerability+.08 sadness+.05

== u_camera | 0-6 | use:camera | | 4
L nervous >P: Oh, don't, it's filthy.
A soft >P: It works. I put a new battery in it. In August.
L soft >A 1: You never told me that.
A nervous >L: I thought you'd notice.
! feel L affection+.10 vulnerability+.08 A vulnerability+.08

== u_wedding | 0-6 | use:wedding | | 4
A warm >P: That's you we're laughing at. You'd dropped the rings.
L warm >P: Down a drain. An actual drain.
A soft >P .8: I had my arm in it up to the shoulder. In that suit.
! feel A affection+.08 L affection+.08

== u_parents | 0-6 | use:parents | | 4
A dry >P: My mother. She's looking at whoever's holding the camera.
L dry >P: I was holding the camera.

== u_whale | 0-6 | use:whale | | 4
A amused >P: Pick it up. Go on. Everyone wants to.
L dry >P: If it falls on your foot she'll send you an article about feet.

== u_clock | 0-6 | use:clock | | 4
L soft >P: You can wind it. Nothing happens.
A dry >P: There's a metaphor there and I'd be grateful if we all left it alone.

== u_chess | 0-6 | use:chess | | 4
A nervous >P: Don't move anything. It's a live game.
L flat >P: It really isn't.
! set chess=1
! feel L sadness+.05

== u_letter_seen | 0-3 | use:letter | lisbon<2 | 8
L nervous >P: Oh, that's just post. #go:island
A flat >L: What's just post?
L nervous >A .6: Nothing. The council. {name}, come and look at the view, you can see the river. #go:window
! set lisbon=1 guest_knows_lisbon=1
! feel L anxiety+.25 vulnerability+.1 A anxiety+.08

== u_letter_late | 3-5 | use:letter | lisbon<2 | 9
A flat >P: What does it say?
L hurt >A 1: Adrian.
A flat >P: You've gone a funny colour. What does it say?
L hurt >A 1.4: It says I start on the seventeenth.
A flat >L 1.4: Start what?
L hurt >A: Lisbon. Eleven months. I said yes.
! set lisbon=2 lisbon_by=player guest_knows_lisbon=1
! feel A sadness+.3 insecurity+.2 L vulnerability+.25 sadness+.15

== u_fruit | 0-4 | use:fruit | lisbon<2 | 4
L nervous >P: Have a lemon. Everybody should have a lemon.
A dry >P: She's been arranging those all day. I assumed it was art.
! feel L anxiety+.14

== u_hob | 0-6 | use:hob | | 4
A nervous >P: Don't look directly at it.
L amused >P: You could stir it. You'd be the first.
! set risotto=1

== u_fridge | 0-5 | use:fridge | lisbon<2 | 4
L nervous >P: That's just a date.
A flat >P: I asked about it. Apparently it's just a date.
L nervous >A .8: It's a deadline. For a job.
A flat >L: You said it was a dentist.
! set lisbon=1
! feel L anxiety+.2 A insecurity+.12 anxiety+.1

== u_suitcase | 0-5 | use:suitcase | lisbon<2 | 4
L nervous >P: Leave that, it's heavy.
A flat >P: Isn't it? For jumpers.
! set lisbon=1
! feel L anxiety+.18 A insecurity+.1

== u_coats | 0-4 | use:coats | job<2 | 4
A sharp >P: Are you after something?
L flat >A: They're looking at your coat, Adrian. What's in your coat?
A nervous >L .8: Lint. #go:hall
! set job=1 guest_knows_job=1
! feel A anxiety+.25 anger+.08 L sadness+.12

== u_bedroom | 0-6 | use:bedroom | | 4
L nervous >P: That's just our room. It's a mess.
A flat >P: It's not a mess. It's a chair with a blanket on it. You can say it, Lauren.
! set apart=1
! feel L embarrassment+.12 A embarrassment+.1

== u_mirror | 0-6 | use:mirror | | 3
A amused >P: You look fine. You look dry, almost.

== u_books | 0-6 | use:books | | 3
L nervous >P: They're in colour order because he won, and in no order because I live here.
A flat >P: That one's old. You can leave that one.
! set room_scent=1
! feel L sadness+.08 A anxiety+.08

== u_tv | 0-6 | use:tv | | 3
A dry >P: We don't really watch it. We sit in front of it at the same time.

== u_window | 0-6 | use:window | | 3
L soft >P: I do this. I pick a window and decide they're happy. #go:window
A dry >P: She picked ours once. From the street.
L soft >A 1: I did, yeah.
! feel L sadness+.08 vulnerability+.08

== u_bottle | 0-6 | use:bottle | | 4
A bright >P: That's the spirit. Help yourself. #nod
L dry >P: Look at the label. Then look at him.

== u_little_room | 0-3 | use:little_room | room<2 | 9
L sharp >P: Not that one!
A sharp >P: That's storage.
L nervous >P 1: Sorry. I didn't mean to shout. It's just that one we don't
A flat >P ^: It sticks. The door sticks. #go:hall
! set room=1
! feel L sadness+.25 anxiety+.15 A anxiety+.2 sadness+.12

== u_little_room2 | 1-6 | use:little_room | room>0,room<2 | 8
A cold >P: Please don't do that.
L hurt >A 1: Why not? Why shouldn't somebody?
A hurt >L: Because I can't be cheerful in front of it, Lauren.
! feel L sadness+.15 vulnerability+.12 A sadness+.2 vulnerability+.2

== u_little_room3 | 4-6 | use:little_room | room=2 | 8
L soft >P: Go on. It's only a room.
A soft >L 1.2: I'd forgotten how yellow it was.
L tender >A .8: It's very yellow.
! feel L vulnerability+.06 affection+.06 A vulnerability+.06 affection+.06

== u_record | 0-6 | use:record | | 3
A warm >P: Good choice. It's the only one there is, really.
L soft >P: It's the one from the party.
! feel A comfort+.06 L affection+.06

== u_record_off | 0-6 | use:record_off | | 3
A dry >P: Oh. All right. Silence it is.
L flat >P: No, leave it off. I want to hear what we sound like.

== tap | 1-5 | bathroom | | 5
A flat >L: You could make an effort.
L cold >A: I'm wearing the effort.
A nervous >L 1: What did you tell them? Before tonight. Did you tell them something?
L flat >A: What would there be to tell, Adrian?
! set job_scent=1
! feel A anxiety+.1 L frustration+.08

== tap_late | 3-6 | bathroom | | 6
L hurt >A: They can hear us.
A tired >L: They've been able to hear us all night. We haven't said anything.
L soft >A 1.4: I don't know how to stop.
A soft >L 1: No. Nor do I.
! feel A vulnerability+.12 L vulnerability+.12

== sat | 0-3 | sit | | 2
A warm >P: That's it. Shoes off if you like. We're not monsters.
L dry >P: He'll straighten them for you.

== close | 0-6 | tooclose | | 2
L nervous >P: Hi. You're very close.
A dry >P: It's the wine. It brings people together.
! feel L comfort-.06

== wander | 0-6 | farther | | 2
A bright >P: You all right through there?
L dry >A: They're escaping. Let them escape. #go:player

== turned_back | 2-6 | backturned | | 2
L flat >A: We've lost our audience.
A dry >L .6: Then we can stop.
L tired >A 1: Can we?
! feel L sadness+.05

== sip_toast | 1-3 | do:sip | drink | 1
A amused >P: Well? Don't be polite.

== q1 | 1-3 | silence | | 1
A nervous >P: So.
L dry >A: So.
A dry >L 1: Lovely and quiet, isn't it. Restful.

== q2 | 2-5 | silence | | 1
L tired >P: You can say something. Or not. It's nice that someone's not, and it isn't on purpose.

== q3 | 3-6 | silence | | 1
A soft >L: Do you want some water?
L soft >A .8: No. Thanks.
A soft >L 1.2: I'll get you some water. #go:sink

== q4 | 0-6 | silence | | 1
L soft >S: Listen to that rain. #go:window

== tour | 1 | | | 4
A bright >P: You haven't seen it with the green. The green is new. Since you.
L dry >P: The green is two years old.
A warm >P: Then we've missed you for longer than I thought. That was my point. I was making it through paint.

== tell_us | 1 | | | 4
L warm >P: Tell us something good. Something that happened to you. I've been having the same conversation since Tuesday.
A amused >L: With whom?
L amused >A: With you.

== cello | 1-2 | | | 4
L amused >P: The man upstairs has taken up the cello.
A dry >P: He's taken it up the way you'd take up a carpet.
L amused >A: That's good. That's new. #laugh
A soft >L .5: I've been saving it.
! feel L affection+.05 comfort+.05 A comfort+.06

== shirt | 2 | | job=0 | 5
L flat >A: You ironed that shirt this morning.
A dry >L: I iron all my shirts in the morning.
L flat >A .6: For the office.
A nervous >P: She's taken a sudden interest in laundry.
! set job_scent=1
! feel A anxiety+.14 L sadness+.06

== whose_friend | 2-3 | | | 4
L amused >P: We argued about whose friend you were. For the table plan, at the wedding.
A dry >P: I won.
L dry >A: You didn't win. We put them in the middle.
A flat >P .7: Yes. That does seem to be where we put you.

== holiday | 2 | | | 5
A bright >P: We're thinking of going away in the spring. Somewhere with a wall to sit on.
L nervous >A: Are we?
A flat >L: I mentioned it.
L soft >A .8: I don't know what I'm doing in the spring.
! set spring=1
! feel A anxiety+.08 L anxiety+.12

== the_drive | 2 | | | 5
L bright >P: So we're in the car, and it's pouring, and suddenly there's this
A amused >P ^: It was drizzling.
L flat >A .8: It was pouring, and
A dry >P ^: She'll get to the sheep in a minute.
L cold >A 1: You tell it, then.
A nervous >L .8: No, no. It's your story.
! set sheep=1
! feel L frustration+.14 resentment+.06 A embarrassment+.08
! later L 5 being interrupted in the story about the drive

== sheep_back | 4-6 | | sheep | 5
L flat >P: There was a sheep in the road. That was the story.
L soft >A .8: It looked at us, and you turned the engine off, and we just sat there. You weren't clever about it. You held my hand.
A soft >L 1.2: I remember the sheep.
! feel L affection+.12 sadness+.08 A affection+.12 vulnerability+.12 anger-.08

== kind_thing | 3-4 | | | 4
L tired >P: The annoying thing is that he's kind. He brings me tea I didn't ask for, and then he can't look at me.
A flat >L: I'm standing here.
L flat >A .6: I know where you are. I always know where you are.
! feel A vulnerability+.10 embarrassment+.08 L sadness+.08

== scorer | 3 | | drink | 4
L flat >A: That's four.
A dry >L: I didn't realise there was a scorer.
L flat >A: There's always a scorer.
A bitter >P .6: She counts, you see. She doesn't say. She counts.
! feel A anger+.10 embarrassment+.10 L frustration+.08

== ring_david | 3 | | job<2,job_scent | 6
L flat >A: I might ring David. See how the twins are.
A nervous >L: At this hour?
L flat >A: He gave me his number. At your Christmas thing.
A cold >L 1: Don't ring David.
L hurt >A 1: Why not?
A nervous >P: Is anybody else warm? I'm warm. #go:window
! set job=1
! feel A anxiety+.2 insecurity+.1 L sadness+.12 resentment+.08

== the_man | 3-5 | | crop | 4
L soft >P: The man in the picture. He'd been out there all night as well. He asked if I was all right, and I said yes, and he said, me too. Then I took it.
A soft >L 1.2: You never told me he spoke.
L flat >A: You asked about the frame.
! feel A embarrassment+.12 vulnerability+.10 L sadness+.10

== how_i_was | 4 | | | 5
A sharp >L: When did you last ask me how I was? Not what time I'd be home. How I was.
L sharp >A: When did you last answer?
A cold >P 1: That's quite good. I'd write that down.
L angry >A: Stop performing!
! feel A anger+.12 insecurity+.08 L anger+.14 frustration+.08

== the_voice | 4 | | | 5
L angry >A: You're doing it now. You're doing the voice.
A cold >L: This is my voice.
L hurt >A 1: No. I've met your voice. It's lower than that, and it's a bit frightened, and I like it.
A flat >L 1.6: I don't know what to do with that.
! feel A vulnerability+.18 anger-.06 L affection+.08 sadness+.08

== dining_out | 4-5 | | | 3
A bitter >P: You'll dine out on this for years.
L sharp >A: They won't. They're not like that.
A flat >P 1: No. You're not. Sorry.

== not_partner | 5 | | lisbon=2 | 5
A hurt >L: I didn't even get it. The partnership. You gave up a year of your life for a thing I didn't get.
L soft >A 1: I know.
A hurt >L: You never once said it.
L cold >A: I was saving it.
L tired >S 1.4: God. I was. I was actually saving it.
! feel A sadness+.12 vulnerability+.12 L embarrassment+.14 vulnerability+.12

== the_wall | 5-6 | | spring,lisbon=2 | 6
L soft >A: You said spring. Somewhere with a wall to sit on.
A hurt >L 1: I was going to let you choose the wall.
L tender >A 1.2: There are walls in Lisbon.
A soft >L .9: Are there.
! feel A affection+.12 sadness+.10 L affection+.14 sadness+.08

== savings | 5-6 | | job=2 | 5
A flat >L: There's about four months. In the account. I worked it out on the back of somebody's crossword.
L soft >A .8: Is that with the wine or without the wine?
A dry >L: That's with a great deal less wine.
! feel L affection+.06 A embarrassment+.08 comfort+.05

== washing_up | 6 | | job=2,lisbon=2 | 6
A tired >P: What do people do? After. Practically, I mean. Do we wash up?
L tired >A: We could wash up.
A soft >L: I'll wash. #go:sink
L soft >P .6: He always washes. It's so he can look out of the window.
! feel A comfort+.10 L comfort+.08 affection+.06

== nothing_else | 6 | | job=2,lisbon<2 | 7
A tired >L: Is there anything else? While we're at it.
L nervous >A 1.6: No.
A soft >L: All right.
L hurt >S 1.2: No. That's all.
! feel L sadness+.15 anxiety+.12

== lovely_time | 6 | | lisbon=2,job<2 | 7
L soft >A: Is there anything you want to tell me? Before I go?
A flat >L 1.6: Like what?
L hurt >A: I don't know. Anything.
A nervous >L 1.4: Have a lovely time.
! feel L sadness+.18 A sadness+.12 anxiety+.12

== quiet_now | 6 | | | 4
L soft >P: Listen. That's the quietest it's been in here for months.
A dry >P: That's because the rain's let up.
L amused >A: Let me have it, Adrian.
A tender >L .7: Sorry. Yes. It's very quiet.
! feel L affection+.05 A affection+.05

== socks | 6 | | room=2 | 5
A tender >L: Socks? #record:play
L hurt >A 1.4: Not tonight.
A soft >L: No. Of course.
L tender >A 1: Tomorrow. If I can lead.
! feel A affection+.12 L affection+.12

== alone_lauren2 | 5-6 | | gone=adrian | 5
L soft >P: He'll be going round and round the square. He does it with his hands behind him, like a visiting king. #crossed
L tired >P 1.5: I used to watch for him from up here. I stopped. I don't know what day I stopped.

== alone_lauren3 | 5-6 | | gone=adrian | 4
L tired >S: I should turn that pan off. #go:stove
L soft >P 1: Rice for three. You couldn't make it up.

== alone_adrian2 | 5-6 | | gone=lauren | 5
A tired >P: She'll have forgotten her charger. She always forgets her charger. #go:window
A soft >P 1.5: I could take it round. Is that what one does? I could just, take round a charger.

== alone_adrian3 | 5-6 | | gone=lauren | 4
A dry >P: Well. The good news is there's a great deal of rice.
A hurt >P 1.4: Sorry. I'm still doing it. There's nobody even here, and I'm still doing it.

== aL_comfort | 5-6 | act:comfort | gone=adrian | 8
L soft >P: Don't, or I'll start, and I've got to be up in the morning to photograph a stool.
L tender >P 1: Thank you, though. I mean it. Stay a minute.
! feel L vulnerability+.1 comfort+.1

== aL_ask | 5-6 | act:ask | gone=adrian | 7
L tired >P: I don't know. An hour ago I'd have had an answer, and it would have been unkind.

== aL_press | 5-6 | act:press | gone=adrian | 7
L soft >P: He stopped talking, and I started waiting. It's not much of a story. It's just very long.

== aL_sideA | 5-6 | act:sideA | gone=adrian | 8
L soft >P 1: I know he is. That's what makes it so tiring.

== aL_sideL | 5-6 | act:sideL | gone=adrian | 8
L flat >P: I'm not, you know. I knew for five weeks. I let him tie that tie.

== aL_state | 5-6 | act:state | gone=adrian | 5
L soft >P: Yeah. Maybe. Listen, is that him? No. It's the lift.

== aL_state2 | 5-6 | act:state | gone=adrian | 4
L tired >P: You're good at this. Standing in other people's kitchens.

== aL_leave | 5-6 | act:leave | gone=adrian | 9
L tender >P: Go. Go on. I'm going to sit on that horrible chair and wait up. I'd like to be the one waiting up, for once. #go:hall
! set can_go=1

== aA_comfort | 5-6 | act:comfort | gone=lauren | 8
A hurt >P: You're being very kind, and I'm going to have to look at the floor while you do it.
A soft >P 1.2: Thank you.
! feel A vulnerability+.1 comfort+.1

== aA_ask | 5-6 | act:ask | gone=lauren | 7
A tired >P: I honestly don't know. That's a sentence I ought to have practised.

== aA_press | 5-6 | act:press | gone=lauren | 7
A flat >P: I thought if I got everything right, nobody would ask me anything. And then nobody did.

== aA_sideL | 5-6 | act:sideL | gone=lauren | 8
A soft >P 1: She generally is. I should have said so in the room.

== aA_sideA | 5-6 | act:sideA | gone=lauren | 8
A tired >P: That's good of you. It isn't true, but it's good of you.

== aA_state | 5-6 | act:state | gone=lauren | 5
A soft >P: Quite. Yes. Sorry, I was listening for the lift.

== aA_state2 | 5-6 | act:state | gone=lauren | 4
A dry >P: You should have been a priest. Or a barman.

== aA_leave | 5-6 | act:leave | gone=lauren | 9
A soft >P: Yes, go, please. You've done two people's worth of evening. Mind the step on the landing. #go:hall
! set can_go=1

== m_bathroom | 0-6 | topic:bathroom | | 6
A bright >P: Down the hall. Second on the left, by the coats.
L nervous >P: Not the closed one. The other one.

== m_drink | 0-2 | act:drink | | 7
A bright >P: You may. You may have a great deal. #pour:player,go:player
L dry >P: He's been waiting for somebody to ask since six.
! set drink=1

== m_drink_late | 3-6 | act:drink | | 7
A flat >P: Help yourself. There's half a bottle of it, and nobody here to impress. #pour:player
L tired >A: Pour me one too, would you.
! set drink=1

== m_love_early | 0-2 | topic:love | | 8
A bright >P: Good God. It's not even nine.
L dry >P .6: Notice he didn't say yes.
A dry >L: Notice you didn't either.
! feel A anxiety+.12 L sadness+.10

== m_love_mid | 3-4 | topic:love | | 9
L soft >P 1.4: Yes. That's the stupid part.
A flat >L 1.2: Is that a yes?
L hurt >A: It's a yes with a lot of furniture on top of it.
! feel A vulnerability+.18 affection+.10 L vulnerability+.15 affection+.10

== m_love_late | 5-6 | topic:love | | 9
A tender >P 1.2: Yes. I'd like it minuted.
L tender >A 1: I know. So do I. It was never that.
! feel A affection+.12 L affection+.12

== m_meta | 0-6 | topic:meta | | 9
A dry >P: What an extraordinary thing to say to a man in his own living room.
L amused >P: I've wondered about him for years.

== m_meta2 | 0-6 | topic:meta | | 6
L nervous >P: Are you all right? You've gone a bit philosophical.
A dry >P: It's the Marbeuf.

== m_good | 0-3 | topic:mygood | | 7
L bright >P: No! Really? Oh, that's lovely. Look at my face. That's real, that is.
A warm >P: That's marvellous. Properly. We needed one of us to have some.
! guest A+.05 L+.07
! feel L comfort+.06 sadness+.04

== m_good_late | 4-6 | topic:mygood | | 7
L soft >P: I'm so glad. I mean that. I'm sorry it had to be tonight you told us.
A tired >P: Keep hold of it. Whatever you're doing, do that.

== m_bad | 0-3 | topic:mybad | | 8
L soft >P 1: Oh, love. I'm so sorry. Why didn't you ring us?
A soft >P: Sit down. I mean it, sit. Never mind the wine. When was this?
L hurt >S .8: Fourteen months. We should have rung you.
! guest A+.08 L+.10
! feel A vulnerability+.10 anger-.08 L affection+.05 sadness+.10

== m_bad2 | 0-6 | topic:mybad | | 6
A soft >P 1: And you've stood here listening to us. I'm ashamed, actually.
L soft >P: How are you, really? No. Go on. We've got all night, apparently.
! guest A+.06 L+.08
! feel A vulnerability+.12 anger-.10 L anger-.08

== m_distress | 0-6 | act:distress | | 40
L soft >P .8: Hey. Hey, look at me. We're not doing this any more, we're just here. Both of us.
A soft >P: Sit down with us. Are you safe, tonight? You can say it plainly.
L tender >P: You're not going home on your own. We'll ring somebody together, right now, and we'll stay on the line with you.
A soft >P 1: Nothing in this flat matters more than that. Nothing.
! feel A anger-.3 affection+.1 L anger-.3 affection+.1
! guest A+.2 L+.2

== m_distress2 | 0-6 | act:distress | | 30
A soft >P: I've been frightened too. Not like that, perhaps. But I didn't tell anyone, and that was the worst of it. Tell someone who can help. Tonight.
L tender >P: Please. We'll sit with you while you do it.

== m_kiss | 0-6 | act:advance | | 20
L cold >P: No. Absolutely not. #step_back
A cold >P 1: Right. I think that's the wine finished.
L cold >P: I'm going to pretend that was a misunderstanding. Once.
! feel A anger+.2 L anger+.25 comfort-.2
! guest A-.25 L-.3
! set insulted=2

== m_kiss2 | 0-6 | act:advance | insulted>1 | 34
A cold >P: Out. Now, please. #show_out
L cold >P: Go home.
! set thrown=1 can_go=1
! end thrown_out

== m_violence | 0-6 | act:violence | | 30
L angry >P: What are you doing? Stop it. Stop! #step_back
A cold >P: Don't move. Don't. Put your hands down.
A cold >P 1: You're going to walk out of that door, and we're not going to talk about it. #show_out
! set thrown=1 can_go=1
! feel A anger+.3 anxiety+.3 L anger+.3 anxiety+.3
! guest A-.5 L-.5
! end thrown_out

== r_job_late | 4-6 | topic:job | job=2 | 5
A flat >P: You can say it. Everybody's said it now. It gets smaller.
L soft >A .8: Does it?
A hurt >L 1: No.
! feel A vulnerability+.12 L affection+.06

== r_job_ask | 1-3 | topic:job | job<2,job_scent | 5
A nervous >P: That's an odd thing to ask a man on a Friday.
L flat >A .8: Is it?
! feel A anxiety+.2 L sadness+.08

== r_lisbon_late | 4-6 | topic:lisbon | lisbon=2 | 5
L soft >P: It's a studio over a garage. It's got one window, and the window's got the river in it.
A flat >L 1: I've seen it.
L nervous >A: What do you mean, you've seen it?
A hurt >L .8: It was open on your phone. In October. I told myself it was an advert.
! feel A vulnerability+.18 L embarrassment+.12 vulnerability+.12

== r_lisbon_late2 | 5-6 | topic:lisbon | lisbon=2 | 3
L soft >P: Eleven months isn't for ever. People keep saying that to me. I keep saying it to me.
A soft >L .8: It's forty-seven weekends.
L hurt >A 1: You worked it out.

== r_lisbon_old | 1-3 | topic:lisbon | lisbon_old,lisbon<2 | 4
L nervous >P: That was two years ago. It's just a nice word now.
A flat >P .7: She still gets their newsletter.

== r_room_late2 | 5-6 | topic:room | room=2 | 2
A soft >P: I still know the name of the yellow. Isn't that ridiculous. I could go and buy it tomorrow.
L tender >A 1.2: What was it called?
A hurt >L 1.4: Morning.
! feel A sadness+.12 vulnerability+.1 L affection+.14 sadness+.1

== r_boots | 0-3 | topic:clothes | | 5
L amused >P: Thank you. They're completely impractical.
A dry >P: She puts them on to take the bins out. #nod
L dry >A .6: I like to feel I could go somewhere.

== r_boots_late | 4-6 | topic:clothes | | 5
L tired >P: I got dressed to leave, I think. I didn't know it when I did it.
A soft >L 1: I knew.
! feel A sadness+.1 L vulnerability+.1

== i_comfort_A2 | 2-6 | act:comfort to:A | | 1
A dry >P: Careful. I've got through this whole evening on nobody saying that.
L soft >A .8: He goes pink. Look.
! feel A vulnerability+.12
! guest A+.05

== i_comfort_L2 | 2-6 | act:comfort to:L | | 1
L soft >P: I'm all right. I'm not all right. It's a sort of rota.
A soft >L 1: Whose turn is it?
L tired >A: Yours, I think.
! feel L vulnerability+.12 A vulnerability+.08 affection+.05

== i_comfort2 | 1-6 | act:comfort | | 0
A soft >P: You say that as though you believe it. It's rather nice.
L soft >P: Let them believe it.

== i_comfort3 | 3-6 | act:comfort | | 0
L tender >P: I'd forgotten someone could just say that. Without wanting it marked.

== i_mediate0 | 0-2 | act:mediate | | 2
A amused >P: We're not fighting. This is us being charming.
L dry >P: You should see us when we're not trying.

== i_mediate3 | 3-6 | act:mediate | | 1
A tired >P: Do you do weddings as well?
L soft >A .7: They did ours.
A soft >L 1: So they did.
! feel A anger-.08 affection+.05 L anger-.08 affection+.06

== i_mediate4 | 3-6 | act:mediate to:A | | 1
A flat >P: I'm listening. I've been listening all night. It's just that I also have a face.
L tired >A: It's a very loud face.
! feel A frustration+.05 L comfort+.03

== i_press4 | 3-6 | act:press | | 1
A soft >P 1: Ask me on the way out. I might be braver near a door.

== i_press5 | 2-6 | act:press to:L | | 1
L nervous >P: If I say it, it'll be said. That's all. That's the only thing in the way.
A flat >L 1: If you say what?
L soft >A: Nothing. Drink your wine.
! feel L anxiety+.12 A anxiety+.10

== i_ask_A2 | 2-6 | act:ask to:A | | 0
A soft >P: I'd like to say something amusing here. Give me a moment. No. It's gone.

== i_ask_L2 | 2-6 | act:ask to:L | | 0
L amused >P: You're the first person to ask me a question today that wasn't about where something is.
A nervous >P: I asked her where the corkscrew was.

== i_ask3 | 1-6 | act:ask | | 0
A dry >P: I'd refer you to my wife.
L dry >P: I'd refer you to the whale.

== i_sideA3 | 4-6 | act:sideA | | 2
A tired >P: Don't. I've had seven weeks of being on my own side. It's not a good side.
! feel A vulnerability+.1

== i_sideL3 | 4-6 | act:sideL | | 2
L tired >P: I'm not winning anything. I'd like you to know that. It's horrible over here.
! feel L vulnerability+.1 sadness+.05

== i_compliment2 | 0-3 | act:compliment | | 0
L warm >P: You always say the nice thing first. It's a good habit. We used to have it.
A amused >P: We've still got it. We keep it for guests.

== i_compliment_L | 0-4 | act:compliment to:L | | 2
L warm >P: That's kind. I've been in these since nine this morning, I feel like a sofa.
A soft >L: You look lovely. I should have said.
L dry >A .8: You should've said at nine.
! feel L comfort+.06 A embarrassment+.05

== i_compliment_A | 0-4 | act:compliment to:A | | 2
A bright >P: Say it again and face my wife.
L amused >P: Don't. He'll be unbearable till Sunday.
! feel A comfort+.08 satisfaction+.03

== i_thanks_late | 4-6 | act:thanks | | 2
L soft >P: What on earth for?

== i_agree2 | 3-6 | act:agree | | 0
L soft >P: Yeah. I thought you'd say that.

== i_disagree2 | 3-6 | act:disagree | | 0
A flat >P: No. Perhaps not. I've been wrong about bigger things this week.

== i_joke2 | 3-6 | act:joke | | 2
A amused >P: That's my trick. You can't use my trick.
L soft >A .6: You could lend it out. You've got spares.
! feel A comfort+.05 L comfort+.05

== i_sorry2 | 3-6 | act:apologise | | 1
A soft >P: You're the only one who's said that tonight. Did you notice? I noticed.
L soft >A 1: I noticed.
! feel A vulnerability+.08 L vulnerability+.08

== i_provoke3 | 1-6 | act:provoke | | 1
L cold >P: Is that a question, or are you just seeing what happens?
A dry >P: I've been married to that sentence for six years.
! guest L-.05

== i_state6 | 0-3 | act:state | | 0
A amused >P: Put that on a cushion.
L amused >A: He would, too.

== i_state7 | 2-6 | act:state | | 0
L soft >P: Can I ask you something? Did we always talk like this? You'd remember.
A nervous >L: Like what?
L flat >A: Over people's heads.

== i_state8 | 3-6 | act:state | | 0
A soft >P: I'm glad you're here. I want that noted, whatever else gets said.
! guest A+.03

== bye_hollow | 0-6 | goodbye | job<2,lisbon<2 | 4
A bright >P: Safe home. Text us so we know you're alive. #show_out
L soft >P: It was so good to see you. I mean it. I wish I'd
A warm >P ^: Mind the third stair.
L flat >P 1: Yeah. Mind the stair.

== bye_half | 0-6 | goodbye | | 3
L tired >P: I'm sorry about tonight. #show_out
A tired >P: Come again when it's worse. No. Better. When it's better.
L soft >P .8: Thank you for not looking away.

== bye_both | 0-6 | goodbye | job=2,lisbon=2 | 6
A soft >P: I'd ask you to say it wasn't that bad, but you've got an honest face. #show_out
L tender >P: Thank you for staying. I don't think we'd have said it to each other.
A soft >P 1: We wouldn't.
L tender >P: Go on. Get home. It's stopped raining, nearly.

== bye_yellow | 0-6 | goodbye | room=2,lisbon=2,job=2 | 8
L tender >P: Leave the hall light, would you. We're going to sit up for a bit. #show_out
A soft >P .8: With the door open. That one.
L tender >P: Goodnight, {name}. Thank you.

== bye_thrown | 0-6 | goodbye | thrown | 20
A cold >P: Goodnight. #show_out

== bye_alone_L | 0-6 | goodbye | gone=adrian | 12
L tired >P: If you see him on the stairs, tell him it's cold. Tell him I said it's cold. #show_out

== bye_alone_A | 0-6 | goodbye | gone=lauren | 12
A tired >P: Thanks for coming. That's a ridiculous thing to say. Thanks for coming. #show_out

== close_hollow | 6 | closing | job<2,lisbon<2 | 3
A bright >P: Well. Look at the time. I won't have it said we kept you up.
L flat >P: He's doing the thing with his hands. That means it's late. #go:hall
A amused >L .4: What thing with my hands? #show_out
! set can_go=1

== close_half | 6 | closing | | 1
A tired >P: I think we've had the best of tonight. Such as it was.
L tired >P: I'll walk you to the door. I'd like to do one normal thing. #show_out
! set can_go=1

== close_both | 6 | closing | job=2,lisbon=2 | 5
L tender >P: You look done in. Go home. We'll still be like this tomorrow.
A soft >P .8: She means that kindly. So do I. I'll get the door. #show_out
! set can_go=1

== close_L | 5-6 | closing | gone=adrian | 9
L tired >P: You don't have to sit up with me. Really. I'm going to stay here until I'm bored of it.
L soft >P 1.2: Go on. I'll get the door. #show_out
! set can_go=1

== close_A | 5-6 | closing | gone=lauren | 9
A tired >P: You're very kind to stay. I think I'd like to be bad company on my own for a while.
A soft >P 1.2: I'll see you out. That much I can do. #show_out
! set can_go=1

== out_wait | 0-6 | lingering | thrown | 9
A cold >P: The door's open.
L tired >P: Please.
`;

/** For when nothing else fits: said once each before any is said again. */
export const SMALL = [
  '0-2 adrian dry Mm.', '0-2 lauren soft Yeah.', '0-2 adrian nervous Right. Well.', '0-2 lauren amused Is that what you think?', '0-2 adrian amused You always did say things like that.', '0-2 lauren warm I’d forgotten your voice does that.', '0-2 adrian warm Hold that thought. I want to come back to it.', '0-2 lauren dry He’s going to use that at work.', '0-2 adrian flat I’ll have to think about that one.', '0-2 lauren bright Go on.', '0-2 adrian dry That’s one for the visitors’ book.', '0-2 lauren soft I like that.', '0-2 adrian amused I’d have put it less kindly.', '0-2 lauren amused You’re making him think. Look at it.',
  '3-4 lauren flat That’s fair.', '3-4 lauren dry He heard you. That’s his face for hearing.', '3-4 adrian flat Possibly.', '3-4 lauren tired I don’t know. Maybe.', '3-4 adrian cold Is that how it looks from there?', '3-4 lauren soft Say more. I’m listening.', '3-4 adrian tired You’ve a very steady way of putting things.', '3-4 lauren flat I heard that. I don’t know what to do with it, but I heard it.', '3-4 adrian nervous Yes. Well. That’s a thought.', '3-4 lauren hurt You make it sound simple.', '3-4 adrian dry I’d like that in writing.', '3-4 lauren tired Mm. Ask me tomorrow.', '3-4 adrian soft I hadn’t thought of it like that.', '3-4 lauren cold Not now. Sorry. Just, not now.',
  '5-6 adrian soft Yes.', '5-6 lauren soft I know.', '5-6 adrian tired I’ve run out of answers. I had quite a few when you got here.', '5-6 lauren tired I keep thinking somebody’s going to come in and tell us what happens next.', '5-6 adrian soft Thank you for saying it.', '5-6 lauren tender You’re still here. I keep noticing that.', '5-6 adrian flat I don’t disagree.', '5-6 lauren soft Maybe. I’d like that to be true.', '5-6 adrian tired You’ll have to forgive me. I’m a sentence behind.', '5-6 lauren tired Give me a minute.', '5-6 adrian soft That’s about the size of it.', '5-6 lauren soft Yeah. Something like that.',
].map(x => { const [, a, b, who, tone, say] = x.match(/^(\d)-(\d) (\w+) (\w+) (.*)$/); return { from: +a, to_: +b, who, tone, say, to: 'player' }; });

const W = { A: 'adrian', L: 'lauren', P: 'player', S: 'self' };
function nums(s) { const o = {}; let who = null; for (const t of s.split(/\s+/)) { if (t === 'A' || t === 'L') { who = W[t]; o[who] = {}; continue; } const m = t.match(/^([a-z]+)([+-][\d.]+)$/i); if (m) { if (/^[AL]$/.test(m[1])) o[W[m[1]]] = +m[2]; else if (who) o[who][m[1]] = +m[2]; } } return o; }
export function parse(src = SCRIPT) {
  const out = []; let s = null; src.split('\n').forEach((raw, n) => {
    const l = raw.trim(); if (!l) return;
    if (l.startsWith('==')) { const [id, ph, on, cond, w] = l.slice(2).split('|').map(x => x.trim()), [a, b] = ph.split('-').map(Number); s = { id, from: a, to: b ?? a, on: on ? on.split(/\s+/) : [], cond: cond ? cond.split(',') : [], w: +w || 0, lines: [], after: [], feel: {}, guest: {}, set: {}, later: [] }; out.push(s); return; }
    if (l.startsWith('!')) { const [k, ...r] = l.slice(1).trim().split(/\s+/), rest = r.join(' '); if (k === 'wait') s.waiting = true; else if (k === 'set') for (const kv of r) { const [a, b] = kv.split('='); s.set[a] = /^\d+$/.test(b) ? +b : b; } else if (k === 'feel') s.feel = nums(rest); else if (k === 'guest') s.guest = nums(rest); else if (k === 'later') s.later.push({ who: W[r[0]], in: +r[1], about: r.slice(2).join(' ') }); else if (k === 'end') s.end = r[0]; else throw new Error(`scene line ${n}: ${l}`); return; }
    const m = l.match(/^([AL])\s+([a-z]+)\s*(?:>([PALS]))?\s*(\^)?\s*(\d*\.?\d+)?\s*:\s*(.*?)\s*(?:#(\S+))?$/); if (!m) throw new Error(`scene line ${n}: ${l}`); const who = W[m[1]]; let to = W[m[3] || 'P']; if (to === who) to = 'self'; (s.waiting ? s.after : s.lines).push({ who, tone: m[2], to, cut: !!m[4], gap: m[5] ? +m[5] : undefined, say: m[6], do: m[7] });
  }); return out;
}
