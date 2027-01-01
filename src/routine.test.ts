import { afterEach, describe, expect, it } from 'vitest';
import {
  ROUTINE_STORAGE_KEY,
  advanceRoutineSession,
  buildRoutineQueue,
  createRoutineSession,
  getLocalDateKey,
  loadRoutineStore,
  recordRoutineCompletion,
  saveRoutineStore,
} from './routine';
import { SCENARIOS } from './scenarios';
import type { RoutineStore, ScenarioProgress } from './types';

function createDeterministicRng(seed = 12345): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function createMemoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem(key: string) {
      return data.has(key) ? data.get(key)! : null;
    },
    setItem(key: string, value: string) {
      data.set(key, String(value));
    },
    removeItem(key: string) {
      data.delete(key);
    },
    clear() {
      data.clear();
    },
  };
}

const originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');

afterEach(() => {
  if (originalWindowDescriptor) {
    Object.defineProperty(globalThis, 'window', originalWindowDescriptor);
  } else {
    Reflect.deleteProperty(globalThis, 'window');
  }
});

describe('Routine mode helpers', () => {
  describe('buildRoutineQueue', () => {
    it('builds daily-quick with up to 3 unique IDs deterministically for a given RNG', () => {
      const q1 = buildRoutineQueue(
        SCENARIOS,
        'daily-quick',
        {},
        undefined,
        createDeterministicRng(42),
      );
      const q2 = buildRoutineQueue(
        SCENARIOS,
        'daily-quick',
        {},
        undefined,
        createDeterministicRng(42),
      );
      expect(q1).toHaveLength(3);
      expect(new Set(q1).size).toBe(3);
      expect(q1).toEqual(q2);

      // Should return all items when fewer than 3 scenarios exist
      const small = buildRoutineQueue(
        SCENARIOS.slice(0, 2),
        'daily-quick',
        {},
        undefined,
        createDeterministicRng(7),
      );
      expect(small).toHaveLength(2);
      expect(new Set(small).size).toBe(2);
    });

    it('builds full-run with all 16 scenario IDs in order', () => {
      const queue = buildRoutineQueue(SCENARIOS, 'full-run', {});
      expect(queue).toHaveLength(16);
      expect(queue).toEqual(SCENARIOS.map((s) => s.id));
    });

    it('builds unsolved-only filtering out solved labs', () => {
      const solvedIds = [SCENARIOS[0].id, SCENARIOS[2].id, SCENARIOS[15].id];
      const progress: Record<string, ScenarioProgress> = {};
      for (const id of solvedIds) {
        progress[id] = { solved: true, hintsUsed: 0, elapsedSeconds: 30, commandsRun: 2 };
      }
      progress[SCENARIOS[1].id] = {
        solved: false,
        hintsUsed: 1,
        elapsedSeconds: 10,
        commandsRun: 1,
      };

      const queue = buildRoutineQueue(SCENARIOS, 'unsolved-only', progress);
      expect(queue).toHaveLength(13);
      for (const id of solvedIds) {
        expect(queue).not.toContain(id);
      }
      expect(queue).toContain(SCENARIOS[1].id);
    });

    it('builds category queue matching only the selected category', () => {
      const dnsQueue = buildRoutineQueue(SCENARIOS, 'category', {}, 'dns');
      const expectedDns = SCENARIOS.filter((s) => s.category === 'dns').map((s) => s.id);
      expect(dnsQueue.length).toBeGreaterThan(0);
      expect(dnsQueue).toEqual(expectedDns);

      expect(buildRoutineQueue(SCENARIOS, 'category', {})).toEqual([]);
    });
  });

  describe('createRoutineSession & advanceRoutineSession', () => {
    it('tracks passed and skipped outcomes, advances index, and finishes on the final lab', () => {
      const ids = ['s1', 's2', 's3'];
      const s0 = createRoutineSession('daily-quick', ids);
      expect(s0.currentIndex).toBe(0);
      expect(s0.passedIds).toEqual([]);
      expect(s0.skippedIds).toEqual([]);
      expect(s0.finished).toBe(false);
      expect(s0.category).toBeUndefined();

      const catSession = createRoutineSession('category', ['s1'], 'vlan');
      expect(catSession.category).toBe('vlan');

      const s1 = advanceRoutineSession(s0, 'passed');
      expect(s1.currentIndex).toBe(1);
      expect(s1.passedIds).toEqual(['s1']);
      expect(s1.skippedIds).toEqual([]);
      expect(s1.finished).toBe(false);
      expect(s0.passedIds).toEqual([]); // immutable

      const s2 = advanceRoutineSession(s1, 'skipped');
      expect(s2.currentIndex).toBe(2);
      expect(s2.passedIds).toEqual(['s1']);
      expect(s2.skippedIds).toEqual(['s2']);
      expect(s2.finished).toBe(false);

      const s3 = advanceRoutineSession(s2, 'passed');
      expect(s3.passedIds).toEqual(['s1', 's3']);
      expect(s3.skippedIds).toEqual(['s2']);
      expect(s3.finished).toBe(true);
      expect(typeof s3.finishedAt).toBe('string');

      // Advancing a finished session is a no-op
      expect(advanceRoutineSession(s3, 'skipped')).toBe(s3);
    });

    it('is a no-op for an empty scenario queue', () => {
      const empty = createRoutineSession('unsolved-only', []);
      expect(advanceRoutineSession(empty, 'passed')).toBe(empty);
    });
  });

  describe('recordRoutineCompletion', () => {
    it('appends history entries and caps history at 50 entries', () => {
      let store: RoutineStore = { history: [], streakDays: 0 };
      const baseDate = new Date(2026, 0, 1, 10, 0, 0);

      for (let i = 0; i < 55; i++) {
        const session = {
          ...createRoutineSession('daily-quick', ['s1', 's2', 's3']),
          id: `run-${i}`,
          passedIds: ['s1', 's2'],
          skippedIds: ['s3'],
          elapsedSeconds: i * 10,
          finished: true,
          finishedAt: new Date(2026, 0, 1, 10, i, 0).toISOString(),
        };
        store = recordRoutineCompletion(store, session, baseDate);
      }

      expect(store.history).toHaveLength(50);
      expect(store.history[0].id).toBe('run-5');
      expect(store.history[49].id).toBe('run-54');
      expect(store.history[49].passedCount).toBe(2);
      expect(store.history[49].totalCount).toBe(3);
      expect(store.history[49].elapsedSeconds).toBe(540);
      expect(store.history[49].date).toBe(getLocalDateKey(baseDate));
    });

    it('calculates daily streaks correctly across first day, same day, consecutive day, and 2+ day gap', () => {
      const makeFinished = (id: string) => ({
        ...createRoutineSession('daily-quick', ['s1']),
        id,
        passedIds: ['s1'],
        finished: true,
      });

      const day1 = new Date(2026, 4, 10, 9, 0, 0);
      const day1Later = new Date(2026, 4, 10, 21, 30, 0);
      const day2 = new Date(2026, 4, 11, 8, 15, 0);
      const day4 = new Date(2026, 4, 13, 12, 0, 0);

      // First day = 1
      let store = recordRoutineCompletion({ history: [], streakDays: 0 }, makeFinished('r1'), day1);
      expect(store.streakDays).toBe(1);
      expect(store.lastPracticeDate).toBe('2026-05-10');

      // Same day keeps streak
      store = recordRoutineCompletion(store, makeFinished('r2'), day1Later);
      expect(store.streakDays).toBe(1);
      expect(store.lastPracticeDate).toBe('2026-05-10');

      // Next consecutive local day increments streak
      store = recordRoutineCompletion(store, makeFinished('r3'), day2);
      expect(store.streakDays).toBe(2);
      expect(store.lastPracticeDate).toBe('2026-05-11');

      // Gap of 2+ days resets streak to 1
      store = recordRoutineCompletion(store, makeFinished('r4'), day4);
      expect(store.streakDays).toBe(1);
      expect(store.lastPracticeDate).toBe('2026-05-13');
    });
  });

  describe('loadRoutineStore & saveRoutineStore resilience', () => {
    it('handles missing, corrupted, and malformed localStorage payloads safely', () => {
      const storage = createMemoryStorage();
      Object.defineProperty(globalThis, 'window', {
        value: { localStorage: storage },
        configurable: true,
        writable: true,
      });

      // Empty storage
      expect(loadRoutineStore()).toEqual({ history: [], streakDays: 0 });

      // Invalid JSON
      storage.setItem(ROUTINE_STORAGE_KEY, '{not-valid-json');
      expect(loadRoutineStore()).toEqual({ history: [], streakDays: 0 });

      // Non-object JSON
      storage.setItem(ROUTINE_STORAGE_KEY, '"hello"');
      expect(loadRoutineStore()).toEqual({ history: [], streakDays: 0 });

      storage.setItem(ROUTINE_STORAGE_KEY, 'null');
      expect(loadRoutineStore()).toEqual({ history: [], streakDays: 0 });

      // Partially malformed object
      storage.setItem(
        ROUTINE_STORAGE_KEY,
        JSON.stringify({
          streakDays: -5,
          lastPracticeDate: 12345,
          history: [
            null,
            { id: 'h1', date: '2026-05-01', mode: 'invalid-mode', passedCount: 'x', totalCount: 3, elapsedSeconds: 99 },
          ],
        }),
      );
      const loaded = loadRoutineStore();
      expect(loaded.streakDays).toBe(0);
      expect(loaded.lastPracticeDate).toBeUndefined();
      expect(loaded.history).toHaveLength(1);
      expect(loaded.history[0].id).toBe('h1');
      expect(loaded.history[0].mode).toBe('full-run');
      expect(loaded.history[0].passedCount).toBe(0);
      expect(loaded.history[0].totalCount).toBe(3);
      expect(loaded.history[0].elapsedSeconds).toBe(99);

      // Save & reload roundtrip
      const toSave: RoutineStore = {
        streakDays: 4,
        lastPracticeDate: '2026-05-02',
        history: [
          {
            id: 'ok-1',
            date: '2026-05-02',
            mode: 'category',
            category: 'dns',
            passedCount: 2,
            totalCount: 2,
            elapsedSeconds: 120,
            completedAt: '2026-05-02T10:00:00.000Z',
          },
        ],
      };
      saveRoutineStore(toSave);
      expect(loadRoutineStore()).toEqual(toSave);

      // Quota / throwing setItem does not throw
      Object.defineProperty(globalThis, 'window', {
        value: {
          localStorage: {
            getItem() {
              throw new Error('denied');
            },
            setItem() {
              throw new Error('quota exceeded');
            },
          },
        },
        configurable: true,
        writable: true,
      });
      expect(loadRoutineStore()).toEqual({ history: [], streakDays: 0 });
      expect(() => saveRoutineStore(toSave)).not.toThrow();
    });
  });
});
