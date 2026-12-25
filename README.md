# Rawbone

A bare-knuckle fighting game for the browser. You press one key to throw a cross or slip a punch, and a physics simulation decides what happens next: how the weight shifts, where the fist lands, how the other body takes it, and whether it stays standing.

There are no canned animations. Every stance, step, stumble, fall and get-up is worked out live from muscle torques, foot placement and contact forces. Bruises, swelling, cuts, broken noses and tired legs come from the same contacts, and they change how a fighter moves.

Four fighters, three arenas (a cistern, a dry dock in the rain, a barn), solo, two players on one keyboard or gamepads, practice, and a mode that lets the computer fight itself.

## Run it

```bash
npm install
```

```bash
npm run dev
```

`npm run build` writes the whole game to one file, `dist/index.html`. It needs no server: open it in any browser with WebGL 2.

## Controls

The game starts with simple controls: one key per idea.

| Action | Key | Player 2 |
| --- | --- | --- |
| Move | A, D or the arrow keys | Left, right arrows |
| Punch | J | Numpad 1 |
| Kick | K | Numpad 2 |
| Block | L or left Shift | Numpad 3 |
| Dodge | Space, or double-tap left or right | Numpad 0 |
| Grab and throw | I | Numpad 5 |
| Aim high, aim low | Hold W, hold S | Up, down arrows |
| Pause | Esc or P | |

Tap or hold Punch or Kick to string strikes together: jab, cross, hook, cross, or roundhouse, low kick, head kick. Your fighter steps into range by itself, block covers head and body, and a grab finishes in a throw. Up close the strikes change to hooks, uppercuts and knees. Kicking while you move away is a push kick. Q and E circle.

### Full controls

Choose Full under Controls to pick every strike yourself.

| Action | Key |
| --- | --- |
| Lead punch, rear punch | U, I |
| Lead kick, rear kick | J, K |
| Block (tap late to parry) | L or left Shift |
| Dodge (add a direction to choose how) | Space, or double-tap left or right |
| Grab, then throw | O, then O again |

A direction changes the strike. Hold it while you press the button:

| | Alone | Toward | W, high | S, low |
| --- | --- | --- | --- | --- |
| Lead punch | Jab | Hook, or elbow up close | Uppercut | Body jab, or liver hook up close |
| Rear punch | Cross | Hook, or elbow up close | Uppercut | Body cross |
| Lead kick | Push kick | Push kick, or knee up close | Head kick | Calf kick |
| Rear kick | Roundhouse | Roundhouse, or knee up close | Head kick | Low kick |

Away plus rear punch throws an overhand. In a clinch, kicks become knees. All keys can be changed in the game. Gamepads and touch screens work too.

### Reactions

- Dodge as a strike comes and it misses. For a moment your next strike is faster, hits harder and counts as a counter. A late block that parries does the same.
- Head kicks can be read and dodged. Crosses and hooks need sharp timing. Jabs have to be anticipated. Body kicks are for blocking.
- A clean shot stops a strike that is still being wound up, so being first matters.

## Difficulty

Easy, Normal, Hard and Brutal change how fast the computer reacts, how often it defends, how long its combinations are, how hard it hits a person, how plainly it winds up, and whether it backs off when you are hurt. The table is `SKILL` in `src/sim/brain.ts`. `tools/player.sh` measures it with a stand-in player who has slow reactions and simple habits.

## How it works

| Where | What |
| --- | --- |
| `src/core` | Vector maths and a rigid-body solver: 17 bodies per fighter, joint limits, friction, 120 steps a second with 4 sub-steps |
| `src/sim/anatomy.ts` | Segment masses, joint ranges, muscle strengths, the four builds |
| `src/sim/fighter.ts` | Balance, footwork, strikes, blocking, grappling, falling and getting up |
| `src/sim/moves.ts` | The strikes, described by hip turn, timing and drive rather than poses |
| `src/sim/injury.ts` | What a contact does to skin, bone, wind and consciousness |
| `src/sim/brain.ts` | The computer opponent. It uses the same buttons as a player |
| `src/render` | Bodies sculpted in code, skin that bruises, wet floors, camera, replay |
| `src/audio` | Every sound is synthesised at load, then mixed from the force, speed and body part of each contact |
| `src/game`, `src/ui` | Input, settings, menus, touch controls |

Strikes land where the limb really goes, so range, timing and the other fighter's guard matter. Balance is not free either: the controller steps to where the body is about to fall. It also gets a capped helping torque on the hips and trunk, which weakens when the fighter is hurt or dazed. Without that help, two fighters this aggressive would spend most of the bout on the floor.

## Tests

```bash
npm test
```

The tests cover the solver, every strike (it lands, and the striker stays up), standing, walking, shoves, throws, parries, the simple controls, the difficulty levels, and whole fights, including that the same seed always gives the same fight.

- `tools/fights.sh` runs twelve computer fights and prints their statistics.
- `tests/power.probe.ts` measures every strike over a range of distances.
- `tests/league.probe.ts` runs a round robin to check that the fighters are balanced.
- `tests/gait.probe.ts` and `tests/react.probe.ts` measure footwork, balance and how far a body moves when it is hit.
- `tests/tempo.probe.ts` measures strike speed, strings, steps and dodges.
- `tests/wander.probe.ts` counts falls while two fighters move and dodge at random.
- `tools/film.mjs` films a short scene as a contact sheet, to judge motion frame by frame.
- `tools/play.mjs` drives the built game in headless Chromium and takes screenshots.
- `tools/listen.mjs` plays the built game with live audio at a given device rate and fails if nothing comes out.
- `tools/mix.mjs` renders the sound of a fight to a WAV file.
