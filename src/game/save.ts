import { catchUp, createInitialState, isValidSave } from './engine';
import type { GameState, OfflineReport } from './types';

export const SAVE_KEY = 'zerotrace.save.v1';
export const MAX_OFFLINE_SECONDS = 8 * 3600;

export interface LoadResult {
  state: GameState;
  report: OfflineReport | null;
  hadSave: boolean;
}

export function saveGame(state: GameState, now = Date.now()): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...state, savedAt: now }));
  } catch {
    /* storage might be full or blocked — the game still runs in memory */
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* ignore */
  }
}

export function loadGame(now = Date.now()): LoadResult {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { state: createInitialState(now), report: null, hadSave: false };
    const parsed: unknown = JSON.parse(raw);
    if (!isValidSave(parsed)) return { state: createInitialState(now), report: null, hadSave: false };

    const saved: GameState = { ...parsed, savedAt: parsed.savedAt || now };
    // Re-roll anything that might be missing from an older shape of the same version.
    saved.hardware = { ...saved.hardware };
    saved.software = { ...saved.software };
    saved.stats = { ...saved.stats };

    const elapsed = Math.max(0, (now - saved.savedAt) / 1000);
    if (elapsed < 15) {
      return { state: saved, report: null, hadSave: true };
    }
    const capped = Math.min(elapsed, MAX_OFFLINE_SECONDS);
    const { state, report } = catchUp(saved, capped, now);
    return { state, report, hadSave: true };
  } catch {
    return { state: createInitialState(now), report: null, hadSave: false };
  }
}
