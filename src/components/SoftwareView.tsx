import { MAX_SW_LEVEL, SOFTWARE, SOFTWARE_ORDER } from '../game/content';
import { clamp, fmtCompact, getStats } from '../game/stats';
import { useGame } from '../game/store';
import type { SoftwareId } from '../game/types';
import { Icon } from './Icon';
import { StatStrip, ViewHead } from './ui';

function swValue(id: SoftwareId, value: number): string {
  if (id === 'exploit') return `+${value} ATK`;
  if (id === 'aegis') return `+${value} DEF`;
  return `+${Math.round(value * 100)}%`;
}

function swLine(id: SoftwareId, cur: number, next: number | undefined): string {
  const unit = id === 'laundry' ? ' yield' : '';
  const from = swValue(id, cur);
  return next === undefined ? `${from}${unit}` : `${from} → ${swValue(id, next)}${unit}`;
}

export function SoftwareView() {
  const st = useGame((s) => s.state);
  const buySw = useGame((s) => s.buySw);
  const stats = getStats(st.hardware, st.software);
  const ecoPct = Math.round((stats.economyMult - 1) * 100);

  return (
    <div className="view sw-view">
      <ViewHead label="TOOLS" meta={`${stats.swLevels} LV`} />

      <StatStrip
        label="Tool stats"
        items={[
          { label: 'ATTACK', value: String(stats.attack) },
          { label: 'DEFENSE', value: String(stats.defense) },
          { label: 'IDLE', value: `+${ecoPct}%` },
        ]}
      />

      <div className="tile-grid">
        {SOFTWARE_ORDER.map((id) => (
          <SoftwareTile
            key={id}
            id={id}
            level={st.software[id]}
            data={st.data}
            onBuy={() => buySw(id)}
          />
        ))}
      </div>
    </div>
  );
}

function SoftwareTile({
  id,
  level,
  data,
  onBuy,
}: {
  id: SoftwareId;
  level: number;
  data: number;
  onBuy: () => void;
}) {
  const def = SOFTWARE[id];
  const max = MAX_SW_LEVEL[id];
  const cur = def.tiers[level];
  const next = def.tiers[level + 1];
  const maxed = !next;
  const ready = Boolean(next && data >= next.cost);
  const pct = next ? clamp(data / next.cost, 0, 1) * 100 : 100;
  const valueLine = swLine(id, cur.value, next?.value);

  return (
    <button
      type="button"
      className={`tile ${ready ? 'is-ready' : ''} ${maxed ? 'is-max' : ''}`}
      onClick={onBuy}
      aria-label={
        next
          ? `Install ${def.name}: ${next.name} for ${next.cost} data. ${valueLine}.`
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
        {next ? (
          <>
            <span className="tile-cost">
              <Icon name="data" size={12} />
              {fmtCompact(next.cost)}
            </span>
            <span className="tile-go">
              <Icon name="arrow" size={13} />
            </span>
          </>
        ) : (
          <span className="tile-cost">MAXED</span>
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
