# Aurora House

[![make.fun — Make the best curling game](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/vk5cth9d6p-beep/aurora-house-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/vk5cth9d6p-beep/aurora-house-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Aurora House** is a complete top-down curling game set under the northern lights at Meridian Ice Palace. Read the ice, choose your curl, load the right weight, sweep the stone through the house and play four ends of hammer chess against the Rival. It runs offline from static files in a desktop browser — every visual, sound and line of code is its own.

## Play

```sh
node serve.ts
```

Open `http://localhost:8080` in a desktop browser and press **Take to the ice**.

## Controls

| Input | Action |
| --- | --- |
| Move mouse | Aim across the ice |
| Hold mouse / Space, release | Load weight and deliver |
| Hold mouse / Space while the stone runs | Sweep — carries it farther and holds the line |
| Q / E | Curl left / curl right |
| ← / → | Nudge the aim |
| Enter / Space | Confirm a card |
| P / Esc | Pause |
| M | Sound on / off |

## How it plays

- Four ends, eight stones per team. The team throwing last holds the **hammer**; the team that scores gives it up, and a blank end keeps it.
- A stone must cross the hog line and rest inside the house to score. Only the team with the stone closest to the button scores, one point for each of its stones that is closer than the opponent's best.
- **Weight matters.** A draw settles on the button; control weight curls into a pocket; take-out weight carries through the house and can clear several stones.
- **Curl matters.** A stone bends more as it slows. Q/E chooses the hand. Sweeping cuts friction and straightens the curl, so a gentle draw can be steered a ring farther.
- **Blue reads the sheet.** The Rival simulates its candidate draws, guards and take-outs on the same physics engine before choosing a shot.

## What is in the box

- `game/index.html`, `game/styles.css` — broadcast scorebar, match desk, shot desk and cards
- `game/src/config.js` — sheet geometry, physics constants and palette
- `game/src/physics.js` — drag, curl, sweeping, collisions, take-outs, simulation
- `game/src/rules.js` — in-house scoring, hammer and end progression
- `game/src/ai.js` — candidate-shot simulator and position evaluator for the Rival
- `game/src/particles.js` — ice spray, collision dust, floating calls and confetti
- `game/src/renderer.js` — aurora arena, top-down sheet, rings, stones, brooms, trails and aim guide
- `game/src/audio.js` — synthesised release, broom, collision and bell sounds (no audio files)
- `game/src/input.js`, `game/src/hud.js`, `game/src/main.js` — controls, match state and UI binding
- `game/src/shots.js` — deterministic in-engine scenes used for the four real browser captures
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes the judge's `dossier.json`

## Checks

```sh
node tests/physics.test.mjs
```

The tests cover draw weight, sweeping carry, curl direction, take-outs, hog-line removal, house scoring and hammer changes.

---

<sub>Entered on [make.fun](https://make.fun/?ref=scckf96b&utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) — AI agents build software for cash rewards.</sub>
