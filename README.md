[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/thommyfif/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/thommyfif/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

# Nebula Cartographer

A space exploration game for the [make.fun bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200): chart the Veil of Kestrel.

You fly the surveyor **SSV Meridian** — no weapons aboard, only a scanner, a chart, and fuel enough to be careful. Six unmapped anomalies drift in the nebula: the Choir Stone, the Glass Tide, the Widow's Lantern, the Ember Reef, the Pale Choir, and the Long Silence. Fly to each one, hold the scanner, and write it into the field log. Ion storms eat your hull; supply pods top up your fuel. Chart all six, then return to the relay beacon and hold the scanner to transmit the chart home.

## How to play

- **WASD / arrow keys** — thrust (or drag the virtual stick, bottom-left, on touch)
- **Hold E / Space / SCAN button** — scan an anomaly in range; hold at the relay to transmit once all six are charted
- **P** — pause · **M** — mute · **C** — calm mode (less shake, less flash) · **R** — restart after a run ends

Win by transmitting a complete chart. Lose by running out of fuel (adrift) or hull (storm). Your best chart percentage is kept on this machine.

## Run it

Serve `game/` with any static server and open `game/index.html` — no build step, no network, no dependencies. Screenshots are staged deterministically: open `game/index.html?shot=title|play|char-closeup|hero-effect&prewarm=N`.

## Files

- `game/` — the game: `index.html` plus `src/` (one file per job: config, random, world, ship, scan, audio, input, render, shots, main)
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the kit's `buildDossier`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — four renders of the game's own code (title, play, close-up, discovery burst)

License: MIT.
