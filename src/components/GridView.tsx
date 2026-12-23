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
import type { GameState, Incoming, Operation, Target } from '../game/types';
import { useUi } from '../state/uiStore';
import { Icon } from './Icon';
import { Sigil, ViewHead, Win } from './ui';

function oddsClass(chance: number): string {
  if (chance >= 0.65) return 'good';
  if (chance >= 0.45) return 'ok';
  if (chance >= 0.3) return 'warn';
  return 'bad';
}

/* ------------------------------------------------------------------ */
/*  MAP GEOMETRY — percent coordinates, shared by nodes and links      */
/* ------------------------------------------------------------------ */

interface Pt {
  x: number;
  y: number;
}

const CENTER: Pt = { x: 50, y: 50 };

/** Hand-tuned constellation around the central rig node. */
const MAP_POINTS: Pt[] = [
  { x: 15, y: 19 },
  { x: 12, y: 48 },
  { x: 19, y: 80 },
  { x: 38, y: 12 },
  { x: 63, y: 11 },
  { x: 85, y: 19 },
  { x: 89, y: 48 },
  { x: 81, y: 80 },
  { x: 50, y: 84 },
];

/** Hostile ingress points on the rim (max two concurrent probes). */
const HOSTILE_POINTS: Pt[] = [
  { x: 9, y: 34 },
  { x: 91, y: 68 },
];

function mapPoint(i: number): Pt {
  return MAP_POINTS[i % MAP_POINTS.length];
}

/** Only the first two probes have rim nodes (engine caps concurrent probes at 2). */
const mapIncoming = (incoming: Incoming[]) => incoming.slice(0, HOSTILE_POINTS.length);

function hostilePoint(i: number): Pt {
  return HOSTILE_POINTS[Math.min(i, HOSTILE_POINTS.length - 1)];
}

/* ------------------------------------------------------------------ */
/*  VIEW                                                               */
/* ------------------------------------------------------------------ */

