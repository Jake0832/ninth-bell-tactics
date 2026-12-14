# The Ninth Bell — Turn-Based Tactics at Dusk

[![competition](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Jake0832/ninth-bell-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Jake0832/ninth-bell-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

Bounty: https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600

When the ninth bell tolls, the hollow soldiers rise. Lead five lantern
wardens — Shieldbearer, Longbow, Ember Mage, Skirmisher and Mender —
across three dusk maps (the Flooded Market, the Bellwood Ford, and the
Ninth Bell itself) against hollow soldiers, grave archers, bell brutes,
ash priests and the Hollow Bellkeeper, whose Ninth Toll shakes the whole
board.

## How to play

- **Click a hero**: blue tiles are where they can move, red-edged tiles
  are what they can strike. A dotted path previews the route.
- **Hover a foe** for the forecast: hit chance, damage, crit, counterattack
  and every terrain modifier spelled out before you commit.
- **Terrain is the plan**: Bellwood cover (−25 hit, move cost 2), high
  ground (+range, +15 hit), shallows (cost 2, douse burning), ruin walls
  (block movement and sight), bell steps (the objective ground).
- **Skills combine**: Shield Wall guards neighbours, Volley rains arrows
  on a 3×3, Fireball sets a 3×3 burning, Dash sets up a backstab, and the
  Mender heals and cleanses. Cooldowns keep them honest.
- Enemy priests heal their own, archers pin your heroes, brutes and the
  Bellkeeper answer with area skills. Clear a map to advance; clear all
  three for the victory rating (S/A/B/C by turns, survivors and kills).
- **Tab** next hero, **Space** skill, **W** wait, **U** undo move,
  **Esc** cancel, **Enter** end turn, **M** synthesized sound on/off.

Everything is hand-drawn on one canvas — no libraries, no network, no
assets. Append `?seed=42` to replay the same battle.

## Layout

- `game/` — the static game (`index.html`, `style.css`, `src/*.js` split
  by job: config, maps, state, combat, enemy AI, render, input, main)
- `screenshots/` — four real renders, cover first
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to the
  output and writes `dossier.json` with the vendored make.fun library

MIT licensed.
