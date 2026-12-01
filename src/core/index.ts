/**
 * TideRunner core plugin entry point. Pure TypeScript — no DOM/Canvas imports.
 * Re-exports the full core API and a small plugin factory for embedding.
 */
export * from './types';
export * from './seed';
export * from './tide';
export * from './track';
export * from './runner';
export * from './score';

import { dailySeed, todaysDailySeed } from './seed';
import { createTide, generateCurrents } from './tide';
import { generateObstacles, trackLength, DEFAULT_TRACK_CONFIG } from './track';
import type { DailySeed, TideModel, CurrentZone, Obstacle, Seed } from './types';

export interface TideRunnerPlugin {
  /** Daily seed info (date + seed). */
  daily: DailySeed;
  /** Tide model. */
  tide: TideModel;
  /** Current zones. */
  currents: CurrentZone[];
  /** Obstacles. */
  obstacles: Obstacle[];
  /** Track length in meters. */
  length: number;
}

/**
 * Build a deterministic TideRunner world for a date (YYYY-MM-DD) or a seed.
 * Pure and side-effect free — safe to embed in another page or game shell.
 */
export function createTideRunner(date?: string, seed?: Seed): TideRunnerPlugin {
  const daily = date ? dailySeed(date) : todaysDailySeed();
  const s = seed ?? daily.seed;
  return {
    daily: { date: daily.date, seed: s },
    tide: createTide(s),
    currents: generateCurrents(s),
    obstacles: generateObstacles(s),
    length: trackLength(s, DEFAULT_TRACK_CONFIG),
  };
}