export function GridView() {
  const st = useGame((s) => s.state);
  const deploy = useGame((s) => s.deploy);
  const abort = useGame((s) => s.abort);
  const setView = useUi((s) => s.setView);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const stats = getStats(st.hardware, st.software);
  const freeSlots = Math.max(0, stats.slots - st.ops.length);

  const openTarget = (t: Target) =>
    t.cooldownUntil <= st.clock && !st.ops.some((o) => o.targetId === t.id);
  const fallback = st.targets.find(openTarget) ?? st.targets[0];
  const selected = st.targets.find((t) => t.id === selectedId) ?? fallback;
  const selectedOp = selected ? st.ops.find((o) => o.targetId === selected.id) : undefined;

  return (
    <div className="view grid-view">
      <ViewHead
        eyebrow="// NETWORK OVERVIEW"
        title="THE GRID"
        sub={`${st.targets.length} runners broadcasting on the local subnet. Scan the map, pick a node, and crack its vault before someone cracks yours.`}
      >
        <div className="head-stats">
          <div className="mini-stat">
            <small>YOUR ATTACK</small>
            <b className="tone-mag">{stats.attack}</b>
          </div>
          <div className="mini-stat">
            <small>RAM SLOTS</small>
            <b>
              {st.ops.length}
              <span>/{stats.slots}</span>
            </b>
          </div>
          <div className="mini-stat">
            <small>IDLE YIELD</small>
            <b className="tone-cyan">{fmtCompact(stats.cps, 1)}/s</b>
          </div>
        </div>
      </ViewHead>

      <Directives st={st} />

      <Win
        title="SCANLAN.EXE"
        code="subnet scan"
        accent="#00eaff"
        className="scanlan-win"
        bodyClassName="scanlan-body"
        right={
          <>
            <span className="win-live">
              <i className="online-dot" /> LIVE
            </span>
            <span className="win-tag">10.42.0.0/24</span>
          </>
        }
      >
        <div className="map-bar">
          <span className="map-chip cyan">
            <b>{st.targets.length}</b> HOSTS
          </span>
          <span className="map-chip mag">
            <b>{st.ops.length}</b> OPS LIVE
          </span>
          <span className="map-chip lime">
            <b>{freeSlots}</b> RAM FREE
          </span>
          {st.incoming.length > 0 && (
            <span className="map-chip red pulse">
              <b>{st.incoming.length}</b> INBOUND
            </span>
          )}
          <span className="map-legend" aria-hidden="true">
            <i className="lg idle" /> IDLE
            <i className="lg active" /> BREACH
            <i className="lg cooling" /> REBUILD
            <i className="lg hostile" /> PROBE
          </span>
        </div>

        <div className="scanlan">
          <NetMap
            st={st}
            selectedId={selected?.id ?? null}
            attack={stats.attack}
            slots={stats.slots}
            onSelect={(id) => {
              playSfx('click');
              setSelectedId(id);
            }}
            onOpenDefense={() => {
              playSfx('click');
              setView('defense');
            }}
          />
          {selected && (
            <NodeDossier
              key={selected.id}
              t={selected}
              clock={st.clock}
              attack={stats.attack}
              freeSlots={freeSlots}
              activeOp={selectedOp}
              onDeploy={deploy}
            />
          )}
        </div>
      </Win>

      <Win
        title="TASKS.EXE"
        code="active intrusions"
        accent="#ff2bd6"
        className="tasks-win"
        bodyClassName="tasks-body"
        right={
          <>
            <span className="win-tag">
              {st.ops.length}/{stats.slots} RAM
            </span>
            <span className="slot-strip" aria-hidden="true">
              {Array.from({ length: stats.slots }, (_, i) => (
                <i key={i} className={i < st.ops.length ? 'busy' : ''} />
              ))}
            </span>
          </>
        }
      >
        {st.ops.length === 0 ? (
          <div className="ops-empty">
            <span className="ops-empty-icon">
              <Icon name="target" size={22} />
            </span>
            <div>
              <b>ALL RAM SLOTS IDLE</b>
              <p>
                Click a node on the scan map, check its dossier and hit BREACH. Intrusions run on their own while
                you upgrade the rig.
              </p>
            </div>
          </div>
        ) : (
          <div className="ops-list">
            {st.ops.map((op) => (
              <OpCard key={op.id} op={op} clock={st.clock} onAbort={abort} />
            ))}
          </div>
        )}
      </Win>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  DIRECTIVES (onboarding checklist)                                  */
/* ------------------------------------------------------------------ */

function Directives({ st }: { st: GameState }) {
  const steps = [
    { label: 'Breach a runner', done: st.stats.hacksWon > 0 },
    { label: 'Upgrade hardware', done: st.stats.hardwareBuys > 0 },
    { label: 'Install software', done: st.stats.softwareBuys > 0 },
    { label: 'Fortify your ICE', done: st.hardware.firewall > 0 },
  ];
  if (steps.every((s) => s.done)) return null;
  const completed = steps.filter((s) => s.done).length;
  return (
    <div className="directives panel corners">
      <div className="directives-label">
        <span className="eyebrow">// NEW RUNNER</span>
        <b>FIRST STEPS</b>
      </div>
      <ol className="directives-steps">
        {steps.map((s, i) => (
          <li key={s.label} className={s.done ? 'done' : ''}>
            <span className="dir-check">{s.done ? <Icon name="check" size={12} /> : String(i + 1).padStart(2, '0')}</span>
            {s.label}
          </li>
        ))}
      </ol>
      <div className="directives-count">
        {completed}/{steps.length}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  SCAN MAP                                                           */
/* ------------------------------------------------------------------ */

function NetMap({
  st,
  selectedId,
  attack,
  slots,
  onSelect,
  onOpenDefense,
}: {
  st: GameState;
  selectedId: string | null;
  attack: number;
  slots: number;
  onSelect: (id: string) => void;
  onOpenDefense: () => void;
}) {
  const clock = st.clock;
  return (
    <div className="map-stage">
      <div className="map-grid-bg" aria-hidden="true" />
      <div className="map-rings" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <div className="map-sweep" aria-hidden="true" />

      <svg className="map-links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {st.targets.map((t, i) => {
          const p = mapPoint(i);
          const op = st.ops.find((o) => o.targetId === t.id);
          const cooling = t.cooldownUntil > clock;
          const state = op ? 'active' : cooling ? 'cooling' : selectedId === t.id ? 'selected' : 'idle';
          return (
            <line
              key={t.id}
              x1={CENTER.x}
              y1={CENTER.y}
              x2={p.x}
              y2={p.y}
              pathLength={100}
              vectorEffect="non-scaling-stroke"
              className={`map-link ${state}`}
              style={{ '--hue': t.hue } as CSSProperties}
            />
          );
        })}
        {mapIncoming(st.incoming).map((inc, i) => {
          const hp = hostilePoint(i);
          return (
            <line
              key={inc.id}
              x1={hp.x}
              y1={hp.y}
              x2={CENTER.x}
              y2={CENTER.y}
              pathLength={100}
              vectorEffect="non-scaling-stroke"
              className="map-link hostile"
            />
          );
        })}
      </svg>

      <div className="map-core" aria-hidden="true">
        <span className="map-core-ring" />
        <span className="map-core-ico">
          <Icon name="cpu" size={22} />
        </span>
        <b>YOUR RIG</b>
        <small>
          ATK {attack} · RAM {st.ops.length}/{slots}
        </small>
      </div>

      {st.targets.map((t, i) => (
        <MapNode
          key={t.id}
          t={t}
          index={i}
          clock={clock}
          selected={selectedId === t.id}
          activeOp={st.ops.find((o) => o.targetId === t.id)}
          onSelect={onSelect}
        />
      ))}

      {mapIncoming(st.incoming).map((inc, i) => (
        <HostileNode key={inc.id} inc={inc} index={i} clock={clock} onOpen={onOpenDefense} />
      ))}

      <span className="map-watermark" aria-hidden="true">
        SCANLAN v2.6 // PASSIVE SCAN
      </span>
    </div>
  );
}

function MapNode({
  t,
  index,
  clock,
  selected,
  activeOp,
  onSelect,
}: {
  t: Target;
  index: number;
  clock: number;
  selected: boolean;
  activeOp?: Operation;
  onSelect: (id: string) => void;
}) {
  const pos = mapPoint(index);
  const remaining = Math.max(0, t.cooldownUntil - clock);
  const cooling = remaining > 0;
  const active = Boolean(activeOp);
  const p = activeOp ? clamp((clock - activeOp.startedAt) / activeOp.duration, 0, 1) : 0;

  return (
    <button
      type="button"
      className={`map-node ${selected ? 'is-selected' : ''} ${active ? 'is-active' : ''} ${
        cooling ? 'is-cooling' : ''
      }`}
      style={{ '--x': pos.x, '--y': pos.y, '--hue': t.hue, '--i': index } as CSSProperties}
      onClick={() => onSelect(t.id)}
      aria-pressed={selected}
      aria-label={`${t.handle} — ICE ${t.defense}, vault ${t.vault} credits, ${t.data} data`}
    >
      <span className="map-node-halo" aria-hidden="true" />
      <Sigil char={t.sigil} hue={t.hue} size="sm" />
      {active && <span className="map-badge active">{Math.floor(p * 100)}%</span>}
      {!active && cooling && (
        <span className="map-badge cool">
          <Icon name="lock" size={9} />
          {fmtClock(remaining)}
        </span>
      )}
      <span className="map-node-label">
        <b>{t.handle}</b>
        <small>{t.ip}</small>
      </span>
    </button>
  );
}

function HostileNode({
  inc,
  index,
  clock,
  onOpen,
}: {
  inc: Incoming;
  index: number;
  clock: number;
  onOpen: () => void;
}) {
  const pos = hostilePoint(index);
  const remaining = Math.max(0, inc.resolveAt - clock);
  return (
    <button
      type="button"
      className={`map-node hostile ${index === 1 ? 'align-left' : ''}`}
      style={{ '--x': pos.x, '--y': pos.y, '--hue': inc.hue } as CSSProperties}
      onClick={onOpen}
      aria-label={`Incoming probe from ${inc.attacker}, ${inc.power} attack — impact in ${remaining.toFixed(1)} seconds. Open defense.`}
    >
      <span className="map-node-halo" aria-hidden="true" />
      <Sigil char={inc.sigil} hue={inc.hue} size="sm" />
      <span className="map-badge hostile">
        <Icon name="warning" size={9} />
        {remaining.toFixed(1)}s
      </span>
      <span className="map-node-label">
        <b>{inc.attacker}</b>
        <small>HOSTILE · ATK {inc.power}</small>
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/*  NODE DOSSIER (selected target detail)                              */
/* ------------------------------------------------------------------ */

function NodeDossier({
  t,
  clock,
  attack,
  freeSlots,
  activeOp,
  onDeploy,
}: {
  t: Target;
  clock: number;
  attack: number;
  freeSlots: number;
  activeOp?: Operation;
  onDeploy: (id: string) => void;
}) {
  const remaining = Math.max(0, t.cooldownUntil - clock);
  const cooling = remaining > 0;
  const tier = targetTier(t.defense, attack);
  const chance = successChance(attack, t.defense);
  const duration = hackDuration(attack, t.defense);
  const odds = oddsClass(chance);
  const activePct = activeOp ? clamp((clock - activeOp.startedAt) / activeOp.duration, 0, 1) * 100 : 0;
  const coolPct = cooling
    ? clamp(1 - remaining / Math.max(0.1, t.cooldownUntil - t.cooldownStart), 0, 1) * 100
    : 0;

  return (
    <aside className="node-panel" style={{ '--hue': t.hue } as CSSProperties} aria-label="Selected target dossier">
      <div className="node-panel-tag">
        <span className="eyebrow">// TARGET DOSSIER</span>
        <span className={`tier-tag tier-${tier.key}`}>{tier.label}</span>
      </div>

      <div className="node-id">
        <Sigil char={t.sigil} hue={t.hue} size="md" />
        <div className="node-id-text">
          <b className="node-handle">{t.handle}</b>
          <span className="node-sub">
            <i className="online-dot" /> {t.archetype} · {t.region}
          </span>
          <code className="node-ip">{t.ip}</code>
        </div>
      </div>

      <p className="node-note">{t.note}</p>

      <div className="node-stats">
        <div>
          <small>ICE</small>
          <b>{t.defense}</b>
        </div>
        <div>
          <small>VAULT</small>
          <b className="tone-credit">₵{fmtCompact(t.vault)}</b>
        </div>
        <div>
          <small>DATA</small>
          <b className="tone-data">+{t.data}</b>
        </div>
      </div>

      {activeOp ? (
        <div className="node-state">
          <div className="node-state-row active">
            <span>
              <i className="blink-dot mag" /> INTRUSION ACTIVE
            </span>
            <b>{Math.floor(activePct)}%</b>
          </div>
          <div className="thin-bar hot">
            <span style={{ width: `${activePct}%` }} />
          </div>
          <p>{Math.max(0, activeOp.endsAt - clock).toFixed(1)}s until the vault cracks. Abort from TASKS below.</p>
        </div>
      ) : cooling ? (
        <div className="node-state">
          <div className="node-state-row cooling">
            <span>
              <Icon name="lock" size={13} /> ICE REBUILDING
            </span>
            <b>{fmtClock(remaining)}</b>
          </div>
          <div className="thin-bar cool">
            <span style={{ width: `${coolPct}%` }} />
          </div>
          <p>Their firewall is re-rolling. Case the new vault once it is back online.</p>
        </div>
      ) : (
        <>
          <div className="node-odds">
            <div className="node-odds-row">
              <span>BREACH ODDS</span>
              <b className={`tone-${odds}`}>{fmtPct(chance)}</b>
            </div>
            <div className="thin-bar">
              <span className={`fill-${odds}`} style={{ width: `${chance * 100}%` }} />
            </div>
            <div className="node-odds-foot">
              <span>~{Math.round(duration)}s operation</span>
              <span>
                WIN +₵{fmtCompact(t.vault)} · +{t.data} data
              </span>
            </div>
          </div>
          <button
            type="button"
            className={`btn breach-btn node-breach ${freeSlots === 0 ? 'is-blocked' : ''}`}
            onClick={() => onDeploy(t.id)}
          >
            <Icon name="target" size={16} />
            <span>{freeSlots === 0 ? 'ALL RAM BUSY' : 'BREACH'}</span>
            <small>~{Math.round(duration)}s</small>
          </button>
        </>
      )}
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/*  ACTIVE OPERATION                                                   */
/* ------------------------------------------------------------------ */

function OpCard({ op, clock, onAbort }: { op: Operation; clock: number; onAbort: (id: string) => void }) {
  const p = clamp((clock - op.startedAt) / op.duration, 0, 1);
  const left = Math.max(0, op.endsAt - clock);
  const phase =
    p < 0.22 ? 'PROBING PORTS' : p < 0.5 ? 'INJECTING PAYLOAD' : p < 0.82 ? 'ESCALATING PRIVILEGES' : 'DRAINING VAULT';
  const tone = oddsClass(op.chance);
  return (
    <div className="op-card corners" style={{ '--hue': op.hue } as CSSProperties}>
      <Sigil char={op.sigil} hue={op.hue} size="sm" />
      <div className="op-body">
        <div className="op-top">
          <span className="op-handle">{op.targetHandle}</span>
          <span className="op-phase">
            <i className="blink-dot" />
            {phase}
          </span>
          <span className="op-pct">{Math.floor(p * 100)}%</span>
        </div>
        <div className="op-bar" role="progressbar" aria-valuenow={Math.round(p * 100)} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${p * 100}%` }} />
        </div>
        <div className="op-meta">
          <span>
            <Icon name="clock" size={12} /> {left.toFixed(1)}s left
          </span>
          <span className={`tone-${tone}`}>{fmtPct(op.chance)} odds</span>
          <span className="op-loot">
            +₵{fmtCompact(op.lootCredits)} · +{op.lootData} data
          </span>
        </div>
      </div>
      <button type="button" className="op-abort" onClick={() => onAbort(op.id)}>
        ABORT
      </button>
    </div>
  );
}
