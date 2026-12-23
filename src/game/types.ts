export type HardwareId = 'cpu' | 'ram' | 'firewall' | 'cooler';
export type SoftwareId = 'exploit' | 'aegis' | 'laundry';
export type ViewId = 'home' | 'grid' | 'rig' | 'software' | 'defense';

export type LogKind = 'sys' | 'info' | 'good' | 'bad' | 'warn' | 'ambient' | 'hack';
export type LogChannel = 'system' | 'hack' | 'intrusion' | 'ambient';

export type HardwareState = Record<HardwareId, number>;
export type SoftwareState = Record<SoftwareId, number>;

export interface Target {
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
  cooldownStart: number;
  cooldownUntil: number;
  rebuilds: number;
}

export interface Operation {
  id: string;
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
}

export interface Incoming {
  id: string;
  attacker: string;
  sigil: string;
  hue: number;
  power: number;
  startedAt: number;
  resolveAt: number;
}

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
  traces: number;
  creditsStolen: number;
  hardwareBuys: number;
  softwareBuys: number;
  totalEarned: number;
}

export interface GameState {
  version: number;
  seq: number;
  /** Monotonic gameplay clock, in seconds. All simulation timers use this. */
  clock: number;
  credits: number;
  data: number;
  /** 0..100. Reaching 100 triggers a trace. */
  heat: number;
  hardware: HardwareState;
  software: SoftwareState;
  targets: Target[];
  ops: Operation[];
  incoming: Incoming[];
  log: LogEntry[];
  stats: Stats;
  nextAttackAt: number;
  nextRotateAt: number;
  nextAmbientAt: number;
  savedAt: number;
}

export type GameEventType =
  | 'op-success'
  | 'op-fail'
  | 'op-start'
  | 'op-abort'
  | 'buy'
  | 'research'
  | 'denied'
  | 'attack-incoming'
  | 'attack-repelled'
  | 'attack-breached'
  | 'trace'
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
