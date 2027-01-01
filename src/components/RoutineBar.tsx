import { useMemo, useState } from 'react';
import type {
  Language,
  RoutineMode,
  RoutineSession,
  RoutineStore,
  Scenario,
  ScenarioCategory,
} from '../types';
import { getCategoryLabel, getUiText } from '../i18n';
import { formatDuration } from './ScorecardModal';

interface RoutineBarProps {
  lang: Language;
  scenarios: Scenario[];
  session: RoutineSession | null;
  routineStore: RoutineStore;
  currentLabPassedInSession: boolean;
  onStart: (mode: RoutineMode, category?: ScenarioCategory) => boolean;
  onNext: () => void;
  onSkip: () => void;
  onRestart: () => void;
  onExit: () => void;
}

const ROUTINE_MODES: RoutineMode[] = ['daily-quick', 'full-run', 'unsolved-only', 'category'];

export function RoutineBar({
  lang,
  scenarios,
  session,
  routineStore,
  currentLabPassedInSession,
  onStart,
  onNext,
  onSkip,
  onRestart,
  onExit,
}: RoutineBarProps) {
  const t = getUiText(lang);
  const categories = useMemo(() => {
    const seen = new Set<ScenarioCategory>();
    const out: ScenarioCategory[] = [];
    for (const s of scenarios) {
      if (!seen.has(s.category)) {
        seen.add(s.category);
        out.push(s.category);
      }
    }
    return out;
  }, [scenarios]);

  const [mode, setMode] = useState<RoutineMode>('daily-quick');
  const [category, setCategory] = useState<ScenarioCategory>(
    () => categories[0] ?? 'layer1-link',
  );
  const [emptyError, setEmptyError] = useState(false);

  const handleStart = () => {
    const ok = onStart(mode, mode === 'category' ? category : undefined);
    setEmptyError(!ok);
  };

  if (!session) {
    return (
      <div className="routine-bar is-idle" data-testid="routine-bar">
        <div className="routine-left">
          <span className="routine-label">{t.routineTitle}</span>
          {routineStore.streakDays > 0 && (
            <span className="badge badge-streak" data-testid="routine-streak">
              {t.routineStreakBadge(routineStore.streakDays)}
            </span>
          )}
          <select
            className="routine-select"
            aria-label={t.routineTitle}
            data-testid="routine-mode-select"
            value={mode}
            onChange={(e) => {
              setMode(e.target.value as RoutineMode);
              setEmptyError(false);
            }}
          >
            {ROUTINE_MODES.map((m) => (
              <option key={m} value={m}>
                {t.routineModeLabel[m]}
              </option>
            ))}
          </select>

          {mode === 'category' && (
            <select
              className="routine-select"
              aria-label={t.routineCategoryLabel}
              data-testid="routine-category-select"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as ScenarioCategory);
                setEmptyError(false);
              }}
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {getCategoryLabel(cat, lang)}
                </option>
              ))}
            </select>
          )}

          {emptyError && (
            <span className="routine-error" data-testid="routine-empty-error" role="alert">
              {t.routineEmptyError}
            </span>
          )}
        </div>

        <div className="routine-right">
          <button
            type="button"
            className="btn btn-sm btn-secondary"
            data-testid="btn-start-routine"
            onClick={handleStart}
          >
            {t.routineStartBtn}
          </button>
        </div>
      </div>
    );
  }

  if (session.finished) {
    return (
      <div className="routine-bar is-finished" data-testid="routine-bar">
        <div className="routine-left">
          <span className="routine-complete-title">{t.routineCompleteTitle}</span>
          <span className="routine-summary" data-testid="routine-summary">
            {t.routineCompleteSummary(
              session.passedIds.length,
              session.scenarioIds.length,
              session.skippedIds.length,
              formatDuration(session.elapsedSeconds),
            )}
          </span>
          {routineStore.streakDays > 0 && (
            <span className="badge badge-streak" data-testid="routine-streak">
              {t.routineStreakBadge(routineStore.streakDays)}
            </span>
          )}
        </div>

        <div className="routine-right">
          <button
            type="button"
            className="btn btn-sm btn-primary"
            data-testid="btn-routine-restart"
            onClick={onRestart}
          >
            {t.routineRestartBtn}
          </button>
          <button
            type="button"
            className="btn btn-sm btn-danger-ghost"
            data-testid="btn-routine-exit"
            onClick={onExit}
          >
            {t.routineExitBtn}
          </button>
        </div>
      </div>
    );
  }

  const total = session.scenarioIds.length;
  const isLast = session.currentIndex >= total - 1;
  const scenarioById = new Map(scenarios.map((s) => [s.id, s]));

  return (
    <div className="routine-bar is-active" data-testid="routine-bar">
      <div className="routine-left">
        <span className="routine-progress-pill mono" data-testid="routine-progress">
          {t.routineProgress(session.currentIndex + 1, total)}
        </span>
        <span className="routine-mode-tag">
          {t.routineModeLabel[session.mode]}
          {session.category ? `: ${getCategoryLabel(session.category, lang)}` : ''}
        </span>
        <span className="badge badge-timer mono" data-testid="routine-timer">
          ⏱ {formatDuration(session.elapsedSeconds)}
        </span>
        <div className="routine-dots" aria-hidden="true">
          {session.scenarioIds.map((id, idx) => {
            const passed =
              session.passedIds.includes(id) ||
              (idx === session.currentIndex && currentLabPassedInSession);
            const skipped = session.skippedIds.includes(id);
            const current = idx === session.currentIndex;
            const num = scenarioById.get(id)?.number ?? idx + 1;
            const stateClass = passed
              ? 'is-passed'
              : skipped
                ? 'is-skipped'
                : current
                  ? 'is-current'
                  : '';
            return (
              <span key={id} className={`routine-dot ${stateClass}`} title={`#${num}`}>
                {passed ? '✓' : skipped ? '–' : num}
              </span>
            );
          })}
        </div>
      </div>

      <div className="routine-right">
        <button
          type="button"
          className="btn btn-sm btn-secondary"
          data-testid="btn-routine-skip"
          onClick={onSkip}
        >
          {t.routineSkipBtn}
        </button>
        <button
          type="button"
          className={`btn btn-sm ${currentLabPassedInSession ? 'btn-success' : 'btn-secondary'}`}
          data-testid="btn-routine-next"
          onClick={onNext}
          disabled={!currentLabPassedInSession}
        >
          {isLast ? t.routineFinishBtn : t.routineNextBtn}
        </button>
        <button
          type="button"
          className="btn btn-sm btn-danger-ghost"
          data-testid="btn-routine-exit"
          onClick={onExit}
        >
          {t.routineExitBtn}
        </button>
      </div>
    </div>
  );
}
