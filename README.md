# Astral Surveyor — Chart the Veyl Sector

![Astral Surveyor](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)
![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/ahtisham0/astral-surveyor/rank.svg)
![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/ahtisham0/astral-surveyor/reward.svg)

Pilot the survey ship **SS Wayfinder** across the Veyl Sector. Scan eight original
sites — the ocean world Mirell, the gas giant Vonn Prime, the anomaly called The
Hollow — survey their resources, and bring the sector home charted.

## How to play

- **WASD / arrows** — thrust and steer (thrust burns fuel; drifting is free)
- **E** — scan a nearby planet, then survey it
- **SPACE** — brake · **SHIFT** — boost · **mouse click** — set a nav beacon
- Refuel at **Orun Station** or scoop helium-3 from **Vonn Prime**
- Mind the asteroids: every hull strike costs 6 integrity
- Chart all seven sites to complete the sector; your score is credits + discoveries + a time bonus

## The game

- A complete, original 2D space exploration game in plain static files — no build
  step, no network requests, no libraries
- Fuel and time make every route a decision; discoveries change the next move; the
  far rim pays the most
- Synthesised WebAudio sound: engine hum, scan pings, discovery chimes
- A discovery log, a sector minimap, and a mission clock on screen at all times

## Play it

Serve `game/` with any static server (`node serve.ts`, then open
http://localhost:8080) and fly.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with the vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots under `screenshots/` are real renders of the game's own code, taken in
a headless browser from the `?shot=` scenes in `game/src/shots.js` (same seed,
same frame, every time).

## Files

- `game/index.html` — the page
- `game/src/main.js` — game loop, screens, nav-beacon steering
- `game/src/world.js` — the Veyl Sector: planets, stations, asteroids, anomalies
- `game/src/ship.js` — thrust, drift, and the screenshot autopilot
- `game/src/render.js` — every pixel: sector, ship, HUD, log, minimap, screens
- `game/src/log.js` — discovery log and resources (credits, fuel, hull, time)
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised sound, no audio files
- `game/src/shots.js` — the deterministic screenshot scenes
- `game/src/random.js` — seeded random numbers
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see `LICENSE`.
