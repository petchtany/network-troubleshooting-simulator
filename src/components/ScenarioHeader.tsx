import type { ReactNode } from 'react';
import type { CheckFixResult, Language, Scenario, ScenarioProgress } from '../types';
import {
  getCategoryLabel,
  getLocalizedScenarioGoal,
  getLocalizedScenarioHints,
  getLocalizedScenarioSolution,
  getLocalizedScenarioTicket,
  getLocalizedScenarioTitle,
  getUiText,
  localizeCheckResult,
} from '../i18n';
import { formatDuration } from './ScorecardModal';

interface ScenarioHeaderProps {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  scenarios: Scenario[];
  activeScenario: Scenario;
  progressMap: Record<string, ScenarioProgress>;
  checkResult: CheckFixResult | null;
  revealedHints: number;
  routineSlot?: ReactNode;
  onSelectScenario: (scenarioId: string) => void;
  onCheckFix: () => void;
  onRevealHint: () => void;
  onReset: () => void;
  onOpenScorecard: () => void;
}

export function ScenarioHeader({
  lang,
  onChangeLang,
  scenarios,
  activeScenario,
  progressMap,
  checkResult,
  revealedHints,
  routineSlot,
  onSelectScenario,
  onCheckFix,
  onRevealHint,
  onReset,
  onOpenScorecard,
}: ScenarioHeaderProps) {
  const t = getUiText(lang);
  const solvedCount = scenarios.filter((s) => progressMap[s.id]?.solved).length;
  const totalCount = scenarios.length;
  const progressPct = totalCount > 0 ? Math.round((solvedCount / totalCount) * 100) : 0;

  const activeTitle = getLocalizedScenarioTitle(activeScenario, lang);
  const activeTicket = getLocalizedScenarioTicket(activeScenario, lang);
  const activeGoal = getLocalizedScenarioGoal(activeScenario, lang);
  const activeHints = getLocalizedScenarioHints(activeScenario, lang);
  const activeSolution = getLocalizedScenarioSolution(activeScenario, lang);
  const localizedCheckResult = checkResult
    ? localizeCheckResult(checkResult, activeScenario, lang)
    : null;

  const totalHints = activeHints.length;
  const activeProgress = progressMap[activeScenario.id];
  const isSolved = Boolean(activeProgress?.solved);
  const elapsedSeconds = activeProgress?.elapsedSeconds ?? 0;

  return (
    <header className="app-header">
      <div className="top-bar">
        <div className="brand">
          <div className="brand-icon" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              width="22"
              height="22"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <rect x="2" y="3" width="8" height="6" rx="1.5" />
              <rect x="14" y="3" width="8" height="6" rx="1.5" />
              <rect x="8" y="15" width="8" height="6" rx="1.5" />
              <path d="M6 9v3h12V9M12 12v3" />
            </svg>
          </div>
          <div>
            <h1 className="brand-title">Network Troubleshooting Simulator</h1>
            <p className="brand-subtitle">{t.appSubtitle}</p>
          </div>
        </div>

        <div className="top-bar-right">
          <div className="lang-toggle" role="group" aria-label="Language">
            <button
              type="button"
              className={`lang-toggle-btn ${lang === 'th' ? 'is-active' : ''}`}
              data-testid="lang-toggle-th"
              aria-pressed={lang === 'th'}
              onClick={() => onChangeLang('th')}
            >
              TH
            </button>
            <button
              type="button"
              className={`lang-toggle-btn ${lang === 'en' ? 'is-active' : ''}`}
              data-testid="lang-toggle-en"
              aria-pressed={lang === 'en'}
              onClick={() => onChangeLang('en')}
            >
              EN
            </button>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            data-testid="btn-scorecard"
            onClick={onOpenScorecard}
          >
            {t.scorecardBtn}
          </button>

          <div className="progress-box" aria-label={t.progressLabel}>
            <div className="progress-meta">
              <span className="progress-label">{t.progressLabel}</span>
              <span className="progress-badge" data-testid="progress-badge">
                {t.progressPassed(solvedCount, totalCount)}
              </span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        </div>
      </div>

      {routineSlot}

      <nav className="scenario-tabs" aria-label="Scenarios">
        {scenarios.map((scenario) => {
          const active = scenario.id === activeScenario.id;
          const passed = Boolean(progressMap[scenario.id]?.solved);
          const tabTitle = getLocalizedScenarioTitle(scenario, lang);
          return (
            <button
              key={scenario.id}
              type="button"
              data-testid={`scenario-tab-${scenario.number}`}
              className={`scenario-tab ${active ? 'is-active' : ''} ${passed ? 'is-passed' : ''}`}
              onClick={() => onSelectScenario(scenario.id)}
              title={`#${scenario.number} ${tabTitle}`}
            >
              <span className="scenario-tab-num">#{scenario.number}</span>
              <span className="scenario-tab-title">{tabTitle}</span>
              {passed && (
                <span className="scenario-tab-check" aria-label={t.passedBadge}>
                  ✓
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <section className="ticket-card" aria-label="Scenario Ticket">
        <div className="ticket-main">
          <div className="ticket-head">
            <span className="ticket-num">LAB #{activeScenario.number}</span>
            <h2 className="ticket-title">{activeTitle}</h2>
            <span className={`badge badge-diff-${activeScenario.difficulty.toLowerCase()}`}>
              {activeScenario.difficulty}
            </span>
            <span className="badge badge-category">
              {getCategoryLabel(activeScenario.category, lang)}
            </span>
            <span
              className="badge badge-timer mono"
              data-testid="lab-timer"
              title={t.labTimerTitle}
            >
              ⏱ {formatDuration(elapsedSeconds)}
            </span>
            {isSolved && <span className="badge badge-solved">{t.passedBadge}</span>}
          </div>

          <div className="ticket-body">
            <div className="ticket-row">
              <span className="ticket-label">{t.ticketLabel}</span>
              <p className="ticket-text">{activeTicket}</p>
            </div>
            <div className="ticket-row">
              <span className="ticket-label">{t.goalLabel}</span>
              <p className="ticket-goal">{activeGoal}</p>
            </div>
          </div>
        </div>

        <div className="ticket-actions">
          <button
            type="button"
            className="btn btn-primary"
            data-testid="btn-check-fix"
            onClick={onCheckFix}
          >
            {t.checkFixBtn}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            data-testid="btn-hint"
            onClick={onRevealHint}
            disabled={revealedHints >= totalHints}
          >
            {t.hintBtn(revealedHints, totalHints)}
          </button>
          <button
            type="button"
            className="btn btn-danger-ghost"
            data-testid="btn-reset"
            onClick={onReset}
          >
            {t.resetBtn}
          </button>
        </div>
      </section>

      {revealedHints > 0 && (
        <div className="hints-box" data-testid="hints-box">
          <div className="hints-title">{t.hintsTitle(revealedHints, totalHints)}</div>
          <ol className="hints-list">
            {activeHints.slice(0, revealedHints).map((hint, idx) => (
              <li key={idx}>{hint}</li>
            ))}
          </ol>
        </div>
      )}

      {localizedCheckResult && (
        <div
          className={`check-result ${localizedCheckResult.passed ? 'is-pass' : 'is-fail'}`}
          data-testid="check-fix-result"
          role="status"
        >
          <div className="check-result-header">
            <span className="check-result-icon">{localizedCheckResult.passed ? '✓' : '✗'}</span>
            <strong>
              {localizedCheckResult.passed ? t.checkPassedTitle : t.checkFailedTitle}
            </strong>
            <span className="check-result-summary">{localizedCheckResult.summary}</span>
          </div>
          <ul className="check-outcomes">
            {localizedCheckResult.outcomes.map((outcome) => (
              <li key={outcome.checkId} className={outcome.passed ? 'is-pass' : 'is-fail'}>
                <span className="outcome-mark">{outcome.passed ? '✓' : '✗'}</span>
                <span className="outcome-desc">{outcome.description}</span>
                <span className="outcome-detail">— {outcome.detail}</span>
              </li>
            ))}
          </ul>
          {localizedCheckResult.passed && activeSolution && (
            <div className="solution-summary">
              <strong>{t.solutionSummaryLabel}</strong> {activeSolution}
            </div>
          )}
        </div>
      )}
    </header>
  );
}
