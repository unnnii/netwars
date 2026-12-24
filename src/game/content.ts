import type { HardwareId, SoftwareId } from './types';

/* ------------------------------------------------------------------ */
/*  HARDWARE                                                           */
/* ------------------------------------------------------------------ */

export interface HardwareTier {
  name: string;
  cost: number;
  value: number;
  /** Cooler only */
  decay?: number;
  blurb: string;
}

export interface HardwareDef {
  id: HardwareId;
  name: string;
  role: string;
  tagline: string;
  unit: string;
  accent: string;
  icon: 'cpu' | 'ram' | 'shield' | 'cooler';
  tiers: HardwareTier[];
}

export const HARDWARE: Record<HardwareId, HardwareDef> = {
  cpu: {
    id: 'cpu',
    name: 'LATTICE CORE',
    role: 'COMPUTE',
    tagline: 'Neural compute die. Mines credits around the clock — even while you sleep.',
    unit: 'GHz',
    accent: '#e0e0e0',
    icon: 'cpu',
    tiers: [
      { name: 'Lattice-2', cost: 0, value: 4, blurb: 'Two-node die. Stock silicon, honest work.' },
      { name: 'Lattice-4', cost: 30, value: 9, blurb: 'Doubled pipelines. Yield jumps to 9 ¢/s.' },
      { name: 'Lattice-8', cost: 180, value: 20, blurb: 'Eight-node mesh. The rig starts to purr.' },
      { name: 'Lattice-16', cost: 950, value: 46, blurb: 'Photonic interconnects. 46 ¢/s of pure idle.' },
      { name: 'Lattice-32', cost: 5200, value: 110, blurb: 'Stacked 3D cache. Runs cold, prints credits.' },
      { name: 'Lattice-64', cost: 29000, value: 260, blurb: 'Server-rack silicon squeezed into a deck.' },
      { name: 'Lattice-Q', cost: 165000, value: 620, blurb: 'Cryo-stabilised qubit lattice. Peak compute.' },
    ],
  },
  ram: {
    id: 'ram',
    name: 'MEMORY SPIRE',
    role: 'CONCURRENCY',
    tagline: 'Every spire adds a RAM slot — one more intrusion running at the same time.',
    unit: 'slots',
    accent: '#c4c4c4',
    icon: 'ram',
    tiers: [
      { name: 'Spire-2', cost: 0, value: 2, blurb: 'Two sticks of DDR-Neon. Two concurrent jobs.' },
      { name: 'Spire-3', cost: 45, value: 3, blurb: 'A third slot. More hacks, more heat.' },
      { name: 'Spire-4', cost: 260, value: 4, blurb: 'Four parallel intrusions. Keep the cooler close.' },
      { name: 'Spire-6', cost: 1400, value: 6, blurb: 'Six slots. The grid is yours to farm.' },
      { name: 'Spire-8', cost: 7500, value: 8, blurb: 'Eight slots. You are basically a botnet now.' },
      { name: 'Spire-10', cost: 42000, value: 10, blurb: 'Ten slots. Your RAM has its own cooling loop.' },
      { name: 'Spire-13', cost: 240000, value: 13, blurb: 'Thirteen slots. Memory-mapped into the void.' },
    ],
  },
  firewall: {
    id: 'firewall',
    name: 'BLACKWALL',
    role: 'DEFENSE',
    tagline: 'Hardens your rig against probes from other runners. Repelled probes leak +2 data.',
    unit: 'DEF',
    accent: '#ededed',
    icon: 'shield',
    tiers: [
      { name: 'Blackwall-0', cost: 0, value: 10, blurb: 'A default config and a prayer.' },
      { name: 'Blackwall-1', cost: 35, value: 26, blurb: 'Port knockers and script kiddies bounce right off.' },
      { name: 'Blackwall-2', cost: 220, value: 55, blurb: 'Adaptive rules. Probes get expensive.' },
      { name: 'Blackwall-3', cost: 1250, value: 100, blurb: 'Heuristic anomaly filter. Three-digit ICE.' },
      { name: 'Blackwall-4', cost: 6800, value: 170, blurb: 'Self-mutating perimeter. Good luck scanning it.' },
      { name: 'Blackwall-5', cost: 38000, value: 280, blurb: 'Military-grade mesh. Most runners won’t bother.' },
      { name: 'Blackwall-6', cost: 210000, value: 440, blurb: 'Sentient ICE. It probes back.' },
    ],
  },
  cooler: {
    id: 'cooler',
    name: 'CRYO LOOP',
    role: 'HEAT CONTROL',
    tagline: 'Cuts the heat every hack generates and bleeds heat faster between jobs.',
    unit: 'heat ×',
    accent: '#d4d4d4',
    icon: 'cooler',
    tiers: [
      { name: 'Stock Fans', cost: 0, value: 1, decay: 0.9, blurb: 'Loud, cheap, barely keeping up.' },
      { name: 'Copper Loop', cost: 40, value: 0.86, decay: 1.1, blurb: 'Less heat per breach and faster cooldown.' },
      { name: 'Vapor Chamber', cost: 240, value: 0.72, decay: 1.4, blurb: 'Serious thermal headroom for serial hackers.' },
      { name: 'Peltier Stack', cost: 1350, value: 0.58, decay: 1.8, blurb: 'Thermoelectric plates. Heat melts away.' },
      { name: 'Phase-Change Sink', cost: 7200, value: 0.45, decay: 2.3, blurb: 'Two-phase coolant. You can almost idle forever.' },
      { name: 'Liquid N₂ Loop', cost: 40000, value: 0.33, decay: 3.0, blurb: 'Boiling nitrogen, whisper-quiet traces.' },
      { name: 'Cryo-Quantum Sink', cost: 220000, value: 0.22, decay: 3.8, blurb: 'Near-zero thermal signature. Ghost-tier.' },
    ],
  },
};

