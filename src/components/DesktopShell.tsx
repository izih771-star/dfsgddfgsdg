import { useEffect, useMemo, useState } from 'react';
import {
  FolderOpen,
  Mail,
  Network,
  NotebookPen,
  Pause,
  ShoppingBag,
  Terminal as TerminalIcon,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GameState, WindowId, WindowState } from '../game/types';
import { WindowFrame } from './WindowFrame';
import { TerminalWindow } from './TerminalWindow';
import { NetworkMapWindow } from './NetworkMapWindow';
import { MailContractsWindow } from './MailContractsWindow';
import { FileBrowserWindow } from './FileBrowserWindow';
import { StoreWindow } from './StoreWindow';
import { NotesWindow } from './NotesWindow';

interface DesktopShellProps {
  state: GameState;
  onRunCommand: (cmd: string) => void;
  onAcceptContract: (id: string) => void;
  onClaimContract: (id: string) => void;
  onMarkMailRead: (id: string) => void;
  onBuyItem: (id: string) => void;
  onUpdateNotes: (val: string) => void;
  onToggleMute: () => void;
  onPause: () => void;
  requestedWindow: { id: WindowId; seq: number } | null;
}

const APP_DOCK: { id: WindowId; label: string; shortLabel: string; icon: typeof TerminalIcon }[] = [
  { id: 'terminal', label: 'Терминал', shortLabel: 'Шелл', icon: TerminalIcon },
  { id: 'netmap', label: 'Карта сети', shortLabel: 'Сеть', icon: Network },
  { id: 'mail', label: 'Контракты и почта', shortLabel: 'Задачи', icon: Mail },
  { id: 'files', label: 'Файлы', shortLabel: 'Файлы', icon: FolderOpen },
  { id: 'store', label: 'Маркет', shortLabel: 'Маркет', icon: ShoppingBag },
  { id: 'notes', label: 'Заметки и пароли', shortLabel: 'Заметки', icon: NotebookPen },
];

function createDefaultWindows(canvasW: number, canvasH: number): Record<WindowId, WindowState> {
  const pad = 16;
  const usableW = Math.max(760, canvasW);
  const usableH = Math.max(520, canvasH);
  const termW = Math.round((usableW - pad * 3) * 0.54);
  const rightW = usableW - pad * 3 - termW;
  const topH = Math.round((usableH - pad * 3) * 0.48);
  const botH = usableH - pad * 3 - topH;

  return {
    terminal: {
      id: 'terminal',
      title: 'Терминал',
      open: true,
      maximized: false,
      x: pad,
      y: pad,
      w: termW,
      h: usableH - pad * 2,
      z: 3,
    },
    mail: {
      id: 'mail',
      title: 'Контракты и почта',
      open: true,
      maximized: false,
      x: pad * 2 + termW,
      y: pad,
      w: rightW,
      h: topH,
      z: 2,
    },
    netmap: {
      id: 'netmap',
      title: 'Карта сети',
      open: true,
      maximized: false,
      x: pad * 2 + termW,
      y: pad * 2 + topH,
      w: rightW,
      h: botH,
      z: 1,
    },
    files: {
      id: 'files',
      title: 'Файловый менеджер',
      open: false,
      maximized: false,
      x: 110,
      y: 52,
      w: Math.min(760, usableW - 140),
      h: Math.min(480, usableH - 80),
      z: 1,
    },
    store: {
      id: 'store',
      title: 'Маркет инструментов',
      open: false,
      maximized: false,
      x: 160,
      y: 68,
      w: Math.min(680, usableW - 180),
      h: Math.min(520, usableH - 96),
      z: 1,
    },
    notes: {
      id: 'notes',
      title: 'Заметки и пароли',
      open: false,
      maximized: false,
      x: 210,
      y: 84,
      w: Math.min(520, usableW - 220),
      h: Math.min(480, usableH - 108),
      z: 1,
    },
  };
}

