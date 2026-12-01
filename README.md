# TideRunner

A browser endless runner where a rising tide, water pressure, and directional currents bend the run. Every day is a fresh but comparable challenge via a deterministic daily seed.

## Quick start

```bash
npm install
npm run dev      # Vite dev server
npm test         # Vitest suite
npm run build    # TypeScript type-check (tsc)
```

Open the printed local URL (default `http://localhost:5173`).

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

- The seed is derived from the UTC date (`YYYY-MM-DD`) as `hashString("tiderunner:" + date)` (FNV-1a).
- The same date always produces the same track, tide model, current zones, and obstacle layout — runs are comparable across players.
- Different dates produce different worlds.
- `todaysDailySeed()` returns the seed for the current UTC day; `dailySeed(date)` for any valid date.
- The run code encodes `TR1:<seed>:<score>:<outcome>:<date>` (base36), so a finished run can be shared and decoded exactly.

## Gameplay

- The tide floor rises with distance, narrowing the safe path and increasing pressure.
- Current zones push left/right, or slow/boost forward speed.
- Water-pressure meter punishes lingering near the waterline; drowning ends the run.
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
