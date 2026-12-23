import {
  ARCHETYPES,
  HARDWARE,
  HARDWARE_ORDER,
  HUES,
  MAX_HW_LEVEL,
  MAX_SW_LEVEL,
  REGIONS,
  RUNNERS,
  SIGILS,
  SOFTWARE,
  SOFTWARE_ORDER,
} from './content';
import {
  fmtCompact,
  fmtCredits,
  fmtSpan,
  getStats,
  hackDuration,
  repelChance,
  rollTargetStats,
  successChance,
  type DerivedStats,
} from './stats';
import type {
  GameEvent,
  GameState,
  HardwareId,
  Incoming,
  LogChannel,
  LogKind,
  OfflineReport,
  Operation,
  SoftwareId,
  Target,
} from './types';

export const STATE_VERSION = 1;
export const TARGET_COUNT = 9;
export const MAX_HEAT = 100;
export const OFFLINE_EFFICIENCY = 0.65;
export const MAX_LOG = 90;

const TRACE_LOSS = 0.1;
const TRACE_RESET_HEAT = 35;
const HEAT_ON_SUCCESS = 7;
const HEAT_ON_FAIL = 11;
const HEAT_ON_ABORT = 2.5;
const PROBE_SECONDS = 6;

export const rand = (min: number, max: number): number => min + Math.random() * (max - min);
export const randInt = (min: number, max: number): number => Math.floor(rand(min, max + 1));

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/* ------------------------------------------------------------------ */
/*  CLONE                                                              */
/* ------------------------------------------------------------------ */

export function cloneState(s: GameState): GameState {
  return {
    ...s,
    hardware: { ...s.hardware },
    software: { ...s.software },
    targets: s.targets.map((t) => ({ ...t })),
    ops: s.ops.map((o) => ({ ...o })),
    incoming: s.incoming.map((i) => ({ ...i })),
    log: s.log.slice(),
    stats: { ...s.stats },
  };
}

/* ------------------------------------------------------------------ */
/*  LOG                                                                */
/* ------------------------------------------------------------------ */

export function pushLog(
  s: GameState,
  kind: LogKind,
  text: string,
  channel: LogChannel = 'system',
  now = Date.now(),
): void {
  s.log.push({ id: s.seq++, ts: now, kind, channel, text });
  if (s.log.length > MAX_LOG) s.log.splice(0, s.log.length - MAX_LOG);
}

/* ------------------------------------------------------------------ */
/*  TARGET GENERATION                                                  */
/* ------------------------------------------------------------------ */

function randomIp(): string {
  return `10.${randInt(8, 250)}.${randInt(2, 250)}.${randInt(2, 250)}`;
}

function freshIdentity(s: GameState): Pick<Target, 'handle' | 'archetype' | 'note' | 'sigil' | 'hue' | 'ip' | 'region'> {
  const used = new Set(s.targets.map((t) => t.handle));
  let handle = pick(RUNNERS);
  for (let i = 0; i < 20 && used.has(handle); i++) handle = pick(RUNNERS);
  if (used.has(handle)) handle = `${handle}_${randInt(10, 99)}`;
  const arch = pick(ARCHETYPES);
  return {
    handle,
    archetype: arch.name,
    note: arch.note,
    sigil: pick(SIGILS),
    hue: pick(HUES),
    ip: randomIp(),
    region: pick(REGIONS),
  };
}

function makeTarget(s: GameState, attack: number): Target {
  const idn = freshIdentity(s);
  const stat = rollTargetStats(attack);
  return {
    id: `t${s.seq++}`,
    ...idn,
    defense: stat.defense,
    vault: stat.vault,
    data: stat.data,
    cooldownStart: 0,
    cooldownUntil: 0,
    rebuilds: 0,
  };
}

/* ------------------------------------------------------------------ */
/*  INITIAL STATE                                                      */
/* ------------------------------------------------------------------ */

