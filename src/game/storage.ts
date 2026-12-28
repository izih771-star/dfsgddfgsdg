import { GameState } from './types';
import { createInitialGameState } from './world';

const STORAGE_KEY = 'sletar_grey_os_save_v1';

export function saveGameState(state: GameState): void {
  try {
    const toStore: GameState = {
      ...state,
      // Always resume safely on title or playing, never stuck in paused
      mode: state.mode === 'paused' ? 'playing' : state.mode,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(toStore));
  } catch {
    // Ignore storage quota errors in restricted sandboxes
  }
}

export function loadGameState(): GameState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || typeof parsed !== 'object' || !parsed.hosts || !parsed.contracts) {
      return null;
    }
    return {
      ...createInitialGameState('title'),
      ...parsed,
      mode: 'title',
    };
  } catch {
    return null;
  }
}

export function clearGameSave(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
