import { Check, Lock } from 'lucide-react';
import { GameState } from '../game/types';

interface StoreWindowProps {
  state: GameState;
  onBuy: (itemId: string) => void;
}

export function StoreWindow({ state, onBuy }: StoreWindowProps) {
  return (
    <div className="flex h-full flex-col bg-graphite">
      <div className="flex items-center justify-between border-b border-line bg-[#141a20] px-4 py-2.5 shrink-0">
        <div>
          <span className="text-xs text-ink-muted">Доступный баланс:</span>
          <span className="ml-2 text-sm font-mono font-semibold text-amber-sig tabular-nums">
            {state.credits} ₵
          </span>
        </div>
        <div className="text-[11px] font-mono text-ink-dim tabular-nums">
          Exploit v{state.exploitLevel} · Cipher v{state.cipherLevel} · Stealth x
          {state.stealthFactor.toFixed(2)}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-line">
        {state.store.map((item) => {
          const req = item.requiresItemId
            ? state.store.find((s) => s.id === item.requiresItemId)
            : null;
          const lockedByReq = Boolean(req && !req.purchased);
          const canAfford = state.credits >= item.cost;

          return (
            <div
              key={item.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-ink">{item.name}</h3>
                  {item.purchased && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-sage-sig">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Установлен
                    </span>
                  )}
                </div>
                <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">{item.summary}</p>
                <div className="text-[11px] font-mono text-ink-dim mt-1">
                  {item.effectLabel}
                  {lockedByReq && req && (
                    <span className="text-amber-sig"> · Сначала нужен {req.name}</span>
                  )}
                </div>
              </div>

              <div className="shrink-0">
                {item.purchased ? (
                  <span className="text-xs font-mono text-sage-sig">Куплено</span>
                ) : (
                  <button
                    type="button"
                    disabled={lockedByReq || !canAfford}
                    onClick={() => onBuy(item.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-mono font-semibold transition-colors whitespace-nowrap ${
                      lockedByReq || !canAfford
                        ? 'border border-line bg-panel text-ink-dim cursor-not-allowed'
                        : 'bg-amber-sig text-[#111214] hover:bg-[#f0b14d] cursor-pointer'
                    }`}
                  >
                    {lockedByReq && <Lock className="h-3 w-3" aria-hidden="true" />}
                    <span className="tabular-nums">Купить · {item.cost} ₵</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
