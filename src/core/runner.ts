/**
 * Runner physics and input mapping. Pure TypeScript — no DOM/Canvas imports.
 */
import type { CurrentZone, RunnerInput, RunnerState, TideModel } from './types';
import { currentLateralForce, currentSpeedFactor, waterlineAt } from './tide';

export interface RunnerConfig {
  /** Base forward speed m/s. */
  baseSpeed: number;
  /** Gravity m/s^2. */
  gravity: number;
  /** Jump velocity m/s. */
  jumpVelocity: number;
  /** Lateral acceleration m/s^2 from input. */
  lateralAccel: number;
  /** Max lateral position (meters from center). */
  maxLateral: number;
  /** Max lateral speed m/s. */
  maxLateralSpeed: number;
  /** Slide duration (seconds). */
  slideDuration: number;
  /** Runner height standing (meters). */
  standHeight: number;
  /** Runner height sliding (meters). */
  slideHeight: number;
  /** Width of the track (meters). */
  trackWidth: number;
}

export const DEFAULT_RUNNER_CONFIG: RunnerConfig = {
  baseSpeed: 7,
  gravity: 22,
  jumpVelocity: 8.5,
  lateralAccel: 30,
  maxLateral: 2.2,
  maxLateralSpeed: 6,
  slideDuration: 0.7,
  standHeight: 1.7,
  slideHeight: 0.8,
  trackWidth: 5,
};

export interface Runner extends RunnerState {
  slideTimer: number;
  lateralVel: number;
  input: { left: boolean; right: boolean };
}

export function createRunner(config: RunnerConfig = DEFAULT_RUNNER_CONFIG): Runner {
  return {
    distance: 0,
    lateral: 0,
    height: 0,
    vy: 0,
    vx: config.baseSpeed,
    grounded: true,
    sliding: false,
    alive: true,
    slideTimer: 0,
    lateralVel: 0,
    input: { left: false, right: false },
  };
}

/** Apply a discrete input event. */
export function applyInput(runner: Runner, input: RunnerInput): Runner {
  const r = { ...runner, input: { ...runner.input } };
  switch (input.type) {
    case 'jump':
      if (r.alive && r.grounded) {
        r.vy = DEFAULT_JUMP_VELOCITY_FALLBACK;
        r.grounded = false;
      }
      break;
    case 'slide':
      if (r.alive && r.grounded) {
        r.sliding = true;
        r.slideTimer = 0.7;
      }
      break;
    case 'left':
      r.input.left = true;
      break;
    case 'right':
      r.input.right = true;
      break;
    case 'release':
      r.input.left = false;
      r.input.right = false;
      break;
  }
  return r;
}

// Fallback used only when config isn't threaded through applyInput; physics step uses config.
const DEFAULT_JUMP_VELOCITY_FALLBACK = 8.5;

export function applyInputWithConfig(runner: Runner, input: RunnerInput, config: RunnerConfig = DEFAULT_RUNNER_CONFIG): Runner {
  const r = { ...runner, input: { ...runner.input } };
  switch (input.type) {
    case 'jump':
      if (r.alive && r.grounded) {
        r.vy = config.jumpVelocity;
        r.grounded = false;
        r.sliding = false;
        r.slideTimer = 0;
      }
      break;
    case 'slide':
      if (r.alive && r.grounded) {
        r.sliding = true;
        r.slideTimer = config.slideDuration;
      }
      break;
    case 'left':
      r.input.left = true;
      break;
    case 'right':
      r.input.right = true;
      break;
    case 'release':
      r.input.left = false;
      r.input.right = false;
      break;
  }
  return r;
}

/** Runner height (meters) given current state. */
export function runnerHeight(r: Runner, config: RunnerConfig = DEFAULT_RUNNER_CONFIG): number {
  return r.sliding ? config.slideHeight : config.standHeight;
}

/** Advance the runner by dt seconds. */
export function stepRunner(
  runner: Runner,
  dt: number,
  config: RunnerConfig = DEFAULT_RUNNER_CONFIG,
  zone: CurrentZone | null = null,
  tide: TideModel | null = null,
): Runner {
  if (!runner.alive || dt <= 0) return runner;
  const r: Runner = { ...runner, input: { ...runner.input } };

  // Slide timer
  if (r.sliding) {
    r.slideTimer -= dt;
    if (r.slideTimer <= 0) {
      r.sliding = false;
      r.slideTimer = 0;
    }
  }

  // Lateral input
  let lateralAccel = 0;
  if (r.input.left) lateralAccel -= config.lateralAccel;
  if (r.input.right) lateralAccel += config.lateralAccel;
  if (zone) lateralAccel += currentLateralForce(zone);
  r.lateralVel += lateralAccel * dt;
  // Damping
  r.lateralVel *= Math.max(0, 1 - 4 * dt);
  r.lateralVel = Math.max(-config.maxLateralSpeed, Math.min(config.maxLateralSpeed, r.lateralVel));
  r.lateral += r.lateralVel * dt;
  const maxLat = Math.min(config.maxLateral, config.trackWidth / 2 - 0.3);
  if (r.lateral < -maxLat) { r.lateral = -maxLat; r.lateralVel = Math.max(0, r.lateralVel); }
  if (r.lateral > maxLat) { r.lateral = maxLat; r.lateralVel = Math.min(0, r.lateralVel); }

  // Vertical physics
  if (!r.grounded) {
    r.vy -= config.gravity * dt;
    r.height += r.vy * dt;
    if (r.height <= 0) {
      r.height = 0;
      r.vy = 0;
      r.grounded = true;
    }
  }

  // Forward speed
  const speedFactor = zone ? currentSpeedFactor(zone) : 1.0;
  r.vx = config.baseSpeed * speedFactor;
  r.distance += r.vx * dt;

  // Drowning: waterline above runner's head
  if (tide) {
    const wl = waterlineAt(tide, r.distance);
    const head = r.height + runnerHeight(r, config);
    if (wl >= head + 0.05) {
      r.alive = false;
    }
  }

  return r;
}

/** Collision check against an obstacle rect (runner is a vertical capsule at lateral position). */
export function collidesWith(r: Runner, obstacle: { x: number; y: number; w: number; h: number }, config: RunnerConfig = DEFAULT_RUNNER_CONFIG): boolean {
  const runnerW = 0.5;
  const runnerH = runnerHeight(r, config);
  const rx = r.distance - runnerW / 2;
  const ry = r.height;
  const ox = obstacle.x;
  const oy = obstacle.y;
  // Runner occupies [rx, rx+runnerW] x [ry, ry+runnerH]; obstacle [ox, ox+w] x [oy, oy+h]
  return rx < ox + obstacle.w && rx + runnerW > ox && ry < oy + obstacle.h && ry + runnerH > oy;
}

/** Mark runner dead (crashed). */
export function killRunner(r: Runner): Runner {
  return { ...r, alive: false };
}
