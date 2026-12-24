import type { CSSProperties } from 'react';
import { initAudio, playSfx } from '../game/audio';
import { HARDWARE, HARDWARE_ORDER, MAX_HW_LEVEL, SOFTWARE } from '../game/content';
import {
  fmtCompact,
  fmtSpan,
  getStats,
  getTelemetry,
  logGauge,
  TELEMETRY_PEAK,
} from '../game/stats';
import { useGame } from '../game/store';
import type { ViewId } from '../game/types';
import { useUi } from '../state/uiStore';
import { Icon, type IconName } from './Icon';
import { Panel, SegBar, ViewHead } from './ui';

interface Gauge {
  code: string;
  label: string;
  icon: IconName;
  value: string;
  unit: string;
  pct: number;
  accent: 'amber' | 'cyan' | 'violet' | 'aqua' | 'magenta';
  tone?: '' | 'good' | 'warn' | 'bad';
  hint: string;
  foot: string;
}

/** Rates below 1000 keep one decimal so small early values stay readable. */
function fmtRate(n: number): string {
  return n < 1000 ? n.toFixed(1) : fmtCompact(n, 1);
}

export function HomeView() {
  const st = useGame((s) => s.state);
  const setView = useUi((s) => s.setView);
  const stats = getStats(st.hardware, st.software);
  const tm = getTelemetry(st.hardware, st.software);

  const heat = Math.min(100, Math.round(st.heat));
  const heatTone: Gauge['tone'] = heat >= 80 ? 'bad' : heat >= 55 ? 'warn' : '';
  const cpu = HARDWARE.cpu.tiers[st.hardware.cpu];
  const fw = HARDWARE.firewall.tiers[st.hardware.firewall];
  const aegis = SOFTWARE.aegis.tiers[st.software.aegis];
  const cooler = HARDWARE.cooler.tiers[st.hardware.cooler];

  const go = (view: ViewId) => {
    initAudio();
    playSfx('click');
    setView(view);
  };

  const gauges: Gauge[] = [
    {
      code: 'SYS.01',
      label: 'COMPUTE',
      icon: 'data',
      value: fmtRate(tm.compute),
      unit: '¢/s',
      pct: logGauge(tm.compute, TELEMETRY_PEAK.compute),
      accent: 'amber',
      hint: 'IDLE YIELD',
      foot: `×${stats.economyMult.toFixed(2)} LAUNDROMAT`,
    },
    {
      code: 'SYS.02',
      label: 'CLOCK SPEED',
      icon: 'cpu',
      value: tm.clockGHz.toFixed(1),
      unit: 'GHz',
      pct: logGauge(tm.clockGHz, TELEMETRY_PEAK.clockGHz),
      accent: 'cyan',
      hint: cpu.name.toUpperCase(),
      foot: `TIER ${st.hardware.cpu}/${MAX_HW_LEVEL.cpu} · LATTICE CORE`,
    },
    {
      code: 'SYS.03',
      label: 'DEFENSE LEVEL',
      icon: 'shield',
      value: String(tm.defenseLevel),
      unit: 'DEF',
      pct: logGauge(tm.defenseLevel, TELEMETRY_PEAK.defenseLevel),
      accent: 'violet',
      hint: `BLACKWALL ${fw.value} + AEGIS ${aegis.value}`,
      foot: `ICE TIER ${st.hardware.firewall}/${MAX_HW_LEVEL.firewall}`,
    },
    {
      code: 'SYS.04',
      label: 'THERMAL POWER',
      icon: 'cooler',
      value: tm.thermalPower.toFixed(1),
      unit: 'W',
      pct: heat / 100,
      accent: 'aqua',
      tone: heatTone,
      hint: `HEAT LOAD ${heat}%`,
      foot: `${cooler.name.toUpperCase()} · BLEED ${stats.heatDecay.toFixed(1)}/s`,
    },
    {
      code: 'SYS.05',
      label: 'POWER DRAW',
      icon: 'bolt',
      value: String(tm.powerDraw),
      unit: 'W',
      pct: logGauge(tm.powerDraw, TELEMETRY_PEAK.powerDraw),
      accent: 'magenta',
      hint: `${stats.slots} RAM SLOTS · ${st.ops.length}/${stats.slots} ACTIVE`,
      foot: st.incoming.length > 0 ? 'PROBE ON THE WIRE' : 'NO INCOMING PROBES',
    },
  ];

  const probes = st.incoming.length;

  return (
    <div className="view home-view">
      <ViewHead
        eyebrow="// COMMAND DECK · MODULE 01"
        title="SYSTEM OVERVIEW"
        sub="The deck is idling on its own. Watch the vitals, tune the rig, and step into the grid only when you decide to strike."
      >
        <div className="head-stats">
          <div className="mini-stat">
            <small>UPTIME</small>
            <b>{fmtSpan(st.clock)}</b>
          </div>
          <div className="mini-stat">
            <small>THREAT BASE</small>
            <b>{stats.threatBase} ATK</b>
          </div>
          <div className="mini-stat">
            <small>INCOMING</small>
            <b className={probes > 0 ? 'tone-bad' : 'tone-good'}>
              {probes > 0 ? `${probes} PROBE${probes > 1 ? 'S' : ''}` : 'CLEAR'}
            </b>
          </div>
        </div>
      </ViewHead>

      <div className="tm-grid" role="group" aria-label="Rig telemetry">
        {gauges.map((g, i) => (
          <article
            key={g.code}
            className={`tm-tile panel tm-${g.accent}${g.tone ? ` tm-tone-${g.tone}` : ''}`}
            style={{ '--i': i } as CSSProperties}
          >
            <header className="tm-head">
              <span className="panel-label">{g.code}</span>
              <span className="tm-ico">
                <Icon name={g.icon} size={15} />
              </span>
            </header>
            <span className="tm-label">{g.label}</span>
            <div className="tm-value">
              <b>{g.value}</b>
              <span>{g.unit}</span>
            </div>
            <SegBar
              pct={g.pct}
              tone={g.tone}
              segments={18}
              label={`${g.label} ${g.value} ${g.unit}`}
            />
            <footer className="tm-foot">
              <span>{g.hint}</span>
              <em>{g.foot}</em>
            </footer>
          </article>
        ))}
      </div>

      <div className="home-lower">
        <Panel
          label="01 // HARDWARE"
          title="SUBSYSTEMS"
          className="home-panel"
          bodyClassName="sub-body"
          right={<span className="panel-tag">{HARDWARE_ORDER.length} MODULES</span>}
        >
          <div className="sub-list">
            {HARDWARE_ORDER.map((id) => {
              const def = HARDWARE[id];
              const level = st.hardware[id];
              const max = MAX_HW_LEVEL[id];
              const tier = def.tiers[level];
              const valueText =
                id === 'cooler'
                  ? `×${tier.value.toFixed(2)} heat · ${(tier.decay ?? 0).toFixed(1)}/s`
                  : `${tier.value} ${def.unit}`;
              return (
                <button
                  key={id}
                  type="button"
                  className="sub-row"
                  style={{ '--accent': def.accent } as CSSProperties}
                  onClick={() => go('rig')}
                  aria-label={`${def.name} — ${tier.name}, tier ${level} of ${max}. Open rig hardware.`}
                >
                  <span className="sub-ico">
                    <Icon name={def.icon} size={17} />
                  </span>
                  <span className="sub-main">
                    <small>{def.role}</small>
                    <b>{def.name}</b>
                  </span>
                  <span className="sub-name">
                    <small>INSTALLED</small>
                    <span>{tier.name}</span>
                  </span>
                  <span className="sub-pips" aria-hidden="true">
                    {Array.from({ length: max }, (_, n) => (
                      <i key={n} className={n < level ? 'on' : n === level ? 'next' : ''} />
                    ))}
                  </span>
                  <span className="sub-val">{valueText}</span>
                  <Icon name="arrow" size={14} className="sub-arrow" />
                </button>
              );
            })}
          </div>
        </Panel>

        <Panel
          label="02 // STANDBY"
          title="DECK ACTIONS"
          className="home-panel home-actions"
          right={
            <span className="panel-tag live">
              <i className="online-dot" aria-hidden="true" /> {probes > 0 ? 'ON ALERT' : 'STANDING BY'}
            </span>
          }
        >
          <div className="home-brief">
            <p className="home-copy">
              {probes > 0
                ? `${probes === 1 ? 'A probe is' : `${probes} probes are`} on the wire — hold the line in Defense before anything else.`
                : 'Nothing is on the wire. Idle compute keeps minting credits while you decide what to upgrade next.'}
            </p>

            <div className="home-quick">
              <button type="button" className="btn home-quick-btn acc-amber" onClick={() => go('rig')}>
                <span className="btn-label">
                  <Icon name="cpu" size={14} />
                  <span>RIG</span>
                </span>
              </button>
              <button type="button" className="btn home-quick-btn acc-magenta" onClick={() => go('software')}>
                <span className="btn-label">
                  <Icon name="code" size={14} />
                  <span>SOFTWARE</span>
                </span>
              </button>
              <button type="button" className="btn home-quick-btn acc-cyan" onClick={() => go('defense')}>
                <span className="btn-label">
                  <Icon name="shield" size={14} />
                  <span>DEFENSE</span>
                </span>
              </button>
            </div>

            <button type="button" className="btn home-grid-btn" onClick={() => go('grid')}>
              <span className="btn-label">
                <Icon name="target" size={15} />
                <span>ENTER THE GRID</span>
                <b>ATTACK MAP</b>
              </span>
            </button>

            <p className="home-note">
              Breaching is always your call — nothing launches until you pick a target on the grid.
            </p>
          </div>
        </Panel>
      </div>
    </div>
  );
}
