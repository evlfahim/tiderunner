import { describe, it, expect } from 'vitest';
import { generateObstacles, obstacleAt, obstaclesNear, countByKind, trackLength, DEFAULT_TRACK_CONFIG } from './track';

describe('generateObstacles', () => {
  it('is deterministic for a seed', () => {
    expect(generateObstacles(12345)).toEqual(generateObstacles(12345));
  });

  it('differs across seeds', () => {
    expect(generateObstacles(1)).not.toEqual(generateObstacles(2));
  });

  it('generates obstacles within track length', () => {
    const obs = generateObstacles(42);
    expect(obs.length).toBeGreaterThan(0);
    for (const o of obs) {
      expect(o.x).toBeGreaterThanOrEqual(DEFAULT_TRACK_CONFIG.startX);
      expect(o.x).toBeLessThan(DEFAULT_TRACK_CONFIG.length);
    }
  });

  it('assigns unique ids', () => {
    const obs = generateObstacles(7);
    const ids = new Set(obs.map((o) => o.id));
    expect(ids.size).toBe(obs.length);
  });

  it('has positive dimensions and valid kinds', () => {
    for (const o of generateObstacles(99)) {
      expect(o.w).toBeGreaterThan(0);
      expect(o.h).toBeGreaterThan(0);
      expect(['rock', 'buoy', 'pillar']).toContain(o.kind);
    }
  });

  it('buoys float above ground', () => {
    for (const o of generateObstacles(5)) {
      if (o.kind === 'buoy') expect(o.y).toBeGreaterThan(0);
    }
  });
});

describe('obstacleAt', () => {
  it('finds obstacle at x', () => {
    const obs = generateObstacles(42);
    const o = obs[0];
    expect(obstacleAt(obs, o.x + 0.1)).toEqual(o);
  });

  it('returns null when no obstacle', () => {
    expect(obstacleAt(generateObstacles(42), 0)).toBeNull();
  });
});

describe('obstaclesNear', () => {
  it('returns only obstacles near x', () => {
    const obs = generateObstacles(42);
    const near = obstaclesNear(obs, obs[0].x + 1, 5, 40);
    expect(near.length).toBeGreaterThan(0);
    for (const o of near) {
      expect(o.x + o.w >= obs[0].x - 4).toBe(true);
    }
  });
});

describe('countByKind', () => {
  it('counts correctly', () => {
    const obs = generateObstacles(42);
    const rocks = countByKind(obs, 'rock');
    expect(rocks).toBe(obs.filter((o) => o.kind === 'rock').length);
  });
});

describe('trackLength', () => {
  it('is deterministic and >= config length', () => {
    const a = trackLength(42);
    const b = trackLength(42);
    expect(a).toBe(b);
    expect(a).toBeGreaterThanOrEqual(DEFAULT_TRACK_CONFIG.length);
  });
});
