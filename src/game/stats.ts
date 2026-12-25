import {
  AMBIENT_TEMP,
  BOARDS,
  COUNTER_TTL,
  EXPOSURE_LOCAL,
  EXPOSURE_OFFSHORE,
  LEND_ATTACK_BONUS,
  LEND_SPEED_BONUS,
  MAX_TEMP,
  OFFSHORE_RENT_SHARE,
  OFFSHORE_YIELD_MULT,
  OVERHEAT_TEMP,
  PARTS_BY_CATEGORY,
  PART_BY_ID,
  PROGRAMS,
  SOCKET_DEFS,
  SOCKETS,
  type BoardDef,
} from './content';
import type { BotnetMode, GameState, PartDef, Server, SocketId, SoftwareState } from './types';

/* ------------------------------------------------------------------ */
/*  PER-SERVER DERIVED STATS                                           */
/* ------------------------------------------------------------------ */

export interface ServerDerived {
  serverId: string;
  board: BoardDef | null;
  hasBoard: boolean;
  hasCpu: boolean;
  powerDraw: number;
  powerLimit: number;
  heatGen: number;
  cooling: number;
  netHeat: number;
  /** Equilibrium temperature this hardware settles at. */
  targetTemp: number;
  temp: number;
  /** 1 when cool, slides toward 0.35 at 100 °C. Heat only. */
  throttle: number;
  /** Throttle plus any CPU lent to a hidden botnet. */
  perf: number;
  overheating: boolean;
  /** CPU compute after performance throttling. */
  compute: number;
  defense: number;
  yieldGross: number;
  yieldNet: number;
  rent: number;
  yieldBonus: number;
  raidSpeed: number;
  ops: number;
  locked: SocketId[];
  cpuName: string | null;
  honeypot: PartDef | null;
  botnetMode: BotnetMode | null;
  exposure: number;
}

export function getServerDerived(server: Server, sw: SoftwareState): ServerDerived {
  const board = server.boardId ? BOARDS[server.boardId] : null;
  let powerDraw = 0;
  let heatRaw = 0;
  let cooling = 0;
  let rawCompute = 0;
  let defenseBase = 0;
  let yieldBonus = 0;
  let raidSpeed = 0;
  let ops = 0;
  let trapPenalty = 0;
  let honeypot: PartDef | null = null;
  let cpuName: string | null = null;

  for (const socket of SOCKETS) {
    const id = server.parts[socket];
    if (!id) continue;
    const p = PART_BY_ID[id];
    if (!p) continue;
    powerDraw += p.power;
    heatRaw += p.heat;
    cooling += p.cooling ?? 0;
    rawCompute += p.compute ?? 0;
    ops += p.ops ?? 0;
    yieldBonus += p.yieldBonus ?? 0;
    raidSpeed += p.raidSpeed ?? 0;
    defenseBase += p.defense ?? 0;
    if (p.category === 'honeypot') {
      honeypot = p;
      trapPenalty = p.yieldPenalty ?? 0;
    }
    if (p.category === 'cpu') cpuName = p.name;
  }

  const heatGen = heatRaw * (board?.heatMult ?? 1);
  const netHeat = heatGen - cooling;
  const targetTemp = clamp(AMBIENT_TEMP + netHeat * 2.4, 20, MAX_TEMP);
  const temp = clamp(server.temp, 0, MAX_TEMP);
  const throttle =
    temp <= OVERHEAT_TEMP
      ? 1
      : clamp(1 - 0.65 * ((temp - OVERHEAT_TEMP) / (MAX_TEMP - OVERHEAT_TEMP)), 0.35, 1);

  const lendMult = server.botnet?.mode === 'lend' ? 0.85 : 1;
  const skimMult = server.botnet?.mode === 'skim' ? 0.8 : 1;
  const perf = throttle * lendMult;
  const laundry = 1 + (PROGRAMS.laundry.tiers[sw.laundry]?.value ?? 0);
  const aegis = PROGRAMS.aegis.tiers[sw.aegis]?.value ?? 0;

  const yieldGross =
    rawCompute * perf * (1 + yieldBonus) * laundry * (board?.yieldMult ?? 1) * (1 - trapPenalty);

  const offshore = server.hosting === 'offshore';
  const netBeforeBotnet = offshore ? yieldGross * OFFSHORE_YIELD_MULT * (1 - OFFSHORE_RENT_SHARE) : yieldGross;
  const yieldNet = netBeforeBotnet * skimMult;
  const rent = offshore ? yieldGross * OFFSHORE_YIELD_MULT * OFFSHORE_RENT_SHARE : 0;

  const locked: SocketId[] = board
    ? SOCKETS.filter((s) => board.locked[s] !== undefined && !server.unlocked.includes(s))
    : SOCKETS.slice();

  return {
    serverId: server.id,
    board,
    hasBoard: board !== null,
    hasCpu: cpuName !== null,
    powerDraw,
    powerLimit: board?.powerLimit ?? 0,
    heatGen,
    cooling,
    netHeat,
    targetTemp,
    temp,
    throttle,
    perf,
    overheating: temp > OVERHEAT_TEMP,
    compute: rawCompute * perf,
    defense: (defenseBase + aegis) * perf,
    yieldGross,
    yieldNet,
    rent,
    yieldBonus,
    raidSpeed,
    ops,
    locked,
    cpuName,
    honeypot,
    botnetMode: server.botnet?.mode ?? null,
    exposure: offshore ? EXPOSURE_OFFSHORE : EXPOSURE_LOCAL,
  };
}

/* ------------------------------------------------------------------ */
/*  GLOBAL DERIVED STATS                                               */
/* ------------------------------------------------------------------ */

