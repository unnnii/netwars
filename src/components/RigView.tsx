import type { CSSProperties } from 'react';
import { HARDWARE, HARDWARE_ORDER, MAX_HW_LEVEL, SOFTWARE } from '../game/content';
import type { HardwareTier } from '../game/content';
import { clamp, fmtCompact, getStats } from '../game/stats';
import { useGame } from '../game/store';
import type { HardwareId } from '../game/types';
import { Icon } from './Icon';
import { Panel, PanelHead, ViewHead } from './ui';

const HW_CODE: Record<HardwareId, string> = {
  cpu: 'CPU.SYS',
  ram: 'RAM.SYS',
  firewall: 'ICE.SYS',
  cooler: 'COOL.SYS',
};

function hwValue(id: HardwareId, tier: HardwareTier): string {
  if (id === 'cooler') {
    return `×${tier.value.toFixed(2)} heat · ${(tier.decay ?? 0).toFixed(1)}/s bleed`;
  }
  return `${tier.value} ${HARDWARE[id].unit}`;
}

export function RigView() {
  const st = useGame((s) => s.state);
  const buyHw = useGame((s) => s.buyHw);
  const stats = getStats(st.hardware, st.software);

  const readout = [
    `IDLE YIELD = ${stats.compute} GHz × ${stats.economyMult.toFixed(2)} laundromat = ${stats.cps.toFixed(1)} ¢/s`,
    `ATTACK = (12 + ${SOFTWARE.exploit.tiers[st.software.exploit].value} foundry) × (1 + 0.12 × ${st.hardware.cpu} cpu) = ${stats.attack}`,
    `DEFENSE = ${HARDWARE.firewall.tiers[st.hardware.firewall].value} blackwall + ${SOFTWARE.aegis.tiers[st.software.aegis].value} aegis = ${stats.defense}`,
    `HEAT / HACK = 7 success / 11 burned × ${stats.heatMult.toFixed(2)} cooler = ${(7 * stats.heatMult).toFixed(1)} / ${(11 * stats.heatMult).toFixed(1)} · bleed ${stats.heatDecay.toFixed(1)}/s`,
    `THREAT BASE = 10 + 5 × floor(${stats.hwLevels + stats.swLevels} levels ÷ 2) = ${stats.threatBase} ATK probes`,
  ];

  return (
    <div className="view rig-view">
      <ViewHead
        eyebrow="// HARDWARE BAY · MODULE 03"
        title="YOUR RIG"
        sub="Spend credits on silicon. Every module keeps working while you are offline — and every upgrade makes you a slightly bigger target."
      >
        <div className="head-stats">
          <div className="mini-stat">
            <small>COMPUTE</small>
            <b>{stats.compute} GHz</b>
          </div>
          <div className="mini-stat">
            <small>IDLE YIELD</small>
            <b>{fmtCompact(stats.cps, 1)}/s</b>
          </div>
          <div className="mini-stat">
            <small>ATTACK</small>
            <b>{stats.attack}</b>
          </div>
          <div className="mini-stat">
            <small>DEFENSE</small>
            <b>{stats.defense}</b>
          </div>
        </div>
      </ViewHead>

      <div className="hw-grid">
        {HARDWARE_ORDER.map((id, i) => (
          <HardwareCard
            key={id}
            id={id}
            level={st.hardware[id]}
            credits={st.credits}
            index={i}
            onBuy={() => buyHw(id)}
          />
        ))}
      </div>

      <Panel
        label="READOUT.LOG"
        title="LIVE FORMULAS"
        className="readout-win"
        bodyClassName="readout"
        right={<span className="panel-tag">SIMULATED · LIVE</span>}
      >
        <div className="readout-lines">
          {readout.map((line) => {
            const [lhs, ...rest] = line.split('=');
            return (
              <code key={line}>
                <b>{lhs.trim()}</b>
                <span>= {rest.join('=').trim()}</span>
              </code>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}

function HardwareCard({
  id,
  level,
  credits,
  index,
  onBuy,
}: {
  id: HardwareId;
  level: number;
  credits: number;
  index: number;
  onBuy: () => void;
}) {
  const def = HARDWARE[id];
  const max = MAX_HW_LEVEL[id];
  const cur = def.tiers[level];
  const next = def.tiers[level + 1];
  const affordable = Boolean(next && credits >= next.cost);
  const pct = next ? clamp(credits / next.cost, 0, 1) * 100 : 100;

  return (
    <article
      className={`hw-card panel ${affordable ? 'is-ready' : ''}`}
      style={{ '--i': index, '--accent': def.accent } as CSSProperties}
    >
      <PanelHead
        label={`MODULE ${String(index + 1).padStart(2, '0')} // ${def.role}`}
        title={HW_CODE[id]}
        right={
          <span className={`tier-badge ${level >= max ? 'max' : ''}`}>
            {String(level).padStart(2, '0')}/{String(max).padStart(2, '0')}
          </span>
        }
      />
      <div className="hw-inner">
        <header className="hw-head">
          <div className="hw-icon">
            <Icon name={def.icon} size={22} />
          </div>
          <div className="hw-title">
            <span className="hw-role">{def.role}</span>
            <h3>{def.name}</h3>
          </div>
          <div className="hw-level">
            <small>TIER</small>
            <b>
              {level}
              <span>/{max}</span>
            </b>
          </div>
        </header>

        <p className="hw-tag">{def.tagline}</p>

        <div className="hw-readout">
          <div className="hw-slot current">
            <small>INSTALLED</small>
            <b>{cur.name}</b>
            <span>{hwValue(id, cur)}</span>
          </div>
          <span className="hw-arrow" aria-hidden="true">
            <Icon name="arrow" size={14} />
          </span>
          <div className="hw-slot next">
            <small>NEXT UP</small>
            {next ? (
              <>
                <b>{next.name}</b>
                <span>{hwValue(id, next)}</span>
              </>
            ) : (
              <>
                <b>MAXED</b>
                <span>peak hardware</span>
              </>
            )}
          </div>
        </div>

        <div className="hw-pips" aria-hidden="true">
          {Array.from({ length: max }, (_, idx) => (
            <i key={idx} className={idx < level ? 'on' : idx === level ? 'next' : ''} />
          ))}
        </div>

        {next ? (
          <>
            <button
              type="button"
              className={`btn buy-btn ${affordable ? 'is-ready' : 'is-poor'}`}
              onClick={onBuy}
              aria-label={`Upgrade ${def.name} to ${next.name} for ${next.cost} credits`}
            >
              <span className="btn-fill" style={{ width: `${pct}%` }} />
              <span className="btn-label">
                <Icon name="bolt" size={14} />
                <span>UPGRADE</span>
                <b>₵{fmtCompact(next.cost)}</b>
              </span>
            </button>
            <p className="hw-blurb">{next.blurb}</p>
          </>
        ) : (
          <div className="maxed-tag">
            <Icon name="check" size={14} /> SYSTEM MAXED
          </div>
        )}
      </div>
    </article>
  );
}
