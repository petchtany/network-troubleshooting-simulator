import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { Device, Language, TerminalLine } from '../types';
import { getUiText } from '../i18n';

interface TerminalPanelProps {
  lang: Language;
  hostDevices: Device[];
  activeHost: Device | undefined;
  lines: TerminalLine[];
  onChangeHost: (deviceId: string) => void;
  onExecute: (command: string) => void;
}

const QUICK_COMMANDS = [
  'ipconfig',
  'ipconfig /all',
  'ipconfig /renew',
  'arp -a',
  'route print',
  'help',
  'clear',
];

export function TerminalPanel({
  lang,
  hostDevices,
  activeHost,
  lines,
  onChangeHost,
  onExecute,
}: TerminalPanelProps) {
  const t = getUiText(lang);
  const [input, setInput] = useState('');
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [copied, setCopied] = useState(false);

  const outputRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const el = outputRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [lines]);

  const submitCommand = (raw: string) => {
    const trimmed = raw.trim();
    if (trimmed) {
      setCmdHistory((prev) => {
        if (prev[prev.length - 1] === trimmed) return prev;
        return [...prev, trimmed];
      });
    }
    setHistoryIndex(-1);
    onExecute(raw);
    setInput('');
  };

  const handleCopyLog = async () => {
    const text = lines.map((l) => l.text).join('\n');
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
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard error in restricted environments
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitCommand(input);
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (cmdHistory.length === 0) return;
      const nextIdx =
        historyIndex === -1 ? cmdHistory.length - 1 : Math.max(0, historyIndex - 1);
      setHistoryIndex(nextIdx);
      setInput(cmdHistory[nextIdx]);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex === -1) return;
      const nextIdx = historyIndex + 1;
      if (nextIdx >= cmdHistory.length) {
        setHistoryIndex(-1);
        setInput('');
      } else {
        setHistoryIndex(nextIdx);
        setInput(cmdHistory[nextIdx]);
      }
    }
  };

  const hostName = activeHost?.name ?? 'HOST';

  return (
    <section className="panel terminal-panel" aria-label="Simulated Terminal">
      <div className="panel-header terminal-header">
        <div className="terminal-host-bar">
          <span className="terminal-badge mono">{hostName} &gt;_</span>
          <select
            className="terminal-host-select"
            aria-label="Select terminal host"
            data-testid="terminal-host-select"
            value={activeHost?.id ?? ''}
            onChange={(e) => onChangeHost(e.target.value)}
          >
            {hostDevices.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.type.toUpperCase()})
              </option>
            ))}
          </select>
        </div>

        <div className="quick-commands">
          {QUICK_COMMANDS.map((cmd) => (
            <button
              key={cmd}
              type="button"
              className="quick-cmd-btn mono"
              onClick={() => {
                submitCommand(cmd);
                inputRef.current?.focus();
              }}
            >
              {cmd}
            </button>
          ))}
          <button
            type="button"
            className="quick-cmd-btn copy-log-btn"
            data-testid="btn-copy-terminal"
            onClick={handleCopyLog}
          >
            {copied ? t.copied : t.copyLog}
          </button>
        </div>
      </div>

      <div
        ref={outputRef}
        className="terminal-output mono"
        data-testid="terminal-output"
        onClick={() => {
          const sel = window.getSelection();
          if (!sel || sel.toString().length === 0) {
            inputRef.current?.focus();
          }
        }}
      >
        {lines.map((line) => (
          <div key={line.id} className={`term-line term-${line.kind}`}>
            {line.text || '\u00A0'}
          </div>
        ))}
      </div>

      <div className="terminal-input-bar mono">
        <span className="terminal-prompt">C:\Users\ITSupport [{hostName}]&gt;</span>
        <input
          ref={inputRef}
          type="text"
          className="terminal-input mono"
          data-testid="terminal-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={t.terminalPlaceholder}
          autoComplete="off"
          spellCheck={false}
        />
      </div>
    </section>
  );
}
