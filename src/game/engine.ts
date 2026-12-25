import {
  ARCHETYPES,
  BOARDS,
  BOARD_ORDER,
  BOTNET_CLUES,
  BOTNET_LABEL,
  BOTNET_TTL,
  BREACH_BOTNET_CHANCE,
  COUNTER_STEAL_MAX,
  COUNTER_STEAL_MIN,
  HONEYPOT_TRAP_LOOT_SHARE,
  MAX_PLOT,
  MAX_PROGRAM_LEVEL,
  MAX_TEMP,
  MAX_VPN,
  OFFSHORE_RENT_SHARE,
  PART_BY_ID,
  PLOT_COSTS,
  PROBE_INTEL_TTL,
  PROGRAMS,
  PROGRAM_ORDER,
  RAID_COOLDOWN_MAX,
  RAID_COOLDOWN_MIN,
  RAID_STEAL_MAX,
  RAID_STEAL_MIN,
  REGIONS,
  RIVAL_HONEYPOT_CHANCE,
  RUNNERS,
  SCAN_COOLDOWN,
  SHIELD_SECONDS,
  SIGILS,
  SOCKET_DEFS,
  SOCKETS,
  VPN_COSTS,
  initialSoftware,
} from './content';
import {
  attackDuration,
  clamp,
  counterWindow,
  fmtClock,
  fmtCredits,
  fmtRate,
  fmtSpan,
  getServerDerived,
  getStats,
  hackDuration,
  repelChance,
  rollTargetStats,
  skimRateFor,
  successChance,
  type DerivedStats,
} from './stats';
import type {
  BoardId,
  BotnetMode,
  CounterOffer,
  GameEvent,
  GameState,
  Hosting,
  Incoming,
  LogChannel,
  LogKind,
  OfflineReport,
  Operation,
  ProgramId,
  Rival,
  Server,
  SocketId,
} from './types';

export const STATE_VERSION = 2;
export const RIVAL_COUNT = 9;
export const OFFLINE_EFFICIENCY = 0.65;
export const MAX_LOG = 90;

/** How fast server temperature approaches its equilibrium, per second. */
const TEMP_RATE = 0.25;
const MAX_INCOMING = 3;
const STARTING_CREDITS = 40;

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
    software: { ...s.software },
    servers: s.servers.map((srv) => ({
      ...srv,
      unlocked: srv.unlocked.slice(),
      parts: { ...srv.parts },
      botnet: srv.botnet ? { ...srv.botnet } : null,
    })),
    rivals: s.rivals.map((r) => ({ ...r, botnet: r.botnet ? { ...r.botnet } : null })),
    ops: s.ops.map((o) => ({ ...o })),
    incoming: s.incoming.map((i) => ({ ...i })),
    counterOffers: s.counterOffers.map((c) => ({ ...c })),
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
/*  FACTORIES                                                          */
/* ------------------------------------------------------------------ */

export function totalFunds(s: GameState): number {
  return s.credits + s.banked;
}

/** Spend from liquid credits first, then from the banked vault. */
export function spend(s: GameState, cost: number): void {
  if (!(cost > 0)) return;
  const fromLiquid = Math.min(s.credits, cost);
  s.credits = Math.max(0, s.credits - fromLiquid);
  s.banked = Math.max(0, s.banked - (cost - fromLiquid));
}

export function makeServer(id: string, name: string): Server {
  return {
    id,
    name,
    boardId: null,
    unlocked: [],
    parts: {},
    hosting: 'local',
    temp: 25,
    botnet: null,
    lastScanAt: -999,
  };
}

function randomIp(): string {
  return `10.${randInt(8, 250)}.${randInt(2, 250)}.${randInt(2, 250)}`;
}

function freshIdentity(s: GameState): Pick<Rival, 'handle' | 'archetype' | 'note' | 'sigil' | 'hue' | 'ip' | 'region'> {
  const used = new Set(s.rivals.map((r) => r.handle));
  let handle = pick(RUNNERS);
  for (let i = 0; i < 20 && used.has(handle); i++) handle = pick(RUNNERS);
  if (used.has(handle)) handle = `${handle}_${randInt(10, 99)}`;
  const arch = pick(ARCHETYPES);
  return {
    handle,
    archetype: arch.name,
    note: arch.note,
    sigil: pick(SIGILS),
    hue: 0,
    ip: randomIp(),
    region: pick(REGIONS),
  };
}

function makeRival(s: GameState, attack: number): Rival {
  const idn = freshIdentity(s);
  const stat = rollTargetStats(attack);
  return {
    id: `t${s.seq++}`,
    ...idn,
    defense: stat.defense,
    vault: stat.vault,
    data: stat.data,
    honeypot: Math.random() < RIVAL_HONEYPOT_CHANCE,
    probedUntil: 0,
    cooldownStart: 0,
    cooldownUntil: 0,
    rebuilds: 0,
    botnet: null,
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
    credits: STARTING_CREDITS,
    banked: 0,
    data: 0,
    vpnHops: 0,
    software: initialSoftware(),
    plotLimit: 1,
    servers: [makeServer('s1', 'S01')],
    rivals: [],
    ops: [],
    incoming: [],
    counterOffers: [],
    log: [],
    stats: {
      hacksWon: 0,
      hacksFailed: 0,
      intrusionsRepelled: 0,
      breaches: 0,
      creditsStolen: 0,
      botnetsPlanted: 0,
      botnetsPurged: 0,
      honeypotTrips: 0,
      counterHacks: 0,
      partsBought: 0,
      boardsBought: 0,
      totalEarned: 0,
    },
    shieldUntil: SHIELD_SECONDS,
    raidCooldownUntil: 0,
    nextAttackAt: SHIELD_SECONDS + rand(4, 8),
    nextRotateAt: rand(45, 60),
    nextAmbientAt: rand(5, 9),
    savedAt: now,
  };
  // Rivals scale against the starting attack power.
  const baseAttack = 12;
  for (let i = 0; i < RIVAL_COUNT; i++) s.rivals.push(makeRival(s, baseAttack));
  pushLog(s, 'sys', 'ZEROTRACE shell online. Your plot holds one empty chassis — pick a motherboard in RIG.', 'system', now);
  pushLog(s, 'info', 'Rivals can only steal UNBANKED credits, never parts. Bank often — banked credits are safe.', 'system', now);
  pushLog(s, 'warn', `New-player shield active for ${fmtClock(SHIELD_SECONDS)}. Incoming raids cannot touch you yet.`, 'system', now);
  return s;
}

