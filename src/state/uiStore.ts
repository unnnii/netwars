import { create } from 'zustand';
import { isMuted, setMuted } from '../game/audio';
import { hasCurrentSave } from '../game/save';
import type { OfflineReport, ViewId } from '../game/types';

export type ToastTone = 'bad' | 'warn' | 'good' | 'info';
export interface Toast {
  id: number;
  text: string;
  tone: ToastTone;
}

interface UiStore {
  view: ViewId;
  setView: (view: ViewId) => void;
  /** Server selected in RIG / targeted by MARKET purchases. null = first server. */
  serverId: string | null;
  selectServer: (serverId: string) => void;
  booted: boolean;
  finishBoot: () => void;
  muted: boolean;
  toggleMute: () => void;
  report: OfflineReport | null;
  dismissReport: () => void;
  toast: Toast | null;
  showToast: (text: string, tone?: ToastTone) => void;
  dismissToast: () => void;
}

let toastSeq = 0;

export const useUi = create<UiStore>((set, get) => ({
  view: 'rig',
  setView: (view) => set({ view }),
  serverId: null,
  selectServer: (serverId) => set({ serverId }),
  booted: hasCurrentSave(),
  finishBoot: () => set({ booted: true }),
  muted: isMuted(),
  toggleMute: () => {
    const next = !get().muted;
    setMuted(next);
    set({ muted: next });
  },
  report: null,
  dismissReport: () => set({ report: null }),
  toast: null,
  showToast: (text, tone = 'warn') => {
    const id = ++toastSeq;
    set({ toast: { id, text, tone } });
    window.setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null });
    }, 2800);
  },
  dismissToast: () => set({ toast: null }),
}));
