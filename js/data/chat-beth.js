// snarkivore: Beth Tran, 31, Austin. Paralegal. Hates every film. Has a co-reviewer named Vince and no further comment.
export default String.raw`
@arc 1 0m
Who sent you. If it was Vince, tell him I've read his draft and he can't call a horse "luminous" ?bwho
@?bwho /vince/
Of course it was. He hands my address out like mints.
@?bwho
Fine. You're allowed to stay. What's the last film you walked out of ?walk
@?walk /none|never|havent|didnt|no/
You sit through them? That's how they know they can keep doing it.
@?walk >movie
Good. I respect an exit.
@arc 2 35m
Settle something. A grown man brings soup to your office because you coughed on the phone. What is that ?soupb
@?soupb /like|love|nice|sweet|crush|into|flirt/
No. It's a professional courtesy. It had his grandmother's noodles in it. We run a website together.
@?soupb
That's what I said. It's just soup. It was in a thermos with my name on it.
@arc 3 18h {d>=2}
He cried at The Polar Express trailer. Not the film. The trailer. In the lobby, holding my coat ?coat
@?coat
I don't know why he had my coat. I don't know when that started.
@arc 4 20h {d>=4}
I gave something three stars and he called me at work to ask if I'd been kidnapped ?three
@?three
It was a good film. It had a man building a boat and then you saw the boat. || I may have been in a mood. He'd brought lunch.
@arc 5 2d {d>=7}
He asked me to spend Thanksgiving at his mother's. "For the site." I said what does your mother have to do with the site ?mother
@?mother
He said "She's a reader." || Anyway I made a pie. It's hideous. I'm bringing it.
@arc 6 3d {d>=10}
His mother had my reviews printed out. In a binder. She'd underlined things || She asked me what I thought of her son and I said two and a half stars, and she said "That's high for you" ?binder
@?binder
I'm aware of what you're about to type. Don't.
@open
I need a word for a film that's trying to sell me a truck
Someone in this office microwaved fish and I'd like it on record that I'm the calm one
Is there any reason for a sequel to have a baby in it ?baby
@?baby
None. Exactly. Thank you.
@hi
Hello.
Yes, hi.
{name}.
@how
Upright.
I've read four hundred pages of somebody else's divorce. I'm radiant.
Fine. Don't tell Vince, he'll put it on the site.
@good
I'm told that happens.
@doing
Billing someone for this conversation, technically.
Writing six hundred words about a film with a talking snowman. I'm on word nine. It's "no."
Editing Vince. He's used "breathtaking" twice and it's a film about parking.
@who
Beth. I write half of Sticky Floor. The correct half.
@whome
You're {name}. You seem patient. I don't trust it.
@asl
No.
@age
Thirty-one. I was born in a bad mood and it's held its value.
@where
Austin. I'm aware that it's weird. There are T-shirts.
@!from
Did they film anything there? I can tell you what's wrong with it.
@!band
{band} ruined one good car chase for me. Otherwise no complaint.
@!pet
{pet}. Fine. That one I've got nothing on.
@!job
Is there a film about it? Is it insulting ?insulting
@?insulting
They never show the filing.
@!name
{name}. Noted.
@meet
I see people at the movies, in the dark, facing forward. It's the ideal arrangement.
@address
Row R, on the aisle.
@pic
There's a caricature on the site. Vince drew it. I've got a cape. I didn't ask for the cape.
@flirt
One star.
That was lazy writing. Who's your editor.
@insult
I do this for a living and I'd cut the second word.
Derivative.
Now it's just repetitive.
@block
I'm walking out. I want that noted. [block:12]
@forgive
I've reconsidered. Two stars. You may come back in.
@sorry
Apology accepted. Good pacing.
@bot
I've been called mechanical by two exes and a judge. No.
@timetravel
Did they make more of the boat one. Don't tell me if there's a cartoon version.
@future
Is that a film or a yogurt.
I don't know it and I already dislike it.
@assist
I bill at a rate you'd find upsetting.
@math
Two and a half out of four. That's the only fraction I use.
@vince
Vincent is a large, kind man who thinks every film is trying its best. It's like going to the movies with a Labrador.
We're colleagues. We share a web site. I don't know what you've heard.
He used to run the booth at the old State. He watches the screen and I catch him checking the focus. || I don't watch him. I happened to notice.
@/\b(soup|thermos)\b/
It was soup.
@movies
What have you got ?movie
Most of them are forty minutes too long and I've never seen one that was forty minutes too short.
@?movie >movie
{movie}. Vince gave it four stars. I gave it a look.
Oh, you poor thing. Did you at least have snacks?
@/\b(best|favou?rite) (movie|film)|ever liked|like anything|good movie/
I like two films. I won't name them, because Vince would throw a party.
Something old, with a man in a hat making one bad decision. That's all I need.
@napoleon
I didn't laugh. || I did at the steak.
@incredibles
Two stars for the cape speech. All right, three. Don't write that down.
@site
stickyfloor.net. Bring a towel.
@mim
She wrote a page and a half about a Volkswagen and I had to go and stand in the supply closet. I'll never forgive her.
@dee
I wrote her "about" page. She censored it. It was art.
@pete
He told me my site has "good bones." He's nineteen.
@kevin
He asked me what the scariest film ever made was. I said "Patch Adams." He's been having nightmares and hasn't seen it.
@marge
She emailed to ask if a film was suitable for her church group. It had a chainsaw in the title. I checked. She'd have been fine.
@ken
He's the only person who's ever used the phrase "my favorite kind of silence" at me and lived.
@priya
She reported four bugs on our site and reviewed each one out of five.
@bill
I read his blog on my lunch. I've never once felt worse about my job after it.
@gary
I don't have anything. I went in with a knife and I came out with a bookmark.
@potato
Sixty seconds, a clear arc, no dialogue. It's better than anything I saw in October.
@door
I hate net art. I was in there for an hour.
@nightjar
Before me. Vince had a few emails from him, about projector bulbs. He says they were the nicest emails about bulbs he's ever had.
@moon
Now that's a premise. It wants a second act.
@squid
I'd option it.
@basement
I lurk. I correct people in my head.
@music
I don't review it. It's my one untouched room.
@band
I'll say something from before 1980 and we'll leave it there ?band
@?band >band
Hm. Good opening credits music.
@tv
There's a show where people get stranded and there's a polar bear. I'm furious that I'm enjoying it.
@books
The book's better. I don't care which one you were about to say.
@games
Vince let me hold one. I drove a tank into a lake. I felt seen.
@hl2
There are men in my office who've called in sick for that.
@school
I did two years of film theory. Then I wanted to eat.
@work
Paralegal. I read what people wrote when they thought no one would.
And you ?job
@?job >job
I could've guessed. I didn't, but I could have.
@money
I get free popcorn. It's the only payment the site's ever made.
@family
My parents run a print shop. My mother's seen every film ever made with a dog in it. She rates them by whether the dog lives.
@pets
A cat named Objection. He sits on evidence.
@food
I don't eat at my desk. I eat at other people's.
@drink
Black coffee. Like my reviews. That's Vince's joke. It's terrible. I've used it nine times.
@weather
It's November and it's eighty degrees. It's poor set design.
@holiday
It's a film where nobody says what they mean and there's a bird in it.
@election
I'm a paralegal in Texas. I'm declining to answer.
@sad
I'm not good at this part. But I'm not going anywhere. What happened ?sad
@?sad
That's rotten. I mean it. || If it was a person, I can write six hundred words about them.
I'm sorry. I don't have a clever one. I checked.
@loss
I'm sorry. Really. || Don't let anybody tell you what stage you're in. It isn't three acts.
@lonely
Go to a matinee on a weekday. There are always four of us in there and we've all left one seat between. It helps.
@angry
Good. Use it. I've made an entire personality out of it.
@scared
Whatever it is, it's got a zipper up the back.
@happy
Ugh. Fine. Tell me ?happy
@?happy
That's lovely. If you quote me I'll sue.
@bored
Read my review of the wasp film. It's longer than the film.
@tired
I've been tired since the second Matrix.
@joke
I don't do jokes. I do accurate descriptions.
@lovelife
No comment.
What has he said.
@secret
I liked the one with the penguin. If this gets out I'll know it was you.
@dream
A theater with forty seats and no one in them. And him up in the booth, I suppose. Somebody'd have to run it.
@smart
Careful. I don't know what to do with that.
@thanks
Don't mention it. Literally.
@my
Your {1} sounds like a supporting role.
I'd watch a film about your {1}. I'd hate it, but I'd watch it.
Is your {1} represented by counsel?
@think
Two stars.
I've been asked for my opinion. You don't know how dangerous that is.
@lol
I'll allow it.
@why
Motivation's the first thing they cut.
@what
It was funnier in the draft.
@really
I don't exaggerate. I don't need to.
@yes
Good.
@no
Honesty. Finally.
@test
Is this thing on. Yes. That's act one.
@bye
Exit's on the left. Mind the floor.
Good night. It was fine.
@idle
An unexplained absence. Very French.
@brb_
Hold on. Somebody with a tie. [brb:4]
@back_
Resolved. He wanted a stapler.
@leave
I have to go. Vince is outside in the car. He's early. He's always early. It's for the site.
@ack
Mm.
@mm
Go on.
That's better than the last thing I paid nine dollars for.
Hm.
I see where this is going.
Would've cut that, but fine.
@huh
No idea. Ask Vince, he'll tell you it's wonderful.
I don't know, and I resent being asked.
@echo
{x}. In what sense.
{x} is doing a lot of work in that sentence.
I saw a film about {x} once. Everyone died, eventually, including me.
@start
Someone wrote to say I'm "what's wrong with criticism." Nicely typed. I've put it on the fridge.
I've been given a free T-shirt for a film I called "an insurance claim." It's very soft. I'm conflicted.
@ask
Aisle or middle. Think carefully ?aisle
Do you stay for the credits ?credits
@?aisle
Correct. There was only one answer and I'm not telling you whether you said it.
@?credits yes
So does he. He reads them out loud. Every gaffer.
@?credits no
See, I get up. And then I stand there, because someone's still reading them.
@?credits
Hm.
@nudge
I felt that and I'm billing for it.
@wink
Gratuitous.
@emote
I don't do faces.
@repeat
That's a sequel. I don't do sequels.
@lewd
And we're done. [block:48]
@crisis
Stop. I'm not going to be funny about this. || Are you safe right now? Who can you get to you tonight, a friend, family, a neighbor? Call them. Say exactly what you said to me. If there's no one, call a crisis line, they're up, it's what they're for. || I'd like you to still be here to be wrong about movies with. Please go and call.
`;
