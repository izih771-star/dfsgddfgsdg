import { useState } from 'react';
import { Check, Lock, Play } from 'lucide-react';
import { Contract, GameState } from '../game/types';

interface MailContractsWindowProps {
  state: GameState;
  onAcceptContract: (id: string) => void;
  onClaimContract: (id: string) => void;
  onMarkMailRead: (id: string) => void;
  onRunCommand: (cmd: string) => void;
}

export function MailContractsWindow({
  state,
  onAcceptContract,
  onClaimContract,
  onMarkMailRead,
  onRunCommand,
}: MailContractsWindowProps) {
  const [tab, setTab] = useState<'contracts' | 'mail'>('contracts');
  const [selectedMailId, setSelectedMailId] = useState<string>(state.mail[0]?.id ?? '');

  const unreadCount = state.mail.filter((m) => !m.read).length;
  const activeMail = state.mail.find((m) => m.id === selectedMailId) ?? state.mail[0];

  const statusLabel = (c: Contract) => {
    switch (c.status) {
      case 'claimed':
        return 'Оплачен';
      case 'completed':
        return 'Готов к выплате';
      case 'active':
        return 'В работе';
      case 'available':
        return 'Доступен';
      default:
        return 'Закрыт';
    }
  };

  return (
    <div className="flex h-full flex-col bg-graphite">
      {/* Segmented filter tabs */}
      <div className="flex items-center justify-between border-b border-line bg-[#141a20] px-4 py-2.5 shrink-0">
        <div className="inline-flex items-center gap-1 rounded-md bg-[#0e1216] p-1 border border-line">
          <button
            type="button"
            onClick={() => setTab('contracts')}
            className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'contracts'
                ? 'bg-panel-hi text-ink'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Контракты ({state.contracts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('mail')}
            className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'mail'
                ? 'bg-panel-hi text-ink'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Почта{unreadCount > 0 ? ` (${unreadCount})` : ''}
          </button>
        </div>

        <span className="text-xs font-mono text-amber-sig tabular-nums whitespace-nowrap">
          {state.credits} ₵
        </span>
      </div>

      {tab === 'contracts' ? (
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {state.contracts.map((contract) => {
            const doneCount = contract.objectives.filter((o) => o.completed).length;
            const total = contract.objectives.length;
            return (
              <article
                key={contract.id}
                className="border-b border-line pb-4 last:border-b-0"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {contract.status === 'locked' && (
                      <Lock className="h-3.5 w-3.5 text-ink-dim shrink-0" aria-hidden="true" />
                    )}
                    <h3 className="text-sm font-semibold text-ink">{contract.title}</h3>
                  </div>
                  <div className="text-xs font-mono tabular-nums text-ink-muted whitespace-nowrap">
                    <span
                      className={
                        contract.status === 'completed' || contract.status === 'claimed'
                          ? 'text-sage-sig'
                          : contract.status === 'active'
                            ? 'text-amber-sig'
                            : 'text-ink-muted'
                      }
                    >
                      {statusLabel(contract)}
                    </span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="text-amber-sig">{contract.rewardCredits} ₵</span>
                  </div>
                </div>

                <div className="text-xs text-ink-dim mt-0.5 font-mono">
                  {contract.client} · {contract.targetIp} · Tier {contract.tier}
                </div>

                <p className="text-xs text-ink-muted leading-relaxed mt-2">{contract.brief}</p>

                {/* Objectives checklist */}
                <ul className="mt-3 space-y-1.5">
                  {contract.objectives.map((obj) => (
                    <li
                      key={obj.id}
                      className="flex items-start gap-2 text-xs leading-snug"
                    >
                      <span
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          obj.completed
                            ? 'border-sage-sig bg-sage-soft text-sage-sig'
                            : 'border-line-strong text-transparent'
                        }`}
                        aria-hidden="true"
                      >
                        <Check className="h-3 w-3" />
                      </span>
                      <span className={obj.completed ? 'text-ink-muted line-through' : 'text-ink/90'}>
                        {obj.label}
                      </span>
                    </li>
                  ))}
                </ul>

                {/* Actions */}
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-ink-dim tabular-nums">
                    Прогресс: {doneCount}/{total}
                  </span>

                  <div className="flex items-center gap-2">
                    {contract.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => onRunCommand(contract.hintCommand)}
                        className="inline-flex items-center gap-1.5 rounded border border-line-strong bg-panel px-2.5 py-1.5 text-xs font-mono text-ink hover:border-amber-sig hover:text-amber-sig transition-colors cursor-pointer"
                      >
                        <Play className="h-3 w-3" aria-hidden="true" />
                        <span>{contract.hintCommand}</span>
                      </button>
                    )}

                    {contract.status === 'available' && (
                      <button
                        type="button"
                        onClick={() => onAcceptContract(contract.id)}
                        className="rounded bg-panel-hi border border-line-strong px-3 py-1.5 text-xs font-medium text-ink hover:border-amber-sig hover:text-amber-sig transition-colors cursor-pointer"
                      >
                        Взять в работу
                      </button>
                    )}

                    {contract.status === 'completed' && (
                      <button
                        type="button"
                        onClick={() => onClaimContract(contract.id)}
                        className="rounded bg-sage-sig px-3 py-1.5 text-xs font-semibold text-[#0d1411] hover:opacity-90 transition-opacity cursor-pointer"
                      >
                        Забрать {contract.rewardCredits} ₵
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-1 min-h-0 flex-col sm:flex-row">
          {/* Mail list */}
          <div className="w-full sm:w-56 shrink-0 border-b sm:border-b-0 sm:border-r border-line overflow-y-auto divide-y divide-line">
            {state.mail.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSelectedMailId(m.id);
                  if (!m.read) onMarkMailRead(m.id);
                }}
                className={`w-full text-left px-3.5 py-3 transition-colors cursor-pointer ${
                  activeMail?.id === m.id ? 'bg-panel-hi' : 'hover:bg-panel'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-ink-dim">
                  <span className="truncate">{m.from}</span>
                  <span className="tabular-nums shrink-0">{m.timestamp}</span>
                </div>
                <div
                  className={`text-xs mt-1 leading-snug ${
                    !m.read ? 'font-semibold text-amber-sig' : 'text-ink'
                  }`}
                >
                  {m.subject}
                </div>
              </button>
            ))}
          </div>

          {/* Mail reader */}
          <div className="flex-1 overflow-y-auto p-4">
            {activeMail ? (
              <div>
                <h3 className="text-sm font-semibold text-ink">{activeMail.subject}</h3>
                <div className="text-xs font-mono text-ink-dim mt-1 pb-3 border-b border-line">
                  От: {activeMail.from} · {activeMail.timestamp}
                </div>
                <div className="mt-3 whitespace-pre-wrap text-[13px] leading-relaxed text-ink/90 max-w-[65ch]">
                  {activeMail.body}
                </div>
              </div>
            ) : (
              <div className="text-xs text-ink-muted">Писем пока нет.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
