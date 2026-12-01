/**
 * End-to-end smoke test: daily seed determinism + run-code round trip.
 * Exercises the full core pipeline (seed -> tide -> currents -> track -> score -> run code).
 */
import { describe, it, expect } from 'vitest';
import { dailySeed, todaysDailySeed, hashString } from './seed';
import { createTide, generateCurrents, waterlineAt } from './tide';
import { generateObstacles, trackLength } from './track';
import { computeScore, encodeRunCode, decodeRunCode, runCodeFrom, pressureReading } from './score';

describe('daily seed determinism (end-to-end)', () => {
  it('produces identical pipeline output for the same date across calls', () => {
    const date = '2026-12-01';
    const a = dailySeed(date);
    const b = dailySeed(date);
    expect(a.seed).toBe(b.seed);
    expect(a.date).toBe(date);

    const tideA = createTide(a.seed);
    const tideB = createTide(b.seed);
    expect(tideA).toEqual(tideB);

    const curA = generateCurrents(a.seed);
    const curB = generateCurrents(b.seed);
    expect(curA).toEqual(curB);

    const obsA = generateObstacles(a.seed);
    const obsB = generateObstacles(b.seed);
    expect(obsA).toEqual(obsB);
    expect(obsA.length).toBeGreaterThan(0);

    // Waterline is a pure function of tide + distance
    for (const d of [0, 50, 100, 300, 600]) {
      expect(waterlineAt(tideA, d)).toBe(waterlineAt(tideB, d));
    }
  });

  it('produces different seeds for different dates', () => {
    const a = dailySeed('2026-12-01');
    const b = dailySeed('2026-12-02');
    expect(a.seed).not.toBe(b.seed);
    expect(hashString('tiderunner:2026-12-01')).not.toBe(hashString('tiderunner:2026-12-02'));
  });

  it('todaysDailySeed is stable within a day and matches dailySeed', () => {
    const now = new Date(Date.UTC(2026, 11, 1, 12, 0, 0));
    const t = todaysDailySeed(now);
    expect(t.date).toBe('2026-12-01');
    expect(t.seed).toBe(dailySeed('2026-12-01').seed);
  });

  it('track length is deterministic and positive', () => {
    const seed = dailySeed('2026-12-01').seed;
    expect(trackLength(seed)).toBeGreaterThan(0);
    expect(trackLength(seed)).toBe(trackLength(seed));
  });
});

describe('run-code round trip (end-to-end)', () => {
  it('round-trips a completed run', () => {
    const { seed, date } = dailySeed('2026-12-01');
    const score = computeScore(123.4, 3, 2).total;
    const code = encodeRunCode(runCodeFrom(seed, date, score, 'completed'));
    const decoded = decodeRunCode(code);
    expect(decoded).not.toBeNull();
    expect(decoded!.seed).toBe(seed);
    expect(decoded!.score).toBe(score);
    expect(decoded!.outcome).toBe('completed');
    expect(decoded!.date).toBe(date);
  });

  it('round-trips every outcome', () => {
    const { seed, date } = dailySeed('2026-12-01');
    for (const outcome of ['completed', 'drowned', 'crashed', 'timeout'] as const) {
      const code = encodeRunCode(runCodeFrom(seed, date, 42, outcome));
      const decoded = decodeRunCode(code);
      expect(decoded).not.toBeNull();
      expect(decoded!.outcome).toBe(outcome);
      expect(decoded!.score).toBe(42);
    }
  });

  it('rejects malformed codes', () => {
    expect(decodeRunCode('')).toBeNull();
    expect(decodeRunCode('TR1:abc')).toBeNull();
    expect(decodeRunCode('XX1:abc:def:C:2026-12-01')).toBeNull();
    expect(decodeRunCode('TR1:abc:def:Q:2026-12-01')).toBeNull();
    expect(decodeRunCode('TR1:abc:def:C:not-a-date')).toBeNull();
  });

  it('score pipeline is deterministic for a fixed run', () => {
    const { seed } = dailySeed('2026-12-01');
    const tide = createTide(seed);
    const zones = generateCurrents(seed);
    const obstacles = generateObstacles(seed);
    const distance = 250;
    const pressure = pressureReading(tide, distance, 0.5, 1.7);
    const score = computeScore(distance, 2, zones.filter((z) => z.x < distance && z.endX > distance).length);
    expect(pressure.total).toBeGreaterThanOrEqual(0);
    expect(pressure.total).toBeLessThanOrEqual(1);
    expect(score.total).toBeGreaterThan(0);
    expect(obstacles.length).toBeGreaterThan(0);
    // Recompute — identical
    expect(computeScore(distance, 2, 1).total).toBe(computeScore(distance, 2, 1).total);
  });
});
