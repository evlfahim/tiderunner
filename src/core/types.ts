/**
 * TideRunner core types. Pure TypeScript — no DOM/Canvas imports.
 */

/** A 32-bit unsigned seed. */
export type Seed = number;

/** Axis-aligned rectangles in world units (meters). */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Direction of a current zone. */
export type CurrentDirection = 'left' | 'right' | 'up' | 'down';

/** A zone of water current that pushes the runner. */
export interface CurrentZone {
  /** World x-range start (meters). */
  x: number;
  /** World x-range end (meters). */
  endX: number;
  direction: CurrentDirection;
  /** Strength in m/s^2 (or m/s for horizontal push). */
  strength: number;
  /** Label for debugging/UI. */
  kind: 'push' | 'slow' | 'boost';
}

/** Tide model: waterline height over distance. */
export interface TideModel {
  /** Base waterline height at distance 0 (meters above ground). */
  baseLevel: number;
  /** Rate of rise per meter of distance (meters per meter). */
  riseRate: number;
  /** Maximum waterline height (meters). */
  maxLevel: number;
}

/** An obstacle on the track. */
export interface Obstacle {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'rock' | 'buoy' | 'pillar';
}

/** Runner state. */
export interface RunnerState {
  /** Distance along track (meters). */
  distance: number;
  /** Lateral position (meters, 0 = center lane). */
  lateral: number;
  /** Vertical position above ground (meters). */
  height: number;
  /** Vertical velocity (m/s). */
  vy: number;
  /** Horizontal velocity (m/s). */
  vx: number;
  /** Whether the runner is grounded. */
  grounded: boolean;
  /** Whether the runner is sliding. */
  sliding: boolean;
  /** Whether the runner is alive. */
  alive: boolean;
}

/** Input events for the runner. */
export type RunnerInput =
  | { type: 'jump' }
  | { type: 'slide' }
  | { type: 'left' }
  | { type: 'right' }
  | { type: 'release' };

/** Pressure meter reading. */
export interface PressureReading {
  /** 0..1 pressure from waterline proximity. */
  pressure: number;
  /** 0..1 pressure from depth below waterline. */
  depth: number;
  /** Combined 0..1. */
  total: number;
}

/** Score breakdown for a run. */
export interface ScoreBreakdown {
  distance: number;
  nearMiss: number;
  currentBonus: number;
  total: number;
}

/** Outcome of a run. */
export type RunOutcome = 'completed' | 'drowned' | 'crashed' | 'timeout';

/** Encoded run code payload. */
export interface RunCode {
  seed: Seed;
  score: number;
  outcome: RunOutcome;
  date: string; // YYYY-MM-DD
}

/** Full run result. */
export interface RunResult {
  seed: Seed;
  date: string;
  distance: number;
  score: ScoreBreakdown;
  outcome: RunOutcome;
  pressure: PressureReading;
}

/** Daily seed info. */
export interface DailySeed {
  date: string; // YYYY-MM-DD
  seed: Seed;
}
