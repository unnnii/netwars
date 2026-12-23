# ZEROTRACE // Idle Netwar

**A monochrome, terminal-flavoured idle hacking game for the browser** — inspired by *Idle CPU*, *Grey Hack*
and Roblox hacking sims. Your rig prints credits while you're gone, you turn them into silicon and exploits,
then breach other runners' vaults for loot while their probes try to breach yours.

Web prototype first, mobile later: the simulation is a pure TypeScript engine with no DOM dependencies,
and the UI is a minimal, instrument-panel React app — black canvas, hairline rules, mono data type and a
simulated multiplayer grid. No backend required.

![ZEROTRACE — The Grid](docs/screenshots/grid.jpg)

## Screenshots

| Your Rig | Software |
| --- | --- |
| ![Rig view](docs/screenshots/rig.jpg) | ![Software view](docs/screenshots/software.jpg) |

| Defense Grid | Mobile |
| --- | --- |
| ![Defense view](docs/screenshots/defense.jpg) | <img src="docs/screenshots/mobile-grid.jpg" alt="ZEROTRACE on a phone" width="240"> |

| Runners dock | Signal feed |
| --- | --- |
| ![Runners dock](docs/screenshots/runners.jpg) | ![Signal feed drawer](docs/screenshots/feed.jpg) |

## Highlights

- **One idle loop, two economies.** Compute mints **credits** every second (online or offline); **data** comes
  from successful intrusions and repelled probes, and unlocks software upgrades.
- **ScanLAN live topology map.** The Grid is an interactive subnet map: a central *YOUR RIG* core, nine
  runner nodes around it with animated breach / rebuild / probe links, a slow sweep, filter chips
  (`ALL / OPEN / ACTIVE / REBUILD`) and a zoom stack. Click any node to open its floating target dossier and
  breach; red diamond **incoming-probe nodes** jump straight to Defense.
- **Surveillance-terminal design.** One monochrome system on `#070707`: bracket-cornered panels with hairline
  rules, uppercase display type (Archivo) and mono data type (IBM Plex Mono), colour reserved for state
  (good / warn / bad / heat). No OS-window chrome — every panel is a flat instrument readout
  (`CPU.SYS`, `ICE.SYS`, `THERMAL.SYS`, `NETMON.EXE`, `AUTH.LOG`…).
- **Bottom dock + signal feed.** The map's lower dock holds **OPERATIONS**, **RUNNERS** and **BRIEF** cards in a
  horizontal strip; the full `SIGNAL.STREAM` terminal slides in as an overlay drawer from any view.
- **Idle-friendly by design.** Autosave every 4 seconds, offline catch-up at 65% for up to 8 hours, in-flight
  intrusions resolve while away, and returning players get a `SESSION.LOG` offline report.
- **Simulated multiplayer.** Nine AI runners with handles, archetypes, regions and sigils rotate on the subnet
  (45–65s), keep a live ambient feed, and launch incoming probes at your rig.
- **Heat & trace risk.** Every intrusion adds heat; a hot rig draws probes faster, and hitting 100% heat
  triggers a trace that seizes 10% of your credits.
- **Synthesised audio.** A tiny WebAudio SFX kit (no audio files) with a mute toggle in the top bar.
- **Responsive.** Full-bleed desktop map with a floating dossier, a compact tablet layout and a phone layout
  with a wrapped HUD, bottom nav, touch-simplified node labels and a full-width feed drawer.

## Run it

Requires Node.js 20.19+ (or 22.12+) for Vite 8.

```bash
npm install
npm run dev        # dev server → http://localhost:5173
npm run build      # typecheck (tsc --noEmit) + production bundle in dist/
npm run preview    # serve the production build → http://localhost:4173
```

## How to play

1. **The Grid** — scan the map, click a runner node, read its dossier (ICE, vault, data, breach odds, operation
   time) and hit **BREACH VAULT**. Intrusions run in the background on their own; watch them in the
   **OPERATIONS** dock tab and abort any that look doomed. A successful hack drains the vault and puts the
   target's ICE into rebuild cooldown; a failed attempt burns 11 base heat and the target cools down for a
   shorter time. Red diamond nodes are **incoming probes** — click one to jump to Defense. The **RUNNERS** tab
   lists every target and the **BRIEF** tab holds the onboarding checklist and field manual.
2. **Rig** — spend credits on hardware:
   **Lattice Core** (idle credits/sec), **Memory Spire** (RAM slots = concurrent intrusions),
   **Blackwall** (defense) and **Cryo Loop** (lower heat per hack + faster passive bleed).
