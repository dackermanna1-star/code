# WARD: design

One continuous walk, left to right, out of Carcer City, into the forest, and back again as something else.
No dialogue, no written explanation. This file is for the people building it; nothing here is ever said in the game.

## What the player should feel, in order

1. **Small.** Everyone is bigger, everything is locked, she hides.
2. **Hunted.** The city notices she is missing.
3. **Relieved.** The forest is beautiful, and nobody is there.
4. **Called.** Somebody has been there before her. Many somebodies.
5. **Changed.** The thing she was afraid of can be put down with one hand.
6. **Ashamed of enjoying it.** The player does the harm, with the same button that used to push crates.
7. **Left behind.** She goes up. The camera does not.

## The story underneath (never confirmed)

- She sleeps in a shelter. Every child there dreams of the same place: a round dark opening among trees, and a small figure hanging in the air above it.
- The city knows about the dream. The Ward studies sleepers. The Stage shows a copy of an ordinary street to people who have stopped dreaming. The Count checks that nobody has left.
- In the forest there are jackets on the branches, small ones, all denim, some rotted to thread.
- At the hole she is given something, or something is taken out and a space is left.
- The figure in the dream was always her. The last picture is another child in the shelter, waking.

Contradictions that must stay contradictory: a missing-person poster with her outline, yellow with age. A bed with her number, made up for somebody else. A guard who sees her and looks away.

## Pictures that come back

| Picture | Where |
|---|---|
| A circle with nothing in it | chalk on the shelter floor, drain mouths, the stage lamp, the clearing, the lights going out over the city |
| Rows of people facing the same way | the Count, the audience, the bus stop, the kneeling crowd. They always face the forest |
| The hanging figure | dreams only, always too far away to make out, until it is her |
| Denim | her jacket, one on a fence, the branches |
| The number 14 | bed, locker, tag, wagon |
| One low note | under the dreams, the hole and the flight. Nowhere else |

## Chapters

New ones are marked *. Minutes are for a first-time player and are a target, not a measurement.

| # | Chapter | Min | What happens | New idea for the player |
|---|---|---|---|---|
| 1 | The Shelter* | 5 | Night. Rows of beds. She wakes from the dream, gets past the night warden, leaves by the laundry | walking, hiding, moving a trolley |
| 2 | The Estate* | 6 | Alleys, condemned flats, men round a barrel, a dog on a chain, a car on blocks | people who follow, a dog that can only reach so far |
| 3 | Outfall | 4 | The storm channel and the wall | searchlight |
| 4 | Street | 4 | The patrol | van |
| 5 | Tenement | 4 | Rooms left in a hurry | rope, falling |
| 6 | The Count | 5 | A yard that moves on the horn | moving with the crowd |
| 7 | The Tunnel | 3 | A dead engine, a live line | riding |
| 8 | The Sluice | 5 | Under water | breath |
| 9 | The Works | 3 | Where walls are cast | presses |
| 10 | The Ward | 4 | One empty bed. It has her number | patrols, lift |
| 11 | The Gallery | 2 | Tickets are being sold | glass |
| 12 | The Stage | 4 | She is the show. She goes through the back wall | being watched |
| 13 | The Yards* | 6 | Empty station, freight sidings, police with dogs | a long chase, doors to shut behind her |
| 14 | The Line* | 4 | On a goods train out of the city as the sky clears | wind, low bridges, calm |
| 15 | The Verge* | 5 | An overgrown road, a cordon facing outward, the first creature | something that only moves unseen |
| 16 | The Forest* | 6 | Light, water, birdsong. Then no birdsong | quiet, roots, a river, the jackets |
| 17 | The Hollow* | 5 | Night. The creatures do not chase her. They walk with her | trust, or not |
| 18 | The Hole* | 5 | The clearing. The descent. The change | a set piece with the controls left on |
| 19 | The Climb* | 5 | Out again, with stones that move when she asks | lifting |
| 20 | The Road Back* | 5 | The cordon again. They are afraid. So is the dog | throwing, holding things still |
| 21 | The City Opens* | 6 | Streets she crept through, taken apart | moving structures, walking on what she holds |
| 22 | The Sky* | 4 | The shelter. The windows. Up | flight |

About 100 minutes on paper. The bot's time times three is the honest estimate, and the only one that may be quoted.

## The power

- **Lifting.** Hold E. The nearest loose thing trembles, then comes. The movement keys move the thing, not her. Let go and it falls or flies on with the speed it had.
- **Growing.** Chapter 19: one stone, feet planted, both hands. 20: cars, one hand, she can walk. 21: walls, no hands. 22: herself.
- **Cost.** Lights dim near her, dust hangs, sound thins out. She breathes less each chapter, then not at all.
- It never glows. No beams, no coloured auras. It shows only in what it does to other things.
- People she moves are set down asleep or cowering. No blood, no bodies broken, ever. The horror is how easy it is.

## Threats

- **People** look up from what they are doing, hesitate, call out, walk, then run. They lose her behind solid things, search where they last saw her, and go back.
- **Police** work in pairs with a torch and a dog. The dog is faster than her and slower to turn. Doors, water and height stop it.
- **Creatures** are never lit well. They stand still while she looks at them. They do not hurt her. She does not know that.
- Being caught is a hand, a jolt, black. Nothing graphic.

## Rules for building a chapter

1. One idea, shown safely, then used, then twisted. A new player should see the answer from where they are standing.
2. Every chapter has a wide picture, a close picture and one place where nothing happens for ten seconds.
3. Three to six checkpoints. No more than twenty seconds are lost to a mistake.
4. No repeated rooms. If a prop appears three times in one frame, change it.
5. Low gaps are .80 high for crawling and 1.10 for crouching. `L.zone('squeeze')` for narrow ones, `L.zone('mood')` for how she carries herself.
6. Only things held with E move.
7. City palette: near-black, sodium, sick green, concrete. Forest palette: the only real daylight in the game.

## A chapter is finished when

- `dev/bot.mjs` finishes it with no deaths on three seeds
- `dev/respawn.mjs` finishes it from every checkpoint
- `dev/motion.mjs`, `dev/frame.mjs` and `dev/stealth.mjs` are clean
- nine pictures of real play have been looked at, and nothing in them is broken, empty or repeated
