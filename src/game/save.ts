import { catchUp, createInitialState, isValidSave, STATE_VERSION } from './engine';
import type { GameState, OfflineReport } from './types';

/** Same key as v1 so an old save is found, safely reset, and overwritten. */
export const SAVE_KEY = 'zerotrace.save.v1';
export const MAX_OFFLINE_SECONDS = 8 * 3600;

export interface LoadResult {
  state: GameState;
  report: OfflineReport | null;
  hadSave: boolean;
}

/** True only when the stored save matches the current state version. */
export function hasCurrentSave(): boolean {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { version?: number };
    return parsed?.version === STATE_VERSION;
  } catch {
    return false;
  }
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
    // Old v1 saves (or anything malformed) are safely reset to a fresh v2 game.
    if (!isValidSave(parsed)) return { state: createInitialState(now), report: null, hadSave: false };

    const saved: GameState = { ...parsed, savedAt: parsed.savedAt || now };
    saved.software = { ...saved.software };
    saved.stats = { ...saved.stats };
    saved.servers = saved.servers.map((srv) => ({
      ...srv,
      unlocked: Array.isArray(srv.unlocked) ? srv.unlocked.slice() : [],
      parts: { ...srv.parts },
      botnet: srv.botnet ?? null,
    }));
    saved.rivals = saved.rivals.map((r) => ({ ...r, botnet: r.botnet ?? null }));
    saved.incoming = Array.isArray(saved.incoming) ? saved.incoming : [];
    saved.counterOffers = Array.isArray(saved.counterOffers) ? saved.counterOffers : [];
    saved.ops = Array.isArray(saved.ops) ? saved.ops : [];
    // Older saves baked the previous currency mark into stored feed text.
    saved.log = (Array.isArray(saved.log) ? saved.log : []).map((entry) =>
      typeof entry.text === 'string' && entry.text.includes('₵')
        ? { ...entry, text: entry.text.replace(/₵/g, '$') }
        : entry,
    );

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
