/**
 * TideRunner game loop, input, and lifecycle. UI layer.
 */
import { todaysDailySeed } from '../core/seed';
import { createTide, generateCurrents, currentAt } from '../core/tide';
import { generateObstacles, obstaclesNear, trackLength } from '../core/track';
import {
  createRunner, applyInputWithConfig, stepRunner, collidesWith, killRunner,
  DEFAULT_RUNNER_CONFIG, type Runner,
} from '../core/runner';
import { pressureReading, computeScore, encodeRunCode, runCodeFrom } from '../core/score';
import type { RunOutcome, ScoreBreakdown } from '../core/types';
import { Renderer } from './render';
import { createStorage, type StoredRun } from './storage';

const STORAGE_KEY = 'tiderunner:muted';
const REDUCED_KEY = 'tiderunner:reduced-motion';

interface GameState {
  runner: Runner;
  tide: ReturnType<typeof createTide>;
  zones: ReturnType<typeof generateCurrents>;
  obstacles: ReturnType<typeof generateObstacles>;
  length: number;
  seed: number;
  date: string;
  paused: boolean;
  outcome: RunOutcome | null;
  time: number;
  nearMiss: number;
  currentZoneCount: number;
  visitedZones: Set<number>;
  passedObstacles: Set<string>;
  score: ScoreBreakdown;
  pressure: ReturnType<typeof pressureReading>;
  runCode: string | null;
}

class TinyAudio {
  private ctx: AudioContext | null = null;
  muted = false;
  constructor() {
    try { this.muted = localStorage.getItem(STORAGE_KEY) === '1'; } catch { /* ignore */ }
  }
  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }
  beep(freq: number, dur = 0.08, type: OscillatorType = 'sine', gain = 0.05): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + dur);
  }
  jump(): void { this.beep(520, 0.09, 'triangle'); }
  slide(): void { this.beep(240, 0.07, 'triangle'); }
  crash(): void { this.beep(110, 0.25, 'sawtooth', 0.08); }
  drown(): void { this.beep(180, 0.4, 'sine', 0.08); }
  zone(): void { this.beep(760, 0.06, 'sine', 0.03); }
  toggleMute(): boolean {
    this.muted = !this.muted;
    try { localStorage.setItem(STORAGE_KEY, this.muted ? '1' : '0'); } catch { /* ignore */ }
    return this.muted;
  }
}

function createGame(): GameState {
  const { date, seed } = todaysDailySeed();
  const tide = createTide(seed);
  const zones = generateCurrents(seed);
  const obstacles = generateObstacles(seed);
  const length = trackLength(seed);
  const runner = createRunner(DEFAULT_RUNNER_CONFIG);
  return {
    runner, tide, zones, obstacles, length, seed, date,
    paused: false, outcome: null, time: 0,
    nearMiss: 0, currentZoneCount: 0,
    visitedZones: new Set(), passedObstacles: new Set(),
    score: computeScore(0, 0, 0),
    pressure: pressureReading(tide, 0, 0, DEFAULT_RUNNER_CONFIG.standHeight),
    runCode: null,
  };
}

