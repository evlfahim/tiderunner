/**
 * Scoring, pressure, and run-code encoding. Pure TypeScript — no DOM/Canvas imports.
 */
import type { PressureReading, RunCode, RunOutcome, ScoreBreakdown, Seed, TideModel } from './types';
import { waterlineAt, depthAt } from './tide';

/** Near-miss bonus per obstacle grazed closely. */
export const NEAR_MISS_BONUS = 25;
/** Bonus per current zone entered. */
export const CURRENT_BONUS = 10;
/** Points per meter of distance. */
export const DISTANCE_POINTS_PER_METER = 1;

/** Compute pressure reading for a runner at a distance/height. */
export function pressureReading(
  tide: TideModel,
  distance: number,
  height: number,
  runnerHeight: number,
): PressureReading {
  const wl = waterlineAt(tide, distance);
  const head = height + runnerHeight;
  // Proximity: 1 when head is at/below waterline, 0 when well above.
  const gap = head - wl;
  const proximity = gap <= 0 ? 1 : Math.max(0, 1 - gap / 1.5);
  // Depth: how deep the runner's feet are below the waterline, normalized by 1m.
  const depth = depthAt(tide, distance, height);
  const depthPressure = Math.min(1, depth / 1.0);
  const total = Math.min(1, proximity * 0.6 + depthPressure * 0.4);
  return { pressure: round3(proximity), depth: round3(depthPressure), total: round3(total) };
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/** Compute the score breakdown for a run. */
export function computeScore(distance: number, nearMissCount: number, currentZoneCount: number): ScoreBreakdown {
  const distancePts = Math.floor(Math.max(0, distance) * DISTANCE_POINTS_PER_METER);
  const nearMiss = Math.max(0, Math.floor(nearMissCount)) * NEAR_MISS_BONUS;
  const currentBonus = Math.max(0, Math.floor(currentZoneCount)) * CURRENT_BONUS;
  return {
    distance: distancePts,
    nearMiss,
    currentBonus,
    total: distancePts + nearMiss + currentBonus,
  };
}

const OUTCOME_CHARS: Record<RunOutcome, string> = {
  completed: 'C',
  drowned: 'D',
  crashed: 'X',
  timeout: 'T',
};
const CHAR_OUTCOMES: Record<string, RunOutcome> = {
  C: 'completed',
  D: 'drowned',
  X: 'crashed',
  T: 'timeout',
};

/** Encode a run code (compact, shareable). */
export function encodeRunCode(code: RunCode): string {
  const seedPart = (code.seed >>> 0).toString(36);
  const scorePart = Math.max(0, Math.floor(code.score)).toString(36);
  const outcomePart = OUTCOME_CHARS[code.outcome];
  if (!outcomePart) throw new Error(`Unknown outcome: ${code.outcome}`);
  return `TR1:${seedPart}:${scorePart}:${outcomePart}:${code.date}`;
}

/** Decode a run code. Returns null if malformed. */
export function decodeRunCode(code: string): RunCode | null {
  if (typeof code !== 'string') return null;
  const parts = code.trim().split(':');
  if (parts.length !== 5 || parts[0] !== 'TR1') return null;
  const seed = parseInt(parts[1], 36);
  const score = parseInt(parts[2], 36);
  const outcome = CHAR_OUTCOMES[parts[3]];
  const date = parts[4];
  if (!Number.isFinite(seed) || seed < 0 || seed > 0xffffffff) return null;
  if (!Number.isFinite(score) || score < 0) return null;
  if (!outcome) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return { seed: seed >>> 0, score: Math.floor(score), outcome, date };
}

/** Build a RunCode from a run summary. */
export function runCodeFrom(seed: Seed, date: string, score: number, outcome: RunOutcome): RunCode {
  return { seed: seed >>> 0, score: Math.max(0, Math.floor(score)), outcome, date };
}
