/**
 * Tiny WebAudio synth — no audio assets, just oscillator blips.
 * All calls are no-ops until initAudio() has been called from a user gesture.
 */

let ctx: AudioContext | null = null;
let muted = false;

try {
  muted = localStorage.getItem('zerotrace.muted') === '1';
} catch {
  muted = false;
}

export function initAudio(): void {
  if (typeof window === 'undefined') return;
  try {
    if (!ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      ctx = new Ctor();
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(next: boolean): void {
  muted = next;
  try {
    localStorage.setItem('zerotrace.muted', next ? '1' : '0');
  } catch {
    /* ignore */
  }
}

type Wave = OscillatorType;

function tone(freq: number, start: number, dur: number, wave: Wave, gain: number, slideTo?: number): void {
  if (!ctx || muted || ctx.state !== 'running') return;
  try {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const t0 = ctx.currentTime + start;
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    /* never let audio break the game */
  }
}

function arp(notes: number[], step: number, dur: number, wave: Wave, gain: number): void {
  notes.forEach((n, i) => tone(n, i * step, dur, wave, gain));
}

export type SfxName =
  | 'click'
  | 'boot'
  | 'op-start'
  | 'op-success'
  | 'op-fail'
  | 'op-abort'
  | 'buy'
  | 'research'
  | 'denied'
  | 'attack-incoming'
  | 'attack-repelled'
  | 'attack-breached'
  | 'honeypot'
  | 'target-ready';

export function playSfx(name: SfxName): void {
  if (!ctx || muted) return;
  switch (name) {
    case 'click':
      tone(640, 0, 0.05, 'square', 0.018, 820);
      break;
    case 'boot':
      arp([220, 330, 440, 660, 880], 0.07, 0.12, 'triangle', 0.045);
      break;
    case 'op-start':
      tone(280, 0, 0.09, 'sawtooth', 0.025, 520);
      tone(520, 0.07, 0.1, 'square', 0.02, 760);
      break;
    case 'op-success':
      arp([523, 659, 784, 1047], 0.055, 0.12, 'triangle', 0.05);
      break;
    case 'op-fail':
      tone(320, 0, 0.28, 'sawtooth', 0.04, 90);
      break;
    case 'op-abort':
      tone(220, 0, 0.14, 'triangle', 0.035, 130);
      break;
    case 'buy':
      tone(440, 0, 0.06, 'square', 0.03, 660);
      tone(880, 0.055, 0.09, 'triangle', 0.035);
      break;
    case 'research':
      arp([523, 784, 1047, 1568], 0.045, 0.1, 'sine', 0.04);
      break;
    case 'denied':
      tone(140, 0, 0.09, 'square', 0.025, 110);
      tone(140, 0.11, 0.09, 'square', 0.02, 100);
      break;
    case 'attack-incoming':
      tone(880, 0, 0.1, 'square', 0.028);
      tone(660, 0.14, 0.1, 'square', 0.026);
      tone(880, 0.28, 0.1, 'square', 0.022);
      break;
    case 'attack-repelled':
      tone(440, 0, 0.14, 'triangle', 0.045, 900);
      tone(1320, 0.1, 0.1, 'sine', 0.03);
      break;
    case 'attack-breached':
      tone(420, 0, 0.4, 'sawtooth', 0.055, 70);
      tone(210, 0.05, 0.3, 'square', 0.03, 60);
      break;
    case 'honeypot':
      tone(880, 0, 0.09, 'triangle', 0.045, 440);
      tone(440, 0.1, 0.14, 'sawtooth', 0.035, 180);
      tone(660, 0.26, 0.12, 'triangle', 0.03, 990);
      break;
    case 'target-ready':
      tone(988, 0, 0.07, 'sine', 0.018, 1318);
      break;
  }
}
