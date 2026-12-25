import { create } from 'zustand';
import { playSfx, type SfxName } from './audio';
import {
  abortOp,
  advance,
  bankAll,
  buyServer,
  buySoftware,
  buyVpnHop,
  catchUp,
  cloneState,
  createInitialState,
  installBoard,
  installPart,
  launchCounter,
  scanServer,
  setHosting,
  startPlant,
  startProbe,
  startRaid,
  unlockSocket,
} from './engine';
import { loadGame, saveGame } from './save';
import type {
  BoardId,
  BotnetMode,
  GameEvent,
  GameState,
  Hosting,
  OfflineReport,
  ProgramId,
  SocketId,
} from './types';
import { useUi } from '../state/uiStore';

interface ActionResult {
  ok: boolean;
  reason?: string;
}

interface GameStore {
  state: GameState;
  lastTick: number;
  tick: () => void;
  raid: (rivalId: string) => void;
  probe: (rivalId: string) => void;
  plant: (rivalId: string, mode: BotnetMode) => void;
  abort: (opId: string) => void;
  counter: (offerId: string) => void;
  installPart: (serverId: string, socket: SocketId, partId: string) => void;
  unlockSocket: (serverId: string, socket: SocketId) => void;
  installBoard: (serverId: string, boardId: BoardId) => void;
  setHosting: (serverId: string, hosting: Hosting) => void;
  buyServer: () => void;
  buyVpn: () => void;
  buySw: (id: ProgramId) => void;
  bank: () => void;
  scan: (serverId: string) => void;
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
      case 'honeypot':
        playSfx('honeypot');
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

export const useGame = create<GameStore>((set, get) => {
  /** Clone the state, apply an engine action, then update + play feedback. */
  const run = (
    fn: (draft: GameState, now: number) => ActionResult,
    sfx: SfxName = 'buy',
    okSfx?: SfxName,
  ): boolean => {
    const now = Date.now();
    const draft = cloneState(get().state);
    const res = fn(draft, now);
    if (res.ok) {
      set({ state: draft });
      playSfx(okSfx ?? sfx);
      return true;
    }
    if (res.reason) {
      playSfx('denied');
      useUi.getState().showToast(res.reason, 'warn');
    }
    return false;
  };

  return {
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

    raid: (rivalId) => {
      run((d, now) => startRaid(d, rivalId, now), 'op-start');
    },

    probe: (rivalId) => {
      run((d, now) => startProbe(d, rivalId, now), 'op-start');
    },

    plant: (rivalId, mode) => {
      run((d, now) => startPlant(d, rivalId, mode, now), 'op-start');
    },

    abort: (opId) => {
      const draft = cloneState(get().state);
      if (abortOp(draft, opId, Date.now())) {
        set({ state: draft });
        playSfx('op-abort');
      }
    },

    counter: (offerId) => {
      run((d, now) => launchCounter(d, offerId, now), 'op-start');
    },

    installPart: (serverId, socket, partId) => {
      run((d, now) => installPart(d, serverId, socket, partId, now), 'buy');
    },

    unlockSocket: (serverId, socket) => {
      run((d, now) => unlockSocket(d, serverId, socket, now), 'buy');
    },

    installBoard: (serverId, boardId) => {
      run((d, now) => installBoard(d, serverId, boardId, now), 'buy');
    },

    setHosting: (serverId, hosting) => {
      run((d, now) => setHosting(d, serverId, hosting, now), 'buy');
    },

    buyServer: () => {
      run((d, now) => buyServer(d, now), 'buy');
    },

    buyVpn: () => {
      run((d, now) => buyVpnHop(d, now), 'research');
    },

    buySw: (id) => {
      run((d, now) => buySoftware(d, id, now), 'research');
    },

    bank: () => {
      run((d, now) => bankAll(d, now), 'buy');
    },

    scan: (serverId) => {
      const now = Date.now();
      const draft = cloneState(get().state);
      const res = scanServer(draft, serverId, now);
      if (res.ok) {
        set({ state: draft });
        playSfx(res.found ? 'research' : 'click');
        useUi.getState().showToast(res.found ? 'BOTNET PURGED — implant removed' : 'SCAN CLEAN — no anomalies', res.found ? 'good' : 'info');
      } else {
        playSfx('denied');
        if (res.reason) useUi.getState().showToast(res.reason, 'warn');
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
  };
});

export { createInitialState };
