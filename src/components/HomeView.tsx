import { useEffect, useState, type CSSProperties } from 'react';
import { getStats, getTelemetry, logGauge, TELEMETRY_PEAK } from '../game/stats';
import { useGame } from '../game/store';
import { Icon } from './Icon';

/* ------------------------------------------------------------------ */
/*  CONSTANTS                                                          */
/* ------------------------------------------------------------------ */

const DRAW_SAMPLES = 56;
const DRAW_TICK_MS = 600;

/** Session-local rolling history of core power draw (watts). */
let drawBuf: number[] = [];

function recordDraw(watts: number): void {
  if (drawBuf.length === 0) {
    for (let i = 0; i < DRAW_SAMPLES; i++) drawBuf.push(watts);
  } else {
    drawBuf.push(watts);
    if (drawBuf.length > DRAW_SAMPLES) drawBuf = drawBuf.slice(-DRAW_SAMPLES);
  }
}

function serverClass(hwLevels: number): string {
  if (hwLevels <= 0) return 'BASIC_NODE';
  if (hwLevels <= 5) return 'RIG_NODE';
  if (hwLevels <= 11) return 'TOWER_NODE';
  return 'QUANTUM_NODE';
}

function fmtW(watts: number): string {
  return Number.isInteger(watts) ? `${watts}` : watts.toFixed(1);
}

/* ------------------------------------------------------------------ */
/*  POWER DRAW TRACE                                                    */
/* ------------------------------------------------------------------ */

const CH_W = 600;
const CH_H = 150;
const CH_PAD_X = 4;
const CH_PAD_TOP = 10;
const CH_PAD_BOTTOM = 8;

