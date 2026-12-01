import { describe, it, expect } from 'vitest';
import { hashString, createRng, dailySeed, todaysDailySeed, isValidDateString, range, intRange } from './seed';

describe('hashString', () => {
  it('is deterministic', () => {
    expect(hashString('tiderunner:2026-12-01')).toBe(hashString('tiderunner:2026-12-01'));
  });
  it('differs for different inputs', () => {
    expect(hashString('a')).not.toBe(hashString('b'));
  });
  it('returns unsigned 32-bit int', () => {
    const h = hashString('x');
    expect(h).toBeGreaterThanOrEqual(0);
    expect(h).toBeLessThanOrEqual(0xffffffff);
    expect(Number.isInteger(h)).toBe(true);
  });
});

describe('createRng', () => {
  it('is deterministic for same seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    for (let i = 0; i < 100; i++) expect(a()).toBe(b());
  });
  it('produces values in [0,1)', () => {
    const rng = createRng(7);
    for (let i = 0; i < 1000; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('differs across seeds', () => {
    const a = createRng(1);
    const b = createRng(2);
    const seqA = Array.from({ length: 10 }, () => a());
    const seqB = Array.from({ length: 10 }, () => b());
    expect(seqA).not.toEqual(seqB);
  });
});

describe('dailySeed', () => {
  it('is deterministic per date', () => {
    expect(dailySeed('2026-12-01')).toEqual(dailySeed('2026-12-01'));
  });
  it('differs across dates', () => {
    expect(dailySeed('2026-12-01').seed).not.toBe(dailySeed('2026-12-02').seed);
  });
  it('throws on invalid date', () => {
    expect(() => dailySeed('2026-13-01')).toThrow();
    expect(() => dailySeed('not-a-date')).toThrow();
    expect(() => dailySeed('2026-02-30')).toThrow();
  });
});

describe('isValidDateString', () => {
  it('accepts valid dates', () => {
    expect(isValidDateString('2026-02-28')).toBe(true);
    expect(isValidDateString('2024-02-29')).toBe(true);
  });
  it('rejects invalid dates', () => {
    expect(isValidDateString('2026-02-29')).toBe(false);
    expect(isValidDateString('2026-12-32')).toBe(false);
  });
});

describe('todaysDailySeed', () => {
  it('matches dailySeed for the UTC date', () => {
    const now = new Date(Date.UTC(2026, 11, 1, 23, 59));
    expect(todaysDailySeed(now)).toEqual(dailySeed('2026-12-01'));
  });
});

describe('range/intRange', () => {
  it('range stays within bounds', () => {
    const rng = createRng(99);
    for (let i = 0; i < 100; i++) {
      const v = range(rng, 2, 5);
      expect(v).toBeGreaterThanOrEqual(2);
      expect(v).toBeLessThan(5);
    }
  });
  it('intRange stays within inclusive bounds', () => {
    const rng = createRng(99);
    for (let i = 0; i < 100; i++) {
      const v = intRange(rng, 1, 3);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(3);
      expect(Number.isInteger(v)).toBe(true);
    }
  });
});
