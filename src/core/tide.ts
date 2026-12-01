/**
 * Tide and current model. Pure TypeScript — no DOM/Canvas imports.
 */
import type { CurrentZone, Seed, TideModel } from './types';
import { createRng, range, intRange } from './seed';

/** Build a deterministic tide model from a seed. */
export function createTide(seed: Seed): TideModel {
  const rng = createRng((seed ^ 0x7de1) >>> 0);
  return {
    baseLevel: range(rng, 0.15, 0.35),
    riseRate: range(rng, 0.0015, 0.004),
    maxLevel: range(rng, 1.6, 2.4),
  };
}

/** Waterline height (meters above ground) at a given distance. */
export function waterlineAt(tide: TideModel, distance: number): number {
  if (distance <= 0) return Math.min(tide.baseLevel, tide.maxLevel);
  const level = tide.baseLevel + tide.riseRate * distance;
  return Math.min(level, tide.maxLevel);
}

/** Depth of a point (meters) below the waterline; 0 if above. */
export function depthAt(tide: TideModel, distance: number, height: number): number {
  return Math.max(0, waterlineAt(tide, distance) - height);
}

/** Generate deterministic current zones for a track. */
export function generateCurrents(seed: Seed, count = 8, startX = 60, spacing = 45): CurrentZone[] {
  const rng = createRng((seed ^ 0xc0ffee) >>> 0);
  const zones: CurrentZone[] = [];
  for (let i = 0; i < count; i++) {
    const x = startX + i * spacing + range(rng, 0, spacing * 0.4);
    const len = range(rng, 8, 20);
    const roll = rng();
    const direction: CurrentZone['direction'] = roll < 0.4 ? 'left' : roll < 0.8 ? 'right' : roll < 0.9 ? 'up' : 'down';
    const kind: CurrentZone['kind'] = direction === 'up' || direction === 'down' ? 'boost' : roll < 0.5 ? 'push' : 'slow';
    const strength = range(rng, 1.5, 4.5);
    zones.push({ x, endX: x + len, direction, strength, kind });
  }
  return zones;
}

/** Find the current zone active at a world x (or null). */
export function currentAt(zones: CurrentZone[], x: number): CurrentZone | null {
  for (const z of zones) {
    if (x >= z.x && x < z.endX) return z;
  }
  return null;
}

/** Lateral acceleration (m/s^2) applied by a current zone. */
export function currentLateralForce(zone: CurrentZone): number {
  if (zone.direction === 'left') return -zone.strength;
  if (zone.direction === 'right') return zone.strength;
  return 0;
}

/** Vertical/speed modifier from a current zone. */
export function currentSpeedFactor(zone: CurrentZone): number {
  if (zone.kind === 'boost') return 1.25;
  if (zone.kind === 'slow') return 0.75;
  return 1.0;
}

/** Deterministic per-zone index helper (for tests/UI). */
export function zoneIndexAt(zones: CurrentZone[], x: number): number {
  return zones.findIndex((z) => x >= z.x && x < z.endX);
}

/** Convenience: integer zone count helper. */
export function zoneCount(seed: Seed, count = 8): number {
  return generateCurrents(seed, count).length;
}

/** Re-export intRange for consumers that build zones inline. */
export { intRange };
