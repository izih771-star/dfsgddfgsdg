import { useState } from 'react';
import { ArrowUp, Download, FileText, Folder, Trash2 } from 'lucide-react';
import { formatBytes, listDirEntries, normalizePath, readFileContent } from '../game/fs';
import { GameState } from '../game/types';

interface FileBrowserWindowProps {
  state: GameState;
  onRunCommand: (cmd: string) => void;
}

export function FileBrowserWindow({ state, onRunCommand }: FileBrowserWindowProps) {
  const host = state.hosts[state.currentHostIp];
  const [selectedFile, setSelectedFile] = useState<string | null>(null);

  const listing = listDirEntries(host.fs, state.cwd, state.currentAccess);
  const fullFilePath =
    selectedFile !== null
      ? normalizePath(`${state.cwd}/${selectedFile}`)
      : null;
  const preview =
    fullFilePath !== null
      ? readFileContent(host.fs, fullFilePath, state.currentAccess)
      : null;

  const parentDir =
    state.cwd === '/'
      ? null
      : normalizePath(`${state.cwd}/..`) || '/';

  return (
    <div className="flex h-full flex-col bg-graphite">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-2 border-b border-line bg-[#141a20] px-3.5 py-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            disabled={!parentDir}
            onClick={() => {
              if (parentDir) {
                setSelectedFile(null);
                onRunCommand(`cd ${parentDir}`);
              }
            }}
            aria-label="Перейти на уровень выше"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-line bg-panel text-ink-muted hover:text-ink disabled:opacity-35 transition-colors cursor-pointer"
          >
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span className="text-xs font-mono text-ink truncate">
            {host.hostname}:{state.cwd}
          </span>
        </div>

        <span className="text-[11px] font-mono text-ink-muted whitespace-nowrap shrink-0">
          {state.currentUser} [{state.currentAccess}]
        </span>
      </div>

      {/* Main split */}
      <div className="flex flex-1 min-h-0 flex-col sm:flex-row">
        <div className="flex-1 overflow-y-auto divide-y divide-line/60">
          {!listing.ok ? (
            <div className="p-4 text-xs text-crimson-sig">{listing.error}</div>
          ) : listing.entries.length === 0 ? (
            <div className="p-4 text-xs text-ink-dim">Директория пуста.</div>
          ) : (
            listing.entries.map((entry) => {
              const isSelected = selectedFile === entry.name;
              return (
                <button
                  key={entry.name}
                  type="button"
                  onClick={() => {
                    if (entry.type === 'dir') {
                      setSelectedFile(null);
                      const nextPath = normalizePath(`${state.cwd}/${entry.name}`);
                      onRunCommand(`cd ${nextPath}`);
                    } else {
                      setSelectedFile(entry.name);
                    }
                  }}
                  className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                    isSelected ? 'bg-panel-hi' : 'hover:bg-panel'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {entry.type === 'dir' ? (
                      <Folder className="h-4 w-4 shrink-0 text-amber-sig" aria-hidden="true" />
                    ) : (
                      <FileText
                        className={`h-4 w-4 shrink-0 ${
                          entry.lootId ? 'text-sage-sig' : 'text-ink-muted'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={`text-xs font-mono truncate ${
                        entry.lootId ? 'text-sage-sig font-medium' : 'text-ink'
                      }`}
                    >
                      {entry.name}
                      {entry.type === 'dir' ? '/' : ''}
                    </span>
                  </div>

                  <span className="text-[11px] font-mono text-ink-dim tabular-nums whitespace-nowrap shrink-0">
                    {entry.type === 'dir'
                      ? 'папка'
                      : entry.isLog
                        ? 'журнал'
                        : formatBytes(entry.size)}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* File preview panel */}
        {selectedFile && preview && (
          <aside className="w-full sm:w-[46%] shrink-0 border-t sm:border-t-0 sm:border-l border-line bg-[#0e1216] p-3.5 flex flex-col min-h-[150px]">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-line">
              <span className="text-xs font-mono font-semibold text-amber-sig truncate">
                {selectedFile}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                {!host.isLocal && preview.ok && (
                  <button
                    type="button"
                    onClick={() => onRunCommand(`scp ${fullFilePath}`)}
                    aria-label={`Скачать ${selectedFile}`}
                    className="inline-flex items-center gap-1 rounded border border-sage-sig/60 bg-sage-soft px-2 py-1 text-[11px] font-mono text-sage-sig hover:opacity-90 cursor-pointer"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    <span>scp</span>
                  </button>
                )}
                {preview.ok && preview.node.isLog && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFile(null);
                      onRunCommand(`rm ${fullFilePath}`);
                    }}
                    aria-label={`Удалить журнал ${selectedFile}`}
                    className="inline-flex items-center gap-1 rounded border border-crimson-sig/60 bg-crimson-soft px-2 py-1 text-[11px] font-mono text-crimson-sig hover:opacity-90 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    <span>rm</span>
                  </button>
                )}
              </div>
            </div>

            <div className="mt-2.5 flex-1 overflow-y-auto font-mono text-[12px] leading-relaxed whitespace-pre-wrap text-[#cbd4de]">
              {preview.ok ? preview.content : <span className="text-crimson-sig">{preview.error}</span>}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
