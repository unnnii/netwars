import { create } from 'zustand';
import { isMuted, setMuted } from '../game/audio';
import { SAVE_KEY } from '../game/save';
import type { OfflineReport, ViewId } from '../game/types';

function detectHadSave(): boolean {
  try {
    return Boolean(localStorage.getItem(SAVE_KEY));
  } catch {
    return false;
  }
}

export type ToastTone = 'bad' | 'warn' | 'good' | 'info';
export interface Toast {
  id: number;
  text: string;
  tone: ToastTone;
}

interface UiStore {
  view: ViewId;
  setView: (view: ViewId) => void;
  booted: boolean;
  finishBoot: () => void;
  feedOpen: boolean;
  toggleFeed: () => void;
  closeFeed: () => void;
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
  view: 'grid',
  setView: (view) => set({ view, feedOpen: false }),
  booted: detectHadSave(),
  finishBoot: () => set({ booted: true }),
  feedOpen: false,
  toggleFeed: () => set({ feedOpen: !get().feedOpen }),
  closeFeed: () => set({ feedOpen: false }),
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
