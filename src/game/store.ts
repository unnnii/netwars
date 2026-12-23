import { create } from 'zustand';
import { playSfx } from './audio';
import {
  abortIntrusion,
  advance,
  buyHardware,
  buySoftware,
  catchUp,
  cloneState,
  createInitialState,
  startIntrusion,
} from './engine';
import { loadGame, saveGame } from './save';
import type { GameEvent, GameState, HardwareId, OfflineReport, SoftwareId } from './types';
import { useUi } from '../state/uiStore';

interface GameStore {
  state: GameState;
  lastTick: number;
  tick: () => void;
  deploy: (targetId: string) => void;
  abort: (opId: string) => void;
  buyHw: (id: HardwareId) => void;
  buySw: (id: SoftwareId) => void;
  /** Apply offline-style catch-up (visibility change / huge timer gap). */
  catchUpNow: (seconds: number) => void;
  saveNow: () => void;
}

function playEvents(events: GameEvent[]): void {
  let ready = false;
  for (const ev of events) {
    switch (ev.type) {
      case 'op-success':
        playSfx('op-success');
        break;
      case 'op-fail':
        playSfx('op-fail');
        break;
      case 'attack-incoming':
        playSfx('attack-incoming');
        break;
      case 'attack-repelled':
        playSfx('attack-repelled');
        break;
      case 'attack-breached':
        playSfx('attack-breached');
        break;
      case 'trace':
        playSfx('trace');
        break;
      case 'target-ready':
        ready = true;
        break;
      default:
        break;
    }
  }
  if (ready) playSfx('target-ready');
}

const loaded = loadGame();
const initialReport: OfflineReport | null =
  loaded.report && loaded.report.seconds >= 45 ? loaded.report : null;
if (initialReport) {
  // The offline log line is already in state; the modal will summarize it on first paint.
  useUi.setState({ report: initialReport });
}

export const useGame = create<GameStore>((set, get) => ({
  state: loaded.state,
  lastTick: Date.now(),

  tick: () => {
    const now = Date.now();
    const prev = get();
    const dt = (now - prev.lastTick) / 1000;
    if (dt < 0.04) return;

    // A huge gap (throttled timer, sleeping laptop) is treated as offline time.
    if (dt > 45) {
      const { state, report } = catchUp(prev.state, dt, now);
      set({ state, lastTick: now });
      if (report.seconds >= 45) useUi.setState({ report });
      return;
    }

    const draft = cloneState(prev.state);
    const events: GameEvent[] = [];
    advance(draft, dt, { events, now });
    playEvents(events);
    set({ state: draft, lastTick: now });
  },

  deploy: (targetId) => {
    const draft = cloneState(get().state);
    const res = startIntrusion(draft, targetId, Date.now());
    if (res.ok) {
      set({ state: draft });
      playSfx('op-start');
    } else {
      playSfx('denied');
      if (res.reason) useUi.getState().showToast(res.reason, 'warn');
    }
  },

  abort: (opId) => {
    const draft = cloneState(get().state);
    if (abortIntrusion(draft, opId, Date.now())) {
      set({ state: draft });
      playSfx('op-abort');
    }
  },

  buyHw: (id) => {
    const draft = cloneState(get().state);
    const res = buyHardware(draft, id, Date.now());
    if (res.ok) {
      set({ state: draft });
      playSfx('buy');
    } else {
      playSfx('denied');
      if (res.reason && !res.reason.startsWith('Already maxed')) useUi.getState().showToast(res.reason, 'warn');
    }
  },

  buySw: (id) => {
    const draft = cloneState(get().state);
    const res = buySoftware(draft, id, Date.now());
    if (res.ok) {
      set({ state: draft });
      playSfx('research');
    } else {
      playSfx('denied');
      if (res.reason && !res.reason.startsWith('Already maxed')) useUi.getState().showToast(res.reason, 'warn');
    }
  },

  catchUpNow: (seconds) => {
    const now = Date.now();
    if (seconds < 1) {
      set({ lastTick: now });
      return;
    }
    const { state, report } = catchUp(get().state, seconds, now);
    set({ state, lastTick: now });
    if (report.seconds >= 45) useUi.setState({ report });
  },

  saveNow: () => {
    saveGame(get().state);
  },
}));

export { createInitialState };