export function createInitialState(now = Date.now()): GameState {
  const s: GameState = {
    version: STATE_VERSION,
    seq: 1,
    clock: 0,
    credits: 25,
    data: 0,
    heat: 0,
    hardware: { cpu: 0, ram: 0, firewall: 0, cooler: 0 },
    software: { exploit: 0, aegis: 0, laundry: 0 },
    targets: [],
    ops: [],
    incoming: [],
    log: [],
    stats: {
      hacksWon: 0,
      hacksFailed: 0,
      intrusionsRepelled: 0,
      breaches: 0,
      traces: 0,
      creditsStolen: 0,
      hardwareBuys: 0,
      softwareBuys: 0,
      totalEarned: 0,
    },
    nextAttackAt: 0,
    nextRotateAt: 0,
    nextAmbientAt: 0,
    savedAt: now,
  };
  const stats = getStats(s.hardware, s.software);
  for (let i = 0; i < TARGET_COUNT; i++) s.targets.push(makeTarget(s, stats.attack));
  s.nextAttackAt = rand(24, 34);
  s.nextRotateAt = rand(45, 60);
  s.nextAmbientAt = rand(4, 8);
  pushLog(s, 'sys', 'ZEROTRACE shell online — welcome to the grid, runner.', 'system', now);
  pushLog(s, 'info', `${TARGET_COUNT} runners detected on the local subnet. Pick a target and breach it.`, 'system', now);
  pushLog(s, 'warn', 'Your ICE is stock-grade. Earn credits and upgrade your rig before someone probes you.', 'system', now);
  return s;
}

/* ------------------------------------------------------------------ */
/*  SIMULATION                                                         */
/* ------------------------------------------------------------------ */

function decayHeat(s: GameState, amount: number): void {
  s.heat = Math.max(0, s.heat - amount);
}

function addHeat(s: GameState, amount: number, events: GameEvent[], now: number): void {
  s.heat = Math.min(MAX_HEAT, s.heat + amount);
  if (s.heat >= MAX_HEAT - 1e-6) {
    const loss = s.credits * TRACE_LOSS;
    s.credits = Math.max(0, s.credits - loss);
    s.heat = TRACE_RESET_HEAT;
    s.stats.traces++;
    pushLog(
      s,
      'bad',
      `TRACE COMPLETE // your signature got burned. ${fmtCredits(loss)} seized, heat reset to ${TRACE_RESET_HEAT}%.`,
      'intrusion',
      now,
    );
    events.push({ type: 'trace' });
  }
}

function resolveOperation(
  s: GameState,
  op: Operation,
  stats: DerivedStats,
  events: GameEvent[],
  now: number,
): void {
  const target = s.targets.find((t) => t.id === op.targetId);
  if (Math.random() < op.chance) {
    s.credits += op.lootCredits;
    s.stats.totalEarned += op.lootCredits;
    s.data += op.lootData;
    s.stats.hacksWon++;
    if (target) {
      target.cooldownStart = s.clock;
      target.cooldownUntil = s.clock + rand(24, 44);
    }
    pushLog(
      s,
      'good',
      `VAULT DRAINED // ${op.targetHandle} → +${fmtCredits(op.lootCredits)} · +${op.lootData} data`,
      'hack',
      now,
    );
    addHeat(s, HEAT_ON_SUCCESS * stats.heatMult, events, now);
    events.push({ type: 'op-success' });
  } else {
    s.stats.hacksFailed++;
    if (target) {
      target.cooldownStart = s.clock;
      target.cooldownUntil = s.clock + rand(12, 20);
    }
    pushLog(
      s,
      'bad',
      `INTRUSION BURNED // ${op.targetHandle}'s ICE held. You were kicked out.`,
      'hack',
      now,
    );
    addHeat(s, HEAT_ON_FAIL * stats.heatMult, events, now);
    events.push({ type: 'op-fail' });
  }
}

function attackInterval(heat: number): number {
  return rand(20, 36) * (1.2 - 0.6 * Math.min(1, Math.max(0, heat / 100)));
}

function spawnIncoming(s: GameState, stats: DerivedStats, events: GameEvent[], now: number): boolean {
  if (s.incoming.length >= 2) return false;
  const used = new Set(s.targets.map((t) => t.handle));
  let attacker = pick(RUNNERS);
  for (let i = 0; i < 12 && used.has(attacker); i++) attacker = pick(RUNNERS);
  const power = Math.max(1, Math.round(stats.threatBase * rand(0.55, 1.45)));
  const inc: Incoming = {
    id: `i${s.seq++}`,
    attacker,
    sigil: pick(SIGILS),
    hue: pick(HUES),
    power,
    startedAt: s.clock,
    resolveAt: s.clock + PROBE_SECONDS,
  };
  s.incoming.push(inc);
  const odds = repelChance(stats.defense, power);
  pushLog(
    s,
    'warn',
    `PROBE DETECTED // ${attacker} is testing your ICE (${power} ATK vs your ${stats.defense} DEF · ${Math.round(odds * 100)}% repel)`,
    'intrusion',
    now,
  );
  events.push({ type: 'attack-incoming' });
  return true;
}

