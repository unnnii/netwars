import { getStats, getTelemetry } from '../game/stats';
import { useGame } from '../game/store';
import { HardwareTiles } from './HardwareTiles';
import { serverClass, usePowerTrace } from './usePowerTrace';

/* ------------------------------------------------------------------ */
/*  SERVER ART — line-art tower, power trace live on its screen        */
/* ------------------------------------------------------------------ */

const SPARK_N = 16;

function sparkPoints(samples: number[]): { x: number; y: number }[] {
  const data = samples.slice(-SPARK_N);
  const n = Math.max(2, data.length);
  const lo = Math.min(...data);
  const hi = Math.max(...data);
  const span = hi - lo;
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const v = data[Math.min(i, data.length - 1)];
    const x = 78 + (i * 84) / (n - 1);
    const y = span <= 0 ? 74 : 92 - ((v - lo) / span) * 36;
    pts.push({ x, y });
  }
  return pts;
}

function ServerArt({ samples }: { samples: number[] }) {
  const pts = sparkPoints(samples.length ? samples : [0, 0]);
  const line = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const last = pts[pts.length - 1];

  const bays = [120, 146, 172];
  const vents: { x: number; y: number }[] = [];
  for (let c = 0; c < 6; c++) {
    for (let r = 0; r < 2; r++) vents.push({ x: 84 + c * 10.5, y: 212 + r * 12 });
  }

  return (
    <svg viewBox="0 0 240 282" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="srv-body-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#181818" />
          <stop offset="100%" stopColor="#0b0b0b" />
        </linearGradient>
      </defs>

      {/* cables */}
      <path d="M54 140C32 140 34 169 18 177" className="srv-cable" />
      <circle cx="16.5" cy="177.5" r="2.8" className="srv-cable-end" />
      <path d="M186 154C208 154 206 183 222 191" className="srv-cable" />
      <circle cx="223.5" cy="191.5" r="2.8" className="srv-cable-end" />

      {/* feet */}
      <rect x="78" y="248" width="24" height="10" rx="4" className="srv-foot" />
      <rect x="138" y="248" width="24" height="10" rx="4" className="srv-foot" />

      {/* tower */}
      <rect x="54" y="22" width="132" height="230" rx="24" className="srv-body" />

      {/* screen — live power trace */}
      <rect x="72" y="40" width="96" height="66" rx="12" className="srv-screen" />
      <path d={line} className="srv-spark" />
      <circle cx={last.x} cy={last.y} r="2.4" className="srv-spark-dot" />

      {/* drive bays */}
      {bays.map((y, i) => (
        <g key={y}>
          <rect x="72" y={y} width="96" height="18" rx="6" className="srv-bay" />
          <path d={`M82 ${y + 9}h34`} className="srv-bay-bar" />
          <circle
            cx="147"
            cy={y + 9}
            r="2.4"
            className={`srv-led ${i === 1 ? 'lo' : ''}`}
            style={{ animationDelay: `${i * 0.7}s` }}
          />
          <circle cx="159" cy={y + 9} r="2.4" className="srv-led-off" />
        </g>
      ))}

      {/* vents + power light */}
      {vents.map((v, i) => (
        <circle key={i} cx={v.x} cy={v.y} r="1.3" className="srv-vent" />
      ))}
      <circle cx="160" cy="218" r="7" className="srv-pwr-ring" />
      <circle cx="160" cy="218" r="2.2" className="srv-pwr" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  HOME — server hero + upgrades                                      */
/* ------------------------------------------------------------------ */

export function HomeView() {
  const st = useGame((s) => s.state);
  const stats = getStats(st.hardware, st.software);
  const tm = getTelemetry(st.hardware, st.software);
  const draw = tm.powerDraw;
  const hist = usePowerTrace(draw);

  return (
    <div className="view home-view">
      <section className="server" aria-label="Server">
        <header className="server-head">
          <span className="overline">
            <i className="live-dot" aria-hidden="true" />
            SERVER_01
          </span>
          <span className="server-node">{serverClass(stats.hwLevels)}</span>
        </header>

        <div className="server-hero">
          <div className="server-art">
            <ServerArt samples={hist} />
          </div>
          <div className="server-power" role="status" aria-label={`Core power draw ${draw} watts`}>
            <span className="server-power-caption">CORE POWER DRAW</span>
            <b className="server-power-value">
              {draw}
              <span>W</span>
            </b>
          </div>
        </div>
      </section>

      <section className="upgrades" aria-label="Upgrades">
        <header className="upgrades-head">
          <span className="overline">UPGRADES</span>
          <span className="view-meta">{stats.hwLevels} LV</span>
        </header>
        <HardwareTiles />
      </section>
    </div>
  );
}
