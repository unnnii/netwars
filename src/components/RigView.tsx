import type { CSSProperties } from 'react';
import { HARDWARE, HARDWARE_ORDER, MAX_HW_LEVEL, SOFTWARE } from '../game/content';
import type { HardwareTier } from '../game/content';
import { clamp, fmtCompact, getStats } from '../game/stats';
import { useGame } from '../game/store';
import type { HardwareId } from '../game/types';
import { Icon } from './Icon';
import { ViewHead, Win, WinBar } from './ui';

const HW_WIN: Record<HardwareId, string> = {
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
    `IDLE YIELD  = ${stats.compute} GHz × ${stats.economyMult.toFixed(2)} laundromat = ${stats.cps.toFixed(1)} ¢/s`,
    `ATTACK      = (12 + ${SOFTWARE.exploit.tiers[st.software.exploit].value} foundry) × (1 + 0.12 × ${st.hardware.cpu} cpu) = ${stats.attack}`,
    `DEFENSE     = ${HARDWARE.firewall.tiers[st.hardware.firewall].value} blackwall + ${SOFTWARE.aegis.tiers[st.software.aegis].value} aegis = ${stats.defense}`,
    `HEAT / HACK = 7 success / 11 burned × ${stats.heatMult.toFixed(2)} cooler = ${(7 * stats.heatMult).toFixed(1)} / ${(11 * stats.heatMult).toFixed(1)} · bleed ${stats.heatDecay.toFixed(1)}/s`,
    `THREAT BASE = 10 + 5 × floor(${stats.hwLevels + stats.swLevels} levels ÷ 2) = ${stats.threatBase} ATK probes`,
  ];

  return (
    <div className="view rig-view">
      <ViewHead
        eyebrow="// HARDWARE BAY"
        title="YOUR RIG"
        sub="Spend credits on silicon. Every module keeps working while you are offline — and every upgrade makes you a slightly bigger target."
      >
        <div className="head-stats">
          <div className="mini-stat">
            <small>COMPUTE</small>
            <b className="tone-cyan">{stats.compute} GHz</b>
          </div>
          <div className="mini-stat">
            <small>IDLE YIELD</small>
            <b className="tone-credit">{fmtCompact(stats.cps, 1)}/s</b>
          </div>
          <div className="mini-stat">
            <small>ATTACK</small>
            <b className="tone-mag">{stats.attack}</b>
          </div>
          <div className="mini-stat">
            <small>DEFENSE</small>
            <b className="tone-good">{stats.defense}</b>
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

      <Win
        title="READOUT.LOG"
        code="live formulas"
        accent="#00eaff"
        className="readout-win"
        bodyClassName="readout"
        right={<span className="win-tag">FORMULAS LIVE</span>}
      >
        <div className="readout-lines">
          {readout.map((line) => (
            <code key={line}>{line}</code>
          ))}
        </div>
      </Win>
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
      className={`hw-card win panel ${affordable ? 'is-ready' : ''}`}
      style={{ '--accent': def.accent, '--i': index } as CSSProperties}
    >
      <WinBar mini title={HW_WIN[id]} code={def.name.toLowerCase()} />
      <div className="hw-inner">
      <header className="hw-head">
        <div className="hw-icon">
          <Icon name={def.icon} size={26} />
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
          <Icon name="arrow" size={16} />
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
              <Icon name="bolt" size={15} />
              UPGRADE
              <b>₵{fmtCompact(next.cost)}</b>
            </span>
          </button>
          <p className="hw-blurb">{next.blurb}</p>
        </>
      ) : (
        <div className="maxed-tag">
          <Icon name="check" size={15} /> SYSTEM MAXED
        </div>
      )}
      </div>
    </article>
  );
}
