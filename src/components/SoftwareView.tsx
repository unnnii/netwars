import type { CSSProperties } from 'react';
import { MAX_SW_LEVEL, SOFTWARE, SOFTWARE_ORDER } from '../game/content';
import { clamp, fmtCompact, getStats, hackDuration, successChance } from '../game/stats';
import { useGame } from '../game/store';
import type { SoftwareId } from '../game/types';
import { Icon } from './Icon';
import { PanelHead, ViewHead } from './ui';

const SW_CODE: Record<SoftwareId, string> = {
  exploit: 'EXPLOIT.SO',
  aegis: 'AEGIS.SO',
  laundry: 'LAUNDRY.SO',
};

function swEffect(id: SoftwareId, value: number): string {
  if (id === 'exploit') return value > 0 ? `+${value} ATK` : 'stock attack';
  if (id === 'aegis') return value > 0 ? `+${value} DEF` : 'no bonus';
  return value > 0 ? `+${Math.round(value * 100)}% idle yield` : 'no bonus';
}

export function SoftwareView() {
  const st = useGame((s) => s.state);
  const buySw = useGame((s) => s.buySw);
  const stats = getStats(st.hardware, st.software);
  const ecoPct = Math.round((stats.economyMult - 1) * 100);

  return (
    <div className="view sw-view">
      <ViewHead
        eyebrow="// RESEARCH & PAYLOADS · MODULE 04"
        title="SOFTWARE STACK"
        sub="Spend DATA lifted from other runners' vaults. Offense finds richer targets. Defense keeps your credits. Economy makes everything tick faster."
      >
        <div className="head-stats">
          <div className="mini-stat">
            <small>DATA BANK</small>
            <b>{fmtCompact(st.data, 1)}</b>
          </div>
          <div className="mini-stat">
            <small>ATTACK</small>
            <b>{stats.attack}</b>
          </div>
          <div className="mini-stat">
            <small>DEFENSE</small>
            <b>{stats.defense}</b>
          </div>
          <div className="mini-stat">
            <small>IDLE BONUS</small>
            <b>+{ecoPct}%</b>
          </div>
        </div>
      </ViewHead>

      <div className="sw-grid">
        {SOFTWARE_ORDER.map((id, i) => (
          <SoftwareCard
            key={id}
            id={id}
            level={st.software[id]}
            data={st.data}
            index={i}
            onBuy={() => buySw(id)}
          />
        ))}
      </div>

      <p className="sw-footnote">
        <Icon name="data" size={13} /> Data comes from successful breaches and repelled probes (+2 per repel). The best
        data farms are the fortified runners — higher risk, much bigger payouts.
      </p>
    </div>
  );
}

function SoftwareCard({
  id,
  level,
  data,
  index,
  onBuy,
}: {
  id: SoftwareId;
  level: number;
  data: number;
  index: number;
  onBuy: () => void;
}) {
  const def = SOFTWARE[id];
  const max = MAX_SW_LEVEL[id];
  const cur = def.tiers[level];
  const next = def.tiers[level + 1];
  const affordable = Boolean(next && data >= next.cost);
  const pct = next ? clamp(data / next.cost, 0, 1) * 100 : 100;

  // What would the next tier actually do to your numbers?
  let preview = '';
  if (next) {
    const gs = useGame.getState().state;
    const curStats = getStats(gs.hardware, gs.software);
    if (id === 'exploit') {
      const newAttack = Math.round((12 + next.value) * (1 + 0.12 * gs.hardware.cpu));
      const sampleDef = Math.max(3, Math.round(curStats.attack * 0.85));
      preview = `ATTACK ${curStats.attack} → ${newAttack} · sample breach odds ${Math.round(
        successChance(curStats.attack, sampleDef) * 100,
      )}% → ${Math.round(successChance(newAttack, sampleDef) * 100)}% · ~${hackDuration(newAttack, sampleDef).toFixed(1)}s ops`;
    } else if (id === 'aegis') {
      preview = `Adds +${next.value} DEF on top of your Blackwall. Probes get easier to repel.`;
    } else {
      preview = `Multiplies idle mining by ×${(1 + next.value).toFixed(2)} (up from ×${(1 + cur.value).toFixed(2)}).`;
    }
  }

  return (
    <article
      className={`sw-card panel ${affordable ? 'is-ready' : ''}`}
      style={{ '--i': index, '--accent': def.accent } as CSSProperties}
    >
      <PanelHead
        label={`BRANCH ${String(index + 1).padStart(2, '0')} // ${def.branch}`}
        title={SW_CODE[id]}
        right={
          <span className={`tier-badge ${level >= max ? 'max' : ''}`}>
            {String(level).padStart(2, '0')}/{String(max).padStart(2, '0')}
          </span>
        }
      />
      <div className="sw-inner">
        <header className="sw-head">
          <div className="sw-icon">
            <Icon name={def.icon} size={21} />
          </div>
          <div className="sw-title">
            <span className="sw-branch">{def.branch}</span>
            <h3>{def.name}</h3>
          </div>
          <div className="sw-level">
            <small>TIER</small>
            <b>
              {level}
              <span>/{max}</span>
            </b>
          </div>
        </header>

        <p className="sw-tag">{def.tagline}</p>

        <div className="sw-installed">
          <div>
            <small>INSTALLED</small>
            <b>{cur.name}</b>
          </div>
          <span className={level > 0 ? 'has-bonus' : ''}>{swEffect(id, cur.value)}</span>
        </div>

        <ol className="sw-ladder">
          {def.tiers.slice(1).map((tier, idx) => {
            const n = idx + 1;
            const state = n <= level ? 'done' : n === level + 1 ? 'next' : 'locked';
            return (
              <li key={tier.name} className={`ladder-row ${state}`}>
                <span className="ladder-num">{String(n).padStart(2, '0')}</span>
                <span className="ladder-name">{tier.name}</span>
                <span className="ladder-fx">{swEffect(id, tier.value)}</span>
                <span className="ladder-mark">
                  {state === 'done' ? <Icon name="check" size={12} /> : state === 'next' ? `${tier.cost} ⬡` : ''}
                </span>
              </li>
            );
          })}
        </ol>

        {next ? (
          <>
            <div className="sw-preview">
              <small>NEXT TIER // SIMULATION</small>
              <p>{preview}</p>
            </div>
            <button
              type="button"
              className={`btn buy-btn sw-buy ${affordable ? 'is-ready' : 'is-poor'}`}
              onClick={onBuy}
              aria-label={`Research ${next.name} for ${next.cost} data`}
            >
              <span className="btn-fill" style={{ width: `${pct}%` }} />
              <span className="btn-label">
                <Icon name="data" size={14} />
                <span>RESEARCH</span>
                <b>{next.cost} DATA</b>
              </span>
            </button>
          </>
        ) : (
          <div className="maxed-tag">
            <Icon name="check" size={14} /> BRANCH MAXED
          </div>
        )}
      </div>
    </article>
  );
}