function main(): void {
  const canvas = document.getElementById('game') as HTMLCanvasElement | null;
  if (!canvas) throw new Error('Canvas #game not found');
  const runCodeEl = document.getElementById('run-code');
  const bestEl = document.getElementById('best-run');
  const storage = createStorage();
  const renderer = new Renderer(canvas);
  const audio = new TinyAudio();
  const statusEl = document.getElementById('status');
  let statusTimer = 0;
  const announce = (msg: string, ms = 2500): void => {
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.classList.add('visible');
    window.clearTimeout(statusTimer);
    statusTimer = window.setTimeout(() => statusEl.classList.remove('visible'), ms);
  };

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = reducedMotionQuery.matches;
  try {
    const stored = localStorage.getItem(REDUCED_KEY);
    if (stored === '1') reducedMotion = true;
    if (stored === '0') reducedMotion = false;
  } catch { /* ignore */ }

  let game = createGame();

  const btnPause = document.getElementById('btn-pause');
  const btnMute = document.getElementById('btn-mute');
  const btnMotion = document.getElementById('btn-motion');
  const btnRestart = document.getElementById('btn-restart');
  const syncToolbar = (): void => {
    btnPause?.setAttribute('aria-pressed', game.paused ? 'true' : 'false');
    btnMute?.setAttribute('aria-pressed', audio.muted ? 'true' : 'false');
    btnMotion?.setAttribute('aria-pressed', reducedMotion ? 'true' : 'false');
    btnMute?.setAttribute('aria-label', audio.muted ? 'Unmute sound' : 'Mute sound');
    btnMotion?.setAttribute('aria-label', reducedMotion ? 'Disable reduced motion' : 'Enable reduced motion');
  };

  const showRunCode = (code: string | null): void => {
    if (!runCodeEl) return;
    if (code) { runCodeEl.textContent = code; runCodeEl.style.display = 'block'; }
    else runCodeEl.style.display = 'none';
  };

  const showBest = (best: StoredRun | null, daily: StoredRun | null): void => {
    if (!bestEl) return;
    if (!best && !daily) { bestEl.style.display = 'none'; return; }
    const parts: string[] = [];
    if (best) parts.push(`Best ${best.score} (${best.date})`);
    if (daily) parts.push(`Today ${daily.score}`);
    bestEl.textContent = parts.join(' · ');
    bestEl.style.display = 'block';
  };

  const refreshBest = (): void => {
    showBest(storage.loadBest(), storage.loadDaily(game.date));
  };
  refreshBest();

  const finalize = (outcome: RunOutcome): void => {
    if (game.outcome) return;
    game.outcome = outcome;
    game.score = computeScore(game.runner.distance, game.nearMiss, game.currentZoneCount);
    game.runCode = encodeRunCode(runCodeFrom(game.seed, game.date, game.score.total, outcome));
    showRunCode(game.runCode);
    storage.recordRun({
      date: game.date,
      seed: game.seed,
      score: game.score.total,
      distance: game.runner.distance,
      outcome,
      runCode: game.runCode,
      timestamp: Date.now(),
    });
    refreshBest();
    if (outcome === 'crashed') audio.crash();
    else if (outcome === 'drowned') audio.drown();
    announce(`Run finished: ${outcome}. Score ${game.score.total}.`, 5000);
    syncToolbar();
  };

  const restart = (): void => {
    game = createGame();
    showRunCode(null);
    announce('Run restarted.');
    syncToolbar();
  };

  const togglePause = (): void => {
    if (game.outcome) return;
    game.paused = !game.paused;
    announce(game.paused ? 'Paused' : 'Resumed', 1200);
    syncToolbar();
  };

  const toggleMute = (): void => {
    const m = audio.toggleMute();
    announce(m ? 'Sound off' : 'Sound on', 1200);
    syncToolbar();
  };

  const toggleReducedMotion = (): void => {
    reducedMotion = !reducedMotion;
    try { localStorage.setItem(REDUCED_KEY, reducedMotion ? '1' : '0'); } catch { /* ignore */ }
    announce(reducedMotion ? 'Reduced motion on' : 'Reduced motion off', 1200);
    syncToolbar();
  };

  const doJump = (): void => {
    if (game.paused || game.outcome) return;
    game.runner = applyInputWithConfig(game.runner, { type: 'jump' }, DEFAULT_RUNNER_CONFIG);
    if (!game.runner.grounded) audio.jump();
  };
  const doSlide = (): void => {
    if (game.paused || game.outcome) return;
    game.runner = applyInputWithConfig(game.runner, { type: 'slide' }, DEFAULT_RUNNER_CONFIG);
    if (game.runner.sliding) audio.slide();
  };
  const setLateral = (dir: 'left' | 'right', down: boolean): void => {
    if (game.paused || game.outcome) return;
    if (down) {
      game.runner = applyInputWithConfig(game.runner, { type: dir }, DEFAULT_RUNNER_CONFIG);
    } else {
      // release only this direction
      const r = { ...game.runner, input: { ...game.runner.input } };
      r.input[dir] = false;
      game.runner = r;
    }
  };

  // Keyboard
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    switch (e.code) {
      case 'Space': case 'ArrowUp': case 'KeyW':
        e.preventDefault(); doJump(); break;
      case 'ArrowDown': case 'KeyS':
        e.preventDefault(); doSlide(); break;
      case 'ArrowLeft': case 'KeyA':
        e.preventDefault(); setLateral('left', true); break;
      case 'ArrowRight': case 'KeyD':
        e.preventDefault(); setLateral('right', true); break;
      case 'KeyP': togglePause(); break;
      case 'KeyR': restart(); break;
      case 'KeyM': toggleMute(); break;
      case 'KeyV': toggleReducedMotion(); break;
      case 'Enter':
        if (game.outcome) restart(); else togglePause();
        break;
    }
  });
  window.addEventListener('keyup', (e) => {
    switch (e.code) {
      case 'ArrowLeft': case 'KeyA': setLateral('left', false); break;
      case 'ArrowRight': case 'KeyD': setLateral('right', false); break;
    }
  });

  // Touch buttons
  const bindHold = (id: string, down: () => void, up: () => void): void => {
    const el = document.getElementById(id);
    if (!el) return;
    const onDown = (e: Event): void => { e.preventDefault(); down(); };
    const onUp = (e: Event): void => { e.preventDefault(); up(); };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointerleave', onUp);
    el.addEventListener('pointercancel', onUp);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  bindHold('btn-jump', doJump, () => {});
  bindHold('btn-slide', doSlide, () => {});
  bindHold('btn-left', () => setLateral('left', true), () => setLateral('left', false));
  bindHold('btn-right', () => setLateral('right', true), () => setLateral('right', false));

  btnPause?.addEventListener('click', togglePause);
  btnMute?.addEventListener('click', toggleMute);
  btnMotion?.addEventListener('click', toggleReducedMotion);
  btnRestart?.addEventListener('click', restart);
  syncToolbar();

  // Tap canvas to pause/resume
  canvas.addEventListener('pointerdown', () => {
    if (game.outcome) { restart(); return; }
    togglePause();
  });

  const onResize = (): void => renderer.resize();
  window.addEventListener('resize', onResize);
  reducedMotionQuery.addEventListener?.('change', (e) => {
    if (localStorage.getItem(REDUCED_KEY) === null) reducedMotion = e.matches;
  });

  let last = performance.now();
  let raf = 0;

  const frame = (now: number): void => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (!game.paused && !game.outcome) {
      game.time += dt;
      const zone = currentAt(game.zones, game.runner.distance);
      game.runner = stepRunner(game.runner, dt, DEFAULT_RUNNER_CONFIG, zone, game.tide);

      // Zone bonus
      if (zone) {
        const idx = game.zones.indexOf(zone);
        if (!game.visitedZones.has(idx)) {
          game.visitedZones.add(idx);
          game.currentZoneCount++;
          audio.zone();
        }
      }

      // Obstacle collisions and near-miss
      const nearby = obstaclesNear(game.obstacles, game.runner.distance, 2, 2);
      for (const o of nearby) {
        if (collidesWith(game.runner, o, DEFAULT_RUNNER_CONFIG)) {
          game.runner = killRunner(game.runner);
          finalize('crashed');
          break;
        }
      }
      if (!game.outcome) {
        for (const o of game.obstacles) {
          if (game.passedObstacles.has(o.id)) continue;
          if (o.x + o.w < game.runner.distance - 0.5) {
            game.passedObstacles.add(o.id);
            const top = o.y + o.h;
            const clearance = game.runner.height + 0.2;
            if (clearance < top + 0.6 && game.runner.height < top) {
              game.nearMiss++;
            }
          }
        }
      }

      // Drowning
      if (!game.outcome && !game.runner.alive) {
        finalize('drowned');
      }

      // Track end
      if (!game.outcome && game.runner.distance >= game.length) {
        finalize('completed');
      }

      game.score = computeScore(game.runner.distance, game.nearMiss, game.currentZoneCount);
      game.pressure = pressureReading(game.tide, game.runner.distance, game.runner.height,
        game.runner.sliding ? DEFAULT_RUNNER_CONFIG.slideHeight : DEFAULT_RUNNER_CONFIG.standHeight);
    }

    renderer.render({
      runner: game.runner,
      tide: game.tide,
      obstacles: obstaclesNear(game.obstacles, game.runner.distance, 5, 40),
      zones: game.zones,
      pressure: game.pressure,
      score: game.score,
      date: game.date,
      paused: game.paused,
      reducedMotion,
      time: game.time,
      outcome: game.outcome,
    });

    raf = requestAnimationFrame(frame);
  };

  raf = requestAnimationFrame(frame);

  // Expose for debugging
  (window as unknown as { __tiderunner?: unknown }).__tiderunner = {
    getState: () => ({
      distance: game.runner.distance,
      score: game.score.total,
      outcome: game.outcome,
      date: game.date,
      seed: game.seed,
      runCode: game.runCode,
    }),
    restart,
  };

  // Cleanup on unload
  window.addEventListener('beforeunload', () => cancelAnimationFrame(raf));
}

main();
