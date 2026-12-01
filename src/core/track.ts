/**
 * Procedural track/obstacle generation. Pure TypeScript — no DOM/Canvas imports.
 */
import type { Obstacle, Seed } from './types';
import { createRng, range, intRange } from './seed';

export interface TrackConfig {
  /** First obstacle distance (meters). */
  startX: number;
  /** Average spacing between obstacles (meters). */
  spacing: number;
  /** Track length (meters). */
  length: number;
}

export const DEFAULT_TRACK_CONFIG: TrackConfig = {
  startX: 40,
  spacing: 28,
  length: 600,
};

const KINDS: Obstacle['kind'][] = ['rock', 'buoy', 'pillar'];

/** Generate deterministic obstacles for a track. */
export function generateObstacles(seed: Seed, config: TrackConfig = DEFAULT_TRACK_CONFIG): Obstacle[] {
  const rng = createRng((seed ^ 0x7a7c) >>> 0);
  const obstacles: Obstacle[] = [];
  let x = config.startX;
  let i = 0;
  while (x < config.length) {
    const kind = KINDS[intRange(rng, 0, KINDS.length - 1)];
    let w: number, h: number, y: number;
    if (kind === 'rock') {
      w = range(rng, 0.6, 1.1);
      h = range(rng, 0.5, 0.9);
      y = 0;
    } else if (kind === 'buoy') {
      w = range(rng, 0.5, 0.8);
      h = range(rng, 0.9, 1.3);
      y = range(rng, 0.9, 1.4); // floats above ground
    } else {
      w = range(rng, 0.5, 0.9);
      h = range(rng, 1.4, 2.0);
      y = 0;
    }
    obstacles.push({ id: `obs-${i}`, x, y, w, h, kind });
    x += config.spacing * range(rng, 0.7, 1.4);
    i++;
  }
  return obstacles;
}

/** Find the obstacle active at a world x (or null). */
export function obstacleAt(obstacles: Obstacle[], x: number): Obstacle | null {
  for (const o of obstacles) {
    if (x >= o.x && x < o.x + o.w) return o;
  }
  return null;
}

/** Obstacles within [x - back, x + ahead]. */
export function obstaclesNear(obstacles: Obstacle[], x: number, back = 5, ahead = 40): Obstacle[] {
  return obstacles.filter((o) => o.x + o.w >= x - back && o.x <= x + ahead);
}

/** Count obstacles of a given kind. */
export function countByKind(obstacles: Obstacle[], kind: Obstacle['kind']): number {
  return obstacles.filter((o) => o.kind === kind).length;
}

/** Deterministic track length helper. */
export function trackLength(seed: Seed, config: TrackConfig = DEFAULT_TRACK_CONFIG): number {
  const rng = createRng((seed ^ 0x1e9) >>> 0);
  return config.length + range(rng, 0, 100);
}