/* ------------------------------------------------------------------ */
/*  SIMULATION HELPERS                                                 */
/* ------------------------------------------------------------------ */

function integrateTemperature(s: GameState, stats: DerivedStats, dt: number): void {
  const k = 1 - Math.exp(-dt * TEMP_RATE);
  for (let i = 0; i < s.servers.length; i++) {
    const srv = s.servers[i];
    const d = stats.servers[i];
    if (!d) continue;
    srv.temp = clamp(srv.temp + (d.targetTemp - srv.temp) * k, 0, MAX_TEMP);
  }
}

function pickRaidTarget(s: GameState, stats: DerivedStats): Server | null {
  const eligible = s.servers.filter((srv) => srv.boardId !== null && Boolean(srv.parts.cpu));
  if (eligible.length === 0) return null;
  const weights = eligible.map((srv) => {
    const d = stats.servers.find((x) => x.serverId === srv.id);
    return (d?.exposure ?? 1) * (1 + (d?.yieldNet ?? 0) * 0.04);
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = Math.random() * total;
  for (let i = 0; i < eligible.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return eligible[i];
  }
  return eligible[eligible.length - 1];
}

function attackInterval(vpnHops: number): number {
  return rand(28, 46) * (1 + 0.35 * vpnHops);
}

function resolveOperation(
  s: GameState,
  op: Operation,
  stats: DerivedStats,
  events: GameEvent[],
  now: number,
  offline: boolean,
): void {
  if (op.kind === 'probe') {
    const r = s.rivals.find((x) => x.id === op.targetId);
    s.data += op.lootData;
    if (r) {
      r.probedUntil = s.clock + PROBE_INTEL_TTL;
      pushLog(
        s,
        'good',
        `PROBE COMPLETE // ${r.handle}: DEF ${r.defense} · vault ${fmtCredits(r.vault)} · honeypot: ${
          r.honeypot ? 'YES' : 'no'
        }${r.botnet ? ` · your ${BOTNET_LABEL[r.botnet.mode]} botnet active` : ''} · +${op.lootData} data`,
        'hack',
        now,
      );
    }
    events.push({ type: 'op-success' });
    return;
  }

  if (op.kind === 'counter') {
    if (Math.random() < op.chance) {
      s.credits += op.lootCredits;
      s.stats.totalEarned += op.lootCredits;
      s.data += op.lootData;
      s.stats.counterHacks++;
      pushLog(
        s,
        'good',
        `COUNTER-HACK LANDED // ${op.targetHandle} traced and drained → +${fmtCredits(op.lootCredits)} · +${op.lootData} data`,
        'hack',
        now,
      );
      events.push({ type: 'op-success' });
    } else {
      pushLog(s, 'bad', `COUNTER-HACK MISSED // ${op.targetHandle} rotated keys before the trace landed.`, 'hack', now);
      events.push({ type: 'op-fail' });
    }
    return;
  }

  const r = s.rivals.find((x) => x.id === op.targetId);
  if (!r) {
    events.push({ type: 'op-fail' });
    return;
  }

  if (op.kind === 'plant') {
    const mode: BotnetMode = op.botnetMode ?? 'skim';
    if (Math.random() < op.chance) {
      r.botnet = { mode, plantedAt: s.clock, expiresAt: s.clock + BOTNET_TTL };
      s.stats.botnetsPlanted++;
      r.cooldownStart = s.clock;
      r.cooldownUntil = s.clock + rand(14, 22);
      pushLog(
        s,
        'good',
        `BOTNET PLANTED // ${r.handle}: ${mode === 'skim' ? `SKIM active · +₵${fmtRate(skimRateFor(r.vault))}/s` : 'LEND active · your attack +8%'} for ${fmtClock(BOTNET_TTL)}.`,
        'hack',
        now,
      );
      events.push({ type: 'op-success' });
    } else {
      s.stats.hacksFailed++;
      r.cooldownStart = s.clock;
      r.cooldownUntil = s.clock + rand(8, 14);
      pushLog(s, 'bad', `IMPLANT REJECTED // ${r.handle}'s ICE bounced your ${BOTNET_LABEL[mode]} botnet.`, 'hack', now);
      events.push({ type: 'op-fail' });
    }
    return;
  }

  // Raid
  const trapped = r.honeypot && !op.trapMapped;
  if (Math.random() >= op.chance) {
    s.stats.hacksFailed++;
    r.cooldownStart = s.clock;
    r.cooldownUntil = s.clock + rand(12, 20);
    pushLog(s, 'bad', `INTRUSION BURNED // ${r.handle}'s ICE held. Connection dropped.`, 'hack', now);
    events.push({ type: 'op-fail' });
    return;
  }

  if (trapped) {
    // The rival's honeypot feeds fake loot and locks a trace on the attacker.
    const bait = Math.round(r.vault * 0.6);
    s.stats.honeypotTrips++;
    r.cooldownStart = s.clock;
    r.cooldownUntil = s.clock + rand(10, 16);
    const delay = 14 + 6 * s.vpnHops;
    const resolveAt = Math.max(s.clock + delay, s.shieldUntil > s.clock ? s.shieldUntil + rand(2, 5) : 0);
    const target = pickRaidTarget(s, stats);
    pushLog(
      s,
      'bad',
      `HONEYPOT // ${r.handle} fed you ${fmtCredits(bait)} in FAKE loot. You are traced${
        target ? ` — counter-hack inbound on ${target.name}` : ''
      }.`,
      'hack',
      now,
    );
    events.push({ type: 'honeypot' });
    if (!offline && target) {
      s.incoming.push({
        id: `i${s.seq++}`,
        attacker: r.handle,
        sigil: r.sigil,
        hue: 0,
        power: Math.max(8, Math.round(r.defense * 1.25 + 5)),
        serverId: target.id,
        serverName: target.name,
        kind: 'counter',
        startedAt: s.clock,
        resolveAt,
      });
      pushLog(
        s,
        'warn',
        `TRACE DETECTED // counter-hack from ${r.handle} on ${target.name} in ${Math.round(resolveAt - s.clock)}s. Harden it or bank now.`,
        'intrusion',
        now,
      );
      events.push({ type: 'attack-incoming' });
    }
    return;
  }

  const loot = Math.round(op.lootCredits);
  s.credits += loot;
  s.stats.totalEarned += loot;
  s.data += op.lootData;
  s.stats.hacksWon++;
  r.cooldownStart = s.clock;
  r.cooldownUntil = s.clock + rand(28, 46);
  pushLog(
    s,
    'good',
    `${op.trapMapped ? 'VAULT SKIMMED' : 'VAULT DRAINED'} // ${r.handle} → +${fmtCredits(loot)} · +${op.lootData} data${
      op.trapMapped ? ' (trap mapped, skimmed around it)' : ''
    }`,
    'hack',
    now,
  );
  events.push({ type: 'op-success' });
}

function resolveIncoming(s: GameState, inc: Incoming, events: GameEvent[], now: number): void {
  const srv = s.servers.find((x) => x.id === inc.serverId);
  s.raidCooldownUntil = Math.max(s.raidCooldownUntil, s.clock + rand(RAID_COOLDOWN_MIN, RAID_COOLDOWN_MAX));

  if (!srv) {
    pushLog(s, 'warn', `RAID FIZZLED // ${inc.attacker} found nothing at the target address.`, 'intrusion', now);
    events.push({ type: 'attack-repelled' });
    return;
  }

  const d = getServerDerived(srv, s.software);
  const odds = repelChance(d.defense, inc.power);

  if (Math.random() < odds) {
    s.stats.intrusionsRepelled++;
    s.data += 2;
    pushLog(
      s,
      'good',
      `RAID REPELLED // ${inc.attacker}'s hit on ${srv.name} bounced off your ICE (${Math.round(d.defense)} DEF). Counter-trace: +2 data.`,
      'intrusion',
      now,
    );
    events.push({ type: 'attack-repelled' });
    return;
  }

  // A honeypot only trips on ordinary raids — counter-hacks can never chain.
  if (inc.kind === 'raid' && d.honeypot) {
    const windowSec = counterWindow(d.honeypot.traceTime ?? 10, s.vpnHops);
    const vault = Math.round(30 + inc.power * 5 + (d.honeypot.lure ?? 0));
    s.counterOffers.push({
      id: `c${s.seq++}`,
      attacker: inc.attacker,
      sigil: inc.sigil,
      hue: 0,
      vault,
      power: inc.power,
      createdAt: s.clock,
      expiresAt: s.clock + windowSec,
    });
    s.stats.honeypotTrips++;
    s.data += 3;
    pushLog(
      s,
      'good',
      `HONEYPOT TRIPPED // ${inc.attacker} hit ${srv.name} and grabbed fake loot. Trace locked — counter-hack open for ${fmtClock(
        windowSec,
      )}.`,
      'intrusion',
      now,
    );
    events.push({ type: 'honeypot' });
    return;
  }

  const share = inc.kind === 'counter' ? rand(COUNTER_STEAL_MIN, COUNTER_STEAL_MAX) : rand(RAID_STEAL_MIN, RAID_STEAL_MAX);
  const loss = Math.min(s.credits, s.credits * share);
  s.credits = Math.max(0, s.credits - loss);
  s.stats.breaches++;
  s.stats.creditsStolen += loss;

  // A breached server may end up carrying a hidden rival botnet.
  if (!srv.botnet && Math.random() < BREACH_BOTNET_CHANCE) {
    const mode: BotnetMode = Math.random() < 0.5 ? 'skim' : 'lend';
    srv.botnet = {
      mode,
      plantedAt: s.clock,
      expiresAt: s.clock + BOTNET_TTL,
      clue: pick(BOTNET_CLUES),
      nextClueAt: s.clock + rand(16, 28),
      cluesSeen: 0,
    };
  }

  pushLog(
    s,
    loss >= 1 ? 'bad' : 'warn',
    loss >= 1
      ? `BREACHED // ${inc.attacker} cracked ${srv.name} and stole ${fmtCredits(loss)} of your UNBANKED credits.${
          inc.kind === 'counter' ? ' Counter-hack — trace ends here.' : ''
        }`
      : `BREACHED // ${inc.attacker} cracked ${srv.name}, but your unbanked wallet was empty.${
          inc.kind === 'counter' ? ' Counter-hack — trace ends here.' : ''
        }`,
    'intrusion',
    now,
  );
  events.push({ type: 'attack-breached' });
}

function spawnIncoming(s: GameState, stats: DerivedStats, events: GameEvent[], now: number): boolean {
  if (s.incoming.length >= MAX_INCOMING) return false;
  const target = pickRaidTarget(s, stats);
  if (!target) return false;

  const used = new Set(s.rivals.map((r) => r.handle));
  let attacker = pick(RUNNERS);
  for (let i = 0; i < 12 && used.has(attacker); i++) attacker = pick(RUNNERS);
  const power = Math.max(4, Math.round(stats.threatBase * rand(0.6, 1.4)));
  const dur = 12;
  const d = stats.servers.find((x) => x.serverId === target.id);
  const inc: Incoming = {
    id: `i${s.seq++}`,
    attacker,
    sigil: pick(SIGILS),
    hue: 0,
    power,
    serverId: target.id,
    serverName: target.name,
    kind: 'raid',
    startedAt: s.clock,
    resolveAt: s.clock + dur,
  };
  s.incoming.push(inc);
  const odds = repelChance(d?.defense ?? 0, power);
  pushLog(
    s,
    'warn',
    `RAID INBOUND // ${attacker} is hitting ${target.name} (${power} ATK vs ${Math.round(d?.defense ?? 0)} DEF · ${Math.round(
      odds * 100,
    )}% repel) — ${dur}s to harden.`,
    'intrusion',
    now,
  );
  events.push({ type: 'attack-incoming' });
  return true;
}

function refreshRivals(s: GameState, stats: DerivedStats, events: GameEvent[]): void {
  let rebuilt = 0;
  for (let i = 0; i < s.rivals.length; i++) {
    const r = s.rivals[i];
    if (r.cooldownUntil > 0 && r.cooldownUntil <= s.clock + 1e-6) {
      if (s.ops.some((o) => o.targetId === r.id)) {
        r.cooldownUntil = s.clock + 1;
        continue;
      }
      if (r.rebuilds >= 3) {
        s.rivals[i] = makeRival(s, stats.attack);
        events.push({ type: 'target-ready' });
      } else {
        const roll = rollTargetStats(stats.attack);
        r.defense = roll.defense;
        r.vault = roll.vault;
        r.data = roll.data;
        r.honeypot = Math.random() < RIVAL_HONEYPOT_CHANCE;
        r.probedUntil = 0;
        r.cooldownStart = 0;
        r.cooldownUntil = 0;
        r.rebuilds += 1;
        rebuilt++;
      }
    }
  }
  if (rebuilt > 0) events.push({ type: 'target-ready' });
}

function rotateRival(s: GameState, stats: DerivedStats, now: number): void {
  const candidates = s.rivals
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => !(r.cooldownUntil > 0) && !r.botnet && !s.ops.some((o) => o.targetId === r.id));
  if (candidates.length === 0) return;
  const stale = candidates.filter(({ r }) => r.defense < stats.attack * 0.7);
  const victim = pick(stale.length > 0 ? stale : candidates);
  const oldHandle = victim.r.handle;
  const fresh = makeRival(s, stats.attack);
  s.rivals[victim.i] = fresh;
  pushLog(s, 'ambient', `>> ${oldHandle} went dark. ${fresh.handle} just jacked into the grid.`, 'ambient', now);
}

function ambientLog(s: GameState, now: number): void {
  const a = pick(RUNNERS);
  let b = pick(RUNNERS);
  for (let i = 0; i < 5 && b === a; i++) b = pick(RUNNERS);
  const c = pick(RUNNERS);
  const templates: (() => string)[] = [
    () => `${a} exfiltrated ₵${fmtRate(rand(120, 4800))} from ${b}'s unbanked wallet`,
    () => `${a} bounced a raid off ${b}'s honeypot and lost the trace`,
    () => `${a} is port-scanning ${c}'s subnet`,
    () => `#nullmarket chatter: ${c} moved a server offshore ahead of a raid`,
    () => `${a} got burned by a honeypot. Rookie mistake.`,
    () => `${b} just posted a bounty on ${a}`,
    () => `${a} planted a botnet on ${b}'s billing node and went quiet`,
    () => `tip from ${c}: “bank your credits — rivals can only steal what's unbanked.”`,
    () => `${a}'s rig went dark mid-job. Someone got there first.`,
    () => `${c} swears the new Q-LATTICE silicon pays for itself`,
    () => `ghost signal from ${a}: “anyone else seeing botnets everywhere?”`,
    () => `${b} rented a fresh offshore rack. Nobody can find it. Allegedly.`,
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
  const targetClock = s.clock + seconds;
  const rate = offline ? OFFLINE_EFFICIENCY : 1;
  let guard = 0;

  while (s.clock < targetClock - 1e-6 && guard++ < 1500) {
    let next = targetClock;
    for (const op of s.ops) if (op.endsAt < next) next = op.endsAt;
    for (const inc of s.incoming) if (inc.resolveAt < next) next = inc.resolveAt;
    if (!offline && s.nextAttackAt < next) next = s.nextAttackAt;
    for (const r of s.rivals) {
      if (r.botnet && r.botnet.expiresAt < next) next = r.botnet.expiresAt;
    }
    for (const srv of s.servers) {
      const b = srv.botnet;
      if (!b) continue;
      if (b.expiresAt < next) next = b.expiresAt;
      if (b.nextClueAt < next) next = b.nextClueAt;
    }
    for (const c of s.counterOffers) if (c.expiresAt < next) next = c.expiresAt;

    const step = Math.max(0, next - s.clock);
    if (step > 0) {
      const st = getStats(s);
      const income = (st.cps + st.skimRate) * step * rate;
      if (income > 0) {
        s.credits += income;
        s.stats.totalEarned += income;
      }
      integrateTemperature(s, st, step);
      s.clock = next;
    }

    // Player-planted botnets expiring on rivals.
    for (const r of s.rivals) {
      if (r.botnet && r.botnet.expiresAt <= s.clock + 1e-6) {
        const mode = r.botnet.mode;
        r.botnet = null;
        pushLog(
          s,
          'warn',
          `BOTNET LOST // ${r.handle} rotated keys; your ${BOTNET_LABEL[mode].toLowerCase()} implant expired.`,
          'hack',
          now,
        );
      }
    }

    // Hidden botnets on player servers: clues, then quiet expiry.
    for (const srv of s.servers) {
      const b = srv.botnet;
      if (!b) continue;
      if (b.expiresAt <= s.clock + 1e-6) {
        srv.botnet = null;
        pushLog(s, 'sys', `ANOMALY CLEARED // ${srv.name}: strange traffic stopped on its own.`, 'intrusion', now);
        continue;
      }
      if (b.nextClueAt <= s.clock + 1e-6) {
        if (!offline || b.cluesSeen === 0) {
          pushLog(
            s,
            'ambient',
            `CLUE // ${srv.name}: ${b.clue}. Run SCAN on ${srv.name} to investigate.`,
            'intrusion',
            now,
          );
        }
        b.cluesSeen += 1;
        b.clue = pick(BOTNET_CLUES);
        b.nextClueAt = s.clock + rand(24, 40);
      }
    }

    // Counter-hack traces going cold.
    if (s.counterOffers.length > 0) {
      s.counterOffers = s.counterOffers.filter((c) => {
        if (c.expiresAt <= s.clock + 1e-6) {
          pushLog(s, 'ambient', `TRACE LOST // ${c.attacker} slipped your honeypot trace.`, 'intrusion', now);
          return false;
        }
        return true;
      });
    }

    const dueOps = s.ops.filter((op) => op.endsAt <= s.clock + 1e-6);
    if (dueOps.length > 0) {
      s.ops = s.ops.filter((op) => op.endsAt > s.clock + 1e-6);
      const live = getStats(s);
      for (const op of dueOps) resolveOperation(s, op, live, events, now, offline);
    }

    const dueInc = s.incoming.filter((i) => i.resolveAt <= s.clock + 1e-6);
    if (dueInc.length > 0) {
      s.incoming = s.incoming.filter((i) => i.resolveAt > s.clock + 1e-6);
      for (const inc of dueInc) resolveIncoming(s, inc, events, now);
    }

    if (!offline && s.nextAttackAt <= s.clock + 1e-6) {
      let spawned = false;
      if (s.clock >= s.shieldUntil - 1e-6 && s.clock >= s.raidCooldownUntil - 1e-6) {
        spawned = spawnIncoming(s, getStats(s), events, now);
      }
      s.nextAttackAt = s.clock + (spawned ? attackInterval(s.vpnHops) : rand(4, 8));
    }
  }

  if (s.clock < targetClock) s.clock = targetClock;

  refreshRivals(s, getStats(s), events);

  if (!offline) {
    if (s.nextRotateAt <= s.clock) {
      rotateRival(s, getStats(s), now);
      s.nextRotateAt = s.clock + rand(50, 70);
    }
    if (s.nextAmbientAt <= s.clock) {
      // Skip ambient spam if a huge chunk of online time was simulated at once.
      if (seconds < 20) ambientLog(s, now);
      s.nextAmbientAt = s.clock + rand(7, 14);
    }
  } else {
    s.nextAttackAt = Math.max(s.nextAttackAt, s.clock + rand(10, 18));
    s.nextRotateAt = Math.max(s.nextRotateAt, s.clock + rand(20, 35));
    s.nextAmbientAt = Math.max(s.nextAmbientAt, s.clock + rand(4, 9));
  }

  s.credits = Math.max(0, s.credits);
  s.banked = Math.max(0, s.banked);
  s.data = Math.max(0, s.data);
  for (const srv of s.servers) srv.temp = clamp(srv.temp, 0, MAX_TEMP);
  if (s.log.length > MAX_LOG) s.log.splice(0, s.log.length - MAX_LOG);
}

/* ------------------------------------------------------------------ */
/*  RIG ACTIONS                                                        */
/* ------------------------------------------------------------------ */

interface ActionResult {
  ok: boolean;
  reason?: string;
}

export function installBoard(s: GameState, serverId: string, boardId: BoardId, now = Date.now()): ActionResult {
  const srv = s.servers.find((x) => x.id === serverId);
  if (!srv) return { ok: false, reason: 'Server not found' };
  const board = BOARDS[boardId];
  if (!board) return { ok: false, reason: 'Unknown motherboard' };
  if (srv.boardId === boardId) return { ok: false, reason: `${board.name} already installed` };
  const d = getServerDerived(srv, s.software);
  if (d.powerDraw > board.powerLimit) {
    return { ok: false, reason: `Current parts draw ${d.powerDraw}W — over the ${board.powerLimit}W limit` };
  }
  if (totalFunds(s) < board.cost) {
    return { ok: false, reason: `Need ${fmtCredits(board.cost - totalFunds(s))} more` };
  }
  spend(s, board.cost);
  srv.boardId = boardId;
  // Installed parts stay live even if the new board ships that socket locked.
  for (const socket of SOCKETS) {
    if (srv.parts[socket] && board.locked[socket] !== undefined && !srv.unlocked.includes(socket)) {
      srv.unlocked.push(socket);
    }
  }
  s.stats.boardsBought++;
  pushLog(
    s,
    'sys',
    `MOTHERBOARD // ${srv.name}: ${board.name} installed (${board.powerLimit}W ceiling · ${fmtCredits(board.cost)}).`,
    'system',
    now,
  );
  return { ok: true };
}

export function unlockSocket(s: GameState, serverId: string, socket: SocketId, now = Date.now()): ActionResult {
  const srv = s.servers.find((x) => x.id === serverId);
  if (!srv) return { ok: false, reason: 'Server not found' };
  if (!srv.boardId) return { ok: false, reason: 'Install a motherboard first' };
  const board = BOARDS[srv.boardId];
  const price = board.locked[socket];
  if (price === undefined || srv.unlocked.includes(socket)) {
    return { ok: false, reason: 'Socket is already live' };
  }
  if (totalFunds(s) < price) return { ok: false, reason: `Need ${fmtCredits(price - totalFunds(s))} more` };
  spend(s, price);
  srv.unlocked.push(socket);
  pushLog(
    s,
    'sys',
    `SOCKET LIVE // ${srv.name}: ${SOCKET_DEFS[socket].label} unlocked (${fmtCredits(price)}).`,
    'system',
    now,
  );
  return { ok: true };
}

export function installPart(
  s: GameState,
  serverId: string,
  socket: SocketId,
  partId: string,
  now = Date.now(),
): ActionResult {
  const srv = s.servers.find((x) => x.id === serverId);
  if (!srv) return { ok: false, reason: 'Server not found' };
  if (!srv.boardId) return { ok: false, reason: 'Install a motherboard first' };
  const board = BOARDS[srv.boardId];
  const def = SOCKET_DEFS[socket];
  const part = PART_BY_ID[partId];
  if (!def || !part || part.category !== def.category) {
    return { ok: false, reason: 'That part does not fit this slot' };
  }
  if (board.locked[socket] !== undefined && !srv.unlocked.includes(socket)) {
    return { ok: false, reason: `Slot locked — unlock it for ${fmtCredits(board.locked[socket] ?? 0)}` };
  }
  const currentId = srv.parts[socket];
  if (currentId === partId) return { ok: false, reason: 'Already installed' };
  const d = getServerDerived(srv, s.software);
  const old = currentId ? PART_BY_ID[currentId] : null;
  const newPower = d.powerDraw - (old?.power ?? 0) + part.power;
  if (newPower > board.powerLimit) {
    return { ok: false, reason: `${part.name} would draw ${newPower}W — over the ${board.powerLimit}W limit` };
  }
  if (totalFunds(s) < part.cost) return { ok: false, reason: `Need ${fmtCredits(part.cost - totalFunds(s))} more` };
  spend(s, part.cost);
  srv.parts[socket] = partId;
  s.stats.partsBought++;
  pushLog(
    s,
    'sys',
    `${def.label} // ${srv.name}: ${part.name} installed${old ? ` (replaces ${old.name})` : ''} · ${fmtCredits(part.cost)}.`,
    'system',
    now,
  );
  return { ok: true };
}

export function setHosting(s: GameState, serverId: string, hosting: Hosting, now = Date.now()): ActionResult {
  const srv = s.servers.find((x) => x.id === serverId);
  if (!srv) return { ok: false, reason: 'Server not found' };
  if (srv.hosting === hosting) {
    return { ok: false, reason: hosting === 'offshore' ? 'Already hosted offshore' : 'Already hosted locally' };
  }
  if (hosting === 'offshore') {
    const fee = 100;
    if (totalFunds(s) < fee) return { ok: false, reason: `Offshore setup costs ${fmtCredits(fee)}` };
    spend(s, fee);
    srv.hosting = 'offshore';
    pushLog(
      s,
      'sys',
      `HOSTING // ${srv.name} moved OFFSHORE (setup ${fmtCredits(fee)}). Yield −20%, host rent ${Math.round(
        OFFSHORE_RENT_SHARE * 100,
      )}% of gross, exposure more than halved.`,
      'system',
      now,
    );
  } else {
    srv.hosting = 'local';
    pushLog(s, 'sys', `HOSTING // ${srv.name} moved LOCAL. Full yield, higher exposure.`, 'system', now);
  }
  return { ok: true };
}

export function buyServer(s: GameState, now = Date.now()): ActionResult {
  if (s.plotLimit >= MAX_PLOT) return { ok: false, reason: `Plot is full — ${MAX_PLOT} servers max` };
  const cost = PLOT_COSTS[s.plotLimit] ?? 0;
  if (totalFunds(s) < cost) return { ok: false, reason: `Need ${fmtCredits(cost - totalFunds(s))} more` };
  spend(s, cost);
  s.plotLimit += 1;
  const num = s.servers.length + 1;
  const name = `S${String(num).padStart(2, '0')}`;
  s.servers.push(makeServer(`s${s.seq++}`, name));
  pushLog(
    s,
    'sys',
    `PLOT EXPANDED // ${name} racked in an empty chassis (${fmtCredits(cost)}). Pick its motherboard in RIG.`,
    'system',
    now,
  );
  return { ok: true };
}

export function scanServer(s: GameState, serverId: string, now = Date.now()): ActionResult & { found?: boolean } {
  const srv = s.servers.find((x) => x.id === serverId);
  if (!srv) return { ok: false, reason: 'Server not found' };
  const wait = SCAN_COOLDOWN - (s.clock - srv.lastScanAt);
  if (wait > 0) return { ok: false, reason: `Scanner recharging — ${Math.ceil(wait)}s` };
  srv.lastScanAt = s.clock;
  if (srv.botnet) {
    const mode = srv.botnet.mode;
    srv.botnet = null;
    s.stats.botnetsPurged++;
    pushLog(
      s,
      'good',
      `BOTNET PURGED // ${srv.name}: hidden ${mode === 'skim' ? 'SKIM' : 'LEND'} implant removed. Yield and performance restored.`,
      'intrusion',
      now,
    );
    return { ok: true, found: true };
  }
  pushLog(s, 'sys', `SCAN CLEAN // ${srv.name}: no hidden implants found.`, 'intrusion', now);
  return { ok: true, found: false };
}

export function bankAll(s: GameState, now = Date.now()): ActionResult & { amount?: number } {
  const amount = s.credits;
  if (amount < 1) return { ok: false, reason: 'Nothing to bank yet' };
  s.credits = 0;
  s.banked += amount;
  pushLog(
    s,
    'sys',
    `VAULT // banked ${fmtCredits(amount)}. Banked credits are safe from raids; purchases draw from the vault automatically.`,
    'system',
    now,
  );
  return { ok: true, amount };
}

export function buyVpnHop(s: GameState, now = Date.now()): ActionResult {
  if (s.vpnHops >= MAX_VPN) return { ok: false, reason: 'VPN mesh is already at max hops' };
  const cost = VPN_COSTS[s.vpnHops];
  if (totalFunds(s) < cost) return { ok: false, reason: `Need ${fmtCredits(cost - totalFunds(s))} more` };
  spend(s, cost);
  s.vpnHops += 1;
  pushLog(
    s,
    'sys',
    `VPN // hop ${s.vpnHops} online (${fmtCredits(cost)}). Identity masked: rivals find you ~${Math.round(
      ((1 + 0.35 * s.vpnHops) / (1 + 0.35 * (s.vpnHops - 1)) - 1) * 100,
    )}% less often, your attacks run 12% slower, honeypot traces last +6s.`,
    'system',
    now,
  );
  return { ok: true };
}

export function buySoftware(s: GameState, id: ProgramId, now = Date.now()): ActionResult {
  const def = PROGRAMS[id];
  const level = s.software[id];
  if (level >= MAX_PROGRAM_LEVEL[id]) return { ok: false, reason: 'Already maxed out' };
  const next = def.tiers[level + 1];
  if (s.data < next.cost) return { ok: false, reason: `Need ${next.cost - Math.floor(s.data)} more data` };
  s.data -= next.cost;
  s.software[id] = level + 1;
  pushLog(s, 'sys', `PROGRAM // ${def.name} → ${next.name} installed (${next.cost} data). ${next.blurb}`, 'system', now);
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/*  NETWORK ACTIONS                                                    */
/* ------------------------------------------------------------------ */

function opSlotsFull(s: GameState, stats: DerivedStats): string | null {
  if (s.ops.length >= stats.slots) {
    return stats.slots <= 1 ? 'Op slot busy — add RAM to run more ops at once' : 'All op slots busy — wait or add RAM';
  }
  return null;
}

export function startRaid(s: GameState, rivalId: string, now = Date.now()): ActionResult {
  const stats = getStats(s);
  const r = s.rivals.find((x) => x.id === rivalId);
  if (!r) return { ok: false, reason: 'That rival vanished from the grid' };
  if (r.cooldownUntil > s.clock) return { ok: false, reason: `${r.handle} is rebuilding ICE (${fmtClock(r.cooldownUntil - s.clock)})` };
  if (s.ops.some((o) => o.targetId === rivalId)) return { ok: false, reason: `Already running an op on ${r.handle}` };
  const full = opSlotsFull(s, stats);
  if (full) return { ok: false, reason: full };

  const trapMapped = r.honeypot && s.clock < r.probedUntil;
  const chance = successChance(stats.attack, r.defense);
  const duration = attackDuration(hackDuration(stats.attack, r.defense), s.vpnHops, stats);
  const op: Operation = {
    id: `op${s.seq++}`,
    kind: 'raid',
    targetId: r.id,
    targetHandle: r.handle,
    sigil: r.sigil,
    hue: 0,
    startedAt: s.clock,
    endsAt: s.clock + duration,
    duration,
    chance,
    lootCredits: trapMapped ? Math.round(r.vault * HONEYPOT_TRAP_LOOT_SHARE) : r.vault,
    lootData: r.data,
    trapMapped,
  };
  s.ops.push(op);
  pushLog(
    s,
    'hack',
    `RAID LAUNCHED // ${r.handle} [${r.ip}] · ${Math.round(chance * 100)}% odds · ${Math.round(duration)}s${
      trapMapped ? ' · trap mapped, skimming around it' : ''
    }`,
    'hack',
    now,
  );
  return { ok: true };
}

export function startProbe(s: GameState, rivalId: string, now = Date.now()): ActionResult {
  const stats = getStats(s);
  const r = s.rivals.find((x) => x.id === rivalId);
  if (!r) return { ok: false, reason: 'That rival vanished from the grid' };
  if (s.ops.some((o) => o.targetId === rivalId)) return { ok: false, reason: `Already running an op on ${r.handle}` };
  const full = opSlotsFull(s, stats);
  if (full) return { ok: false, reason: full };

  const base = clamp(3 + 2 * (r.defense / Math.max(1, stats.attack)), 3, 8);
  const duration = attackDuration(base, s.vpnHops, stats);
  const op: Operation = {
    id: `op${s.seq++}`,
    kind: 'probe',
    targetId: r.id,
    targetHandle: r.handle,
    sigil: r.sigil,
    hue: 0,
    startedAt: s.clock,
    endsAt: s.clock + duration,
    duration,
    chance: 1,
    lootCredits: 0,
    lootData: randInt(1, 2),
    trapMapped: false,
  };
  s.ops.push(op);
  pushLog(
    s,
    'hack',
    `PROBE LAUNCHED // ${r.handle} — mapping ICE and checking for traps (${Math.round(duration)}s, no risk).`,
    'hack',
    now,
  );
  return { ok: true };
}

export function startPlant(s: GameState, rivalId: string, mode: BotnetMode, now = Date.now()): ActionResult {
  const stats = getStats(s);
  const r = s.rivals.find((x) => x.id === rivalId);
  if (!r) return { ok: false, reason: 'That rival vanished from the grid' };
  if (r.cooldownUntil > s.clock) return { ok: false, reason: `${r.handle} is rebuilding ICE (${fmtClock(r.cooldownUntil - s.clock)})` };
  if (r.botnet && r.botnet.expiresAt > s.clock) {
    return { ok: false, reason: `${r.handle} already carries your ${BOTNET_LABEL[r.botnet.mode]} botnet` };
  }
  if (s.ops.some((o) => o.targetId === rivalId)) return { ok: false, reason: `Already running an op on ${r.handle}` };
  const full = opSlotsFull(s, stats);
  if (full) return { ok: false, reason: full };

  const chance = clamp(successChance(stats.attack, r.defense) * 0.85, 0.05, 0.9);
  const base = clamp(hackDuration(stats.attack, r.defense) * 0.8, 5, 13);
  const duration = attackDuration(base, s.vpnHops, stats);
  const op: Operation = {
    id: `op${s.seq++}`,
    kind: 'plant',
    targetId: r.id,
    targetHandle: r.handle,
    sigil: r.sigil,
    hue: 0,
    startedAt: s.clock,
    endsAt: s.clock + duration,
    duration,
    chance,
    lootCredits: 0,
    lootData: 0,
    botnetMode: mode,
    trapMapped: false,
  };
  s.ops.push(op);
  pushLog(
    s,
    'hack',
    `IMPLANT LAUNCHED // ${r.handle} · ${BOTNET_LABEL[mode]} botnet · ${Math.round(chance * 100)}% odds · ${Math.round(duration)}s. Traps don't detect implants.`,
    'hack',
    now,
  );
  return { ok: true };
}

export function launchCounter(s: GameState, offerId: string, now = Date.now()): ActionResult {
  const stats = getStats(s);
  const offer = s.counterOffers.find((c) => c.id === offerId);
  if (!offer || offer.expiresAt <= s.clock) return { ok: false, reason: 'That trace went cold' };
  if (s.ops.some((o) => o.targetId === offerId)) return { ok: false, reason: 'Counter-hack already running' };
  const full = opSlotsFull(s, stats);
  if (full) return { ok: false, reason: full };

  const chance = successChance(stats.attack * 1.25, offer.power * 0.7);
  const duration = attackDuration(7, s.vpnHops, stats);
  const op: Operation = {
    id: `op${s.seq++}`,
    kind: 'counter',
    targetId: offer.id,
    targetHandle: offer.attacker,
    sigil: offer.sigil,
    hue: 0,
    startedAt: s.clock,
    endsAt: s.clock + duration,
    duration,
    chance,
    lootCredits: offer.vault,
    lootData: 4 + Math.floor(offer.power / 6),
    trapMapped: true,
  };
  s.counterOffers = s.counterOffers.filter((c) => c.id !== offerId);
  s.ops.push(op);
  pushLog(
    s,
    'hack',
    `COUNTER-HACK LAUNCHED // ${offer.attacker} traced via honeypot · ${Math.round(chance * 100)}% odds · ${Math.round(
      duration,
    )}s. Counter-hacks never chain.`,
    'hack',
    now,
  );
  return { ok: true };
}

const OP_LABEL: Record<Operation['kind'], string> = {
  probe: 'PROBE',
  raid: 'RAID',
  plant: 'IMPLANT',
  counter: 'COUNTER-HACK',
};

export function abortOp(s: GameState, opId: string, now = Date.now()): boolean {
  const op = s.ops.find((o) => o.id === opId);
  if (!op) return false;
  s.ops = s.ops.filter((o) => o.id !== opId);
  pushLog(
    s,
    'warn',
    `DISCONNECTED // ${OP_LABEL[op.kind]} on ${op.targetHandle} scrubbed before resolve. No trace.`,
    'hack',
    now,
  );
  return true;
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

function isObj(x: unknown): x is Record<string, unknown> {
  return Boolean(x) && typeof x === 'object';
}

export function isValidSave(x: unknown): x is GameState {
  if (!isObj(x)) return false;
  if (x.version !== STATE_VERSION) return false;
  if (typeof x.clock !== 'number' || typeof x.credits !== 'number' || typeof x.banked !== 'number') return false;
  if (typeof x.data !== 'number') return false;
  if (typeof x.vpnHops !== 'number' || x.vpnHops < 0 || x.vpnHops > MAX_VPN) return false;
  if (typeof x.plotLimit !== 'number' || x.plotLimit < 1 || x.plotLimit > MAX_PLOT) return false;
  if (!Array.isArray(x.servers) || x.servers.length < 1 || x.servers.length > x.plotLimit) return false;
  for (const raw of x.servers) {
    if (!isObj(raw)) return false;
    if (typeof raw.id !== 'string' || typeof raw.name !== 'string') return false;
    if (raw.boardId !== null && (typeof raw.boardId !== 'string' || !BOARD_ORDER.includes(raw.boardId as BoardId))) return false;
    if (raw.hosting !== 'local' && raw.hosting !== 'offshore') return false;
    if (typeof raw.temp !== 'number') return false;
    if (!Array.isArray(raw.unlocked) || !isObj(raw.parts)) return false;
    for (const key of Object.keys(raw.parts)) {
      if (!SOCKETS.includes(key as SocketId)) return false;
      const partId = (raw.parts as Record<string, unknown>)[key];
      if (typeof partId !== 'string' || !PART_BY_ID[partId]) return false;
    }
  }
  if (!isObj(x.software)) return false;
  for (const id of PROGRAM_ORDER) {
    const lvl = (x.software as Record<string, unknown>)[id];
    if (typeof lvl !== 'number' || lvl < 0 || lvl > MAX_PROGRAM_LEVEL[id]) return false;
  }
  if (!Array.isArray(x.rivals) || !Array.isArray(x.ops) || !Array.isArray(x.incoming)) return false;
  if (!Array.isArray(x.counterOffers) || !Array.isArray(x.log)) return false;
  if (!isObj(x.stats)) return false;
  if (typeof x.shieldUntil !== 'number' || typeof x.raidCooldownUntil !== 'number') return false;
  if (typeof x.nextAttackAt !== 'number' || typeof x.nextRotateAt !== 'number' || typeof x.nextAmbientAt !== 'number') {
    return false;
  }
  return true;
}