function PowerChart({ samples }: { samples: number[] }) {
  const data = samples.length >= 2 ? samples : [samples[0] ?? 0, samples[0] ?? 0];
  const n = data.length;
  const maxV = Math.max(1, ...data) * 1.28;
  const peak = Math.max(...data);
  const innerW = CH_W - CH_PAD_X * 2;
  const innerH = CH_H - CH_PAD_TOP - CH_PAD_BOTTOM;
  const floorY = CH_PAD_TOP + innerH;
  const xAt = (i: number) => CH_PAD_X + (i * innerW) / (n - 1);
  const yAt = (v: number) => CH_PAD_TOP + innerH - (v / maxV) * innerH;

  let line = `M ${xAt(0).toFixed(1)} ${yAt(data[0]).toFixed(1)}`;
  for (let i = 1; i < n; i++) {
    line += ` H ${xAt(i).toFixed(1)} V ${yAt(data[i]).toFixed(1)}`;
  }
  const area = `${line} V ${floorY} H ${CH_PAD_X} Z`;
  const lastX = xAt(n - 1);
  const lastY = yAt(data[n - 1]);

  const rows = [0, 0.5, 1].map((t) => CH_PAD_TOP + innerH * t);
  const cols = [0, 0.25, 0.5, 0.75, 1].map((t) => CH_PAD_X + innerW * t);

  return (
    <svg
      className="power-svg"
      viewBox={`0 0 ${CH_W} ${CH_H}`}
      role="img"
      aria-label={`Core power draw over the last ${DRAW_SAMPLES} samples: now ${data[n - 1]} watts, peak ${peak} watts.`}
    >
      <defs>
        <linearGradient id="draw-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="draw-line" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#8a8a8a" />
          <stop offset="100%" stopColor="#ffffff" />
        </linearGradient>
      </defs>

      {cols.map((x) => (
        <line key={`c${x}`} className="power-tick" x1={x} x2={x} y1={CH_PAD_TOP} y2={floorY} />
      ))}
      {rows.map((y) => (
        <line key={`r${y}`} className="power-grid" x1={CH_PAD_X} x2={CH_W - CH_PAD_X} y1={y} y2={y} />
      ))}

      <path d={area} className="power-area" />
      <path d={line} className="power-line" />
      <line className="power-cursor" x1={lastX} x2={lastX} y1={CH_PAD_TOP} y2={floorY} />
      <circle cx={lastX} cy={lastY} r="7" className="power-ping" />
      <circle cx={lastX} cy={lastY} r="3" className="power-dot" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  HOME / CORE POWER DRAW                                             */
/* ------------------------------------------------------------------ */

const PARTS = [
  { key: 'base', label: 'BASE', color: '#5a5a5a' },
  { key: 'compute', label: 'COMPUTE', color: '#f2f2f2' },
  { key: 'memory', label: 'MEMORY', color: '#a8a8a8' },
  { key: 'ice', label: 'ICE', color: '#7d7d7d' },
  { key: 'cooling', label: 'COOLING', color: '#cfcfcf' },
] as const;

export function HomeView() {
  const st = useGame((s) => s.state);
  const stats = getStats(st.hardware, st.software);
  const tm = getTelemetry(st.hardware, st.software);
  const draw = tm.powerDraw;
  const ceiling = TELEMETRY_PEAK.powerDraw;
  const gauge = logGauge(draw, ceiling);
  const pulseDur = Math.max(0.85, 2.6 - gauge * 1.5);

  const [hist, setHist] = useState<number[]>(() => {
    recordDraw(draw);
    return drawBuf.slice();
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      const s = useGame.getState().state;
      recordDraw(getTelemetry(s.hardware, s.software).powerDraw);
      setHist(drawBuf.slice());
    }, DRAW_TICK_MS);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    recordDraw(draw);
    setHist(drawBuf.slice());
  }, [draw]);

  const peak = Math.max(...hist, draw);

  const raw: Record<string, number> = {
    base: 18,
    compute: stats.compute * 4.2,
    memory: stats.slots * 3,
    ice: st.hardware.firewall * 6,
    cooling: st.hardware.cooler * 5,
  };
  const parts = PARTS.map((p) => ({ ...p, w: raw[p.key] }));
  const totalRaw = parts.reduce((sum, p) => sum + p.w, 0);

  return (
    <div className="view home-view">
      <section className="power" aria-label="Core power draw">
        <header className="power-head">
          <span className="overline">
            <i className="live-dot" aria-hidden="true" />
            SERVER_01
          </span>
          <span className="power-node">{serverClass(stats.hwLevels)}</span>
        </header>

        <div className="power-hero">
          <div
            className="power-core"
            style={{ '--pulse-dur': `${pulseDur}s` } as CSSProperties}
            aria-hidden="true"
          >
            <span className="ring r1" />
            <span className="ring r2" />
            <span className="ring r3" />
            <span className="power-chip">
              <Icon name="cpu" size={28} />
            </span>
          </div>

          <div className="power-readout">
            <p className="power-caption">CORE POWER DRAW</p>
            <h1 className="power-value" role="status" aria-label={`Core power draw ${draw} watts`}>
              <b>{draw}</b>
              <span>W</span>
            </h1>
            <div
              className="power-meter"
              role="meter"
              aria-label="Power draw against full rig ceiling"
              aria-valuemin={0}
              aria-valuemax={ceiling}
              aria-valuenow={draw}
              aria-valuetext={`${draw} watts`}
            >
              <i style={{ width: `${gauge * 100}%` }} />
            </div>
            <div className="power-scale">
              <span>0 W</span>
              <span>
                CEILING <b>{ceiling} W</b>
              </span>
            </div>
          </div>
        </div>

        <section className="chart-card" aria-label="Live power draw trace">
          <header className="chart-head">
            <span className="overline">POWER DRAW</span>
            <span className="chart-meta">
              PEAK <b>{peak} W</b>
            </span>
          </header>
          <PowerChart samples={hist} />
        </section>

        <section className="power-parts" aria-label="Power draw breakdown">
          <div className="power-stack" aria-hidden="true">
            {parts.map(
              (p) =>
                p.w > 0 && (
                  <i key={p.key} style={{ width: `${(p.w / totalRaw) * 100}%`, background: p.color }} />
                ),
            )}
          </div>
          <ul className="power-legend">
            {parts.map((p) => (
              <li key={p.key} className={p.w <= 0 ? 'is-zero' : undefined}>
                <i className="power-swatch" style={{ background: p.color }} aria-hidden="true" />
                <span>{p.label}</span>
                <b>{fmtW(p.w)} W</b>
              </li>
            ))}
          </ul>
        </section>
      </section>
    </div>
  );
}
