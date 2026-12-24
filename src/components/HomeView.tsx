import { useEffect, useState, type CSSProperties } from 'react';
import {
  getStats,
  getTelemetry,
  logGauge,
  TELEMETRY_PEAK,
} from '../game/stats';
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

const CH_W = 900;
const CH_H = 196;
const CH_PAD_X = 6;
const CH_PAD_TOP = 12;
const CH_PAD_BOTTOM = 10;

function PowerChart({ samples }: { samples: number[] }) {
  const data = samples.length >= 2 ? samples : [samples[0] ?? 0, samples[0] ?? 0];
  const n = data.length;
  const maxV = Math.max(1, ...data) * 1.28;
  const peak = Math.max(...data);
  const innerW = CH_W - CH_PAD_X * 2;
  const innerH = CH_H - CH_PAD_TOP - CH_PAD_BOTTOM;
  const xAt = (i: number) => CH_PAD_X + (i * innerW) / (n - 1);
  const yAt = (v: number) => CH_PAD_TOP + innerH - (v / maxV) * innerH;

  let line = `M ${xAt(0).toFixed(1)} ${yAt(data[0]).toFixed(1)}`;
  for (let i = 1; i < n; i++) {
    line += ` H ${xAt(i).toFixed(1)} V ${yAt(data[i]).toFixed(1)}`;
  }
  const area = `${line} V ${CH_PAD_TOP + innerH} H ${CH_PAD_X} Z`;
  const lastX = xAt(n - 1);
  const lastY = yAt(data[n - 1]);
  const floorY = CH_PAD_TOP + innerH;

  const rows = [0, 0.25, 0.5, 0.75, 1].map((t) => CH_PAD_TOP + innerH * t);
  const cols = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => CH_PAD_X + innerW * t);

  return (
    <svg
      className="power-svg"
      viewBox={`0 0 ${CH_W} ${CH_H}`}
      role="img"
      aria-label={`Core power draw over the last ${DRAW_SAMPLES} samples: now ${data[n - 1]} watts, peak ${peak} watts.`}
    >
      <defs>
        <linearGradient id="draw-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.2" />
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
      <line
        className="power-cursor"
        x1={lastX}
        x2={lastX}
        y1={CH_PAD_TOP}
        y2={floorY}
      />
      <circle cx={lastX} cy={lastY} r="7" className="power-ping" />
      <circle cx={lastX} cy={lastY} r="3" className="power-dot" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  HOME / CORE POWER DRAW                                             */
/* ------------------------------------------------------------------ */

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

  const parts = [
    { key: 'base', label: 'BASE', w: 18 },
    { key: 'compute', label: 'COMPUTE', w: stats.compute * 4.2 },
    { key: 'memory', label: 'MEMORY', w: stats.slots * 3 },
    { key: 'ice', label: 'ICE', w: st.hardware.firewall * 6 },
    { key: 'cooling', label: 'COOLING', w: st.hardware.cooler * 5 },
  ];
  const totalRaw = parts.reduce((sum, p) => sum + p.w, 0);

  return (
    <div className="view home-view power-view">
      <section className="power-panel" aria-label="Core power draw">
        <header className="power-head">
          <span className="eyebrow">
            <i className="online-dot" aria-hidden="true" /> CORE_TELEMETRY
          </span>
          <span className="power-node">
            SERVER_01 <i>//</i> <b>{serverClass(stats.hwLevels)}</b>
          </span>
        </header>

        <div className="power-hero">
          <div
            className="power-core"
            style={{ '--pulse-dur': `${pulseDur}s` } as CSSProperties}
            aria-hidden="true"
          >
            <span className="power-orbit" />
            <span className="power-ring r1" />
            <span className="power-ring r2" />
            <span className="power-ring r3" />
            <span className="power-core-box">
              <Icon name="cpu" size={30} />
            </span>
          </div>

          <div className="power-readout">
            <h1 className="power-kicker">CORE POWER DRAW</h1>
            <div
              className="power-value"
              role="status"
              aria-label={`Core power draw ${draw} watts`}
            >
              <b>{draw}</b>
              <span>W</span>
            </div>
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
                RIG CEILING <b>{ceiling} W</b>
              </span>
            </div>
          </div>
        </div>

        <section className="power-scope" aria-label="Live power draw trace">
          <header className="power-scope-head">
            <span>
              LIVE_DRAW <i>//</i> LAST {DRAW_SAMPLES} SAMPLES
            </span>
            <span className="power-scope-meta">
              <span>
                NOW <b>{draw} W</b>
              </span>
              <span>
                PEAK <b>{peak} W</b>
              </span>
            </span>
          </header>
          <PowerChart samples={hist} />
        </section>

        <section className="power-parts" aria-label="Power draw breakdown">
          <div className="power-stack" aria-hidden="true">
            {parts.map(
              (p) =>
                p.w > 0 && (
                  <i
                    key={p.key}
                    data-part={p.key}
                    style={{ width: `${(p.w / totalRaw) * 100}%` }}
                  />
                ),
            )}
          </div>
          <ul className="power-legend">
            {parts.map((p) => (
              <li
                key={p.key}
                data-part={p.key}
                className={p.w <= 0 ? 'is-zero' : undefined}
              >
                <i className="power-swatch" aria-hidden="true" />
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
