import { HARDWARE, MAX_HW_LEVEL, MAX_SW_LEVEL, SOFTWARE } from './content';
import type { HardwareId, HardwareState, SoftwareId, SoftwareState } from './types';

export interface DerivedStats {
  compute: number;
  /** credits per second from passive compute */
  cps: number;
  slots: number;
  attack: number;
  defense: number;
  economyMult: number;
  heatMult: number;
  heatDecay: number;
  /** attack base of an "average" incoming probe at this stage */
  threatBase: number;
  hwLevels: number;
  swLevels: number;
}

export function getStats(hw: HardwareState, sw: SoftwareState): DerivedStats {
  const compute = HARDWARE.cpu.tiers[hw.cpu].value;
  const economyMult = 1 + SOFTWARE.laundry.tiers[sw.laundry].value;
  const cps = compute * economyMult;
  const slots = HARDWARE.ram.tiers[hw.ram].value;
  const attack = Math.round((12 + SOFTWARE.exploit.tiers[sw.exploit].value) * (1 + 0.12 * hw.cpu));
  const defense = HARDWARE.firewall.tiers[hw.firewall].value + SOFTWARE.aegis.tiers[sw.aegis].value;
  const cooler = HARDWARE.cooler.tiers[hw.cooler];
  const hwLevels = hw.cpu + hw.ram + hw.firewall + hw.cooler;
  const swLevels = sw.exploit + sw.aegis + sw.laundry;
  const threatBase = 10 + 5 * Math.floor((hwLevels + swLevels) / 2);
  return {
    compute,
    cps,
    slots,
    attack,
    defense,
    economyMult,
    heatMult: cooler.value,
    heatDecay: cooler.decay ?? 0.9,
    threatBase,
    hwLevels,
    swLevels,
  };
}

/* ------------------------------------------------------------------ */
/*  RIG TELEMETRY — headline vitals shown on the overview deck         */
/* ------------------------------------------------------------------ */

export interface Telemetry {
  /** Credits minted per second by idle compute. */
  compute: number;
  /** CPU core clock, in GHz. */
  clockGHz: number;
  /** Combined ICE rating (blackwall + aegis). */
  defenseLevel: number;
  /** Heat output per intrusion, in watts. */
  thermalPower: number;
  /** Rig power draw at the current clock, in watts. */
  powerDraw: number;
}

export function getTelemetry(hw: HardwareState, sw: SoftwareState): Telemetry {
  const stats = getStats(hw, sw);
  const powerDraw = Math.round(18 + stats.compute * 4.2 + stats.slots * 3 + hw.firewall * 6 + hw.cooler * 5);
  return {
    compute: stats.cps,
    clockGHz: stats.compute,
    defenseLevel: stats.defense,
    thermalPower: 24 * stats.heatMult,
    powerDraw,
  };
}

const PEAK_HW: HardwareState = {
  cpu: MAX_HW_LEVEL.cpu,
  ram: MAX_HW_LEVEL.ram,
  firewall: MAX_HW_LEVEL.firewall,
  cooler: MAX_HW_LEVEL.cooler,
};
const PEAK_SW: SoftwareState = {
  exploit: MAX_SW_LEVEL.exploit,
  aegis: MAX_SW_LEVEL.aegis,
  laundry: MAX_SW_LEVEL.laundry,
};
const PEAK_TM = getTelemetry(PEAK_HW, PEAK_SW);

/** Peak values of every gauge at full hardware + software — used to scale meters. */
export const TELEMETRY_PEAK = {
  compute: PEAK_TM.compute,
  clockGHz: PEAK_TM.clockGHz,
  defenseLevel: PEAK_TM.defenseLevel,
  powerDraw: PEAK_TM.powerDraw,
};

/** Log-normalised 0..1 fill so wide-range gauges stay readable at low tiers. */
export function logGauge(value: number, max: number): number {
  if (value <= 0 || max <= 0) return 0;
  return clamp(Math.log10(value + 1) / Math.log10(max + 1), 0, 1);
}

/** Odds that an intrusion with `attack` beats a target with `defense`. */
export function successChance(attack: number, defense: number): number {
  const c = 0.5 + 0.9 * ((attack - defense) / (attack + defense));
  return Math.min(0.95, Math.max(0.05, c));
}

/** Seconds an intrusion takes. */
export function hackDuration(attack: number, defense: number): number {
  return Math.min(16, Math.max(6, 5 + 4 * (defense / attack)));
}

/** Odds that `defense` repels an incoming probe of `power`. */
export function repelChance(defense: number, power: number): number {
  const c = 0.5 + 0.9 * ((defense - power) / (defense + power));
  return Math.min(0.97, Math.max(0.1, c));
}

/** Credit value of a target: soft targets pay okay, hardened targets pay a lot. */
export function rollTargetStats(attack: number): { defense: number; vault: number; data: number } {
  const ratio = 0.55 + Math.random() * 1.15;
  const defense = Math.max(3, Math.round(attack * ratio));
  const real = defense / attack;
  const vault = Math.round(
    (30 + defense * 2.6) * (0.7 + 0.55 * Math.pow(real, 2.2)) * (0.9 + Math.random() * 0.2),
  );
  const data = Math.max(1, Math.round(2 + 3 * real + Math.random() * 1.5));
  return { defense, vault, data };
}

export type TargetTier = 'soft' | 'standard' | 'hardened' | 'fortified';

export function targetTier(defense: number, attack: number): { key: TargetTier; label: string } {
  const r = defense / attack;
  if (r < 0.72) return { key: 'soft', label: 'SOFT TARGET' };
  if (r < 1.0) return { key: 'standard', label: 'STANDARD' };
  if (r < 1.35) return { key: 'hardened', label: 'HARDENED' };
  return { key: 'fortified', label: 'FORTIFIED' };
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/* ------------------------------------------------------------------ */
/*  FORMATTERS                                                         */
/* ------------------------------------------------------------------ */

/** Compact number: 950 → "950", 1234 → "1.23K", 5400000 → "5.40M". */
export function fmtCompact(n: number, digits = 2): string {
  const abs = Math.abs(n);
  if (abs < 1000) return String(Math.floor(n));
  const units = [
    { v: 1e12, s: 'T' },
    { v: 1e9, s: 'B' },
    { v: 1e6, s: 'M' },
    { v: 1e3, s: 'K' },
  ];
  for (const u of units) {
    if (abs >= u.v) {
      const val = n / u.v;
      const d = val >= 100 ? 1 : digits;
      return `${val.toFixed(d).replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1')}${u.s}`;
    }
  }
  return String(Math.floor(n));
}

/** Credits with the currency mark. */
export function fmtCredits(n: number): string {
  return `₵${fmtCompact(Math.max(0, n))}`;
}

/** Plain integer (for data, defense, etc.). */
export function fmtInt(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

export function fmtPct(x: number, digits = 0): string {
  return `${(x * 100).toFixed(digits)}%`;
}

/** 75 → "1:15", 3725 → "1:02:05" */
export function fmtClock(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

/** 5400 → "1h 30m", 125 → "2m 5s" */
export function fmtSpan(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

/** Wall-clock time for log lines: "14:03:27" */
export function fmtTime(ts: number): string {
  const d = new Date(ts);
  return [d.getHours(), d.getMinutes(), d.getSeconds()].map((x) => String(x).padStart(2, '0')).join(':');
}

export function maxHardwareLevel(id: HardwareId): number {
  return MAX_HW_LEVEL[id];
}

export function maxSoftwareLevel(id: SoftwareId): number {
  return MAX_SW_LEVEL[id];
}