function resolveIncoming(s: GameState, inc: Incoming, stats: DerivedStats, events: GameEvent[], now: number): void {
  const odds = repelChance(stats.defense, inc.power);
  if (Math.random() < odds) {
    s.stats.intrusionsRepelled++;
    s.data += 2;
    pushLog(
      s,
      'good',
      `TRACE REPELLED // ${inc.attacker}'s probe bounced off your Blackwall. Counter-trace yielded +2 data.`,
      'intrusion',
      now,
    );
    events.push({ type: 'attack-repelled' });
  } else {
    const loss = s.credits * rand(0.08, 0.14);
    s.credits = Math.max(0, s.credits - loss);
    s.stats.breaches++;
    s.stats.creditsStolen += loss;
    pushLog(
      s,
      'bad',
      loss >= 1
        ? `BREACHED // ${inc.attacker} slipped past your ICE and exfiltrated ${fmtCredits(loss)}.`
        : `BREACHED // ${inc.attacker} ransacked your rig, but the vault was empty.`,
      'intrusion',
      now,
    );
    events.push({ type: 'attack-breached' });
  }
}

function refreshTargets(s: GameState, stats: DerivedStats, events: GameEvent[]): void {
  let rebuilt = 0;
  for (let i = 0; i < s.targets.length; i++) {
    const t = s.targets[i];
    if (t.cooldownUntil > 0 && t.cooldownUntil <= s.clock + 1e-6) {
      if (s.ops.some((o) => o.targetId === t.id)) {
        t.cooldownUntil = s.clock + 1;
        continue;
      }
      if (t.rebuilds >= 3) {
        s.targets[i] = makeTarget(s, stats.attack);
        events.push({ type: 'target-ready' });
      } else {
        const roll = rollTargetStats(stats.attack);
        t.defense = roll.defense;
        t.vault = roll.vault;
        t.data = roll.data;
        t.cooldownStart = 0;
        t.cooldownUntil = 0;
        t.rebuilds += 1;
        rebuilt++;
      }
    }
  }
  if (rebuilt > 0) events.push({ type: 'target-ready' });
}

function rotateTarget(s: GameState, stats: DerivedStats, now: number): void {
  const candidates = s.targets
    .map((t, i) => ({ t, i }))
    .filter(({ t }) => !(t.cooldownUntil > 0) && !s.ops.some((o) => o.targetId === t.id));
  if (candidates.length === 0) return;
  const stale = candidates.filter(({ t }) => t.defense < stats.attack * 0.7);
  const victim = pick(stale.length > 0 ? stale : candidates);
  const oldHandle = victim.t.handle;
  const fresh = makeTarget(s, stats.attack);
  s.targets[victim.i] = fresh;
  pushLog(s, 'ambient', `>> ${oldHandle} went dark. ${fresh.handle} just jacked into the grid.`, 'ambient', now);
}

function ambientLog(s: GameState, now: number): void {
  const a = pick(RUNNERS);
  let b = pick(RUNNERS);
  for (let i = 0; i < 5 && b === a; i++) b = pick(RUNNERS);
  const c = pick(RUNNERS);
  const templates: (() => string)[] = [
    () => `${a} exfiltrated ₵${fmtCompact(rand(120, 4800))} from ${b}`,
    () => `${a} bounced a trace off ${b}'s Blackwall`,
    () => `${a} is port-scanning ${c}'s subnet`,
    () => `#nullmarket chatter: ${c} is offloading stolen data`,
    () => `${a} got burned by a honeypot. Rookie mistake.`,
    () => `${b} just posted a bounty on ${a}`,
    () => `${a} and ${b} are racing for the same vault`,
    () => `tip from ${c}: “heat is what gets you traced — cool your rig.”`,
    () => `${a}'s rig went dark mid-job. Someone got there first.`,
    () => `${c} swears the new Lattice silicon pays for itself`,
    () => `ghost signal from ${a}: “anyone else seeing probes ramp up?”`,
  ];
  pushLog(s, 'ambient', pick(templates)(), 'ambient', now);
}

export interface AdvanceOptions {
  offline?: boolean;
  events?: GameEvent[];
  now?: number;
}

/**
 * Advance the whole simulation by `seconds`, processing events in chronological
 * order. Safe to call with large durations (offline catch-up).
 */