3. **Software** — spend data on **Exploit Foundry** (attack power), **Aegis Suite** (defense) and
   **Laundromat** (idle yield multiplier).
4. **Defense** — incoming probes resolve 6 seconds after they appear. Repel one for **+2 data**; get breached
   and the attacker skims **8–14%** of the credits you're holding. Heat at **100%** completes a trace:
   **10%** of your credits are seized and heat resets to **35%**.

Both trees have full upgrade paths: **7 tiers × 4 hardware lines** and **6 tiers × 3 software branches**.
Higher tiers feed each other (attack scales with CPU level; bigger rigs raise the grid's threat level — and
your loot).

## Mechanics at a glance

| System | Behaviour |
| --- | --- |
| Idle yield | `CPS = CPU compute × (1 + Laundromat bonus)` |
| Attack | `round((12 + Exploit bonus) × (1 + 0.12 × CPU level))` |
| Defense | `Blackwall + Aegis` |
| Breach odds | `clamp(0.5 + 0.9 × (ATK − ICE) / (ATK + ICE), 5%, 95%)` |
| Hack time | `clamp(5 + 4 × ICE / ATK, 6s, 16s)` |
| Repel odds | `clamp(0.5 + 0.9 × (DEF − probe power) / (DEF + probe power), 10%, 97%)` |
| Heat | +7 per clean breach, +11 per burned attempt, × Cryo multiplier; passive bleed every second |
| Heat 100% | Trace completes: −10% held credits, heat set to 35%, rig draws probes faster while hot |
| Probe schedule | One every 12–43s depending on heat (hot rigs draw probes faster), max 2 concurrent, 6s resolve timer |
| Target cooldown | 24–44s after a successful hack, 12–20s after a failed one |
| Offline | Idle yield at 65% for up to 8h; ops resolve, no new probes spawn |

## Project layout

```
src/
  game/            DOM-free simulation core — portable to a server or React Native
    types.ts       GameState, Operation, Incoming, LogEntry, events, reports
    content.ts     hardware/software tiers, runner names, sigils, hues
    stats.ts       derived stats, combat formulas, number/time formatters
    engine.ts      pure-ish engine: advance(), start/abort, buy*, catchUp(), save validation
    save.ts        localStorage persistence + offline catch-up on load
    store.ts       Zustand store — the only place the engine is wired to the UI
    audio.ts       oscillator SFX, unlocked on first gesture
  state/uiStore.ts view, boot, feed drawer, mute, offline report, toasts
  components/      BootScreen, TopBar, NavRail, Terminal, GridView (ScanLAN map + dossier + dock),
                   RigView, SoftwareView, DefenseView, OfflineModal, ToastHost, Icon,
                   ui primitives (ViewHead, Panel / PanelHead, Sigil, SegBar, MiniStat)
  styles/          base (tokens, panels, buttons), shell (topbar, rail, feed drawer),
                   views-grid, views-rig, views-defense, overlays, responsive
docs/screenshots/  README screenshots
```

## Design notes for the next steps

- **Simulated multiplayer → real multiplayer.** Bots live in `engine.ts` (`rotateTargets`, `ambientLog`,
  `spawnIncoming`, `resolveIncoming`). The UI only consumes `GameState` and engine actions, so a real server can
  keep `state.ops` / `incoming` authoritative and swap the bot functions for network events: the target list
  becomes other players' snapshots and PvP operations resolve server-side. Targets already carry everything a
  defending player needs (handle, sigil, hue, defense, vault, data).
- **Mobile (Android / iOS).** Logic and styling are pure web, so wrap `dist/` with Capacitor (or similar).
  Viewport meta, `100dvh` layout, safe-area inset, bottom nav, clamped HUD strip and touch-friendly controls
  are already in place.
- **Persistence.** Save key `zerotrace.save.v1`, `version: 1` with validation on load; saves run every 4s and
  when the tab is hidden. Tuning lives in `engine.ts` constants and `content.ts` tier tables.
- **No runtime dependencies beyond React + Zustand.** Animation is plain CSS and inline SVG, so the bundle
  stays small and portable.

## Roadmap ideas

- Server-authoritative PvP: real players as grid targets, asynchronous intrusions, leaderboard.
- More target archetypes and escalations (counter-intrusions, honeypots, contracts).
- Prestige / new shell, lore-driven zones beyond the local `/24`.
- Capacitor builds for Android and iOS with haptics and app-icon theming.

## Credits

Built as a web prototype with Vite, React, TypeScript and Zustand. Inspired by *Idle CPU*, *Grey Hack* and
Roblox hacking simulators — not affiliated with any of them. All names, handles and logs are fictional.
