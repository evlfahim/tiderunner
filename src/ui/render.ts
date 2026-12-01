/**
 * Canvas 2D renderer and HUD for TideRunner.
 * UI layer — may import DOM/Canvas; core stays pure.
 */
import type { CurrentZone, Obstacle, PressureReading, ScoreBreakdown, TideModel } from '../core/types';
import { waterlineAt } from '../core/tide';
import { runnerHeight, type Runner } from '../core/runner';

export interface RenderState {
  runner: Runner;
  tide: TideModel;
  obstacles: Obstacle[];
  zones: CurrentZone[];
  pressure: PressureReading;
  score: ScoreBreakdown;
  date: string;
  paused: boolean;
  reducedMotion: boolean;
  time: number; // seconds since run start (for wave animation)
  outcome: string | null;
}

const WORLD_SCALE = 40; // px per meter (vertical)
const VIEW_METERS = 14; // visible world width in meters

export class Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 0;
  private height = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.resize();
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(1, Math.floor(rect.width));
    this.height = Math.max(1, Math.floor(rect.height));
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private groundY(): number {
    return this.height * 0.78;
  }

  private pxPerMeter(): number {
    return (this.height * 0.55) / 3.0; // 3m of vertical world ≈ 55% of canvas
  }

  private worldToScreenX(worldX: number, runnerDistance: number): number {
    const px = this.pxPerMeter();
    const runnerScreenX = this.width * 0.3;
    return runnerScreenX + (worldX - runnerDistance) * px;
  }

  private worldToScreenY(height: number): number {
    return this.groundY() - height * this.pxPerMeter();
  }

  render(state: RenderState): void {
    const { ctx, width, height } = this;
    const px = this.pxPerMeter();
    const groundY = this.groundY();
    const runner = state.runner;

    // Sky
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, '#0b1e3a');
    sky.addColorStop(0.6, '#14406b');
    sky.addColorStop(1, '#1f5d7a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, groundY);

    // Sun / moon glow
    ctx.save();
    ctx.globalAlpha = 0.5;
    const sunX = width * 0.78, sunY = height * 0.18, sunR = Math.min(width, height) * 0.09;
    const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunR * 2.4);
    glow.addColorStop(0, '#ffd98a');
    glow.addColorStop(0.4, 'rgba(255,217,138,0.35)');
    glow.addColorStop(1, 'rgba(255,217,138,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - sunR * 2.4, sunY - sunR * 2.4, sunR * 4.8, sunR * 4.8);
    ctx.restore();

    // Ground
    ctx.fillStyle = '#2a3b2e';
    ctx.fillRect(0, groundY, width, height - groundY);
    ctx.fillStyle = '#3d5240';
    ctx.fillRect(0, groundY, width, 4);

    // Current zones (behind runner)
    for (const z of state.zones) {
      const x0 = this.worldToScreenX(z.x, runner.distance);
      const x1 = this.worldToScreenX(z.endX, runner.distance);
      if (x1 < 0 || x0 > width) continue;
      const alpha = z.kind === 'boost' ? 0.16 : z.kind === 'slow' ? 0.12 : 0.1;
      ctx.fillStyle = z.direction === 'left' ? `rgba(90,200,255,${alpha})` : z.direction === 'right' ? `rgba(120,255,170,${alpha})` : `rgba(255,220,120,${alpha})`;
      ctx.fillRect(Math.max(0, x0), 0, Math.min(width, x1) - Math.max(0, x0), groundY);
      // chevrons
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      const dir = z.direction === 'left' ? -1 : z.direction === 'right' ? 1 : 0;
      if (dir !== 0) {
        const step = 46;
        for (let x = Math.max(0, x0) + 12; x < Math.min(width, x1) - 12; x += step) {
          const cy = groundY - 30;
          ctx.beginPath();
          ctx.moveTo(x, cy - 8);
          ctx.lineTo(x + 10 * dir, cy);
          ctx.lineTo(x, cy + 8);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // Tide water
    const wl = waterlineAt(state.tide, runner.distance);
    const waterTop = this.worldToScreenY(wl);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, height);
    const waveAmp = state.reducedMotion ? 0 : 3;
    const t = state.reducedMotion ? 0 : state.time * 2.2;
    for (let x = 0; x <= width; x += 8) {
      const worldX = runner.distance + (x - width * 0.3) / px;
      const localWl = waterlineAt(state.tide, Math.max(0, worldX));
      const y = this.worldToScreenY(localWl) + Math.sin(x * 0.03 + t) * waveAmp;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    const waterGrad = ctx.createLinearGradient(0, waterTop, 0, height);
    waterGrad.addColorStop(0, 'rgba(38,150,200,0.85)');
    waterGrad.addColorStop(1, 'rgba(10,60,110,0.95)');
    ctx.fillStyle = waterGrad;
    ctx.fill();
    // waterline highlight
    ctx.strokeStyle = 'rgba(180,230,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= width; x += 8) {
      const worldX = runner.distance + (x - width * 0.3) / px;
      const localWl = waterlineAt(state.tide, Math.max(0, worldX));
      const y = this.worldToScreenY(localWl) + Math.sin(x * 0.03 + t) * waveAmp;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    // Obstacles
    for (const o of state.obstacles) {
      const x = this.worldToScreenX(o.x, runner.distance);
      const w = o.w * px;
      if (x + w < -20 || x > width + 20) continue;
      const y = this.worldToScreenY(o.y + o.h);
      const h = o.h * px;
      if (o.kind === 'rock') {
        ctx.fillStyle = '#5a5f6b';
        ctx.beginPath();
        ctx.moveTo(x, y + h);
        ctx.lineTo(x + w * 0.25, y + h * 0.15);
        ctx.lineTo(x + w * 0.7, y);
        ctx.lineTo(x + w, y + h * 0.5);
        ctx.lineTo(x + w, y + h);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(x + w * 0.2, y + h * 0.25, w * 0.35, h * 0.18);
      } else if (o.kind === 'buoy') {
        ctx.fillStyle = '#e2574c';
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(x + w * 0.3, y + h * 0.35, w * 0.4, h * 0.2);
      } else {
        // pillar
        ctx.fillStyle = '#7a6a4f';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#5d5140';
        ctx.fillRect(x, y, w, 4);
      }
    }

    // Runner
    const runnerScreenX = width * 0.3;
    const runnerH = runnerHeight(runner) * px;
    const runnerW = 0.5 * px;
    const runnerScreenY = this.worldToScreenY(runner.height) - runnerH;
    ctx.save();
    if (!runner.alive) ctx.globalAlpha = 0.45;
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(runnerScreenX, this.worldToScreenY(0) + 4, runnerW * 0.7, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // body
    ctx.fillStyle = runner.sliding ? '#ffb347' : '#4dd0e1';
    const r = Math.min(8, runnerW * 0.35);
    ctx.beginPath();
    ctx.roundRect(runnerScreenX - runnerW / 2, runnerScreenY, runnerW, runnerH, r);
    ctx.fill();
    // head
    ctx.fillStyle = '#ffe0b2';
    ctx.beginPath();
    ctx.arc(runnerScreenX, runnerScreenY + runnerH * 0.18, runnerW * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    this.drawHUD(state);

    if (state.paused) {
      ctx.fillStyle = 'rgba(4,12,24,0.6)';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#eaf6ff';
      ctx.font = `700 ${Math.floor(height * 0.07)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', width / 2, height / 2 - 10);
      ctx.font = `400 ${Math.floor(height * 0.025)}px system-ui, sans-serif`;
      ctx.fillText('Press P or tap to resume', width / 2, height / 2 + 24);
    } else if (state.outcome) {
      ctx.fillStyle = 'rgba(4,12,24,0.55)';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#eaf6ff';
      ctx.textAlign = 'center';
      ctx.font = `700 ${Math.floor(height * 0.06)}px system-ui, sans-serif`;
      ctx.fillText(state.outcome.toUpperCase(), width / 2, height / 2 - 14);
      ctx.font = `400 ${Math.floor(height * 0.028)}px system-ui, sans-serif`;
      ctx.fillText(`Score ${state.score.total} · ${state.date}`, width / 2, height / 2 + 22);
    }
  }

  private drawHUD(state: RenderState): void {
    const { ctx, width } = this;
    const pad = 14;
    // Score panel
    ctx.save();
    ctx.fillStyle = 'rgba(4,16,30,0.55)';
    ctx.beginPath();
    ctx.roundRect(pad, pad, 190, 74, 10);
    ctx.fill();
    ctx.fillStyle = '#9fd8ef';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`DAILY · ${state.date}`, pad + 12, pad + 20);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.fillText(`${state.score.total}`, pad + 12, pad + 48);
    ctx.fillStyle = '#9fd8ef';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText(`${state.runner.distance.toFixed(1)} m`, pad + 12, pad + 66);

    // Pressure meter (right side)
    const mw = 150, mh = 14;
    const mx = width - pad - mw, my = pad + 8;
    ctx.fillStyle = 'rgba(4,16,30,0.55)';
    ctx.beginPath();
    ctx.roundRect(mx - 10, my - 8, mw + 20, 56, 10);
    ctx.fill();
    ctx.fillStyle = '#9fd8ef';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillText('WATER PRESSURE', mx, my + 4);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(mx, my + 12, mw, mh);
    const p = state.pressure.total;
    const grad = ctx.createLinearGradient(mx, 0, mx + mw, 0);
    grad.addColorStop(0, '#4dd0e1');
    grad.addColorStop(0.6, '#ffd166');
    grad.addColorStop(1, '#ff6b6b');
    ctx.fillStyle = grad;
    ctx.fillRect(mx, my + 12, mw * p, mh);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(p * 100)}%`, mx + mw, my + 4);
    ctx.restore();
  }
}

export { WORLD_SCALE, VIEW_METERS };