export function advance(s: GameState, seconds: number, opts: AdvanceOptions = {}): void {
  if (!(seconds > 0)) return;
  const { offline = false, events = [], now = Date.now() } = opts;
  const stats = getStats(s.hardware, s.software);
  const targetClock = s.clock + seconds;
  const rate = offline ? OFFLINE_EFFICIENCY : 1;
  let guard = 0;

  while (s.clock < targetClock - 1e-6 && guard++ < 800) {
    let next = targetClock;
    for (const op of s.ops) if (op.endsAt < next) next = op.endsAt;
    for (const inc of s.incoming) if (inc.resolveAt < next) next = inc.resolveAt;
    if (!offline && s.nextAttackAt < next) next = s.nextAttackAt;

    const step = Math.max(0, next - s.clock);
    if (step > 0) {
      s.clock = next;
      const income = stats.cps * step * rate;
      s.credits += income;
      s.stats.totalEarned += income;
      decayHeat(s, stats.heatDecay * step);
    }

    let handled = false;

    const dueOps = s.ops.filter((op) => op.endsAt <= s.clock + 1e-6);
    if (dueOps.length > 0) {
      s.ops = s.ops.filter((op) => op.endsAt > s.clock + 1e-6);
      for (const op of dueOps) {
        resolveOperation(s, op, stats, events, now);
        handled = true;
      }
    }

    const dueInc = s.incoming.filter((i) => i.resolveAt <= s.clock + 1e-6);
    if (dueInc.length > 0) {
      s.incoming = s.incoming.filter((i) => i.resolveAt > s.clock + 1e-6);
      for (const inc of dueInc) {
        resolveIncoming(s, inc, stats, events, now);
        handled = true;
      }
    }

    if (!offline && s.nextAttackAt <= s.clock + 1e-6) {
      const spawned = spawnIncoming(s, stats, events, now);
      s.nextAttackAt = s.clock + (spawned ? attackInterval(s.heat) : 6);
      handled = true;
    }

    if (!handled) break;
  }

  if (s.clock < targetClock) s.clock = targetClock;

  refreshTargets(s, stats, events);

  if (!offline) {
    if (s.nextRotateAt <= s.clock) {
      rotateTarget(s, stats, now);
      s.nextRotateAt = s.clock + rand(45, 65);
    }
    if (s.nextAmbientAt <= s.clock) {
      // Skip ambient spam if a huge chunk of online time was simulated at once.
      if (seconds < 20) ambientLog(s, now);
      s.nextAmbientAt = s.clock + rand(6, 13);
    }
  } else {
    s.nextAttackAt = Math.max(s.nextAttackAt, s.clock + rand(14, 24));
    s.nextRotateAt = Math.max(s.nextRotateAt, s.clock + rand(20, 35));
    s.nextAmbientAt = Math.max(s.nextAmbientAt, s.clock + rand(4, 9));
  }

  s.credits = Math.max(0, s.credits);
  s.data = Math.max(0, s.data);
  s.heat = Math.min(MAX_HEAT, Math.max(0, s.heat));
  if (s.log.length > MAX_LOG) s.log.splice(0, s.log.length - MAX_LOG);
}

/* ------------------------------------------------------------------ */
/*  PLAYER ACTIONS (mutate a draft)                                    */
/* ------------------------------------------------------------------ */

export function startIntrusion(s: GameState, targetId: string, now = Date.now()): { ok: boolean; reason?: string } {
  const stats = getStats(s.hardware, s.software);
  const t = s.targets.find((x) => x.id === targetId);
  if (!t) return { ok: false, reason: 'That runner vanished from the grid' };
  if (t.cooldownUntil > s.clock) return { ok: false, reason: `${t.handle} is rebuilding ICE` };
  if (s.ops.some((o) => o.targetId === targetId)) return { ok: false, reason: `Already intruding on ${t.handle}` };
  if (s.ops.length >= stats.slots) return { ok: false, reason: 'No free RAM slots — wait or add a Memory Spire' };

  const chance = successChance(stats.attack, t.defense);
  const duration = hackDuration(stats.attack, t.defense);
  const op: Operation = {
    id: `op${s.seq++}`,
    targetId: t.id,
    targetHandle: t.handle,
    sigil: t.sigil,
    hue: t.hue,
    startedAt: s.clock,
    endsAt: s.clock + duration,
    duration,
    chance,
    lootCredits: t.vault,
    lootData: t.data,
  };
  s.ops.push(op);
  pushLog(
    s,
    'hack',
    `INTRUSION LAUNCHED // ${t.handle} [${t.ip}] · ${Math.round(chance * 100)}% odds · ${Math.round(duration)}s`,
    'hack',
    now,
  );
  return { ok: true };
}

