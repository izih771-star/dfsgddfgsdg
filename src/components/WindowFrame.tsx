import { ReactNode, useRef } from 'react';
import { Maximize2, Minimize2, X } from 'lucide-react';
import { WindowState } from '../game/types';

interface WindowFrameProps {
  win: WindowState;
  active: boolean;
  onFocus: () => void;
  onClose: () => void;
  onToggleMaximize: () => void;
  onMove: (x: number, y: number) => void;
  children: ReactNode;
  headerMeta?: string;
}

export function WindowFrame({
  win,
  active,
  onFocus,
  onClose,
  onToggleMaximize,
  onMove,
  children,
  headerMeta,
}: WindowFrameProps) {
  const dragState = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (win.maximized) return;
    if ((e.target as HTMLElement).closest('button')) return;
    onFocus();
    dragState.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState.current) return;
    const dx = e.clientX - dragState.current.startX;
    const dy = e.clientY - dragState.current.startY;
    const nextX = Math.max(0, Math.min(window.innerWidth - 240, dragState.current.origX + dx));
    const nextY = Math.max(0, Math.min(window.innerHeight - 120, dragState.current.origY + dy));
    onMove(nextX, nextY);
  };

  const handlePointerUp = () => {
    dragState.current = null;
  };

  if (!win.open) return null;

  const frameStyle = win.maximized
    ? {
        left: 0,
        top: 0,
        width: '100%',
        height: '100%',
        zIndex: win.z,
      }
    : {
        left: `${win.x}px`,
        top: `${win.y}px`,
        width: `${win.w}px`,
        height: `${win.h}px`,
        zIndex: win.z,
      };

  return (
    <section
      aria-label={win.title}
      style={frameStyle}
      onMouseDown={onFocus}
      className={`absolute flex flex-col overflow-hidden bg-graphite border transition-shadow duration-150 ${
        win.maximized ? 'rounded-none border-x-0 border-b-0' : 'rounded-lg'
      } ${
        active
          ? 'border-line-strong shadow-[0_18px_48px_rgba(0,0,0,0.55)]'
          : 'border-line shadow-[0_8px_24px_rgba(0,0,0,0.35)]'
      }`}
    >
      {/* Titlebar */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={onToggleMaximize}
        className={`flex h-10 shrink-0 items-center justify-between border-b px-3.5 select-none ${
          win.maximized ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
        } ${active ? 'bg-panel border-line-strong' : 'bg-[#151b20] border-line'}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="text-[13px] font-semibold tracking-tight text-ink whitespace-nowrap truncate">
            {win.title}
          </h2>
          {headerMeta && (
            <>
              <span className="text-ink-dim text-xs" aria-hidden="true">·</span>
              <span className="text-xs font-mono text-ink-muted whitespace-nowrap truncate">
                {headerMeta}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleMaximize}
            aria-label={win.maximized ? `Восстановить окно ${win.title}` : `Развернуть окно ${win.title}`}
            className="flex h-7 w-7 items-center justify-center rounded text-ink-muted hover:bg-panel-hi hover:text-ink transition-colors cursor-pointer"
          >
            {win.maximized ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Закрыть окно ${win.title}`}
            className="flex h-7 w-7 items-center justify-center rounded text-ink-muted hover:bg-crimson-soft hover:text-crimson-sig transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-hidden bg-graphite">{children}</div>
    </section>
  );
}
