import { useState, type CSSProperties } from 'react';
import { playSfx } from '../game/audio';
import {
  clamp,
  fmtClock,
  fmtCompact,
  fmtPct,
  getStats,
  hackDuration,
  successChance,
  targetTier,
} from '../game/stats';
import { useGame } from '../game/store';
import type { Operation, Target } from '../game/types';
import { Icon } from './Icon';
import { Bar, Sigil, ViewHead } from './ui';

/* ------------------------------------------------------------------ */
/*  MAP GEOMETRY — nine runners on a ring around the rig               */
/* ------------------------------------------------------------------ */

const NODE_COUNT = 9;
const NODE_R = 35.5;

const NODES = Array.from({ length: NODE_COUNT }, (_, i) => {
  const angle = ((-90 + i * (360 / NODE_COUNT)) * Math.PI) / 180;
  return { x: 50 + NODE_R * Math.cos(angle), y: 50 + NODE_R * Math.sin(angle) };
});

function nodePoint(i: number): { x: number; y: number } {
  return NODES[i % NODES.length];
}

type GridFilter = 'all' | 'open' | 'active' | 'rebuild';

const FILTERS: { id: GridFilter; label: string }[] = [
  { id: 'all', label: 'ALL' },
  { id: 'open', label: 'OPEN' },
  { id: 'active', label: 'ACTIVE' },
  { id: 'rebuild', label: 'REBUILD' },
];

function oddsTone(chance: number): 'good' | 'warn' | 'bad' {
  if (chance >= 0.65) return 'good';
  if (chance >= 0.45) return 'warn';
  return 'bad';
}

/* ------------------------------------------------------------------ */
/*  VIEW                                                               */
/* ------------------------------------------------------------------ */

