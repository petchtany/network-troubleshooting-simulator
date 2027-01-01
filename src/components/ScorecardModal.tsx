import { useEffect, useState } from 'react';
import type { Language, RoutineStore, Scenario, ScenarioProgress } from '../types';
import { getCategoryLabel, getLocalizedScenarioTitle, getUiText } from '../i18n';

interface ScorecardModalProps {
  open: boolean;
  lang: Language;
  scenarios: Scenario[];
  progressMap: Record<string, ScenarioProgress>;
  routineStore: RoutineStore;
  onClose: () => void;
  onResetAllProgress: () => void;
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function buildReportText(
  lang: Language,
  scenarios: Scenario[],
  progressMap: Record<string, ScenarioProgress>,
  routineStore: RoutineStore,
): string {
  const t = getUiText(lang);
  const total = scenarios.length;
  const solvedCount = scenarios.filter((s) => progressMap[s.id]?.solved).length;
  const scorePct = total > 0 ? Math.round((solvedCount / total) * 100) : 0;
  const totalSeconds = scenarios.reduce(
    (sum, s) => sum + (progressMap[s.id]?.elapsedSeconds ?? 0),
    0,
  );
  const totalHints = scenarios.reduce(
    (sum, s) => sum + (progressMap[s.id]?.hintsUsed ?? 0),
    0,
  );
  const totalCommands = scenarios.reduce(
    (sum, s) => sum + (progressMap[s.id]?.commandsRun ?? 0),
    0,
  );

  const lines: string[] = [
    '============================================================',
    `Network Troubleshooting Simulator — ${t.scorecardTitle}`,
    '============================================================',
    `${t.reportGenerated}: ${new Date().toLocaleString()}`,
    t.reportScore(solvedCount, total, scorePct),
    t.reportTotals(formatDuration(totalSeconds), totalHints, totalCommands),
    '------------------------------------------------------------',
    '',
  ];

  for (const s of scenarios) {
    const p = progressMap[s.id];
    const status = p?.solved ? `[${t.statusPassed}]` : `[${t.statusTodo}]`;
    const timeStr = formatDuration(p?.elapsedSeconds ?? 0);
    const hints = p?.hintsUsed ?? 0;
    const cmds = p?.commandsRun ?? 0;
    lines.push(
      `#${s.number} ${status} ${getLocalizedScenarioTitle(s, lang)}`,
      `   ${t.tableColTime}: ${timeStr} | Hints: ${hints} | Commands: ${cmds}${p?.solvedAt ? ` | Solved: ${p.solvedAt}` : ''}`,
    );
  }

  if (routineStore.history.length > 0 || routineStore.streakDays > 0) {
    lines.push(
      '',
      '------------------------------------------------------------',
      `${t.routineHistoryTitle}${routineStore.streakDays > 0 ? ` — ${t.routineStreakLabel(routineStore.streakDays)}` : ''}`,
      '------------------------------------------------------------',
    );
    const recent = [...routineStore.history].reverse().slice(0, 10);
    for (const entry of recent) {
      const modeText = entry.category
        ? `${t.routineModeLabel[entry.mode]} (${getCategoryLabel(entry.category, lang)})`
        : t.routineModeLabel[entry.mode];
      lines.push(
        `${entry.date} | ${modeText} | ${entry.passedCount}/${entry.totalCount} | ${formatDuration(entry.elapsedSeconds)}`,
      );
    }
  }

  lines.push('', '============================================================');
  return lines.join('\n');
}

export function ScorecardModal({
  open,
  lang,
  scenarios,
  progressMap,
  routineStore,
  onClose,
  onResetAllProgress,
}: ScorecardModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const t = getUiText(lang);
  const total = scenarios.length;
  const solvedCount = scenarios.filter((s) => progressMap[s.id]?.solved).length;
  const scorePct = total > 0 ? Math.round((solvedCount / total) * 100) : 0;
  const totalSeconds = scenarios.reduce(
    (sum, s) => sum + (progressMap[s.id]?.elapsedSeconds ?? 0),
    0,
  );
  const totalHints = scenarios.reduce(
    (sum, s) => sum + (progressMap[s.id]?.hintsUsed ?? 0),
    0,
  );
  const totalCommands = scenarios.reduce(
    (sum, s) => sum + (progressMap[s.id]?.commandsRun ?? 0),
    0,
  );

  const recentHistory = [...routineStore.history].reverse().slice(0, 10);

  const handleCopy = async () => {
    const text = buildReportText(lang, scenarios, progressMap, routineStore);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission failure in restricted environments
    }
  };

