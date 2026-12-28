import { useEffect, useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';

interface TitleScreenProps {
  hasSavedSession: boolean;
  onStartNew: () => void;
  onContinue: () => void;
}

const TITLE_BG = '/src/assets/images/title_bg_1798477759574.jpg';
const SLETAR_AVATAR = '/src/assets/images/sletar_avatar_1798477759660.jpg';

export function TitleScreen({ hasSavedSession, onStartNew, onContinue }: TitleScreenProps) {
  const [bgFailed, setBgFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (hasSavedSession) {
          onContinue();
        } else {
          onStartNew();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hasSavedSession, onContinue, onStartNew]);

  return (
    <main className="relative h-full w-full overflow-hidden bg-obsidian text-ink select-none">
      {/* Backdrop key art */}
      {!bgFailed ? (
        <img
          src={TITLE_BG}
          alt="Серверная стойка в тёмном зале"
          referrerPolicy="no-referrer"
          onError={() => setBgFailed(true)}
          className="absolute inset-0 h-full w-full object-cover object-center opacity-75"
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_75%_40%,#2b2116_0%,#11161b_45%,#0c1014_100%)]"
        />
      )}

      {/* Measured contrast scrim preserving right-side server corridor light */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#0c1014]/95 via-[#0c1014]/78 to-[#0c1014]/25"
      />
      <div
        aria-hidden="true"
        className="workstation-grain absolute inset-0 pointer-events-none opacity-40"
      />

      {/* Main asymmetric editorial composition */}
      <div className="relative z-10 flex h-full w-full flex-col justify-between px-6 py-8 md:px-14 md:py-12 lg:px-20">
        <div className="flex items-center justify-between text-xs text-ink-muted font-mono tracking-wide">
          <span>Grey OS · Рабочая станция sletar-ws</span>
          <span>10.42.0.1</span>
        </div>

        <div className="max-w-xl">
          {/* Bespoke inline SVG title emblem */}
          <svg
            viewBox="0 0 460 112"
            role="img"
            aria-label="СЛЕТАР"
            className="w-full max-w-[430px] h-auto mb-5"
          >
            <g>
              {/* Minimalist corner bracket frame */}
              <path
                d="M4 22 V6 H24"
                fill="none"
                stroke="#e5a23e"
                strokeWidth="2.5"
                strokeLinecap="square"
              />
              <path
                d="M4 88 V104 H24"
                fill="none"
                stroke="#364350"
                strokeWidth="2"
                strokeLinecap="square"
              />
              {/* Emblem glyph: clean geometric terminal cursor node */}
              <rect x="20" y="34" width="12" height="42" fill="#e5a23e" />
              <rect x="38" y="64" width="22" height="12" fill="#e5eaef" />
              {/* Wordmark */}
              <text
                x="78"
                y="74"
                fill="#eef2f6"
                fontFamily="Manrope, system-ui, sans-serif"
                fontWeight="700"
                fontSize="66"
                letterSpacing="4"
              >
                СЛЕТАР
              </text>
              <line x1="78" y1="88" x2="365" y2="88" stroke="#364350" strokeWidth="1.5" />
              <line x1="78" y1="88" x2="178" y2="88" stroke="#e5a23e" strokeWidth="2.5" />
            </g>
          </svg>

          <p className="text-base md:text-lg leading-relaxed text-ink/90 max-w-md mb-8">
            Симулятор сетевого взлома и расследования. Сканируй корпоративные узлы,
            ищи уязвимости, заметай следы и верни украденное имя из ядра «Аквилия».
          </p>

          {/* Protagonist compact editorial strip */}
          <div className="flex items-center gap-4 mb-9 pb-7 border-b border-line/80 max-w-md">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-md border border-line-strong bg-panel">
              {!avatarFailed ? (
                <img
                  src={SLETAR_AVATAR}
                  alt="Портрет главного героя Слетар"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center font-mono text-lg text-amber-sig">
                  SL
                </div>
              )}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-ink">Слетар</div>
              <div className="text-xs text-ink-muted mt-0.5 leading-snug">
                Бывший инженер-аналитик · 4 корпоративные сети · реальный цикл команд Unix
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-start="true"
              onClick={hasSavedSession ? onContinue : onStartNew}
              className="inline-flex items-center gap-2.5 rounded-md bg-amber-sig px-6 py-3 text-sm font-semibold text-[#111214] hover:bg-[#f0b14d] active:translate-y-px transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-sig"
            >
              <span>{hasSavedSession ? 'Продолжить сессию' : 'Начать сессию'}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            {hasSavedSession && (
              <button
                type="button"
                onClick={onStartNew}
                className="inline-flex items-center gap-2 rounded-md border border-line-strong bg-panel/80 px-5 py-3 text-sm font-medium text-ink hover:bg-panel-hi transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-sig"
              >
                <RotateCcw className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                <span>Начать заново</span>
              </button>
            )}
          </div>
        </div>

        {/* Single flat control hint line in bottom safe margin */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-ink-muted">
          <span>Enter Запуск</span>
          <span aria-hidden="true">·</span>
          <span>Tab Автодополнение</span>
          <span aria-hidden="true">·</span>
          <span>↑/↓ История команд</span>
          <span aria-hidden="true">·</span>
          <span>Esc Меню</span>
        </div>
      </div>
    </main>
  );
}
