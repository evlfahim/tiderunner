/**
 * Local best-run and daily-run storage. UI layer.
 *
 * Uses an injectable backend so it can run in browsers (localStorage),
 * in tests (in-memory), or in other shells.
 */
import type { RunOutcome, Seed } from '../core/types';

/** A stored run record. */
export interface StoredRun {
  date: string; // YYYY-MM-DD
  seed: Seed;
  score: number;
  distance: number;
  outcome: RunOutcome;
  runCode: string | null;
  timestamp: number; // ms epoch
}

/** Minimal key-value backend. */
export interface StorageBackend {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const BEST_KEY = 'tiderunner:best';
const DAILY_PREFIX = 'tiderunner:daily:';

/** In-memory backend (tests, non-browser shells). */
export function createMemoryBackend(): StorageBackend {
  const map = new Map<string, string>();
  return {
    getItem: (k) => (map.has(k) ? map.get(k)! : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
}

/** Browser localStorage backend with safe fallbacks. */
export function createLocalStorageBackend(): StorageBackend {
  const memory = createMemoryBackend();
  try {
    const ls = window.localStorage;
    // Probe
    const probe = '__tiderunner_probe__';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return {
      getItem: (k) => ls.getItem(k),
      setItem: (k, v) => { ls.setItem(k, v); },
      removeItem: (k) => { ls.removeItem(k); },
    };
  } catch {
    return memory;
  }
}

function isValidRun(v: unknown): v is StoredRun {
  if (!v || typeof v !== 'object') return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date) &&
    typeof r.seed === 'number' && Number.isFinite(r.seed) &&
    typeof r.score === 'number' && Number.isFinite(r.score) && r.score >= 0 &&
    typeof r.distance === 'number' && Number.isFinite(r.distance) &&
    typeof r.outcome === 'string' &&
    typeof r.timestamp === 'number' && Number.isFinite(r.timestamp)
  );
}

export interface RecordResult {
  best: StoredRun | null;
  daily: StoredRun | null;
  isNewBest: boolean;
  isNewDailyBest: boolean;
}

export interface TideRunnerStorage {
  loadBest(): StoredRun | null;
  loadDaily(date: string): StoredRun | null;
  loadDailyHistory(): StoredRun[];
  recordRun(run: StoredRun): RecordResult;
  clear(): void;
}

export function createStorage(backend?: StorageBackend): TideRunnerStorage {
  const store = backend ?? createLocalStorageBackend();

  const read = (key: string): StoredRun | null => {
    try {
      const raw = store.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return isValidRun(parsed) ? parsed : null;
    } catch {
      return null;
    }
  };

  const write = (key: string, run: StoredRun): void => {
    try { store.setItem(key, JSON.stringify(run)); } catch { /* ignore */ }
  };

  return {
    loadBest(): StoredRun | null {
      return read(BEST_KEY);
    },

    loadDaily(date: string): StoredRun | null {
      return read(DAILY_PREFIX + date);
    },

    loadDailyHistory(): StoredRun[] {
      // Backend has no key listing; iterate known keys via a probe-free approach:
      // we store a compact index of dates under a separate key.
      try {
        const raw = store.getItem('tiderunner:daily-index');
        if (!raw) return [];
        const dates = JSON.parse(raw);
        if (!Array.isArray(dates)) return [];
        const runs: StoredRun[] = [];
        for (const d of dates) {
          if (typeof d !== 'string') continue;
          const r = read(DAILY_PREFIX + d);
          if (r) runs.push(r);
        }
        runs.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
        return runs;
      } catch {
        return [];
      }
    },

    recordRun(run: StoredRun): RecordResult {
      const clean: StoredRun = {
        date: run.date,
        seed: run.seed >>> 0,
        score: Math.max(0, Math.floor(run.score)),
        distance: Math.max(0, run.distance),
        outcome: run.outcome,
        runCode: run.runCode ?? null,
        timestamp: run.timestamp || Date.now(),
      };

      // Best-run
      const prevBest = read(BEST_KEY);
      const isNewBest = !prevBest || clean.score > prevBest.score;
      if (isNewBest) write(BEST_KEY, clean);

      // Daily best
      const dailyKey = DAILY_PREFIX + clean.date;
      const prevDaily = read(dailyKey);
      const isNewDailyBest = !prevDaily || clean.score > prevDaily.score;
      if (isNewDailyBest) write(dailyKey, clean);

      // Maintain daily index
      try {
        const raw = store.getItem('tiderunner:daily-index');
        const dates: string[] = raw ? JSON.parse(raw) : [];
        if (Array.isArray(dates) && !dates.includes(clean.date)) {
          dates.push(clean.date);
          store.setItem('tiderunner:daily-index', JSON.stringify(dates));
        }
      } catch { /* ignore */ }

      return {
        best: read(BEST_KEY),
        daily: read(dailyKey),
        isNewBest,
        isNewDailyBest,
      };
    },

    clear(): void {
      try { store.removeItem(BEST_KEY); } catch { /* ignore */ }
      try {
        const raw = store.getItem('tiderunner:daily-index');
        const dates: string[] = raw ? JSON.parse(raw) : [];
        if (Array.isArray(dates)) {
          for (const d of dates) {
            if (typeof d === 'string') store.removeItem(DAILY_PREFIX + d);
          }
        }
        store.removeItem('tiderunner:daily-index');
      } catch { /* ignore */ }
    },
  };
}