  const handleDownload = () => {
    const text = buildReportText(lang, scenarios, progressMap, routineStore);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'network-simulator-scorecard.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t.scorecardTitle}
      data-testid="scorecard-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2 className="modal-title">{t.scorecardTitle}</h2>
            <p className="modal-subtitle">{t.scorecardSubtitle}</p>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-secondary"
            aria-label={t.closeBtn}
            onClick={onClose}
          >
            {t.closeBtn}
          </button>
        </div>

        <div className="scorecard-kpis">
          <div className="kpi-card">
            <span className="kpi-label">{t.kpiOverallScore}</span>
            <strong className="kpi-value is-accent" data-testid="scorecard-overall">
              {solvedCount}/{total} ({scorePct}%)
            </strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">{t.kpiTotalTime}</span>
            <strong className="kpi-value mono">{formatDuration(totalSeconds)}</strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">{t.kpiHintsUsed}</span>
            <strong className="kpi-value mono">{totalHints}</strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">{t.kpiCommandsRun}</span>
            <strong className="kpi-value mono">{totalCommands}</strong>
          </div>
        </div>

        <div className="scorecard-table-wrap">
          <table className="scorecard-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Lab</th>
                <th>{t.tableColStatus}</th>
                <th>{t.tableColTime}</th>
                <th>Hints</th>
                <th>Commands</th>
              </tr>
            </thead>
            <tbody>
              {scenarios.map((s) => {
                const p = progressMap[s.id];
                const passed = Boolean(p?.solved);
                return (
                  <tr key={s.id}>
                    <td className="mono">#{s.number}</td>
                    <td>{getLocalizedScenarioTitle(s, lang)}</td>
                    <td>
                      <span className={`mini-badge ${passed ? 'is-up' : 'is-neutral'}`}>
                        {passed ? t.statusPassed : t.statusTodo}
                      </span>
                    </td>
                    <td className="mono">{formatDuration(p?.elapsedSeconds ?? 0)}</td>
                    <td className="mono">{p?.hintsUsed ?? 0}</td>
                    <td className="mono">{p?.commandsRun ?? 0}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <section className="routine-history" data-testid="routine-history">
            <div className="routine-history-head">
              <h3 className="section-title">{t.routineHistoryTitle}</h3>
              {routineStore.streakDays > 0 && (
                <span className="badge badge-streak">
                  {t.routineStreakLabel(routineStore.streakDays)}
                </span>
              )}
            </div>

            {recentHistory.length === 0 ? (
              <p className="muted-text">{t.routineHistoryEmpty}</p>
            ) : (
              <table className="scorecard-table routine-history-table">
                <thead>
                  <tr>
                    <th>{t.routineColDate}</th>
                    <th>{t.routineColMode}</th>
                    <th>{t.routineColResult}</th>
                    <th>{t.routineColTime}</th>
                  </tr>
                </thead>
                <tbody>
                  {recentHistory.map((entry) => (
                    <tr key={entry.id}>
                      <td className="mono">{entry.date}</td>
                      <td>
                        {t.routineModeLabel[entry.mode]}
                        {entry.category ? ` (${getCategoryLabel(entry.category, lang)})` : ''}
                      </td>
                      <td className="mono">
                        {entry.passedCount}/{entry.totalCount}
                      </td>
                      <td className="mono">{formatDuration(entry.elapsedSeconds)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>

        <div className="modal-footer">
          <div className="modal-footer-left">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              data-testid="btn-copy-scorecard"
              onClick={handleCopy}
            >
              {copied ? t.copiedExclaim : t.copySummaryBtn}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              data-testid="btn-download-scorecard"
              onClick={handleDownload}
            >
              {t.downloadReportBtn}
            </button>
          </div>

          <button
            type="button"
            className="btn btn-danger-ghost btn-sm"
            data-testid="btn-reset-all-progress"
            onClick={onResetAllProgress}
          >
            {t.resetAllProgressBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