export const HARDWARE_ORDER: HardwareId[] = ['cpu', 'ram', 'firewall', 'cooler'];

/* ------------------------------------------------------------------ */
/*  SOFTWARE                                                           */
/* ------------------------------------------------------------------ */

export type SoftwareBranch = 'OFFENSE' | 'DEFENSE' | 'ECONOMY';
export interface SoftwareTier {
  name: string;
  cost: number;
  value: number;
  blurb: string;
}

export interface SoftwareDef {
  id: SoftwareId;
  name: string;
  branch: SoftwareBranch;
  tagline: string;
  accent: string;
  icon: 'sword' | 'shield' | 'coin';
  /** value is the bonus at the installed tier (tier 0 = 0) */
  tiers: SoftwareTier[];
}

export const SOFTWARE: Record<SoftwareId, SoftwareDef> = {
  exploit: {
    id: 'exploit',
    name: 'EXPLOIT FOUNDRY',
    branch: 'OFFENSE',
    tagline: 'Sharper exploits raise your attack rating. Higher attack = richer targets on the grid.',
    accent: '#c9c9c9',
    icon: 'sword',
    tiers: [
      { name: 'Script Kit', cost: 0, value: 0, blurb: 'Stock scripts. Attack power is just your raw deck.' },
      { name: 'SQL Injection', cost: 8, value: 14, blurb: 'Dumps admin tables for fun and profit. +14 ATK.' },
      { name: 'Kernel Panic Kit', cost: 24, value: 30, blurb: 'Crashes the kernel, walks in through the blue screen. +30 ATK.' },
      { name: 'Zero-Day: NULL', cost: 70, value: 52, blurb: 'Unpatched, unknown, unstoppable. +52 ATK.' },
      { name: 'Quantum Keycrack', cost: 190, value: 82, blurb: 'Factors keys before the handshake finishes. +82 ATK.' },
      { name: 'Neural Fuzz', cost: 520, value: 124, blurb: 'An LLM that dreams in buffer overflows. +124 ATK.' },
    ],
  },
  aegis: {
    id: 'aegis',
    name: 'AEGIS SUITE',
    branch: 'DEFENSE',
    tagline: 'Active counter-intrusion software. Adds flat defense on top of your Blackwall.',
    accent: '#ececec',
    icon: 'shield',
    tiers: [
      { name: 'Not Installed', cost: 0, value: 0, blurb: 'Nothing running. Install a daemon to boost your firewall.' },
      { name: 'Watchdog IDS', cost: 10, value: 24, blurb: 'Sniffs packets and barks at strangers. +24 DEF.' },
      { name: 'Honeypot Mesh', cost: 30, value: 55, blurb: 'Fake vaults that eat probe time. +55 DEF.' },
      { name: 'Encrypted Vault', cost: 85, value: 100, blurb: 'Moving-target encryption for your credits. +100 DEF.' },
      { name: 'Black-Ice Sentinel', cost: 230, value: 170, blurb: 'It does not just block probes. It remembers them. +170 DEF.' },
      { name: 'Zero-Trust Daemon', cost: 620, value: 280, blurb: 'Trusts no packet, no process, no person. +280 DEF.' },
    ],
  },
  laundry: {
    id: 'laundry',
    name: 'LAUNDROMAT',
    branch: 'ECONOMY',
    tagline: 'Layers of shell companies turn idle compute into clean, spendable credits.',
    accent: '#dcdcdc',
    icon: 'coin',
    tiers: [
      { name: 'Not Installed', cost: 0, value: 0, blurb: 'Your mining credits are dirty. Upgrade to clean them.' },
      { name: 'Mixer Node', cost: 12, value: 0.18, blurb: 'A first tumbler for your coins. +18% idle yield.' },
      { name: 'Shell Corp', cost: 36, value: 0.4, blurb: 'Nine letterhead companies, zero employees. +40% idle yield.' },
      { name: 'Cayman Relay', cost: 100, value: 0.7, blurb: 'Credits hop three jurisdictions before lunch. +70% idle yield.' },
      { name: 'Dark Pool', cost: 270, value: 1.1, blurb: 'Your yield now trades in the shadows. +110% idle yield.' },
      { name: 'Ghost Ledger', cost: 720, value: 1.65, blurb: 'The credits exist only when you count them. +165% idle yield.' },
    ],
  },
};

