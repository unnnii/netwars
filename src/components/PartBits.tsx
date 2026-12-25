import type { PartDef } from '../game/types';

export interface PartSpec {
  k: string;
  v: string;
}

export function partSpecs(p: PartDef): PartSpec[] {
  const out: PartSpec[] = [];
  if (p.compute) out.push({ k: 'COMPUTE', v: `+${p.compute} GHz` });
  if (p.ops) out.push({ k: 'OPS', v: `+${p.ops} slot${p.ops > 1 ? 's' : ''}` });
  if (p.yieldBonus) out.push({ k: 'YIELD', v: `+${Math.round(p.yieldBonus * 100)}%` });
  if (p.raidSpeed) out.push({ k: 'OPS SPEED', v: `+${Math.round(p.raidSpeed * 100)}%` });
  if (p.cooling) out.push({ k: 'COOLING', v: `−${p.cooling} heat` });
  if (p.defense) out.push({ k: 'DEFENSE', v: `+${p.defense}` });
  if (p.lure) out.push({ k: 'LURE', v: `₵${p.lure} fake` });
  if (p.traceTime) out.push({ k: 'TRACE', v: `+${p.traceTime}s window` });
  if (p.yieldPenalty) out.push({ k: 'DRAIN', v: `−${Math.round(p.yieldPenalty * 100)}% yield` });
  out.push({ k: 'POWER', v: `${p.power}W` });
  if (p.heat) out.push({ k: 'HEAT', v: `+${p.heat}` });
  return out;
}

export function SpecRow({ part }: { part: PartDef }) {
  return (
    <ul className="spec-row" aria-label={`${part.name} specs`}>
      {partSpecs(part).map((s) => (
        <li key={s.k}>
          <span>{s.k}</span>
          <b>{s.v}</b>
        </li>
      ))}
    </ul>
  );
}
