import { useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft } from 'lucide-react';
import { autocompleteInput, formatPrompt } from '../game/commands';
import { GameState, SpanTone } from '../game/types';

interface TerminalWindowProps {
  state: GameState;
  onRunCommand: (cmd: string) => void;
}

const TONE_CLASS: Record<SpanTone, string> = {
  default: 'text-[#c9d3dd]',
  muted: 'text-[#7c8896]',
  amber: 'text-amber-sig',
  sage: 'text-sage-sig',
  crimson: 'text-crimson-sig',
  bright: 'text-[#f1f5f9] font-medium',
  prompt: 'text-amber-sig font-medium',
};

export function TerminalWindow({ state, onRunCommand }: TerminalWindowProps) {
  const [input, setInput] = useState('');
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const prompt = useMemo(() => formatPrompt(state), [state]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [state.terminalEntries.length]);

  const quickCommands = useMemo(() => {
    const host = state.hosts[state.currentHostIp];
    if (!host.isLocal) {
      const suggestions: { label: string; cmd: string }[] = [
        { label: 'ls', cmd: 'ls' },
      ];
      if (host.ip === '192.168.10.24' && state.cwd !== '/srv/reports') {
        suggestions.push({ label: 'cd /srv/reports', cmd: 'cd /srv/reports' });
      }
      if (host.ip === '192.168.10.24' && !state.lootCollected.includes('payroll_q4.csv')) {
        suggestions.push({ label: 'scp payroll_q4.csv', cmd: 'scp /srv/reports/payroll_q4.csv' });
      }
      if (host.ip === '172.16.44.10' && !state.lootCollected.includes('audit_ledger.enc')) {
        suggestions.push({ label: 'scp audit_ledger.enc', cmd: 'scp /vault/audit_ledger.enc' });
      }
      if (host.ip === '10.90.8.15' && !state.lootCollected.includes('formula_alpha.db')) {
        suggestions.push({ label: 'scp formula_alpha.db', cmd: 'scp /data/formula_alpha.db' });
      }
      if (host.ip === '203.0.113.77' && !state.lootCollected.includes('dossier_sletar.pdf')) {
        suggestions.push({ label: 'scp dossier_sletar.pdf', cmd: 'scp /core/dossier_sletar.pdf' });
      }
      if (!host.logsWiped) {
        suggestions.push({ label: 'rmlog', cmd: 'rmlog' });
      }
      suggestions.push({ label: 'exit', cmd: 'exit' });
      return suggestions;
    }

    const active = state.contracts.find((c) => c.status === 'active') ??
      state.contracts.find((c) => c.status === 'available');
    if (active) {
      const target = state.hosts[active.targetIp];
      const list: { label: string; cmd: string }[] = [];
      if (target && !target.scanned) {
        list.push({ label: `nmap ${target.ip}`, cmd: `nmap ${target.ip}` });
      } else if (target && !target.vulnScanned) {
        list.push({ label: `scan ${target.ip}`, cmd: `scan ${target.ip}` });
      } else if (target) {
        const knownCred = state.discoveredCreds.find((c) => c.hostIp === target.ip);
        if (knownCred) {
          list.push({
            label: `ssh ${knownCred.username}@${target.ip}`,
            cmd: `ssh ${knownCred.username}@${target.ip}`,
          });
        } else if (target.ip === '192.168.10.24') {
          list.push({ label: 'exploit ... 21', cmd: 'exploit 192.168.10.24 21' });
        } else if (target.ip === '172.16.44.10') {
          list.push({ label: 'decipher sha1:7e3c91', cmd: 'decipher sha1:7e3c91' });
        } else if (target.ip === '10.90.8.15') {
          list.push({ label: 'exploit ... 80', cmd: 'exploit 10.90.8.15 80' });
        } else if (target.ip === '203.0.113.77') {
          list.push({ label: 'exploit ... 443', cmd: 'exploit 203.0.113.77 443' });
        }
      }
      if (active.status === 'completed') {
        list.push({ label: `claim ${active.id}`, cmd: `claim ${active.id}` });
      }
      list.push({ label: 'missions', cmd: 'missions' });
      list.push({ label: 'creds', cmd: 'creds' });
      list.push({ label: 'help', cmd: 'help' });
      return list;
    }

    return [
      { label: 'help', cmd: 'help' },
      { label: 'missions', cmd: 'missions' },
      { label: 'creds', cmd: 'creds' },
      { label: 'store', cmd: 'store' },
    ];
  }, [state]);

  const submitCommand = (raw: string) => {
    onRunCommand(raw);
    setInput('');
    setHistoryIndex(-1);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitCommand(input);
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      setInput((prev) => autocompleteInput(state, prev));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      const hist = state.commandHistory;
      if (hist.length === 0) return;
      const nextIdx = historyIndex < 0 ? hist.length - 1 : Math.max(0, historyIndex - 1);
      setHistoryIndex(nextIdx);
      setInput(hist[nextIdx]);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const hist = state.commandHistory;
      if (historyIndex < 0) return;
      const nextIdx = historyIndex + 1;
      if (nextIdx >= hist.length) {
        setHistoryIndex(-1);
        setInput('');
      } else {
        setHistoryIndex(nextIdx);
        setInput(hist[nextIdx]);
      }
    }
  };

  return (
    <div
      className="flex h-full flex-col bg-[#0e1216] font-mono text-[13px] leading-[1.55]"
      onClick={() => inputRef.current?.focus()}
    >
      {/* Output viewport */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-4 py-3.5 space-y-0.5 select-text"
        aria-live="polite"
        data-testid="terminal-output"
      >
        {state.terminalEntries.map((entry) => {
          if (entry.kind === 'divider') {
            return <div key={entry.id} className="my-2 border-b border-line/70" />;
          }
          if (entry.kind === 'command') {
            return (
              <div key={entry.id} className="flex flex-wrap gap-x-2 pt-1.5">
                <span className="text-amber-sig font-medium shrink-0">{entry.prompt}</span>
                <span className="text-[#f3f6f9] break-all">{entry.text}</span>
              </div>
            );
          }
          return (
            <div key={entry.id} className="whitespace-pre-wrap break-words">
              {entry.spans?.map((span, i) => (
                <span key={i} className={TONE_CLASS[span.tone ?? 'default']}>
                  {span.text}
                </span>
              ))}
            </div>
          );
        })}
      </div>

      {/* Contextual quick-command bar */}
      <div
        className="flex items-center gap-1.5 overflow-x-auto border-t border-line bg-[#12171c] px-3 py-1.5 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="text-[11px] font-sans text-ink-dim whitespace-nowrap shrink-0 mr-1">
          Быстро:
        </span>
        {quickCommands.map((qc) => (
          <button
            key={qc.cmd}
            type="button"
            onClick={() => submitCommand(qc.cmd)}
            className="rounded border border-line bg-panel px-2.5 py-1 text-[11px] font-mono text-ink/90 hover:border-amber-sig/60 hover:text-amber-sig transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {qc.label}
          </button>
        ))}
      </div>

      {/* Input line */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitCommand(input);
        }}
        className="flex items-center gap-2 border-t border-line bg-[#0b0f13] px-4 py-2.5 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <span
          aria-hidden="true"
          className="text-amber-sig font-medium whitespace-nowrap shrink-0"
        >
          {prompt}
        </span>
        <input
          id="grey-terminal-input"
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-label="Командная строка терминала"
          placeholder="Введи команду (например, help)"
          className="flex-1 min-w-0 bg-transparent text-[#f4f7fa] placeholder:text-ink-dim outline-none font-mono text-[13px]"
        />
        <button
          type="submit"
          aria-label="Выполнить команду"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-line bg-panel text-ink-muted hover:border-amber-sig hover:text-amber-sig transition-colors cursor-pointer"
        >
          <CornerDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