export function DesktopShell({
  state,
  onRunCommand,
  onAcceptContract,
  onClaimContract,
  onMarkMailRead,
  onBuyItem,
  onUpdateNotes,
  onToggleMute,
  onPause,
  requestedWindow,
}: DesktopShellProps) {
  const [windows, setWindows] = useState<Record<WindowId, WindowState>>(() =>
    createDefaultWindows(
      typeof window !== 'undefined' ? window.innerWidth - 68 : 1372,
      typeof window !== 'undefined' ? window.innerHeight - 44 : 856
    )
  );
  const [activeId, setActiveId] = useState<WindowId>('terminal');
  const [zCounter, setZCounter] = useState(10);
  const [mobileTab, setMobileTab] = useState<WindowId>('terminal');
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  const focusAndOpen = (id: WindowId) => {
    setZCounter((z) => {
      const nextZ = z + 1;
      setWindows((prev) => ({
        ...prev,
        [id]: { ...prev[id], open: true, z: nextZ },
      }));
      return nextZ;
    });
    setActiveId(id);
    setMobileTab(id);
  };

  useEffect(() => {
    if (!requestedWindow) return;
    focusAndOpen(requestedWindow.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedWindow?.seq]);

  // Refit initial layout cleanly if window starts compact and grows
  useEffect(() => {
    const onResize = () => {
      const mobileNow = window.innerWidth < 768;
      setIsMobile(mobileNow);
      if (mobileNow) return;
      setWindows((prev) => {
        const maxW = window.innerWidth - 68;
        const maxH = window.innerHeight - 44;
        const next = { ...prev };
        for (const id of Object.keys(next) as WindowId[]) {
          const w = next[id];
          const clampedX = Math.max(0, Math.min(w.x, Math.max(0, maxW - 280)));
          const clampedY = Math.max(0, Math.min(w.y, Math.max(0, maxH - 180)));
          next[id] = { ...w, x: clampedX, y: clampedY };
        }
        return next;
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const activeHost = state.hosts[state.currentHostIp];
  const readyRewardsCount = useMemo(
    () => state.contracts.filter((c) => c.status === 'completed').length,
    [state.contracts]
  );
  const unreadMailCount = useMemo(
    () => state.mail.filter((m) => !m.read).length,
    [state.mail]
  );

  const runAndFocusTerminal = (cmd: string) => {
    onRunCommand(cmd);
    if (window.innerWidth < 768) {
      setMobileTab('terminal');
    } else if (
      cmd.startsWith('nmap') ||
      cmd.startsWith('scan') ||
      cmd.startsWith('exploit') ||
      cmd.startsWith('ssh') ||
      cmd.startsWith('scp') ||
      cmd.startsWith('decipher') ||
      cmd.startsWith('rmlog')
    ) {
      focusAndOpen('terminal');
    }
  };

  const renderAppContent = (id: WindowId) => {
    switch (id) {
      case 'terminal':
        return <TerminalWindow state={state} onRunCommand={onRunCommand} />;
      case 'netmap':
        return <NetworkMapWindow state={state} onRunCommand={runAndFocusTerminal} />;
      case 'mail':
        return (
          <MailContractsWindow
            state={state}
            onAcceptContract={onAcceptContract}
            onClaimContract={onClaimContract}
            onMarkMailRead={onMarkMailRead}
            onRunCommand={runAndFocusTerminal}
          />
        );
      case 'files':
        return <FileBrowserWindow state={state} onRunCommand={onRunCommand} />;
      case 'store':
        return <StoreWindow state={state} onBuy={onBuyItem} />;
      case 'notes':
        return (
          <NotesWindow
            state={state}
            onUpdateNotes={onUpdateNotes}
            onRunCommand={runAndFocusTerminal}
          />
        );
    }
  };

  return (
    <div className="flex h-full w-full flex-col bg-obsidian text-ink overflow-hidden">
      {/* Slim OS Top Bar */}
      <header className="flex h-11 shrink-0 items-center justify-between gap-4 border-b border-line bg-[#10151a] px-3.5 md:px-4">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-sm font-bold tracking-wide text-ink whitespace-nowrap shrink-0">
            СЛЕТАР
          </span>
          <span className="hidden sm:inline text-ink-dim text-xs" aria-hidden="true">
            ·
          </span>
          <span className="hidden sm:inline text-xs font-mono text-ink-muted whitespace-nowrap truncate">
            {state.currentUser}@{activeHost.hostname} ({activeHost.ip})
          </span>
        </div>

        {/* Live Trace Meter (shown only when trace > 0) */}
        {state.tracePercent > 0.2 && (
          <div
            className="flex items-center gap-2.5 min-w-0"
            role="status"
            aria-label={`Трассировка ${Math.round(state.tracePercent)}%`}
          >
            <span className="text-[11px] font-mono font-semibold text-crimson-sig whitespace-nowrap tabular-nums">
              IDS {Math.round(state.tracePercent)}%
            </span>
            <div className="w-20 sm:w-32 h-1.5 rounded-full bg-crimson-soft overflow-hidden">
              <div
                className="h-full bg-crimson-sig transition-transform duration-150 origin-left"
                style={{ transform: `scaleX(${Math.min(1, state.tracePercent / 100)})` }}
              />
            </div>
          </div>
        )}

        <div className="flex items-center gap-3 shrink-0">
          <div className="text-xs font-mono tabular-nums whitespace-nowrap">
            <span className="text-amber-sig font-semibold">{state.credits} ₵</span>
            <span className="hidden md:inline text-ink-dim mx-1.5" aria-hidden="true">·</span>
            <span className="hidden md:inline text-ink-muted">Ранг {state.reputation}</span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={state.muted ? 'Включить звук' : 'Выключить звук'}
              className="flex h-8 w-8 items-center justify-center rounded border border-transparent text-ink-muted hover:border-line hover:bg-panel hover:text-ink transition-colors cursor-pointer"
            >
              {state.muted ? (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={onPause}
              aria-label="Открыть меню паузы"
              className="flex h-8 w-8 items-center justify-center rounded border border-transparent text-ink-muted hover:border-line hover:bg-panel hover:text-ink transition-colors cursor-pointer"
            >
              <Pause className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex flex-1 min-h-0 flex-col md:flex-row">
        {!isMobile ? (
          <>
            {/* Desktop App Dock */}
            <nav
              aria-label="Приложения Grey OS"
              className="flex w-[68px] shrink-0 flex-col items-center gap-1.5 border-r border-line bg-[#10151a] py-3"
            >
              {APP_DOCK.map((item) => {
                const Icon = item.icon;
                const win = windows[item.id];
                const isActive = win.open && activeId === item.id;
                const badge =
                  item.id === 'mail' ? readyRewardsCount + unreadMailCount : 0;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (win.open && activeId === item.id && item.id !== 'terminal') {
                        setWindows((prev) => ({
                          ...prev,
                          [item.id]: { ...prev[item.id], open: false },
                        }));
                        return;
                      }
                      focusAndOpen(item.id);
                    }}
                    aria-label={item.label}
                    title={item.label}
                    className={`relative flex h-12 w-12 flex-col items-center justify-center gap-0.5 rounded-md border transition-colors cursor-pointer ${
                      isActive
                        ? 'border-amber-sig/60 bg-amber-soft text-amber-sig'
                        : win.open
                          ? 'border-line bg-panel text-ink hover:border-line-strong'
                          : 'border-transparent text-ink-muted hover:bg-panel hover:text-ink'
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                    <span className="text-[10px] leading-none font-medium">{item.shortLabel}</span>
                    {badge > 0 && (
                      <span
                        aria-label={`Новых уведомлений: ${badge}`}
                        className="absolute right-0.5 top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-sm bg-amber-sig px-1 text-[9px] font-mono font-bold text-[#111214] leading-none"
                      >
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Desktop Multi-Window Stage */}
            <main className="relative flex-1 min-w-0 min-h-0 overflow-hidden bg-[#0c1014]">
              <div
                aria-hidden="true"
                className="absolute inset-0 opacity-35"
                style={{
                  backgroundImage: 'radial-gradient(#24303b 1px, transparent 1px)',
                  backgroundSize: '28px 28px',
                }}
              />

              {(Object.keys(windows) as WindowId[]).map((id) => {
                const win = windows[id];
                const headerMeta =
                  id === 'terminal'
                    ? `${state.currentUser}@${activeHost.hostname}`
                    : id === 'files'
                      ? state.cwd
                      : id === 'store'
                        ? `${state.credits} ₵`
                        : undefined;

                return (
                  <WindowFrame
                    key={id}
                    win={win}
                    active={activeId === id}
                    headerMeta={headerMeta}
                    onFocus={() => focusAndOpen(id)}
                    onClose={() =>
                      setWindows((prev) => ({
                        ...prev,
                        [id]: { ...prev[id], open: false },
                      }))
                    }
                    onToggleMaximize={() =>
                      setWindows((prev) => ({
                        ...prev,
                        [id]: { ...prev[id], maximized: !prev[id].maximized },
                      }))
                    }
                    onMove={(x, y) =>
                      setWindows((prev) => ({
                        ...prev,
                        [id]: { ...prev[id], x, y },
                      }))
                    }
                  >
                    {renderAppContent(id)}
                  </WindowFrame>
                );
              })}
            </main>
          </>
        ) : (
          /* Mobile Tabbed Single-Pane Workspace */
          <main className="flex flex-1 min-h-0 flex-col overflow-hidden">
            <div className="flex-1 min-h-0 overflow-hidden">
              {renderAppContent(mobileTab)}
            </div>

            <nav
              aria-label="Разделы"
              className="grid grid-cols-6 shrink-0 border-t border-line bg-[#10151a]"
            >
              {APP_DOCK.map((item) => {
                const Icon = item.icon;
                const isSelected = mobileTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMobileTab(item.id)}
                    aria-label={item.label}
                    className={`flex flex-col items-center justify-center gap-0.5 py-2.5 text-[10px] font-medium transition-colors cursor-pointer ${
                      isSelected ? 'text-amber-sig bg-amber-soft/50' : 'text-ink-muted'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span className="truncate max-w-full px-0.5">{item.shortLabel}</span>
                  </button>
                );
              })}
            </nav>
          </main>
        )}
      </div>
    </div>
  );
}
