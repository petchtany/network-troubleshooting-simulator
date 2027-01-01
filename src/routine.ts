import type {
  RoutineHistoryEntry,
  RoutineMode,
  RoutineSession,
  RoutineStore,
  Scenario,
  ScenarioCategory,
  ScenarioProgress,
} from './types';

export const ROUTINE_STORAGE_KEY = 'nts_routine_v1';
const MAX_HISTORY_ENTRIES = 50;

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function loadRoutineStore(): RoutineStore {
  try {
    const raw = window.localStorage.getItem(ROUTINE_STORAGE_KEY);
    if (!raw) return { history: [], streakDays: 0 };
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') {
      return { history: [], streakDays: 0 };
    }
    const rec = parsed as Partial<RoutineStore>;
    const history: RoutineHistoryEntry[] = Array.isArray(rec.history)
      ? rec.history
          .filter((item): item is RoutineHistoryEntry => Boolean(item && typeof item === 'object'))
          .map((item) => ({
            id: typeof item.id === 'string' ? item.id : `hist-${Math.random()}`,
            date: typeof item.date === 'string' ? item.date : getLocalDateKey(),
            mode:
              item.mode === 'daily-quick' ||
              item.mode === 'full-run' ||
              item.mode === 'unsolved-only' ||
              item.mode === 'category'
                ? item.mode
                : 'full-run',
            category: typeof item.category === 'string' ? item.category : undefined,
            passedCount: typeof item.passedCount === 'number' ? item.passedCount : 0,
            totalCount: typeof item.totalCount === 'number' ? item.totalCount : 0,
            elapsedSeconds: typeof item.elapsedSeconds === 'number' ? item.elapsedSeconds : 0,
            completedAt:
              typeof item.completedAt === 'string' ? item.completedAt : new Date().toISOString(),
          }))
          .slice(-MAX_HISTORY_ENTRIES)
      : [];
    return {
      history,
      streakDays: typeof rec.streakDays === 'number' && rec.streakDays >= 0 ? rec.streakDays : 0,
      lastPracticeDate: typeof rec.lastPracticeDate === 'string' ? rec.lastPracticeDate : undefined,
    };
  } catch {
    return { history: [], streakDays: 0 };
  }
}

export function saveRoutineStore(store: RoutineStore): void {
  try {
    window.localStorage.setItem(ROUTINE_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function buildRoutineQueue(
  scenarios: Scenario[],
  mode: RoutineMode,
  progressMap: Record<string, ScenarioProgress>,
  category?: ScenarioCategory,
  rng: () => number = Math.random,
): string[] {
  switch (mode) {
    case 'daily-quick': {
      const ids = scenarios.map((s) => s.id);
      for (let i = ids.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = ids[i];
        ids[i] = ids[j];
        ids[j] = tmp;
      }
      return ids.slice(0, 3);
    }
    case 'full-run':
      return scenarios.map((s) => s.id);
    case 'unsolved-only':
      return scenarios.filter((s) => !progressMap[s.id]?.solved).map((s) => s.id);
    case 'category':
      return category ? scenarios.filter((s) => s.category === category).map((s) => s.id) : [];
  }
}

export function createRoutineSession(
  mode: RoutineMode,
  scenarioIds: string[],
  category?: ScenarioCategory,
): RoutineSession {
  return {
    id: `routine-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    mode,
    category: mode === 'category' ? category : undefined,
    scenarioIds: [...scenarioIds],
    currentIndex: 0,
    passedIds: [],
    skippedIds: [],
    startedAt: new Date().toISOString(),
    elapsedSeconds: 0,
    finished: false,
  };
}

export function advanceRoutineSession(
  session: RoutineSession,
  outcome: 'passed' | 'skipped',
): RoutineSession {
  if (session.finished || session.scenarioIds.length === 0) {
    return session;
  }

  const currentId = session.scenarioIds[session.currentIndex];
  let passedIds = session.passedIds;
  let skippedIds = session.skippedIds;

  if (currentId) {
    if (outcome === 'passed') {
      if (!passedIds.includes(currentId)) {
        passedIds = [...passedIds, currentId];
      }
      if (skippedIds.includes(currentId)) {
        skippedIds = skippedIds.filter((id) => id !== currentId);
      }
    } else {
      if (!passedIds.includes(currentId) && !skippedIds.includes(currentId)) {
        skippedIds = [...skippedIds, currentId];
      }
    }
  }

  const nextIndex = session.currentIndex + 1;
  if (nextIndex >= session.scenarioIds.length) {
    return {
      ...session,
      passedIds,
      skippedIds,
      finished: true,
      finishedAt: new Date().toISOString(),
    };
  }

  return {
    ...session,
    passedIds,
    skippedIds,
    currentIndex: nextIndex,
  };
}

export function recordRoutineCompletion(
  store: RoutineStore,
  session: RoutineSession,
  now: Date = new Date(),
): RoutineStore {
  const today = getLocalDateKey(now);
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yesterdayKey = getLocalDateKey(yesterday);

  let streakDays = 1;
  if (store.lastPracticeDate === today) {
    streakDays = Math.max(1, store.streakDays);
  } else if (store.lastPracticeDate === yesterdayKey) {
    streakDays = store.streakDays + 1;
  }

  const entry: RoutineHistoryEntry = {
    id: session.id,
    date: today,
    mode: session.mode,
    category: session.category,
    passedCount: session.passedIds.length,
    totalCount: session.scenarioIds.length,
    elapsedSeconds: session.elapsedSeconds,
    completedAt: session.finishedAt ?? now.toISOString(),
  };

  const history = [...store.history, entry].slice(-MAX_HISTORY_ENTRIES);

  return {
    history,
    streakDays,
    lastPracticeDate: today,
  };
}
