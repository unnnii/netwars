import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { initAudio, playSfx } from '../game/audio';
import {
  HARDWARE,
  HARDWARE_ORDER,
  MAX_HW_LEVEL,
  MAX_SW_LEVEL,
  SOFTWARE,
  SOFTWARE_ORDER,
} from '../game/content';
import type { HardwareId, SoftwareId } from '../game/types';
import {
  clamp,
  fmtCompact,
  fmtCredits,
  fmtSpan,
  fmtTime,
  getStats,
  getTelemetry,
  logGauge,
  repelChance,
  TELEMETRY_PEAK,
} from '../game/stats';
import { useGame } from '../game/store';
import type { ViewId } from '../game/types';
import { useUi } from '../state/uiStore';
import { Icon, type IconName } from './Icon';
import { Panel } from './ui';

/* ------------------------------------------------------------------ */
/*  CONSTANTS                                                          */
/* ------------------------------------------------------------------ */

const FLOW_SAMPLES = 44;
const FLOW_TICK_MS = 700;

/** Session-local rolling history of idle yield (¢/s) for the flow chart. */
let flowBuf: number[] = [];

function recordFlow(cps: number): void {
  if (flowBuf.length === 0) {
    for (let i = 0; i < FLOW_SAMPLES; i++) flowBuf.push(cps);
  } else {
    flowBuf.push(cps);
    if (flowBuf.length > FLOW_SAMPLES) flowBuf = flowBuf.slice(-FLOW_SAMPLES);
  }
}

const HW_CODE: Record<HardwareId, string> = {
  cpu: 'CPU.SYS',
  ram: 'RAM.SYS',
  firewall: 'ICE.SYS',
  cooler: 'COOL.SYS',
};

const TOOL_ICON: Record<HardwareId | SoftwareId, IconName> = {
  cpu: 'cpu',
  ram: 'ram',
  firewall: 'shield',
  cooler: 'cooler',
  exploit: 'sword',
  aegis: 'shield',
  laundry: 'coin',
};

/** Mesh layout in a 540 × 272 coordinate space. */
const MESH_W = 540;
const MESH_H = 272;
const MESH_CORE = { x: 270, y: 128 };
interface MeshNode {
  id: HardwareId | SoftwareId;
  kind: 'hw' | 'sw';
  x: number;
  y: number;
  labelAbove: boolean;
}
const MESH_NODES: MeshNode[] = [
  { id: 'cpu', kind: 'hw', x: 122, y: 62, labelAbove: true },
  { id: 'ram', kind: 'hw', x: 270, y: 38, labelAbove: true },
  { id: 'cooler', kind: 'hw', x: 418, y: 62, labelAbove: true },
  { id: 'firewall', kind: 'hw', x: 486, y: 134, labelAbove: false },
  { id: 'aegis', kind: 'sw', x: 418, y: 208, labelAbove: false },
  { id: 'laundry', kind: 'sw', x: 270, y: 226, labelAbove: false },
  { id: 'exploit', kind: 'sw', x: 122, y: 208, labelAbove: false },
];

function serverClass(hwLevels: number): string {
  if (hwLevels <= 0) return 'BASIC_NODE';
  if (hwLevels <= 5) return 'RIG_NODE';
  if (hwLevels <= 11) return 'TOWER_NODE';
  return 'QUANTUM_NODE';
}

function hwSummary(id: HardwareId, value: number, decay?: number): string {
  if (id === 'cooler') return `×${value.toFixed(2)} HEAT · ${(decay ?? 0).toFixed(1)}/s BLEED`;
  return `${value} ${HARDWARE[id].unit.toUpperCase()}`;
}

function nextEffect(
  id: HardwareId,
  nextValue: number,
  nextDecay: number | undefined,
  economyMult: number,
  curValue: number,
): string {
  switch (id) {
    case 'cpu': {
      const gain = (nextValue - curValue) * economyMult;
      return `+${gain < 10 ? gain.toFixed(1) : Math.round(gain)} ¢/s IDLE`;
    }
    case 'ram':
      return `+${nextValue - curValue} SLOT${nextValue - curValue === 1 ? '' : 'S'} · MORE OPS`;
    case 'firewall':
      return `+${nextValue - curValue} DEF`;
    case 'cooler':
      return `HEAT ×${nextValue.toFixed(2)} · ${(nextDecay ?? 0).toFixed(1)}/s BLEED`;
  }
}

/* ------------------------------------------------------------------ */
/*  LIVE FLOW CHART                                                    */
/* ------------------------------------------------------------------ */

