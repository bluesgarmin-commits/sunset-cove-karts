[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600/bluesgarmin-commits/sunset-cove-karts/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600/bluesgarmin-commits/sunset-cove-karts/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

# Sunset Cove Karts

A three-lap kart racer around a sunset island circuit, built for the
make.fun contest **best-kart-racer-game-20261222-1600**
(https://make.fun/bounty/best-kart-racer-game-20261222-1600).

Eight karts line up on a painted grid under the Sunset Cove gantry. You
start 8th as Nailong, the golden driver, and fight through seven AI rivals
over three laps: grab item boxes for a **Turbo** boost, a **Shield**
bubble or a **Banana** peel to drop behind you, drift the bends to charge
a mini-turbo, hit the blue boost pads, and keep off the grass — it slows
you down. A live standings board, lap counter, speedometer in km/h and a
minimap keep the whole race readable at a glance, and the checkered finish
line is yours to cross first.

## Play

Static files, no build step, fully offline:

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

or open `game/index.html` through any static file server.

- Drive: **WASD / Arrow keys**
- Drift: **Shift** (hold through a bend, release for a mini-turbo)
- Use item: **Space**
- Restart: **R**
- Touch controls appear on touch devices.
- Languages: English / 日本語 / 한국어 / 繁體中文 (default English).

## Layout

- `game/index.html` — page shell, title/results signs, touch controls
- `game/src/main.js` — race simulation, AI rivals, items, HUD, camera
- `game/src/track.js` — the island circuit: spline centerline and the
  painted world (sea, sand, asphalt, kerbs, grandstand, lighthouse)
- `game/src/art.js` — kart and prop painting, including the Nailong driver
- `game/src/audio.js` — synthesized engine and effects, no audio files
- `game/src/i18n.js` — four-language strings
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — four real renders: grid, racing, items, finish

## License

MIT — see `LICENSE`.
