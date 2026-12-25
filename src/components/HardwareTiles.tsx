import { HARDWARE, HARDWARE_ORDER, MAX_HW_LEVEL } from '../game/content';
import type { HardwareTier } from '../game/content';
import { clamp, fmtCompact } from '../game/stats';
import { useGame } from '../game/store';
import type { HardwareId } from '../game/types';
import { Icon } from './Icon';

function tierValue(id: HardwareId, tier: HardwareTier): string {
  if (id === 'cooler') return `×${tier.value.toFixed(2)}`;
  return `${tier.value} ${HARDWARE[id].unit}`;
}

/** 2×2 grid of hardware upgrades — tap a tile to buy the next tier. */
export function HardwareTiles() {
  const st = useGame((s) => s.state);
  const buyHw = useGame((s) => s.buyHw);

  return (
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