export function GridView() {
  const st = useGame((s) => s.state);
  const deploy = useGame((s) => s.deploy);
  const abort = useGame((s) => s.abort);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<GridFilter>('all');

  const stats = getStats(st.hardware, st.software);
  const freeSlots = Math.max(0, stats.slots - st.ops.length);
  const opFor = (t: Target) => st.ops.find((o) => o.targetId === t.id);
  const isCooling = (t: Target) => t.cooldownUntil > st.clock;
  const isOpen = (t: Target) => !isCooling(t) && !opFor(t);
  const isActive = (t: Target) => Boolean(opFor(t));
  const matches = (t: Target) => {
    if (filter === 'open') return isOpen(t);
    if (filter === 'active') return isActive(t);
    if (filter === 'rebuild') return isCooling(t);
    return true;
  };

  const counts: Record<GridFilter, number> = {
    all: st.targets.length,
    open: st.targets.filter(isOpen).length,
    active: st.targets.filter(isActive).length,
    rebuild: st.targets.filter(isCooling).length,
  };

  const fallback = st.targets.find(isOpen) ?? st.targets[0];
  const selected = st.targets.find((t) => t.id === selectedId) ?? fallback;
  const selectedOp = selected ? opFor(selected) : undefined;

  const selectNode = (id: string) => {
    playSfx('click');
    setSelectedId(id);
  };

  // Keep the runner on screen while the intrusion runs so progress + abort stay visible.
  const handleDeploy = (id: string) => {
    setSelectedId(id);
    deploy(id);
  };

  return (
    <div className="view grid-view">
      <ViewHead label="THE GRID" meta={`RAM ${st.ops.length}/${stats.slots}`} />

      <div className="pill-row" role="group" aria-label="Filter runners">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            className={`pill ${filter === f.id ? 'on' : ''}`}
            aria-pressed={filter === f.id}
            onClick={() => {
              playSfx('click');
              setFilter(f.id);
            }}
          >
            {f.label}
            <i>{counts[f.id]}</i>
          </button>
        ))}
      </div>

      <div className="map-stage" role="group" aria-label="Runner map">
        <svg className="map-links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {st.targets.map((t, i) => {
            const p = nodePoint(i);
            const op = opFor(t);
            const state = op
              ? 'active'
              : isCooling(t)
                ? 'cooling'
                : selected?.id === t.id
                  ? 'selected'
                  : 'idle';
            const dim = filter !== 'all' && !matches(t) && selected?.id !== t.id;
            return (
              <line
                key={t.id}
                x1="50"
                y1="50"
                x2={p.x}
                y2={p.y}
                vectorEffect="non-scaling-stroke"
                className={`link ${state} ${dim ? 'dim' : ''}`}
              />
            );
          })}
        </svg>
        <span className="map-orbit" aria-hidden="true" />
        <div className="map-core" aria-hidden="true">
          <Icon name="cpu" size={20} />
          <small>RIG</small>
        </div>

        {st.targets.map((t, i) => {
          const p = nodePoint(i);
          const op = opFor(t);
          const cooling = isCooling(t);
          const isSelected = selected?.id === t.id;
          const dim = filter !== 'all' && !matches(t) && !isSelected;
          const state = op
            ? 'BREACHING'
            : cooling
              ? `REBUILD ${fmtClock(Math.max(0, t.cooldownUntil - st.clock))}`
              : `ICE ${t.defense}`;
          return (
            <button
              key={t.id}
              type="button"
              className={`map-node ${isSelected ? 'is-selected' : ''} ${op ? 'is-active' : ''} ${
                cooling ? 'is-cooling' : ''
              } ${dim ? 'is-dim' : ''}`}
              style={{ '--x': p.x, '--y': p.y } as CSSProperties}
              onClick={() => selectNode(t.id)}
              aria-pressed={isSelected}
              aria-label={`${t.handle} — ${state}, vault ${fmtCompact(t.vault)} credits, ${t.data} data`}
            >
              <span className="map-node-glyph">{t.sigil}</span>
            </button>
          );
        })}
      </div>

      {selected && (
        <TargetCard
          key={selected.id}
          t={selected}
          op={selectedOp}
          clock={st.clock}
          attack={stats.attack}
          freeSlots={freeSlots}
          onDeploy={handleDeploy}
          onAbort={abort}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  SELECTED RUNNER                                                    */
/* ------------------------------------------------------------------ */

function TargetCard({
  t,
  op,
  clock,
  attack,
  freeSlots,
  onDeploy,
  onAbort,
}: {
  t: Target;
  op?: Operation;
  clock: number;
  attack: number;
  freeSlots: number;
  onDeploy: (id: string) => void;
  onAbort: (id: string) => void;
}) {
  const remaining = Math.max(0, t.cooldownUntil - clock);
  const cooling = remaining > 0 && !op;
  const tier = targetTier(t.defense, attack);
  const chance = successChance(attack, t.defense);
  const duration = hackDuration(attack, t.defense);
  const tone = oddsTone(chance);
  const coolPct = cooling
    ? clamp(1 - remaining / Math.max(0.1, t.cooldownUntil - t.cooldownStart), 0, 1)
    : 0;
  const opPct = op ? clamp((clock - op.startedAt) / Math.max(0.1, op.duration), 0, 1) : 0;
  const opLeft = op ? Math.max(0, op.endsAt - clock) : 0;

  return (
    <aside className="target-card" aria-label="Selected runner">
      <header className="target-head">
        <Sigil char={t.sigil} size="md" />
        <div className="target-id">
          <b className="target-handle">{t.handle}</b>
          <span className="target-sub">
            {t.archetype} · {tier.label}
          </span>
        </div>
        {!op && !cooling && (
          <div className={`target-odds odds-${tone}`} aria-label={`Breach odds ${fmtPct(chance)}`}>
            <b>{fmtPct(chance, 0)}</b>
            <small>ODDS</small>
          </div>
        )}
      </header>

      <div className="target-stats">
        <div>
          <small>ICE</small>
          <b>{t.defense}</b>
        </div>
        <div>
          <small>VAULT</small>
          <b>₵{fmtCompact(t.vault)}</b>
        </div>
        <div>
          <small>DATA</small>
          <b>+{t.data}</b>
        </div>
      </div>

      {op ? (
        <div className="target-state">
          <div className="state-line">
            <span>
              <i className="live-dot" aria-hidden="true" /> BREACHING
            </span>
            <b>{Math.floor(opPct * 100)}%</b>
          </div>
          <Bar pct={opPct} label={`Breach progress ${Math.floor(opPct * 100)} percent`} />
          <div className="state-foot">
            <span>{opLeft.toFixed(1)}s LEFT</span>
            <span>
              +₵{fmtCompact(op.lootCredits)} · +{op.lootData} DATA
            </span>
          </div>
          <button type="button" className="btn ghost" onClick={() => onAbort(op.id)}>
            <Icon name="close" size={13} />
            ABORT
          </button>
        </div>
      ) : cooling ? (
        <div className="target-state">
          <div className="state-line">
            <span>REBUILDING</span>
            <b>{fmtClock(remaining)}</b>
          </div>
          <Bar pct={coolPct} dim label="Rebuild progress" />
        </div>
      ) : (
        <div className="target-state">
          <div className="state-foot">
            <span>~{Math.round(duration)}s</span>
            <span>
              WIN +₵{fmtCompact(t.vault)} · +{t.data} DATA
            </span>
          </div>
          <button
            type="button"
            className="btn"
            disabled={freeSlots === 0}
            onClick={() => onDeploy(t.id)}
          >
            <Icon name="target" size={15} />
            {freeSlots === 0 ? 'ALL RAM BUSY' : 'BREACH'}
            <small>~{Math.round(duration)}s</small>
          </button>
        </div>
      )}
    </aside>
  );
}