export interface DerivedStats {
  servers: ServerDerived[];
  /** Net credits per second across every server (after rent and hidden skims). */
  cps: number;
  grossCps: number;
  attack: number;
  /** Combined server defense (shown in overviews). */
  defense: number;
  /** Concurrent ops allowed: 1 + RAM ops across all servers. */
  slots: number;
  vpnHops: number;
  /** Best uplink speed bonus from bandwidth parts. */
  raidSpeed: number;
  temp: number;
  hottestServerId: string | null;
  partCount: number;
  builtServers: number;
  progressLevel: number;
  /** Attack power of an "average" incoming raid at this stage. */
  threatBase: number;
  exploitBonus: number;
  aegisBonus: number;
  laundryBonus: number;
  lendCount: number;
  skimCount: number;
  /** Passive skim income per second from SKIM botnets on rivals. */
  skimRate: number;
}

export function getStats(s: GameState): DerivedStats {
  const sw = s.software;
  const servers = s.servers.map((srv) => getServerDerived(srv, sw));

  const exploitBonus = PROGRAMS.exploit.tiers[sw.exploit]?.value ?? 0;
  const aegisBonus = PROGRAMS.aegis.tiers[sw.aegis]?.value ?? 0;
  const laundryBonus = PROGRAMS.laundry.tiers[sw.laundry]?.value ?? 0;

  let cps = 0;
  let grossCps = 0;
  let defense = 0;
  let cpuTotal = 0;
  let ramOps = 0;
  let raidSpeed = 0;
  let partCount = 0;
  let builtServers = 0;
  let temp = 25;
  let hottestServerId: string | null = null;

  for (const d of servers) {
    cps += d.yieldNet;
    grossCps += d.yieldGross;
    defense += d.defense;
    cpuTotal += d.compute;
    ramOps += d.ops;
    raidSpeed = Math.max(raidSpeed, d.raidSpeed);
    if (d.temp > temp || hottestServerId === null) {
      temp = d.temp;
      hottestServerId = d.serverId;
    }
    const srv = s.servers.find((x) => x.id === d.serverId);
    if (srv) {
      partCount += Object.keys(srv.parts).length;
      if (srv.boardId) builtServers += 1;
    }
  }

  let lendCount = 0;
  let skimCount = 0;
  let skimRate = 0;
  for (const r of s.rivals) {
    const b = r.botnet;
    if (!b || b.expiresAt <= s.clock) continue;
    if (b.mode === 'lend') lendCount += 1;
    else {
      skimCount += 1;
      skimRate += skimRateFor(r.vault);
    }
  }

  const attack = Math.max(
    1,
    Math.round((12 + exploitBonus) * (1 + 0.08 * cpuTotal) * (1 + LEND_ATTACK_BONUS * lendCount)),
  );
  const progressLevel = Math.floor((partCount + 2 * builtServers) / 3);
  const threatBase = 10 + 6 * progressLevel;

  return {
    servers,
    cps,
    grossCps,
    attack,
    defense,
    slots: 1 + ramOps,
    vpnHops: s.vpnHops,
    raidSpeed,
    temp,
    hottestServerId,
    partCount,
    builtServers,
    progressLevel,
    threatBase,
    exploitBonus,
    aegisBonus,
    laundryBonus,
    lendCount,
    skimCount,
    skimRate,
  };
}

/** Credits per second skimmed from one rival by a SKIM botnet. */
export function skimRateFor(vault: number): number {
  return Math.max(0.5, vault * 0.012);
}

/** Duration of an outgoing op, slowed by VPN hops and sped up by uplink + LEND botnets. */
export function attackDuration(base: number, vpnHops: number, stats: DerivedStats, extraSpeed = 0): number {
  const slow = 1 + 0.12 * vpnHops;
  const fast = 1 + stats.raidSpeed + LEND_SPEED_BONUS * stats.lendCount + extraSpeed;
  return clamp((base * slow) / fast, 4, 40);
}

/** Seconds a counter-hack offer stays open after a honeypot trace. */
export function counterWindow(traceTime: number, vpnHops: number): number {
  return COUNTER_TTL + traceTime + 6 * vpnHops;
}

/* ------------------------------------------------------------------ */
/*  ODDS                                                               */
/* ------------------------------------------------------------------ */

/** Odds that an intrusion with `attack` beats a target with `defense`. */
export function successChance(attack: number, defense: number): number {
  const c = 0.5 + 0.9 * ((attack - defense) / (attack + defense));
  return Math.min(0.95, Math.max(0.05, c));
}

/** Base seconds an intrusion takes before VPN / uplink modifiers. */
export function hackDuration(attack: number, defense: number): number {
  return Math.min(16, Math.max(6, 5 + 4 * (defense / Math.max(1, attack))));
}

/** Odds that `defense` repels an incoming raid of `power`. */
export function repelChance(defense: number, power: number): number {
  const c = 0.5 + 0.9 * ((defense - power) / (defense + power));
  return Math.min(0.97, Math.max(0.1, c));
}

/** Credit value of a rival: soft targets pay okay, hardened targets pay a lot. */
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
  const r = defense / Math.max(1, attack);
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

/** Credits per second with one decimal below 100. */
export function fmtRate(n: number): string {
  if (n >= 100) return fmtCompact(n, 1);
  return n.toFixed(n >= 10 ? 1 : 2).replace(/\.?0+$/, '') || '0';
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

const SOCKET_CATEGORY: Record<SocketId, PartDef['category']> = Object.fromEntries(
  SOCKETS.map((s) => [s, SOCKET_DEFS[s].category]),
) as Record<SocketId, PartDef['category']>;

/** Compatible parts for a socket, in tier order. */
export function partsForSocket(socket: SocketId): PartDef[] {
  return PARTS_BY_CATEGORY[SOCKET_CATEGORY[socket]];
}
