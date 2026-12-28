import { useCallback, useEffect, useState } from 'react';
import { playSfx } from './game/audio';
import { executeCommand } from './game/commands';
import {
  activateContract,
  buyStoreItem,
  claimContractReward,
  stepSimulationTick,
} from './game/progression';
import { clearGameSave, loadGameState, saveGameState } from './game/storage';
import { GameState, WindowId } from './game/types';
import { createInitialGameState } from './game/world';
import { TitleScreen } from './components/TitleScreen';
import { DesktopShell } from './components/DesktopShell';
import { StatusModal } from './components/StatusModal';

function shouldAutostart(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

export default function App() {
  const [savedExists, setSavedExists] = useState<boolean>(() => {
    const loaded = loadGameState();
    return Boolean(loaded && (loaded.commandsRun > 0 || loaded.reputation > 0));
  });

  const [state, setState] = useState<GameState>(() => {
    const loaded = loadGameState();
    if (shouldAutostart()) {
      return loaded ? { ...loaded, mode: 'playing' } : createInitialGameState('playing');
    }
    return loaded ?? createInitialGameState('title');
  });

  const [requestedWindow, setRequestedWindow] = useState<{ id: WindowId; seq: number } | null>(
    null
  );

  // Sync body[data-state] for accessibility and state checks
  useEffect(() => {
    document.body.dataset.state = state.mode;
  }, [state.mode]);

  // Persist progress whenever key state changes
  useEffect(() => {
    if (state.commandsRun > 0 || state.reputation > 0 || state.lootCollected.length > 0) {
      saveGameState(state);
      setSavedExists(true);
    }
  }, [state]);

  // Simulation timer for elapsed clock and active IDS trace progression
  useEffect(() => {
    if (state.mode !== 'playing') return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, 0.5);
      last = now;
      setState((prev) => {
        const next = stepSimulationTick(prev, dt);
        if (next.mode === 'gameover' && next.endReason === 'traced' && prev.mode !== 'gameover') {
          playSfx('alert', prev.muted);
        }
        return next;
      });
    }, 200);
    return () => window.clearInterval(id);
  }, [state.mode]);

  // Global Escape key toggles pause during active play
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setState((prev) => {
          if (prev.mode === 'playing') return { ...prev, mode: 'paused' };
          if (prev.mode === 'paused') return { ...prev, mode: 'playing' };
          return prev;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleStartNew = useCallback(() => {
    clearGameSave();
    setSavedExists(false);
    const fresh = createInitialGameState('playing');
    setState(fresh);
    playSfx('ok', fresh.muted);
  }, []);

  const handleContinue = useCallback(() => {
    setState((prev) => ({
      ...prev,
      mode: 'playing',
      endReason: null,
      tracePercent: prev.endReason === 'traced' ? 0 : prev.tracePercent,
      traceActive: false,
    }));
    playSfx('ok', state.muted);
  }, [state.muted]);

  const handleRunCommand = useCallback((cmd: string) => {
    setState((prev) => {
      const res = executeCommand(prev, cmd);
      if (res.sound) {
        playSfx(res.sound, prev.muted);
      }
      if (res.openWindow) {
        setRequestedWindow({ id: res.openWindow, seq: Date.now() });
      }
      return res.nextState;
    });
  }, []);

  const handleAcceptContract = useCallback((id: string) => {
    setState((prev) => {
      playSfx('ok', prev.muted);
      return activateContract(prev, id);
    });
  }, []);

  const handleClaimContract = useCallback((id: string) => {
    setState((prev) => {
      const res = claimContractReward(prev, id);
      if (!res.ok) return prev;
      playSfx('contract', prev.muted);
      const entryId = res.nextState.nextEntryId;
      return {
        ...res.nextState,
        nextEntryId: entryId + 1,
        terminalEntries: [
          ...res.nextState.terminalEntries,
          {
            id: entryId,
            kind: 'output',
            spans: [
              {
                text: `Контракт оплачен: +${res.credits} ₵ и +${res.rep} репутации.`,
                tone: 'sage',
              },
            ],
          },
        ],
      };
    });
  }, []);

  const handleMarkMailRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      mail: prev.mail.map((m) => (m.id === id ? { ...m, read: true } : m)),
    }));
  }, []);

  const handleBuyItem = useCallback((id: string) => {
    setState((prev) => {
      const res = buyStoreItem(prev, id);
      if (!res.ok) {
        playSfx('error', prev.muted);
        return prev;
      }
      playSfx('contract', prev.muted);
      const entryId = res.nextState.nextEntryId;
      return {
        ...res.nextState,
        nextEntryId: entryId + 1,
        terminalEntries: [
          ...res.nextState.terminalEntries,
          {
            id: entryId,
            kind: 'output',
            spans: [
              {
                text: `Установлен инструмент: ${res.itemName}`,
                tone: 'sage',
              },
            ],
          },
        ],
      };
    });
  }, []);

  const handleUpdateNotes = useCallback((val: string) => {
    setState((prev) => ({ ...prev, notes: val }));
  }, []);

  const handleToggleMute = useCallback(() => {
    setState((prev) => ({ ...prev, muted: !prev.muted }));
  }, []);

  if (state.mode === 'title') {
    return (
      <TitleScreen
        hasSavedSession={savedExists}
        onStartNew={handleStartNew}
        onContinue={handleContinue}
      />
    );
  }

  return (
    <>
      <DesktopShell
        state={state}
        onRunCommand={handleRunCommand}
        onAcceptContract={handleAcceptContract}
        onClaimContract={handleClaimContract}
        onMarkMailRead={handleMarkMailRead}
        onBuyItem={handleBuyItem}
        onUpdateNotes={handleUpdateNotes}
        onToggleMute={handleToggleMute}
        onPause={() => setState((prev) => ({ ...prev, mode: 'paused' }))}
        requestedWindow={requestedWindow}
      />
      <StatusModal
        state={state}
        onResume={handleContinue}
        onRestart={handleStartNew}
        onToTitle={() => setState((prev) => ({ ...prev, mode: 'title' }))}
      />
    </>
  );
}