const CH_W = 620;
const CH_H = 168;
const CH_PAD_X = 14;
const CH_PAD_TOP = 16;
const CH_PAD_BOTTOM = 18;

function FlowChart({ samples, cps }: { samples: number[]; cps: number }) {
  const n = Math.max(2, samples.length);
  const data = samples.length >= 2 ? samples : [cps, cps];
  const maxV = Math.max(1, ...data, cps) * 1.12;
  const peak = Math.max(...data, cps);
  const innerW = CH_W - CH_PAD_X * 2;
  const innerH = CH_H - CH_PAD_TOP - CH_PAD_BOTTOM;
  const xAt = (i: number) => CH_PAD_X + (i * innerW) / (n - 1);
  const yAt = (v: number) => CH_PAD_TOP + innerH - (v / maxV) * innerH;

  let line = `M ${xAt(0).toFixed(1)} ${yAt(data[0]).toFixed(1)}`;
  for (let i = 1; i < data.length; i++) {
    line += ` H ${xAt(i).toFixed(1)} V ${yAt(data[i]).toFixed(1)}`;
  }
  const area = `${line} V ${CH_PAD_TOP + innerH} H ${CH_PAD_X} Z`;
  const lastX = xAt(data.length - 1);
  const lastY = yAt(data[data.length - 1]);

  const grid = [0, 0.33, 0.66, 1].map((t) => CH_PAD_TOP + innerH * t);

  return (
    <svg
      className="flow-svg"
      viewBox={`0 0 ${CH_W} ${CH_H}`}
      role="img"
      aria-label={`Idle yield over the last ${FLOW_SAMPLES} samples: now ${cps.toFixed(1)} credits per second, peak ${peak.toFixed(1)}.`}
    >
      <defs>
        <linearGradient id="flow-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--cyan)" stopOpacity="0.2" />
          <stop offset="100%" stopColor="var(--cyan)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="flow-line" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--amber)" />
          <stop offset="100%" stopColor="var(--cyan)" />
        </linearGradient>
      </defs>

      {grid.map((y) => (
        <line key={y} className="flow-grid" x1={CH_PAD_X} x2={CH_W - CH_PAD_X} y1={y} y2={y} />
      ))}

      <path d={area} fill="url(#flow-area)" />
      <path d={line} className="flow-line" stroke="url(#flow-line)" />
      <circle cx={lastX} cy={lastY} r="7" className="flow-ping" />
      <circle cx={lastX} cy={lastY} r="3" className="flow-dot" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  HOME / SERVER CONTROL DECK                                         */
/* ------------------------------------------------------------------ */

export function HomeView() {
  const st = useGame((s) => s.state);
  const buyHw = useGame((s) => s.buyHw);
  const buySw = useGame((s) => s.buySw);
  const setView = useUi((s) => s.setView);

  const stats = getStats(st.hardware, st.software);
  const tm = getTelemetry(st.hardware, st.software);
  const heat = Math.min(100, Math.round(st.heat));
  const probes = st.incoming.length;
  const breachOdds = clamp(1 - repelChance(stats.defense, stats.threatBase), 0, 1);
  const loadPct = Math.min(100, Math.round(12 + (st.ops.length / Math.max(1, stats.slots)) * 76));

  const hwOwned = HARDWARE_ORDER.filter((id) => st.hardware[id] > 0).length;
  const swOwned = SOFTWARE_ORDER.filter((id) => st.software[id] > 0).length;
  const toolsOwned = hwOwned + swOwned;
  const toolsTotal = HARDWARE_ORDER.length + SOFTWARE_ORDER.length;

  const [flow, setFlow] = useState<number[]>(() => {
    recordFlow(stats.cps);
    return flowBuf.slice();
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      const s = useGame.getState().state;
      recordFlow(getStats(s.hardware, s.software).cps);
      setFlow(flowBuf.slice());
    }, FLOW_TICK_MS);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    recordFlow(stats.cps);
    setFlow(flowBuf.slice());
  }, [stats.cps]);

  const logRef = useRef<HTMLDivElement>(null);
  const recentLog = st.log.slice(-9);
  const lastLogId = recentLog.length > 0 ? recentLog[recentLog.length - 1].id : 0;
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lastLogId]);

  const go = (view: ViewId) => {
    initAudio();
    playSfx('click');
    setView(view);
  };

  const openMesh = (view: ViewId) => {
    initAudio();
    playSfx('click');
    setView(view);
  };

  const statusText = probes > 0 ? 'UNDER_PROBE' : st.ops.length > 0 ? 'COMPROMISING' : 'IDLE_FARMING';
  const statusTone = probes > 0 ? 'bad' : st.ops.length > 0 ? 'warn' : 'good';

  const allocation: Array<{ label: string; value: string; pct: number; tone?: 'good' | 'warn' | 'bad' }> = [
    { label: 'CPU_LOAD', value: `${loadPct}%`, pct: loadPct / 100 },
    {
      label: 'RAM_SLOTS',
      value: `${st.ops.length} / ${stats.slots} ACTIVE`,
      pct: clamp(st.ops.length / Math.max(1, stats.slots), 0, 1),
    },
    {
      label: 'IDLE_BANDWIDTH',
      value: `${fmtCompact(stats.cps, 1)} ¢/s`,
      pct: logGauge(stats.cps, TELEMETRY_PEAK.compute),
    },
    {
      label: 'ENCRYPTION',
      value: `ICE ${stats.defense} · ${probes > 0 ? 'PROBED' : 'ARMED'}`,
      pct: logGauge(stats.defense, TELEMETRY_PEAK.defenseLevel),
    },
  ];

  return (
    <div className="view home-view dash">
      <header className="dash-head">
        <h1 className="dash-title">
          <i className={`dash-led ${statusTone}`} aria-hidden="true" />
          SERVER_01 <span>//</span> <b>{serverClass(stats.hwLevels)}</b>
        </h1>
        <div className="dash-meta">
          <span className="dash-credits">{fmtCredits(st.credits)}</span>
          <span className="dash-rate">+{fmtCompact(stats.cps, 1)}/s</span>
          <span className="dash-kv">
            TOOLS: <b>{toolsOwned}/{toolsTotal}</b>
          </span>
          <span className="dash-kv">
            SYS_LOAD: <b>{loadPct}%</b>
          </span>
          <span className="dash-kv">
            THREAT_LVL: <b>{Math.round(breachOdds * 100)}%</b>
          </span>
        </div>
      </header>

      <div className="dash-grid">
        {/* ---------------- LEFT: SERVER UPGRADE TOOLS ---------------- */}
        <Panel
          label="SERVER_TOOLS"
          title="UPGRADES"
          className="dash-tools"
          bodyClassName="tools-body"
          right={<span className="panel-tag">{stats.hwLevels} LVL</span>}
        >
          <div className="tool-list">
            {HARDWARE_ORDER.map((id, i) => {
              const def = HARDWARE[id];
              const level = st.hardware[id];
              const max = MAX_HW_LEVEL[id];
              const cur = def.tiers[level];
              const next = def.tiers[level + 1];
              const affordable = Boolean(next && st.credits >= next.cost);
              const pct = next ? clamp(st.credits / next.cost, 0, 1) * 100 : 100;
              return (
                <article
                  key={id}
                  className={`tool-card tone-${id}${affordable ? ' is-ready' : ''}${!next ? ' is-max' : ''}`}
                >
                  <div className="tool-top">
                    <span className="tool-code">
                      TOOL_{String(i + 1).padStart(2, '0')}: {HW_CODE[id]}
                    </span>
                    <span className="tool-lvl">
                      LVL {level}<small>/{max}</small>
                    </span>
                  </div>
                  <div className="tool-name">
                    <b>{def.name}</b>
                    <small>{def.role}</small>
                  </div>
                  <div className="tool-fx">
                    {next ? (
                      <>
                        <span className="tool-cur">{hwSummary(id, cur.value, cur.decay)}</span>
                        <span className="tool-next">
                          → {nextEffect(id, next.value, next.decay, stats.economyMult, cur.value)}
                        </span>
                      </>
                    ) : (
                      <span className="tool-next">MAXED · {hwSummary(id, cur.value, cur.decay)}</span>
                    )}
                  </div>
                  {next ? (
                    <>
                      <div className="tool-prog" aria-hidden="true">
                        <i style={{ width: `${pct}%` }} />
                      </div>
                      <button
                        type="button"
                        className={`btn tool-buy${affordable ? ' is-ready' : ' is-poor'}`}
                        onClick={() => buyHw(id)}
                        disabled={!affordable}
                        aria-label={`Upgrade ${def.name} to ${next.name} for ${next.cost} credits. ${nextEffect(id, next.value, next.decay, stats.economyMult, cur.value)}.`}
                      >
                        <span className="btn-fill" style={{ width: `${pct}%` }} aria-hidden="true" />
                        <span className="btn-label">
                          <Icon name="bolt" size={13} />
                          <span>UPGRADE ×1</span>
                          <b>{fmtCredits(next.cost)}</b>
                        </span>
                      </button>
                    </>
                  ) : (
                    <div className="maxed-tag sm">
                      <Icon name="check" size={13} /> TOOL FULLY UPGRADED
                    </div>
                  )}
                </article>
              );
            })}
          </div>
          <div className="tools-foot">
            <button type="button" className="btn tools-link" onClick={() => go('rig')}>
              <span className="btn-label">
                <Icon name="cpu" size={13} />
                <span>RIG BAY</span>
              </span>
            </button>
            <button type="button" className="btn tools-link" onClick={() => go('software')}>
              <span className="btn-label">
                <Icon name="code" size={13} />
                <span>SOFTWARE</span>
                <b>{st.data} DATA</b>
              </span>
            </button>
          </div>
        </Panel>

        {/* ---------------- CENTER TOP: LIVE FLOW RATE ---------------- */}
        <Panel
          label="NETWORK_TELEMETRY"
          title="LIVE_FLOW_RATE"
          className="dash-flow"
          bodyClassName="flow-body"
          right={<span className="panel-tag live"><i className="online-dot" aria-hidden="true" /> LIVE</span>}
        >
          <div className="flow-readout" aria-hidden="true">
            <span>
              <i className="flow-tri" /> PEAK: {fmtCompact(Math.max(...flow, stats.cps), 1)} ¢/s
            </span>
            <span>
              <i className="flow-dot-sm" /> NOW: {fmtCompact(stats.cps, 1)} ¢/s
            </span>
            <span>
              <i className="flow-diamond" /> CLOCK: {tm.clockGHz.toFixed(1)} GHz
            </span>
          </div>
          <FlowChart samples={flow} cps={stats.cps} />
          <footer className="flow-foot">
            <span>IDLE COMPUTE FLOW · LAST {FLOW_SAMPLES} SAMPLES</span>
            <span>
              POWER DRAW {tm.powerDraw} W · HEAT {heat}%
            </span>
          </footer>
        </Panel>

        {/* ---------------- CENTER BOTTOM: TOOL MESH ---------------- */}
        <Panel
          label="CORE_GATEWAY"
          title="TOOL_MESH"
          className="dash-mesh"
          bodyClassName="mesh-body"
          right={
            <span className="panel-tag live">
              <i className="online-dot" aria-hidden="true" /> SYNCED
            </span>
          }
        >
          <div className="mesh-wrap">
            <svg
              className="mesh-svg"
              viewBox={`0 0 ${MESH_W} ${MESH_H}`}
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <ellipse
                cx={MESH_CORE.x}
                cy={MESH_CORE.y}
                rx="204"
                ry="98"
                className="mesh-ring"
              />
              <ellipse
                cx={MESH_CORE.x}
                cy={MESH_CORE.y}
                rx="150"
                ry="72"
                className="mesh-ring mesh-ring-2"
              />
              {MESH_NODES.map((n) => {
                const installed =
                  n.kind === 'hw' || st.software[n.id as SoftwareId] > 0;
                return (
                  <line
                    key={n.id}
                    x1={MESH_CORE.x}
                    y1={MESH_CORE.y}
                    x2={n.x}
                    y2={n.y}
                    className={`mesh-link ${installed ? 'on' : 'off'}`}
                  />
                );
              })}
            </svg>

            <button
              type="button"
              className="mesh-core"
              style={{ left: `${(MESH_CORE.x / MESH_W) * 100}%`, top: `${(MESH_CORE.y / MESH_H) * 100}%` }}
              onClick={() => openMesh('rig')}
              aria-label={`Server core, hardware level ${stats.hwLevels}. Open rig.`}
            >
              <span className="mesh-core-box">
                <Icon name="cpu" size={20} />
              </span>
              <span className="mesh-core-label">
                SERVER CORE <b>LVL {stats.hwLevels}</b>
              </span>
            </button>

            {MESH_NODES.map((n) => {
              const isHw = n.kind === 'hw';
              const def = isHw ? HARDWARE[n.id as HardwareId] : SOFTWARE[n.id as SoftwareId];
              const level = isHw ? st.hardware[n.id as HardwareId] : st.software[n.id as SoftwareId];
              const max = isHw ? MAX_HW_LEVEL[n.id as HardwareId] : MAX_SW_LEVEL[n.id as SoftwareId];
              const active = isHw || level > 0;
              const shortName = n.id === 'firewall' ? 'ICE' : n.id === 'cooler' ? 'COOL' : n.id.toUpperCase();
              return (
                <button
                  key={n.id}
                  type="button"
                  className={`mesh-node${active ? ' on' : ' off'}${n.labelAbove ? ' label-above' : ''}`}
                  style={{
                    left: `${(n.x / MESH_W) * 100}%`,
                    top: `${(n.y / MESH_H) * 100}%`,
                    '--accent': def.accent,
                  } as CSSProperties}
                  onClick={() => openMesh(isHw ? 'rig' : 'software')}
                  aria-label={`${def.name}, level ${level} of ${max}. ${active ? 'Installed' : 'Not installed'}. Open ${isHw ? 'rig' : 'software'}.`}
                >
                  <span className="mesh-box">
                    <Icon name={TOOL_ICON[n.id]} size={16} />
                  </span>
                  <span className="mesh-label">
                    {shortName} <b>L{level}</b>
                  </span>
                </button>
              );
            })}
          </div>
          <footer className="mesh-foot">
            <span className="mesh-foot-item">
              <i className="online-dot" aria-hidden="true" /> CORE_GATEWAY: {toolsOwned > 0 ? 'ONLINE' : 'STOCK'}
            </span>
            <span className="mesh-foot-item">
              {probes > 0 ? (
                <>
                  <i className="blink-dot red" aria-hidden="true" /> THREAT: <b className="tone-bad">ALERT · {probes} PROBE{probes > 1 ? 'S' : ''}</b>
                </>
              ) : (
                <>
                  <i className="online-dot" aria-hidden="true" /> THREAT: <b className="tone-good">NOMINAL</b>
                </>
              )}
            </span>
          </footer>
        </Panel>

        {/* ---------------- RIGHT TOP: RESOURCE ALLOCATION ---------------- */}
        <Panel
          label="RESOURCE"
          title="ALLOCATION"
          className="dash-alloc"
          bodyClassName="alloc-body"
        >
          <div className="alloc-list">
            {allocation.map((row) => (
              <div key={row.label} className="alloc-row">
                <div className="alloc-top">
                  <span>{row.label}</span>
                  <b>{row.value}</b>
                </div>
                <div
                  className="alloc-bar"
                  role="progressbar"
                  aria-label={row.label}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(row.pct * 100)}
                >
                  <i style={{ width: `${clamp(row.pct, 0, 1) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Panel>

        {/* ---------------- RIGHT BOTTOM: LIVE SYSTEM LOG ---------------- */}
        <Panel
          label="SYSTEM_LOG"
          title="STREAM_LIVE"
          className="dash-log"
          bodyClassName="dashlog-body"
          right={<span className="panel-tag">{st.log.length} EVT</span>}
        >
          <div className="dashlog-lines" ref={logRef} role="log" aria-label="Live system log">
            {recentLog.map((e) => (
              <p key={e.id} className={`dashlog-line k-${e.kind}`}>
                <span className="dashlog-mark" aria-hidden="true">&gt;</span>
                <span className="dashlog-time">[{fmtTime(e.ts)}]</span>
                <span className="dashlog-text">{e.text}</span>
              </p>
            ))}
          </div>
          <div className="dashlog-prompt" aria-hidden="true">
            <span>&gt;</span>
            <i />
          </div>
        </Panel>
      </div>

      {/* ---------------- BOTTOM STATUS STRIP ---------------- */}
      <footer className="dash-status">
        <div className="dash-status-info">
          <span className="dash-status-item">
            STATUS: <b className={`tone-${statusTone}`}>{statusText}</b>
          </span>
          <span className="dash-status-item">
            UPTIME: <b>{fmtSpan(st.clock)}</b>
          </span>
          <span className="dash-status-item">
            HEAT: <b>{heat}%</b>
          </span>
          <span className="dash-status-item dash-status-tail">
            SERVER_01 // OPERATOR@ROOT // v0.1
          </span>
        </div>
        <div className="dash-status-actions">
          <button
            type="button"
            className={`btn dash-act${probes > 0 ? ' is-alert' : ' is-ready'}`}
            onClick={() => go('defense')}
          >
            <span className="btn-label">
              {probes > 0 ? <Icon name="warning" size={13} /> : <Icon name="shield" size={13} />}
              <span>DEFENSE{probes > 0 ? ` · ${probes}` : ''}</span>
            </span>
          </button>
          <button type="button" className="btn dash-act is-ready dash-act-grid" onClick={() => go('grid')}>
            <span className="btn-label">
              <Icon name="target" size={13} />
              <span>ENTER THE GRID</span>
              <b>→</b>
            </span>
          </button>
        </div>
      </footer>
    </div>
  );
}
