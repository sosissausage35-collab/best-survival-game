[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/sosissausage35-collab/best-survival-game/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/sosissausage35-collab/best-survival-game/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

# Emberlight Hollow — a survival game

Pip, a lantern-keeper, washes up in a strange hollow with nothing but a
lantern and an empty pack. Gather wood, stone, berries and fiber by day,
build a campfire and palisades before dark, and survive the shade wisps
that rise at night. Eat to keep hunger up, swing your lantern to scatter
wisps, and outlast **3 nights** to see the dawn — then keep going, endless.

An original game: hand-drawn canvas art, synthesised WebAudio music and
sound effects, and a world of its own. No libraries, no network, no build
step — pure vanilla JavaScript + Canvas.

## How to play

| Input | Action |
| --- | --- |
| WASD / Arrow keys | Walk |
| Mouse click | Chop a tree, mine a rock, pick berries, swing at a wisp |
| `1` then click | Build a Campfire (4 wood + 2 stone) — firelight holds wisps back |
| `2` then click | Build a Torch (2 wood + 1 fiber) |
| `3` then click | Build a Palisade wall (3 wood) |
| `4` | Cook Berry Stew (3 berries) — restores hunger and health at once |
| `Q` | Eat berries / glowcap |
| `Space` | Swing your lantern |
| `P` | Pause · `M` | Mute |

Day lasts about 80 seconds, then dusk, then a long night when the wisps
come. Glowcaps bloom in the dark — risky food, worth the trip. Rain comes
and goes; clouds drift over the valley. Survive 3 nights to win.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

## Layout

- `game/` — the playable game as static files (`index.html` + `src/*.js`)
- `screenshots/` — screenshots taken of the game running in Chrome
- `main.ts` — the hand-in program; writes `game/`, `screenshots/` and
  `dossier.json` to `/output` (or `MAKEFUN_OUTPUT_DIR`)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

Built for the [make.fun](https://make.fun/c/best-survival-game-20261130-2200)
"Make the best survival game" competition. MIT licensed.
