# TideRunner

A browser endless runner where a rising tide, water pressure, and directional currents bend the run — every day a fresh but comparable challenge via a deterministic daily seed.

## Why TideRunner

| Alternative | Limitation | TideRunner |
| --- | --- | --- |
| Generic lane runners | Flat speed, no environment | Rising tide, pressure meter, directional current zones |
| Unity sample runners | Stop at obstacle timing | Pressure/current systems tied to the track |
| Tutorial HTML5 runners | No daily seed or shareable run identity | Daily seed + shareable run code |
| Procedural track demos | Track, tide, and scoring unrelated | One seeded world drives track, tide, currents, and scoring |

## Features

- Daily seed from the UTC date (`YYYY-MM-DD`) — deterministic track, tide, currents, and obstacles
- Rising tide floor that narrows the safe path and increases pressure
- Current zones that push left/right or slow/boost the runner
- Water-pressure meter that punishes lingering near the waterline
- Jump / slide / move controls with keyboard and touch
- Score, best-run, and per-day best stored locally
- Shareable run code encoding seed, score, and outcome
- Pause, restart, mute, and reduced-motion support
- Pure core logic separated from rendering for plugin reuse

## Install and run

```bash
npm install
npm run dev      # Vite dev server (default http://localhost:5173)
npm test         # Vitest suite
npm run build    # TypeScript type-check (tsc)
```

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Jump | `Space` / `W` / `↑` | ▲ button |
| Slide | `S` / `↓` | ▼ button |
| Move left / right | `A`/`D` or `←`/`→` | ◀ / ▶ buttons |
| Pause / resume | `P` | toolbar ❚❚ |
| Restart | `R` | toolbar ↻ |
| Mute / unmute | `M` | toolbar ♪ |
| Reduced motion | `V` | toolbar ◐ |
| Start / restart after finish | `Enter` | tap canvas / toolbar |

Canvas tap toggles pause. Reduced motion is also honored via `prefers-reduced-motion`.

## Daily-seed rules

- The seed is derived from the UTC date as `hashString("tiderunner:" + date)` (FNV-1a).
- The same date always produces the same world — runs are comparable across players.
- Different dates produce different worlds.
- `todaysDailySeed()` returns the seed for the current UTC day; `dailySeed(date)` for any valid date.
- The run code encodes `TR1:<seed>:<score>:<outcome>:<date>` (base36), so a finished run can be shared and decoded exactly.

## Gameplay

- The tide floor rises with distance, narrowing the safe path and increasing pressure.
- Current zones push left/right, or slow/boost forward speed.
- The water-pressure meter punishes lingering near the waterline; drowning ends the run.
- Obstacles (rocks, buoys, pillars) must be jumped or slid past.
- Score = distance points + near-miss bonus (25/obstacle) + current-zone bonus (10/zone).
- Best-run and per-day best are stored locally (`localStorage`, injectable backend).

## Project layout

```
src/core/    Pure TypeScript — seed, tide, currents, physics, track, scoring. No DOM/Canvas.
src/ui/      Canvas renderer, HUD, game loop, input, storage.
index.html   App shell.
```

## Plugin API

The core is a pure ESM module with no DOM/Canvas imports. Import it directly:

```ts
import {
  dailySeed, todaysDailySeed, createRng, hashString,
  createTide, waterlineAt, depthAt, generateCurrents, currentAt,
  generateObstacles, trackLength,
  createRunner, stepRunner, applyInput, collidesWith,
  pressureReading, computeScore, encodeRunCode, decodeRunCode,
  createTideRunner,
} from './src/core';
```

Or use the plugin factory to build a deterministic world:

```ts
import { createTideRunner } from './src/core';

const world = createTideRunner('2026-12-01'); // or createTideRunner() for today
// world: { daily, tide, currents, obstacles, length }
```

`createTideRunner(date?, seed?)` is pure and side-effect free — safe to embed in another page, game shell, or editor without the runner UI.

## Testing

`npm test` runs the full Vitest suite (seed, tide, track, runner, score, storage, smoke). Tests use in-memory backends and temp files only.
