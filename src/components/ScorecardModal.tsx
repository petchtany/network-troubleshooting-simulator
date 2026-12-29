import { useEffect, useState } from 'react';
import type { Scenario, ScenarioProgress } from '../types';

interface ScorecardModalProps {
  open: boolean;
  scenarios: Scenario[];
  progressMap: Record<string, ScenarioProgress>;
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
  scenarios: Scenario[],
  progressMap: Record<string, ScenarioProgress>,
): string {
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
    'Network Troubleshooting Simulator — Diagnostic Scorecard',
    '============================================================',
    `Generated: ${new Date().toLocaleString()}`,
    `Score: ${solvedCount}/${total} Labs Passed (${scorePct}%)`,
    `Total Time: ${formatDuration(totalSeconds)} | Hints Used: ${totalHints} | Commands Run: ${totalCommands}`,
    '------------------------------------------------------------',
    '',
  ];

  for (const s of scenarios) {
    const p = progressMap[s.id];
    const status = p?.solved ? '[PASS]' : '[TODO]';
    const timeStr = formatDuration(p?.elapsedSeconds ?? 0);
    const hints = p?.hintsUsed ?? 0;
    const cmds = p?.commandsRun ?? 0;
    lines.push(
      `#${s.number} ${status} ${s.title}`,
      `   Time: ${timeStr} | Hints: ${hints} | Commands: ${cmds}${p?.solvedAt ? ` | Solved: ${p.solvedAt}` : ''}`,
    );
  }

  lines.push('', '============================================================');
  return lines.join('\n');
}

export function ScorecardModal({
  open,
  scenarios,
  progressMap,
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

  const handleCopy = async () => {
    const text = buildReportText(scenarios, progressMap);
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
    const text = buildReportText(scenarios, progressMap);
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
      aria-label="Diagnostic Scorecard"
      data-testid="scorecard-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2 className="modal-title">Diagnostic Scorecard</h2>
            <p className="modal-subtitle">สรุปผลการฝึกปฏิบัติการแก้ปัญหาเครือข่าย</p>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-secondary"
            aria-label="Close scorecard"
            onClick={onClose}
          >
            ✕ ปิด
          </button>
        </div>

        <div className="scorecard-kpis">
          <div className="kpi-card">
            <span className="kpi-label">คะแนนรวม</span>
            <strong className="kpi-value is-accent" data-testid="scorecard-overall">
              {solvedCount}/{total} ({scorePct}%)
            </strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">เวลารวม</span>
            <strong className="kpi-value mono">{formatDuration(totalSeconds)}</strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">คำใบ้ที่ใช้</span>
            <strong className="kpi-value mono">{totalHints}</strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">คำสั่งที่รัน</span>
            <strong className="kpi-value mono">{totalCommands}</strong>
          </div>
        </div>

        <div className="scorecard-table-wrap">
          <table className="scorecard-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Lab</th>
                <th>สถานะ</th>
                <th>เวลา</th>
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
                    <td>{s.title}</td>
                    <td>
                      <span className={`mini-badge ${passed ? 'is-up' : 'is-neutral'}`}>
                        {passed ? '✓ ผ่านแล้ว' : 'ยังไม่ผ่าน'}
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
        </div>

        <div className="modal-footer">
          <div className="modal-footer-left">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              data-testid="btn-copy-scorecard"
              onClick={handleCopy}
            >
              {copied ? '✓ คัดลอกแล้ว!' : '📋 Copy Summary'}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              data-testid="btn-download-scorecard"
              onClick={handleDownload}
            >
              ⬇ Download .txt Report
            </button>
          </div>

          <button
            type="button"
            className="btn btn-danger-ghost btn-sm"
            data-testid="btn-reset-all-progress"
            onClick={onResetAllProgress}
          >
            🗑 ล้างความคืบหน้าทั้งหมด
          </button>
        </div>
      </div>
    </div>
  );
}
