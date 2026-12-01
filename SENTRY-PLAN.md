# TideRunner

> A browser endless runner where rising tide, water pressure, and directional currents bend the run, with a daily seed that makes every day a fresh but comparable challenge.

Task: TideRunner: browser endless runner where tide rises and currents push; better than generic runners by adding water pressure and daily seeds #game #web _(idea from Jarvis)_

## Why it is better than what exists
- Generic lane runners with flat speed and no environment
- Unity sample runners that stop at obstacle timing instead of pressure/current systems
- Tutorial HTML5 runners with no daily seed or shareable run identity
- Procedural track demos that do not tie track, tide, and scoring together

## Features
- Daily seed from date with deterministic track, tide, and current layout
- Rising tide floor that narrows safe path and increases pressure
- Current zones that push left/right or slow/boost the runner
- Water pressure meter that punishes lingering near the waterline
- Lane/jump/slide or paddle-style controls with keyboard and touch
- Score, best-run, and daily leaderboard stored locally
- Shareable run code encoding seed, score, and outcome
- Pause, restart, mute, and reduced-motion support
- Pure core logic separated from rendering for plugin reuse

## Stack
Plain web app: TypeScript, Canvas 2D, Vite, Vitest; no paid services; runs locally with npm

## Becoming a plugin
Keep src/core pure TypeScript (seed, tide, currents, physics, scoring) with no DOM/Canvas imports; src/ui renders and forwards input; expose core as an ESM module/plugin factory so it can be embedded in another page, game shell, or editor without the runner UI.

## Steps
- [x] 1. npm init -y; npm i -D typescript vitest; npm pkg set scripts.test='vitest run' scripts.build='tsc' scripts.dev='vite'
- [x] 2. Add tsconfig.json and src/core/types.ts; run npx tsc --noEmit
- [x] 3. Implement seeded RNG and daily seed in src/core/seed.ts; run npx vitest run src/core/seed.test.ts
- [x] 4. Implement tide and current model in src/core/tide.ts; run npx vitest run src/core/tide.test.ts
- [ ] 5. Implement runner physics and input mapping in src/core/runner.ts; run npx vitest run src/core/runner.test.ts
- [ ] 6. Implement procedural track/obstacle generation in src/core/track.ts; run npx vitest run src/core/track.test.ts
- [ ] 7. Implement scoring, pressure, and run-code encoding in src/core/score.ts; run npx vitest run src/core/score.test.ts
- [ ] 8. Add Canvas renderer and HUD in src/ui/render.ts; run npm run build
- [ ] 9. Add game loop, pause/restart, keyboard and touch input in src/ui/main.ts; run npm run dev
- [ ] 10. Add local best-run and daily-run storage in src/ui/storage.ts; run npx vitest run src/ui/storage.test.ts
- [ ] 11. Add accessibility, reduced-motion, mute, and mobile layout pass; run npm run build
- [ ] 12. Add end-to-end smoke test for daily seed determinism and run-code round trip; run npx vitest run
- [ ] 13. Write README.md with run instructions, controls, daily-seed rules, and plugin API; run npm test
