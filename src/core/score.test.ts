import { describe, it, expect } from 'vitest';
import { createTide } from './tide';
import { pressureReading, computeScore, encodeRunCode, decodeRunCode, runCodeFrom, NEAR_MISS_BONUS, CURRENT_BONUS } from './score';

describe('pressureReading', () => {
  it('returns zero pressure when far above waterline', () => {
    const tide = createTide(123);
    const r = pressureReading(tide, 0, 5, 1.7);
    expect(r.pressure).toBeLessThanOrEqual(0.5);
    expect(r.depth).toBe(0);
    expect(r.total).toBeLessThanOrEqual(1);
  });

  it('returns high pressure when head is at/below waterline', () => {
    const tide = createTide(123);
    const r = pressureReading(tide, 0, 0, 0.1);
    expect(r.pressure).toBeGreaterThan(0.5);
    expect(r.total).toBeGreaterThan(0.5);
  });

  it('is deterministic', () => {
    const tide = createTide(42);
    expect(pressureReading(tide, 10, 0.5, 1.7)).toEqual(pressureReading(tide, 10, 0.5, 1.7));
  });
});

describe('computeScore', () => {
  it('computes distance + near-miss + current bonus', () => {
    const s = computeScore(100, 2, 3);
    expect(s.distance).toBe(100);
    expect(s.nearMiss).toBe(2 * NEAR_MISS_BONUS);
    expect(s.currentBonus).toBe(3 * CURRENT_BONUS);
    expect(s.total).toBe(100 + 2 * NEAR_MISS_BONUS + 3 * CURRENT_BONUS);
  });

  it('floors distance and clamps negatives', () => {
    const s = computeScore(10.9, -1, -2);
    expect(s.distance).toBe(10);
    expect(s.nearMiss).toBe(0);
    expect(s.currentBonus).toBe(0);
  });
});

describe('run code encode/decode', () => {
  it('round-trips', () => {
    const code = runCodeFrom(0x12345678, '2026-12-01', 1234, 'drowned');
    const encoded = encodeRunCode(code);
    const decoded = decodeRunCode(encoded);
    expect(decoded).toEqual(code);
  });

  it('rejects malformed codes', () => {
    expect(decodeRunCode('')).toBeNull();
    expect(decodeRunCode('TR1:abc')).toBeNull();
    expect(decodeRunCode('XX1:abc:def:D:2026-12-01')).toBeNull();
    expect(decodeRunCode('TR1:zzzz:zzzz:Z:2026-12-01')).toBeNull();
    expect(decodeRunCode('TR1:1:1:D:not-a-date')).toBeNull();
  });

  it('encodes all outcomes', () => {
    for (const o of ['completed', 'drowned', 'crashed', 'timeout'] as const) {
      const c = runCodeFrom(1, '2026-12-01', 0, o);
      expect(decodeRunCode(encodeRunCode(c))?.outcome).toBe(o);
    }
  });
});
