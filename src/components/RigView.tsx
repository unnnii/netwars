import { HARDWARE, HARDWARE_ORDER, MAX_HW_LEVEL } from '../game/content';
import type { HardwareTier } from '../game/content';
import { clamp, fmtCompact, getStats } from '../game/stats';
import { useGame } from '../game/store';
import type { HardwareId } from '../game/types';
import { Icon } from './Icon';
import { StatStrip, ViewHead } from './ui';

function tierValue(id: HardwareId, tier: HardwareTier): string {
  if (id === 'cooler') return `×${tier.value.toFixed(2)}`;
  return `${tier.value} ${HARDWARE[id].unit}`;
}

export function RigView() {
  const st = useGame((s) => s.state);
  const buyHw = useGame((s) => s.buyHw);
  const stats = getStats(st.hardware, st.software);

  return (
    <div className="view rig-view">
      <ViewHead label="RIG" meta={`${stats.hwLevels} LV`} />

      <StatStrip
        label="Rig stats"
        items={[
          { label: 'COMPUTE', value: String(stats.compute), unit: 'GHz' },
          { label: 'YIELD', value: fmtCompact(stats.cps, 1), unit: '/s' },
          { label: 'ATTACK', value: String(stats.attack) },
          { label: 'DEFENSE', value: String(stats.defense) },
        ]}
      />

      <div className="tile-grid">
        {HARDWARE_ORDER.map((id) => (
          <HardwareTile
            key={id}
            id={id}
            level={st.hardware[id]}
            credits={st.credits}
            onBuy={() => buyHw(id)}
          />
        ))}
      </div>
    </div>
  );
}

function HardwareTile({
  id,
  level,
  credits,
  onBuy,
}: {
  id: HardwareId;
  level: number;
  credits: number;
  onBuy: () => void;
}) {
  const def = HARDWARE[id];
  const max = MAX_HW_LEVEL[id];
  const cur = def.tiers[level];
  const next = def.tiers[level + 1];
  const maxed = !next;
  const ready = Boolean(next && credits >= next.cost);
  const pct = next ? clamp(credits / next.cost, 0, 1) * 100 : 100;
  const valueLine = next ? `${tierValue(id, cur)} → ${tierValue(id, next)}` : tierValue(id, cur);

  return (
    <button
      type="button"
      className={`tile ${ready ? 'is-ready' : ''} ${maxed ? 'is-max' : ''}`}
      onClick={onBuy}
      aria-label={
        next
          ? `Upgrade ${def.name} to ${next.name} for ${next.cost} credits. ${valueLine}.`
          : `${def.name} is maxed at ${cur.name}.`
      }
    >
      <span className="tile-top">
        <span className="tile-ico">
          <Icon name={def.icon} size={22} />
        </span>
        <span className="tile-lv">{maxed ? 'MAX' : `LV ${level}/${max}`}</span>
      </span>
      <span className="tile-body">
        <span className="tile-name">{def.name}</span>
        <span className="tile-val">{valueLine}</span>
      </span>
      <span className="tile-foot">
        <span className="tile-cost">{next ? `₵${fmtCompact(next.cost)}` : 'MAXED'}</span>
        {next && (
          <span className="tile-go">
            <Icon name="arrow" size={13} />
          </span>
        )}
      </span>
      {next && (
        <span className="tile-prog" aria-hidden="true">
          <i style={{ width: `${pct}%` }} />
        </span>
      )}
    </button>
  );
}
