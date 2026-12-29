import type { CheckFixResult, Scenario, ScenarioProgress } from '../types';
import { formatDuration } from './ScorecardModal';

interface ScenarioHeaderProps {
  scenarios: Scenario[];
  activeScenario: Scenario;
  progressMap: Record<string, ScenarioProgress>;
  checkResult: CheckFixResult | null;
  revealedHints: number;
  onSelectScenario: (scenarioId: string) => void;
  onCheckFix: () => void;
  onRevealHint: () => void;
  onReset: () => void;
  onOpenScorecard: () => void;
}

const CATEGORY_LABELS: Record<Scenario['category'], string> = {
  'layer1-link': 'Layer 1 / Link',
  'subnet-mask': 'Subnet Mask',
  'default-gateway': 'Default Gateway',
  dns: 'DNS',
  'ip-conflict': 'IP Conflict',
  firewall: 'Firewall',
  'dhcp-apipa': 'DHCP / APIPA',
  vlan: 'VLAN',
};

export function ScenarioHeader({
  scenarios,
  activeScenario,
  progressMap,
  checkResult,
  revealedHints,
  onSelectScenario,
  onCheckFix,
  onRevealHint,
  onReset,
  onOpenScorecard,
}: ScenarioHeaderProps) {
  const solvedCount = scenarios.filter((s) => progressMap[s.id]?.solved).length;
  const totalCount = scenarios.length;
  const progressPct = totalCount > 0 ? Math.round((solvedCount / totalCount) * 100) : 0;
  const totalHints = activeScenario.hints.length;
  const activeProgress = progressMap[activeScenario.id];
  const isSolved = Boolean(activeProgress?.solved);
  const elapsedSeconds = activeProgress?.elapsedSeconds ?? 0;

  return (
    <header className="app-header">
      <div className="top-bar">
        <div className="brand">
          <div className="brand-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="2" y="3" width="8" height="6" rx="1.5" />
              <rect x="14" y="3" width="8" height="6" rx="1.5" />
              <rect x="8" y="15" width="8" height="6" rx="1.5" />
              <path d="M6 9v3h12V9M12 12v3" />
            </svg>
          </div>
          <div>
            <h1 className="brand-title">Network Troubleshooting Simulator</h1>
            <p className="brand-subtitle">IT Support Practical Lab Console</p>
          </div>
        </div>

        <div className="top-bar-right">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            data-testid="btn-scorecard"
            onClick={onOpenScorecard}
          >
            📊 Scorecard
          </button>

          <div className="progress-box" aria-label="Progress">
            <div className="progress-meta">
              <span className="progress-label">ความคืบหน้า</span>
              <span className="progress-badge" data-testid="progress-badge">
                {solvedCount}/{totalCount} ผ่านแล้ว
              </span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        </div>
      </div>

      <nav className="scenario-tabs" aria-label="Scenarios">
        {scenarios.map((scenario) => {
          const active = scenario.id === activeScenario.id;
          const passed = Boolean(progressMap[scenario.id]?.solved);
          return (
            <button
              key={scenario.id}
              type="button"
              data-testid={`scenario-tab-${scenario.number}`}
              className={`scenario-tab ${active ? 'is-active' : ''} ${passed ? 'is-passed' : ''}`}
              onClick={() => onSelectScenario(scenario.id)}
              title={`#${scenario.number} ${scenario.title}`}
            >
              <span className="scenario-tab-num">#{scenario.number}</span>
              <span className="scenario-tab-title">{scenario.title}</span>
              {passed && (
                <span className="scenario-tab-check" aria-label="Passed">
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
            <h2 className="ticket-title">{activeScenario.title}</h2>
            <span className={`badge badge-diff-${activeScenario.difficulty.toLowerCase()}`}>
              {activeScenario.difficulty}
            </span>
            <span className="badge badge-category">{CATEGORY_LABELS[activeScenario.category]}</span>
            <span className="badge badge-timer mono" data-testid="lab-timer" title="เวลาที่ใช้ในแล็บนี้">
              ⏱ {formatDuration(elapsedSeconds)}
            </span>
            {isSolved && <span className="badge badge-solved">✓ ผ่านแล้ว</span>}
          </div>

          <div className="ticket-body">
            <div className="ticket-row">
              <span className="ticket-label">Ticket:</span>
              <p className="ticket-text">{activeScenario.ticket}</p>
            </div>
            <div className="ticket-row">
              <span className="ticket-label">เป้าหมาย:</span>
              <p className="ticket-goal">{activeScenario.goal}</p>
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
            ✓ Check Fix
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            data-testid="btn-hint"
            onClick={onRevealHint}
            disabled={revealedHints >= totalHints}
          >
            💡 Hint ({revealedHints}/{totalHints})
          </button>
          <button
            type="button"
            className="btn btn-danger-ghost"
            data-testid="btn-reset"
            onClick={onReset}
          >
            ↺ Reset
          </button>
        </div>
      </section>

      {revealedHints > 0 && (
        <div className="hints-box" data-testid="hints-box">
          <div className="hints-title">คำใบ้ ({revealedHints}/{totalHints})</div>
          <ol className="hints-list">
            {activeScenario.hints.slice(0, revealedHints).map((hint, idx) => (
              <li key={idx}>{hint}</li>
            ))}
          </ol>
        </div>
      )}

      {checkResult && (
        <div
          className={`check-result ${checkResult.passed ? 'is-pass' : 'is-fail'}`}
          data-testid="check-fix-result"
          role="status"
        >
          <div className="check-result-header">
            <span className="check-result-icon">{checkResult.passed ? '✓' : '✗'}</span>
            <strong>{checkResult.passed ? 'แก้ไขสำเร็จ!' : 'ยังไม่ผ่านการตรวจสอบ'}</strong>
            <span className="check-result-summary">{checkResult.summary}</span>
          </div>
          <ul className="check-outcomes">
            {checkResult.outcomes.map((outcome) => (
              <li key={outcome.checkId} className={outcome.passed ? 'is-pass' : 'is-fail'}>
                <span className="outcome-mark">{outcome.passed ? '✓' : '✗'}</span>
                <span className="outcome-desc">{outcome.description}</span>
                <span className="outcome-detail">— {outcome.detail}</span>
              </li>
            ))}
          </ul>
          {checkResult.passed && activeScenario.solutionSummary && (
            <div className="solution-summary">
              <strong>สรุปแนวทางแก้ไข:</strong> {activeScenario.solutionSummary}
            </div>
          )}
        </div>
      )}
    </header>
  );
}
