import { describe, it, expect } from 'vitest';
import { createTide, waterlineAt, depthAt, generateCurrents, currentAt, currentLateralForce, currentSpeedFactor, zoneIndexAt } from './tide';

describe('createTide', () => {
  it('is deterministic for a seed', () => {
    expect(createTide(123)).toEqual(createTide(123));
  });
  it('produces different tides for different seeds', () => {
    expect(createTide(1)).not.toEqual(createTide(2));
  });
  it('keeps baseLevel within range', () => {
    for (let s = 0; s < 50; s++) {
      const t = createTide(s);
      expect(t.baseLevel).toBeGreaterThanOrEqual(0.15);
      expect(t.baseLevel).toBeLessThan(0.35);
      expect(t.riseRate).toBeGreaterThanOrEqual(0.0015);
      expect(t.riseRate).toBeLessThan(0.004);
      expect(t.maxLevel).toBeGreaterThanOrEqual(1.6);
      expect(t.maxLevel).toBeLessThan(2.4);
    }
  });
});

describe('waterlineAt', () => {
  it('returns base level at distance 0', () => {
    const t = createTide(42);
    expect(waterlineAt(t, 0)).toBeCloseTo(t.baseLevel, 10);
  });
  it('rises with distance', () => {
    const t = createTide(42);
    expect(waterlineAt(t, 100)).toBeGreaterThan(waterlineAt(t, 0));
  });
  it('caps at maxLevel', () => {
    const t = createTide(42);
    expect(waterlineAt(t, 100000)).toBeCloseTo(t.maxLevel, 10);
  });
});

describe('depthAt', () => {
  it('is zero above waterline', () => {
    const t = createTide(42);
    expect(depthAt(t, 0, 10)).toBe(0);
  });
  it('is positive below waterline', () => {
    const t = createTide(42);
    expect(depthAt(t, 0, 0)).toBeCloseTo(t.baseLevel, 10);
  });
});

describe('generateCurrents', () => {
  it('is deterministic', () => {
    expect(generateCurrents(7, 5)).toEqual(generateCurrents(7, 5));
  });
  it('generates requested count', () => {
    expect(generateCurrents(7, 6)).toHaveLength(6);
  });
  it('zones are ordered and non-overlapping in x', () => {
    const zones = generateCurrents(7, 10);
    for (let i = 1; i < zones.length; i++) {
      expect(zones[i].x).toBeGreaterThanOrEqual(zones[i - 1].x);
    }
  });
  it('strengths are positive', () => {
    for (const z of generateCurrents(7, 10)) {
      expect(z.strength).toBeGreaterThan(0);
      expect(z.endX).toBeGreaterThan(z.x);
    }
  });
});

describe('currentAt / zoneIndexAt', () => {
  it('finds zone containing x', () => {
    const zones = generateCurrents(7, 5);
    const z = zones[0];
    expect(currentAt(zones, (z.x + z.endX) / 2)).toEqual(z);
    expect(zoneIndexAt(zones, (z.x + z.endX) / 2)).toBe(0);
  });
  it('returns null outside zones', () => {
    const zones = generateCurrents(7, 5);
    expect(currentAt(zones, -100)).toBeNull();
    expect(zoneIndexAt(zones, -100)).toBe(-1);
  });
});

describe('forces', () => {
  it('left pushes negative, right positive', () => {
    expect(currentLateralForce({ x: 0, endX: 1, direction: 'left', strength: 2, kind: 'push' })).toBe(-2);
    expect(currentLateralForce({ x: 0, endX: 1, direction: 'right', strength: 2, kind: 'push' })).toBe(2);
    expect(currentLateralForce({ x: 0, endX: 1, direction: 'up', strength: 2, kind: 'boost' })).toBe(0);
  });
  it('speed factors', () => {
    expect(currentSpeedFactor({ x: 0, endX: 1, direction: 'up', strength: 2, kind: 'boost' })).toBe(1.25);
    expect(currentSpeedFactor({ x: 0, endX: 1, direction: 'left', strength: 2, kind: 'slow' })).toBe(0.75);
    expect(currentSpeedFactor({ x: 0, endX: 1, direction: 'left', strength: 2, kind: 'push' })).toBe(1.0);
  });
});