export function abortIntrusion(s: GameState, opId: string, now = Date.now()): boolean {
  const op = s.ops.find((o) => o.id === opId);
  if (!op) return false;
  const stats = getStats(s.hardware, s.software);
  s.ops = s.ops.filter((o) => o.id !== opId);
  s.heat = Math.min(MAX_HEAT - 1, s.heat + HEAT_ON_ABORT * stats.heatMult);
  pushLog(s, 'warn', `INTRUSION ABORTED // ${op.targetHandle} — connection scrubbed. Trace risk up.`, 'hack', now);
  return true;
}

export function buyHardware(s: GameState, id: HardwareId, now = Date.now()): { ok: boolean; reason?: string } {
  const def = HARDWARE[id];
  const level = s.hardware[id];
  if (level >= MAX_HW_LEVEL[id]) return { ok: false, reason: 'Already maxed out' };
  const next = def.tiers[level + 1];
  if (s.credits < next.cost) return { ok: false, reason: `Need ${fmtCredits(next.cost - s.credits)} more` };
  s.credits -= next.cost;
  s.hardware[id] = level + 1;
  s.stats.hardwareBuys++;
  pushLog(s, 'sys', `HARDWARE // ${def.name} upgraded to ${next.name} (${fmtCredits(next.cost)}).`, 'system', now);
  return { ok: true };
}

export function buySoftware(s: GameState, id: SoftwareId, now = Date.now()): { ok: boolean; reason?: string } {
  const def = SOFTWARE[id];
  const level = s.software[id];
  if (level >= MAX_SW_LEVEL[id]) return { ok: false, reason: 'Already maxed out' };
  const next = def.tiers[level + 1];
  if (s.data < next.cost) return { ok: false, reason: `Need ${next.cost - Math.floor(s.data)} more data` };
  s.data -= next.cost;
  s.software[id] = level + 1;
  s.stats.softwareBuys++;
  pushLog(s, 'sys', `SOFTWARE // ${next.name} installed (${next.cost} data). ${next.blurb}`, 'system', now);
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/*  OFFLINE / CATCH-UP                                                 */
/* ------------------------------------------------------------------ */

export function catchUp(
  state: GameState,
  seconds: number,
  now = Date.now(),
): { state: GameState; report: OfflineReport } {
  const s = cloneState(state);
  const before = {
    credits: s.credits,
    data: s.data,
    won: s.stats.hacksWon,
    failed: s.stats.hacksFailed,
  };
  advance(s, seconds, { offline: true, now });
  const report: OfflineReport = {
    seconds,
    credits: Math.max(0, s.credits - before.credits),
    data: Math.max(0, s.data - before.data),
    opsWon: s.stats.hacksWon - before.won,
    opsFailed: s.stats.hacksFailed - before.failed,
  };
  if (seconds >= 25) {
    pushLog(
      s,
      'sys',
      `UPLINK RESTORED // you were dark for ${fmtSpan(seconds)}. Idle yield +${fmtCredits(report.credits)}, data +${report.data}.`,
      'system',
      now,
    );
  }
  s.savedAt = now;
  return { state: s, report };
}

/* ------------------------------------------------------------------ */
/*  SAVE VALIDATION                                                    */
/* ------------------------------------------------------------------ */

export function isValidSave(x: unknown): x is GameState {
  if (!x || typeof x !== 'object') return false;
  const s = x as Partial<GameState>;
  if (s.version !== STATE_VERSION) return false;
  if (typeof s.clock !== 'number' || typeof s.credits !== 'number' || typeof s.data !== 'number') return false;
  if (!s.hardware || !s.software || !Array.isArray(s.targets) || !Array.isArray(s.ops)) return false;
  for (const id of HARDWARE_ORDER) {
    const lvl = s.hardware[id];
    if (typeof lvl !== 'number' || lvl < 0 || lvl > MAX_HW_LEVEL[id]) return false;
  }
  for (const id of SOFTWARE_ORDER) {
    const lvl = s.software[id];
    if (typeof lvl !== 'number' || lvl < 0 || lvl > MAX_SW_LEVEL[id]) return false;
  }
  if (!Array.isArray(s.incoming) || !Array.isArray(s.log) || !s.stats) return false;
  return true;
}