export const SOFTWARE_ORDER: SoftwareId[] = ['exploit', 'aegis', 'laundry'];

/* ------------------------------------------------------------------ */
/*  RUNNER IDENTITIES                                                  */
/* ------------------------------------------------------------------ */

export const RUNNERS: string[] = [
  'null_pointer', 'hex//angel', 'M0TH', 'v1rus_k1ng', 'GhostInTheWyre', 'pl4sm4', 'r00tk1t',
  'Sable', 'dead_pixel', 'Kuro.exe', 'synth_rat', '0xGLITCH', 'NeonWraith', 'p4cket_l0ss',
  'cipher_kid', 'Lucid', 'b1nary_saint', 'wyrmfood', 'Nyx_07', 'crash_override', 'm1dn1ght',
  'TOXIC_TRACE', 'r4t_ch3f', 'VelvetNull', 'segfault_sam', 'kuroshio', 'bitcrush', 'HALCYON',
  's0l0_m0n', 'frostbyte', 'eXile', 'nightjar', 'QUIET//RIOT', 'chalk', 'ovrflw', 'StaticSaint',
  'wraithline', 'f0g', 'LOWBAT', 'glitchmilk', 'R0N1N', 'zero_cool', 'syntax_error', 'moth_to_flame',
  'D4EMON', 'pale_horse', 'xor_cist', 'shellfish', 'n0va_kid', 'deadlock', 'wetware', 'slipstream',
];

export const SIGILS: string[] = ['▚', '◢', '◣', '▞', '░', '▒', '▓', '◈', '◆', '◇', '0x', '//', '$', '§', 'Ø', 'Δ', 'λ', 'Σ', 'Ψ', 'Ω', 'Ξ', '▣', '◉', '▲'];

/** Cohesive neon palette for avatars. */
export const HUES: number[] = [186, 300, 265, 330, 45, 160, 210, 15, 280, 120];

export interface Archetype {
  name: string;
  note: string;
}

export const ARCHETYPES: Archetype[] = [
  { name: 'Script Kiddie', note: 'Runs a cracked rig from a dorm room. Loud, sloppy, lucrative.' },
  { name: 'Grey Hat', note: 'Sells exploits to both sides. Fat wallet, thin firewall.' },
  { name: 'Corp Runner', note: 'Salaryman with a company deck and something to prove.' },
  { name: 'Net Diver', note: 'Lives in the deep web. Hard target, heavy vault.' },
  { name: 'Black-Hat', note: 'Professional. Probably already knows you are reading this.' },
  { name: 'Ghost', note: 'No papers, no prints, no mercy.' },
  { name: 'Data Broker', note: 'Trades in secrets. The vault is full of other people’s credits.' },
  { name: 'Rogue AI', note: 'A loose model with a wallet. It will not hold a grudge. Probably.' },
  { name: 'Fixer', note: 'Connects runners to jobs and skims a little off the top.' },
  { name: 'Null Cultist', note: 'Worships the crash. Encrypts everything twice.' },
  { name: 'Street Samurai', note: 'Chrome-heavy and twitchy. Keeps creds in cold storage.' },
  { name: 'Vault Architect', note: 'Builds ICE for a living. Their own rig is a showroom.' },
];

export const REGIONS: string[] = [
  'Neo-Kyoto', 'Night City', 'Sector 9', 'Lagos Sprawl', 'Chiba-7', 'New Kowloon', 'Port Aurora',
  'Old Berlin', 'Trench 12', 'Vanta', 'Redhook', 'Sino-Siberia', 'Low Orbit', 'San Arcology',
];

export const MAX_HW_LEVEL: Record<HardwareId, number> = {
  cpu: HARDWARE.cpu.tiers.length - 1,
  ram: HARDWARE.ram.tiers.length - 1,
  firewall: HARDWARE.firewall.tiers.length - 1,
  cooler: HARDWARE.cooler.tiers.length - 1,
};

export const MAX_SW_LEVEL: Record<SoftwareId, number> = {
  exploit: SOFTWARE.exploit.tiers.length - 1,
  aegis: SOFTWARE.aegis.tiers.length - 1,
  laundry: SOFTWARE.laundry.tiers.length - 1,
};
