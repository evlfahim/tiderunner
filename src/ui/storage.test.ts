import { describe, it, expect } from 'vitest';
import { createStorage, createMemoryBackend, type StoredRun } from './storage';

function run(overrides: Partial<StoredRun> = {}): StoredRun {
  return {
    date: '2026-12-01',
    seed: 12345,
    score: 100,
    distance: 50,
    outcome: 'completed',
    runCode: 'TR1:x:x:C:2026-12-01',
    timestamp: 1700000000000,
    ...overrides,
  };
}

describe('storage', () => {
  it('records and loads a best run', () => {
    const s = createStorage(createMemoryBackend());
    const res = s.recordRun(run());
    expect(res.isNewBest).toBe(true);
    expect(res.best?.score).toBe(100);
    expect(s.loadBest()?.score).toBe(100);
  });

  it('keeps the higher best score', () => {
    const s = createStorage(createMemoryBackend());
    s.recordRun(run({ score: 100 }));
    const res = s.recordRun(run({ score: 50, date: '2026-12-02' }));
    expect(res.isNewBest).toBe(false);
    expect(s.loadBest()?.score).toBe(100);
  });

  it('records daily best per date', () => {
    const s = createStorage(createMemoryBackend());
    s.recordRun(run({ date: '2026-12-01', score: 100 }));
    const res = s.recordRun(run({ date: '2026-12-01', score: 80 }));
    expect(res.isNewDailyBest).toBe(false);
    expect(s.loadDaily('2026-12-01')?.score).toBe(100);
  });

  it('tracks separate daily bests per date', () => {
    const s = createStorage(createMemoryBackend());
    s.recordRun(run({ date: '2026-12-01', score: 100 }));
    s.recordRun(run({ date: '2026-12-02', score: 200 }));
    expect(s.loadDaily('2026-12-01')?.score).toBe(100);
    expect(s.loadDaily('2026-12-02')?.score).toBe(200);
  });

  it('returns daily history sorted newest first', () => {
    const s = createStorage(createMemoryBackend());
    s.recordRun(run({ date: '2026-12-01', score: 100 }));
    s.recordRun(run({ date: '2026-12-03', score: 300 }));
    s.recordRun(run({ date: '2026-12-02', score: 200 }));
    const history = s.loadDailyHistory();
    expect(history.map((r) => r.date)).toEqual(['2026-12-03', '2026-12-02', '2026-12-01']);
  });

  it('clears all stored runs', () => {
    const s = createStorage(createMemoryBackend());
    s.recordRun(run());
    s.recordRun(run({ date: '2026-12-02', score: 200 }));
    s.clear();
    expect(s.loadBest()).toBeNull();
    expect(s.loadDaily('2026-12-01')).toBeNull();
    expect(s.loadDailyHistory()).toEqual([]);
  });

  it('returns null for missing/invalid data', () => {
    const s = createStorage(createMemoryBackend());
    expect(s.loadBest()).toBeNull();
    expect(s.loadDaily('2026-12-01')).toBeNull();
  });

  it('ignores corrupted JSON', () => {
    const backend = createMemoryBackend();
    backend.setItem('tiderunner:best', 'not-json');
    const s = createStorage(backend);
    expect(s.loadBest()).toBeNull();
  });

  it('floors scores and clamps distance', () => {
    const s = createStorage(createMemoryBackend());
    const res = s.recordRun(run({ score: 99.9, distance: -5 }));
    expect(res.best?.score).toBe(99);
    expect(res.best?.distance).toBe(0);
  });
});
