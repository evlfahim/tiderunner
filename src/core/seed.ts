/**
 * Seeded RNG and daily seed derivation. Pure TypeScript — no DOM/Canvas imports.
 */
import type { DailySeed, Seed } from './types';

/** FNV-1a 32-bit hash of a string. */
export function hashString(str: string): Seed {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32 PRNG — deterministic 32-bit generator. */
export function createRng(seed: Seed): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Validate YYYY-MM-DD format. */
export function isValidDateString(date: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return false;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

/** Derive the daily seed for a YYYY-MM-DD date string. */
export function dailySeed(date: string): DailySeed {
  if (!isValidDateString(date)) {
    throw new Error(`Invalid date string: ${date}`);
  }
  return { date, seed: hashString(`tiderunner:${date}`) };
}

/** Today's daily seed (UTC). */
export function todaysDailySeed(now: Date = new Date()): DailySeed {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return dailySeed(`${y}-${m}-${d}`);
}

/** Convenience: random float in [min, max) from an rng. */
export function range(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min);
}

/** Convenience: integer in [min, max] from an rng. */
export function intRange(rng: () => number, min: number, max: number): number {
  return Math.floor(range(rng, min, max + 1));
}
