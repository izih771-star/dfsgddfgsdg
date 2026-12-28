import { Play, RotateCcw, Home } from 'lucide-react';
import { getRankLabel } from '../game/progression';
import { GameState } from '../game/types';

interface StatusModalProps {
  state: GameState;
  onResume: () => void;
  onRestart: () => void;
  onToTitle: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function StatusModal({ state, onResume, onRestart, onToTitle }: StatusModalProps) {
  if (state.mode !== 'paused' && state.mode !== 'gameover') return null;

  const isVictory = state.mode === 'gameover' && state.endReason === 'victory';
  const isTraced = state.mode === 'gameover' && state.endReason === 'traced';
  const completedCount = state.contracts.filter(
    (c) => c.status === 'completed' || c.status === 'claimed'
  ).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="status-modal-title"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#090d10]/85 p-4"
    >
      <div className="w-full max-w-md rounded-lg border border-line-strong bg-panel p-6 md:p-7 shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
        <div className="text-xs font-mono text-ink-muted mb-2">
          {isVictory
            ? 'Финал · Досье получено'
            : isTraced
              ? 'Соединение сброшено · IDS 100%'
              : 'Пауза · Сессия приостановлена'}
        </div>

        <h2
          id="status-modal-title"
          className={`text-2xl font-bold tracking-tight mb-2 ${
            isVictory ? 'text-sage-sig' : isTraced ? 'text-crimson-sig' : 'text-ink'
          }`}
        >
          {isVictory
            ? 'Имя Слетар очищено'
            : isTraced
              ? 'Трассировка завершена'
              : 'Сессия на паузе'}
        </h2>

        <p className="text-sm text-ink-muted leading-relaxed mb-6">
          {isVictory
            ? 'Оригинал документа dossier_sletar.pdf сохранён на твоей станции. Причастность К. Громова и контура Аквилия доказана.'
            : isTraced
              ? 'Система обнаружения отследила твой туннель на удалённом сервере. Выйди на безопасную точку и попробуй снова — купленные инструменты сохранятся.'
              : 'Прогресс автоматически сохраняется в браузере. Можешь вернуться в терминал или начать новую кампанию.'}
        </p>

        {/* Tabular stats */}
        <div className="grid grid-cols-3 gap-3 border-y border-line py-4 mb-6 font-mono tabular-nums">
          <div>
            <div className="text-[11px] font-sans text-ink-dim">Баланс</div>
            <div className="text-lg font-semibold text-amber-sig mt-0.5">{state.credits} ₵</div>
          </div>
          <div>
            <div className="text-[11px] font-sans text-ink-dim">Контракты</div>
            <div className="text-lg font-semibold text-ink mt-0.5">
              {completedCount}/{state.contracts.length}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-sans text-ink-dim">Время</div>
            <div className="text-lg font-semibold text-ink mt-0.5">
              {formatClock(state.elapsedSec)}
            </div>
          </div>
        </div>

        <div className="text-xs text-ink-muted mb-6">
          Ранг: <span className="text-ink font-medium">{getRankLabel(state.reputation)}</span>
          <span className="mx-2 text-ink-dim">·</span>
          Файлов в архиве: <span className="font-mono text-ink">{state.lootCollected.length}</span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          {state.mode === 'paused' ? (
            <button
              type="button"
              onClick={onResume}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-md bg-amber-sig px-4 py-2.5 text-sm font-semibold text-[#111214] hover:bg-[#f0b14d] transition-colors cursor-pointer"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>Продолжить</span>
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={isTraced ? onResume : onRestart}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-md bg-amber-sig px-4 py-2.5 text-sm font-semibold text-[#111214] hover:bg-[#f0b14d] transition-colors cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{isTraced ? 'Вернуться на базу' : 'Играть снова'}</span>
            </button>
          )}

          {state.mode === 'paused' && (
            <button
              type="button"
              onClick={onRestart}
              className="inline-flex items-center justify-center gap-2 rounded-md border border-line-strong bg-graphite px-4 py-2.5 text-sm font-medium text-ink hover:bg-panel-hi transition-colors cursor-pointer"
            >
              <RotateCcw className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              <span>Сброс</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToTitle}
            className="inline-flex items-center justify-center gap-2 rounded-md border border-line bg-graphite px-4 py-2.5 text-sm font-medium text-ink-muted hover:text-ink hover:bg-panel-hi transition-colors cursor-pointer"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>В меню</span>
          </button>
        </div>
      </div>
    </div>
  );
}
