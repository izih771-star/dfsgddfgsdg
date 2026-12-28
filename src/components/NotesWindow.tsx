import { GameState } from '../game/types';

interface NotesWindowProps {
  state: GameState;
  onUpdateNotes: (val: string) => void;
  onRunCommand: (cmd: string) => void;
}

export function NotesWindow({ state, onUpdateNotes, onRunCommand }: NotesWindowProps) {
  return (
    <div className="flex h-full flex-col bg-graphite divide-y divide-line">
      <div className="flex flex-1 min-h-[140px] flex-col p-3.5">
        <label
          htmlFor="sletar-notes-area"
          className="text-xs font-medium text-ink-muted mb-2"
        >
          Личные заметки Слетар (сохраняются автоматически)
        </label>
        <textarea
          id="sletar-notes-area"
          value={state.notes}
          onChange={(e) => onUpdateNotes(e.target.value)}
          spellCheck={false}
          className="flex-1 w-full resize-none rounded-md border border-line bg-[#0e1216] p-3 font-mono text-[12.5px] leading-relaxed text-ink outline-none focus:border-amber-sig/70"
        />
      </div>

      {/* Discovered Credentials Quick Drawer */}
      <div className="max-h-[45%] overflow-y-auto p-3.5 bg-[#11161b]">
        <div className="text-xs font-semibold text-ink mb-2">
          Найденные учётные записи ({state.discoveredCreds.length})
        </div>
        {state.discoveredCreds.length === 0 ? (
          <p className="text-xs text-ink-dim">
            Пока пусто. Взломай порт через <span className="font-mono">exploit</span> или расшифруй хеш через{' '}
            <span className="font-mono">decipher</span>.
          </p>
        ) : (
          <div className="divide-y divide-line/60 font-mono text-xs">
            {state.discoveredCreds.map((c) => (
              <div
                key={`${c.hostIp}-${c.username}`}
                className="flex items-center justify-between gap-2 py-2"
              >
                <div className="min-w-0">
                  <div className="text-sage-sig truncate">
                    {c.username}@{c.hostIp}{' '}
                    <span className="text-ink-dim">[{c.access}]</span>
                  </div>
                  <div className="text-[11px] text-ink-muted truncate">
                    пароль: {c.password} · {c.source}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRunCommand(`ssh ${c.username}@${c.hostIp}`)}
                  className="shrink-0 rounded border border-line-strong bg-panel px-2.5 py-1 text-[11px] text-ink hover:border-amber-sig hover:text-amber-sig cursor-pointer"
                >
                  ssh
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
