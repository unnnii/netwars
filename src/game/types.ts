/* ------------------------------------------------------------------ */
/*  SHARED IDS                                                         */
/* ------------------------------------------------------------------ */

export type ViewId = 'rig' | 'network' | 'ops' | 'market';

export type BoardId = 'scrap' | 'atx' | 'rack' | 'quantum';

export type PartCategory = 'cpu' | 'ram' | 'bandwidth' | 'cooling' | 'firewall' | 'honeypot';
export type PartIcon = 'cpu' | 'ram' | 'bolt' | 'cooler' | 'shield' | 'target' | 'sword' | 'coin';

export type SocketId = 'cpu' | 'bandwidth' | 'cooling' | 'firewall' | 'ram1' | 'ram2' | 'ram3' | 'honeypot';

export type Hosting = 'local' | 'offshore';
export type BotnetMode = 'skim' | 'lend';
export type ProgramId = 'exploit' | 'aegis' | 'laundry';

export type SoftwareState = Record<ProgramId, number>;

export type LogKind = 'sys' | 'info' | 'good' | 'bad' | 'warn' | 'ambient' | 'hack';
export type LogChannel = 'system' | 'hack' | 'intrusion' | 'ambient';

export type OpKind = 'probe' | 'raid' | 'plant' | 'counter';

/* ------------------------------------------------------------------ */
/*  PARTS                                                              */
/* ------------------------------------------------------------------ */

export interface PartDef {
  id: string;
  category: PartCategory;
  name: string;
  short: string;
  cost: number;
  /** Watts drawn from the board's power budget. */
  power: number;
  /** Heat load contributed to the server's temperature model. */
  heat: number;
  compute?: number;
  ops?: number;
  /** Extra server yield, e.g. 0.28 = +28%. */
  yieldBonus?: number;
  /** Shortens ops (raids / probes / plants), e.g. 0.15 = 15% faster. */
  raidSpeed?: number;
  /** Degrees removed from the heat load. */
  cooling?: number;
  defense?: number;
  /** Honeypot fake-loot bait, in credits. */
  lure?: number;
  /** Honeypot trace window bonus, in seconds. */
  traceTime?: number;
  /** Share of server yield sacrificed to run the trap. */
  yieldPenalty?: number;
  blurb: string;
}

/* ------------------------------------------------------------------ */
/*  SERVERS (phase 1 rig builder)                                      */
/* ------------------------------------------------------------------ */

export interface ServerBotnet {
  mode: BotnetMode;
  plantedAt: number;
  expiresAt: number;
  /** Clue text shown to the owner before the implant is found. */
  clue: string;
  nextClueAt: number;
  cluesSeen: number;
}

export interface Server {
  id: string;
  name: string;
  /** null until the player picks a motherboard. */
  boardId: BoardId | null;
  /** Sockets that were unlocked with credits (independent of board presets). */
  unlocked: SocketId[];
  parts: Partial<Record<SocketId, string>>;
  hosting: Hosting;
  /** Hardware temperature, 0..100 °C. Purely a thermal value. */
  temp: number;
  /** Rival botnet hiding on this server (owner only sees clues until scanned). */
  botnet: ServerBotnet | null;
  lastScanAt: number;
}

/* ------------------------------------------------------------------ */
/*  RIVALS (phase 2 async bot PvP)                                     */
/* ------------------------------------------------------------------ */

export interface RivalBotnet {
  mode: BotnetMode;
  plantedAt: number;
  expiresAt: number;
}

export interface Rival {
  id: string;
  handle: string;
  archetype: string;
  note: string;
  sigil: string;
  hue: number;
  ip: string;
  region: string;
  defense: number;
  vault: number;
  data: number;
  /** Hidden until the rival is probed. */
  honeypot: boolean;
  /** Intel is fresh while clock < probedUntil. */
  probedUntil: number;
  cooldownStart: number;
  cooldownUntil: number;
  rebuilds: number;
  botnet: RivalBotnet | null;
}

export interface Operation {
  id: string;
  kind: OpKind;
  targetId: string;
  targetHandle: string;
  sigil: string;
  hue: number;
  startedAt: number;
  endsAt: number;
  duration: number;
  chance: number;
  lootCredits: number;
  lootData: number;
  botnetMode?: BotnetMode;
  /** Raid was planned with fresh intel, so the honeypot is avoided. */
  trapMapped: boolean;
}

export interface Incoming {
  id: string;
  attacker: string;
  sigil: string;
  hue: number;
  power: number;
  serverId: string;
  serverName: string;
  /** 'counter' is a trace-backed counter-hack and can never chain again. */
  kind: 'raid' | 'counter';
  startedAt: number;
  resolveAt: number;
}

/** A trace locked on an attacker that tripped one of your honeypots. */
export interface CounterOffer {
  id: string;
  attacker: string;
  sigil: string;
  hue: number;
  vault: number;
  power: number;
  createdAt: number;
  expiresAt: number;
}

/* ------------------------------------------------------------------ */
/*  LOGS + STATS + STATE                                               */
/* ------------------------------------------------------------------ */

export interface LogEntry {
  id: number;
  ts: number;
  kind: LogKind;
  channel: LogChannel;
  text: string;
}

export interface Stats {
  hacksWon: number;
  hacksFailed: number;
  intrusionsRepelled: number;
  breaches: number;
  creditsStolen: number;
  botnetsPlanted: number;
  botnetsPurged: number;
  honeypotTrips: number;
  counterHacks: number;
  partsBought: number;
  boardsBought: number;
  totalEarned: number;
}

export interface GameState {
  version: number;
  seq: number;
  /** Monotonic gameplay clock, in seconds. All simulation timers use this. */
  clock: number;
  /** Liquid, unbanked credits. Raids can steal a slice of these. */
  credits: number;
  /** Vault credits. Safe from raids; purchases draw from here when liquid runs dry. */
  banked: number;
  data: number;
  /** VPN hops 0..3. Hide identity, slow traces, slow attacks. */
  vpnHops: number;
  software: SoftwareState;
  /** How many servers the plot can hold (1..MAX_PLOT). */
  plotLimit: number;
  servers: Server[];
  rivals: Rival[];
  ops: Operation[];
  incoming: Incoming[];
  counterOffers: CounterOffer[];
  log: LogEntry[];
  stats: Stats;
  /** New-player shield: no incoming raids before this clock. */
  shieldUntil: number;
  /** Post-raid cooldown: no new incoming raids before this clock. */
  raidCooldownUntil: number;
  nextAttackAt: number;
  nextRotateAt: number;
  nextAmbientAt: number;
  savedAt: number;
}

export type GameEventType =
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

export interface GameEvent {
  type: GameEventType;
}

export interface OfflineReport {
  seconds: number;
  credits: number;
  data: number;
  opsWon: number;
  opsFailed: number;
}
