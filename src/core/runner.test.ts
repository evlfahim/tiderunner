import { describe, it, expect } from 'vitest';
import {
  createRunner, applyInput, applyInputWithConfig, stepRunner, runnerHeight,
  collidesWith, killRunner, DEFAULT_RUNNER_CONFIG,
} from './runner';
import type { CurrentZone } from './types';

describe('createRunner', () => {
  it('creates a grounded alive runner at origin', () => {
    const r = createRunner();
    expect(r.distance).toBe(0);
    expect(r.lateral).toBe(0);
    expect(r.height).toBe(0);
    expect(r.grounded).toBe(true);
    expect(r.alive).toBe(true);
    expect(r.vx).toBe(DEFAULT_RUNNER_CONFIG.baseSpeed);
  });
});

describe('applyInput', () => {
  it('jump sets vy and ungrounds', () => {
    const r = applyInput(createRunner(), { type: 'jump' });
    expect(r.grounded).toBe(false);
    expect(r.vy).toBeGreaterThan(0);
  });

  it('jump while airborne does nothing', () => {
    const r0 = createRunner();
    const r1 = applyInput(r0, { type: 'jump' });
    const vy = r1.vy;
    const r2 = applyInput(r1, { type: 'jump' });
    expect(r2.vy).toBe(vy);
  });

  it('slide sets sliding and timer', () => {
    const r = applyInput(createRunner(), { type: 'slide' });
    expect(r.sliding).toBe(true);
    expect(r.slideTimer).toBeGreaterThan(0);
  });

  it('left/right/release toggle input flags', () => {
    let r = createRunner();
    r = applyInput(r, { type: 'left' });
    expect(r.input.left).toBe(true);
    r = applyInput(r, { type: 'release' });
    expect(r.input.left).toBe(false);
    expect(r.input.right).toBe(false);
  });

  it('applyInputWithConfig uses config jump velocity', () => {
    const cfg = { ...DEFAULT_RUNNER_CONFIG, jumpVelocity: 12 };
    const r = applyInputWithConfig(createRunner(cfg), { type: 'jump' }, cfg);
    expect(r.vy).toBe(12);
  });
});

describe('stepRunner', () => {
  it('advances distance by vx*dt', () => {
    const r = stepRunner(createRunner(), 0.5);
    expect(r.distance).toBeCloseTo(DEFAULT_RUNNER_CONFIG.baseSpeed * 0.5, 5);
  });

  it('applies gravity and lands', () => {
    let r = applyInput(createRunner(), { type: 'jump' });
    for (let i = 0; i < 200; i++) r = stepRunner(r, 1 / 60);
    expect(r.grounded).toBe(true);
    expect(r.height).toBe(0);
  });

  it('lateral input moves runner', () => {
    let r = applyInput(createRunner(), { type: 'right' });
    for (let i = 0; i < 30; i++) r = stepRunner(r, 1 / 60);
    expect(r.lateral).toBeGreaterThan(0);
  });

  it('clamps lateral position', () => {
    let r = applyInput(createRunner(), { type: 'right' });
    for (let i = 0; i < 600; i++) r = stepRunner(r, 1 / 60);
    expect(r.lateral).toBeLessThanOrEqual(DEFAULT_RUNNER_CONFIG.maxLateral + 1e-6);
  });

  it('slide timer expires', () => {
    let r = applyInput(createRunner(), { type: 'slide' });
    expect(r.sliding).toBe(true);
    for (let i = 0; i < 60; i++) r = stepRunner(r, 1 / 60);
    expect(r.sliding).toBe(false);
  });

  it('boost zone increases speed', () => {
    const zone: CurrentZone = { x: 0, endX: 100, direction: 'up', strength: 2, kind: 'boost' };
    const r = stepRunner(createRunner(), 0.5, DEFAULT_RUNNER_CONFIG, zone);
    expect(r.vx).toBeCloseTo(DEFAULT_RUNNER_CONFIG.baseSpeed * 1.25, 5);
  });

  it('slow zone decreases speed', () => {
    const zone: CurrentZone = { x: 0, endX: 100, direction: 'left', strength: 2, kind: 'slow' };
    const r = stepRunner(createRunner(), 0.5, DEFAULT_RUNNER_CONFIG, zone);
    expect(r.vx).toBeCloseTo(DEFAULT_RUNNER_CONFIG.baseSpeed * 0.75, 5);
  });

  it('current lateral force pushes runner', () => {
    const zone: CurrentZone = { x: 0, endX: 100, direction: 'right', strength: 5, kind: 'push' };
    let r = createRunner();
    for (let i = 0; i < 30; i++) r = stepRunner(r, 1 / 60, DEFAULT_RUNNER_CONFIG, zone);
    expect(r.lateral).toBeGreaterThan(0);
  });

  it('drowns when waterline reaches head', () => {
    const tide = { baseLevel: 2, riseRate: 0, maxLevel: 2 };
    const r = stepRunner(createRunner(), 0.1, DEFAULT_RUNNER_CONFIG, null, tide);
    expect(r.alive).toBe(false);
  });

  it('does not advance when dead', () => {
    const r = killRunner(createRunner());
    const r2 = stepRunner(r, 0.5);
    expect(r2.distance).toBe(0);
  });
});

describe('runnerHeight / collidesWith', () => {
  it('standing vs sliding height', () => {
    const r = createRunner();
    expect(runnerHeight(r)).toBe(DEFAULT_RUNNER_CONFIG.standHeight);
    const s = applyInput(r, { type: 'slide' });
    expect(runnerHeight(s)).toBe(DEFAULT_RUNNER_CONFIG.slideHeight);
  });

  it('collides with obstacle in path', () => {
    const r = createRunner();
    expect(collidesWith(r, { x: 0.2, y: 0, w: 0.5, h: 1 })).toBe(true);
  });

  it('no collision when jumping over', () => {
    let r = applyInput(createRunner(), { type: 'jump' });
    r = { ...r, height: 1.5 };
    expect(collidesWith(r, { x: 0.2, y: 0, w: 0.5, h: 0.5 })).toBe(false);
  });
});
