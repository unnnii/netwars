import { useRef, useState, type CSSProperties } from 'react';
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
import { useUi } from '../state/uiStore';
import type { GameState, Incoming, Operation, Target } from '../game/types';
import { Sigil, SegBar } from './ui';
import { Icon } from './Icon';

function oddsClass(chance: number): string {
  if (chance >= 0.65) return 'good';
  if (chance >= 0.45) return 'warn';
  return 'bad';
}

/* ------------------------------------------------------------------ */
/*  MAP GEOMETRY — percent coordinates, shared by nodes and links      */
/* ------------------------------------------------------------------ */

interface Pt {
  x: number;
  y: number;
}

const CENTER: Pt = { x: 58, y: 50 };

/** Hand-tuned constellation around the central rig node. Kept clear of the floating dossier. */
const MAP_POINTS: Pt[] = [
  { x: 36, y: 18 },
  { x: 33, y: 49 },
  { x: 39, y: 82 },
  { x: 54, y: 12 },
  { x: 71, y: 15 },
  { x: 88, y: 25 },
  { x: 91, y: 52 },
  { x: 83, y: 82 },
  { x: 58, y: 86 },
];

/** Hostile ingress points (max two concurrent probes). Kept clear of the
 *  dossier, map header, filter bar and zoom stack at every viewport. */
const HOSTILE_POINTS: Pt[] = [
  { x: 42, y: 30 },
  { x: 92, y: 68 },
];

function mapPoint(i: number): Pt {
  return MAP_POINTS[i % MAP_POINTS.length];
}

/** Only the first two probes have rim nodes (engine caps concurrent probes at 2). */
const mapIncoming = (incoming: Incoming[]) => incoming.slice(0, HOSTILE_POINTS.length);

function hostilePoint(i: number): Pt {
  return HOSTILE_POINTS[Math.min(i, HOSTILE_POINTS.length - 1)];
}

type MapFilter = 'all' | 'open' | 'active' | 'cooling';
type DockTab = 'ops' | 'runners' | 'brief';

const FILTERS: { id: MapFilter; label: string }[] = [
  { id: 'all', label: 'ALL' },
  { id: 'open', label: 'OPEN' },
  { id: 'active', label: 'ACTIVE' },
  { id: 'cooling', label: 'REBUILD' },
];

/* ------------------------------------------------------------------ */
/*  VIEW                                                               */
/* ------------------------------------------------------------------ */

export function GridView() {
  const st = useGame((s) => s.state);
  const deploy = useGame((s) => s.deploy);
  const abort = useGame((s) => s.abort);
  const setView = useUi((s) => s.setView);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<MapFilter>('all');
  const [dockTab, setDockTab] = useState<DockTab>(() => (st.stats.hacksWon > 0 ? 'ops' : 'brief'));
  const scrollerRef = useRef<HTMLDivElement>(null);

  const stats = getStats(st.hardware, st.software);
  const freeSlots = Math.max(0, stats.slots - st.ops.length);

  const isOpen = (t: Target) => t.cooldownUntil <= st.clock && !st.ops.some((o) => o.targetId === t.id);
  const isCooling = (t: Target) => t.cooldownUntil > st.clock;
  const isActive = (t: Target) => st.ops.some((o) => o.targetId === t.id);
  const matches = (t: Target) => {
    if (filter === 'open') return isOpen(t);
    if (filter === 'active') return isActive(t);
    if (filter === 'cooling') return isCooling(t);
    return true;
  };

  const fallback = st.targets.find(isOpen) ?? st.targets[0];
  const selected = st.targets.find((t) => t.id === selectedId) ?? fallback;
  const selectedOp = selected ? st.ops.find((o) => o.targetId === selected.id) : undefined;

  const counts: Record<MapFilter, number> = {
    all: st.targets.length,
    open: st.targets.filter(isOpen).length,
    active: st.targets.filter(isActive).length,
    cooling: st.targets.filter(isCooling).length,
  };

  const selectNode = (id: string) => {
    playSfx('click');
    setSelectedId(id);
  };

  const handleDeploy = (id: string) => {
    deploy(id);
    if (freeSlots > 0) setDockTab('ops');
  };

  const scrollDock = (dir: 1 | -1) => {
    scrollerRef.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  return (
    <div className="view grid-view">
      <div className="scanlan">
        <div className="map-wrap">
          <MapLayer
            st={st}
            selectedId={selected?.id ?? null}
            filter={filter}
            matches={matches}
            attack={stats.attack}
            slots={stats.slots}
            onSelect={selectNode}
            onOpenDefense={() => {
              playSfx('click');
              setView('defense');
            }}
          />

          <header className="map-head">
            <div className="eyebrow">// UNIT MAP · MODULE 02 · 10.42.0.0/24</div>
            <h1>THE GRID</h1>
          </header>

          <div className="map-filter" role="group" aria-label="Filter map nodes">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={filter === f.id ? 'on' : ''}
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

          <div className="map-legend" aria-hidden="true">
            <span>
              <i className="lg idle" /> OPEN
            </span>
            <span>
              <i className="lg active" /> BREACH
            </span>
            <span>
              <i className="lg cooling" /> REBUILD
            </span>
            <span>
              <i className="lg hostile" /> PROBE
            </span>
          </div>

          {selected && (
            <svg className="map-leader" aria-hidden="true">
              <line
                x1="27%"
                y1="250"
                x2={`${mapPoint(st.targets.findIndex((t) => t.id === selected.id)).x}%`}
                y2={`${mapPoint(st.targets.findIndex((t) => t.id === selected.id)).y}%`}
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          )}

          <span className="map-watermark" aria-hidden="true">
            SCANLAN v2.6 // PASSIVE SCAN
          </span>
        </div>

        {selected && (
          <NodeDossier
            key={selected.id}
            t={selected}
            clock={st.clock}
            attack={stats.attack}
            freeSlots={freeSlots}
            activeOp={selectedOp}
            onDeploy={handleDeploy}
            onAbort={abort}
          />
        )}

        <section className="map-dock" aria-label="Operations and runners">
          <header className="dock-head">
            <div className="dock-tabs" role="tablist" aria-label="Dock panels">
              <DockTabButton id="ops" tab={dockTab} setTab={setDockTab} label="OPERATIONS" count={st.ops.length} />
              <DockTabButton
                id="runners"
                tab={dockTab}
                setTab={setDockTab}
                label="RUNNERS"
                count={st.targets.length}
              />
              <DockTabButton id="brief" tab={dockTab} setTab={setDockTab} label="BRIEF" alert={BriefAlert(st)} />
            </div>
            <div className="dock-tools">
              <span className="dock-hint">
                {dockTab === 'ops'
                  ? `${st.ops.length}/${stats.slots} RAM IN USE`
                  : dockTab === 'runners'
                    ? `${fmtCompact(stats.cps, 1)} ¢/s IDLE · ATK ${stats.attack}`
                    : 'FIELD MANUAL'}
              </span>
              <button type="button" className="dock-arrow" onClick={() => scrollDock(-1)} aria-label="Scroll cards left">
                <Icon name="arrow" size={14} style={{ transform: 'rotate(180deg)' }} />
              </button>
              <button type="button" className="dock-arrow" onClick={() => scrollDock(1)} aria-label="Scroll cards right">
                <Icon name="arrow" size={14} />
              </button>
            </div>
          </header>

          <div className="dock-scroller" ref={scrollerRef}>
            {dockTab === 'ops' &&
              (st.ops.length === 0 ? (
                <div className="dock-empty">
                  <span className="dock-empty-ico">
                    <Icon name="target" size={20} />
                  </span>
                  <div>
                    <b>NO ACTIVE INTRUSIONS</b>
                    <p>
                      Select a runner on the map, read the dossier, then hit BREACH VAULT. Intrusions run on their
                      own while you upgrade the rig.
                    </p>
                  </div>
                </div>
              ) : (
                st.ops.map((op) => <OpCard key={op.id} op={op} clock={st.clock} onAbort={abort} />)
              ))}

            {dockTab === 'runners' &&
              st.targets.map((t, i) => (
                <RunnerCard
                  key={t.id}
                  t={t}
                  index={i}
                  selected={selected?.id === t.id}
                  clock={st.clock}
                  active={isActive(t)}
                  onSelect={selectNode}
                />
              ))}

            {dockTab === 'brief' && <BriefCards st={st} />}
          </div>
        </section>
      </div>
    </div>
  );
}

function BriefAlert(st: GameState): boolean {
  return !(st.stats.hacksWon > 0 && st.stats.hardwareBuys > 0 && st.stats.softwareBuys > 0 && st.hardware.firewall > 0);
}

function DockTabButton({
  id,
  tab,
  setTab,
  label,
  count,
  alert,
}: {
  id: DockTab;
  tab: DockTab;
  setTab: (t: DockTab) => void;
  label: string;
  count?: number;
  alert?: boolean;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={tab === id}
      className={`dock-tab ${tab === id ? 'on' : ''}`}
      onClick={() => {
        playSfx('click');
        setTab(id);
      }}
    >
      {label}
      {count !== undefined && <i>{String(count).padStart(2, '0')}</i>}
      {alert && <span className="tab-dot" aria-label="Incomplete steps" />}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/*  MAP LAYER (zoom, links, nodes)                                     */
/* ------------------------------------------------------------------ */

const ZOOM_MIN = 0.85;
const ZOOM_MAX = 1.3;
const ZOOM_STEP = 0.15;

function MapLayer({
  st,
  selectedId,
  filter,
  matches,
  attack,
  slots,
  onSelect,
  onOpenDefense,
}: {
  st: GameState;
  selectedId: string | null;
  filter: MapFilter;
  matches: (t: Target) => boolean;
  attack: number;
  slots: number;
  onSelect: (id: string) => void;
  onOpenDefense: () => void;
}) {
  const [zoom, setZoom] = useState(1);
  const clock = st.clock;
  const activeCount = st.ops.length;

  const isDim = (t: Target) => filter !== 'all' && !matches(t) && selectedId !== t.id;

  return (
    <>
      <div className="map-stage">
        <div className="map-grid-bg" aria-hidden="true" />
        <div className="map-rings" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <div className="map-sweep" aria-hidden="true" />

        <div className="map-plane" style={{ transform: `scale(${zoom})` }}>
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
                  className={`map-link ${state} ${isDim(t) ? 'dim' : ''}`}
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

          <div className="map-core">
            <span className="map-core-ico" aria-hidden="true">
              <Icon name="cpu" size={15} />
            </span>
            <b>YOUR RIG</b>
            <small>
              ATK {attack} · RAM {activeCount}/{slots}
            </small>
          </div>

          {st.targets.map((t, i) => (
            <MapNode
              key={t.id}
              t={t}
              index={i}
              clock={clock}
              selected={selectedId === t.id}
              dim={isDim(t)}
              activeOp={st.ops.find((o) => o.targetId === t.id)}
              onSelect={onSelect}
            />
          ))}

          {mapIncoming(st.incoming).map((inc, i) => (
            <HostileNode key={inc.id} inc={inc} index={i} clock={clock} onOpen={onOpenDefense} />
          ))}
        </div>
      </div>

      <div className="zoom-stack" role="group" aria-label="Map zoom">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(ZOOM_MAX, Math.round((z + ZOOM_STEP) * 100) / 100))}
          disabled={zoom >= ZOOM_MAX}
          aria-label="Zoom in"
        >
          +
        </button>
        <span aria-hidden="true">{Math.round(zoom * 100)}</span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(ZOOM_MIN, Math.round((z - ZOOM_STEP) * 100) / 100))}
          disabled={zoom <= ZOOM_MIN}
          aria-label="Zoom out"
        >
          −
        </button>
        <button
          type="button"
          className="zoom-reset"
          onClick={() => {
            playSfx('click');
            setZoom(1);
          }}
          disabled={zoom === 1}
          aria-label="Reset zoom"
        >
          <Icon name="target" size={14} />
        </button>
      </div>
    </>
  );
}

function nodeClasses(selected: boolean, active: boolean, cooling: boolean, dim: boolean, extra = '') {
  return [
    'map-node',
    selected ? 'is-selected' : '',
    active ? 'is-active' : '',
    cooling ? 'is-cooling' : '',
    dim ? 'is-dim' : '',
    extra,
  ]
    .filter(Boolean)
    .join(' ');
}

function MapNode({
  t,
  index,
  clock,
  selected,
  dim,
  activeOp,
  onSelect,
}: {
  t: Target;
  index: number;
  clock: number;
  selected: boolean;
  dim: boolean;
  activeOp?: Operation;
  onSelect: (id: string) => void;
}) {
  const pos = mapPoint(index);
  const remaining = Math.max(0, t.cooldownUntil - clock);
  const cooling = remaining > 0;
  const active = Boolean(activeOp);
  const p = activeOp ? clamp((clock - activeOp.startedAt) / activeOp.duration, 0, 1) : 0;
  const status = active
    ? `BREACH ${Math.floor(p * 100)}%`
    : cooling
      ? `REBUILD ${fmtClock(remaining)}`
      : `ICE ${t.defense} · OPEN`;

  const side = pos.x > 58 ? 'flip' : '';
  const vertical = pos.y > 70 ? 'low' : '';

  return (
    <button
      type="button"
      className={nodeClasses(selected, active, cooling, dim, `${side} ${vertical}`)}
      style={{ '--x': pos.x, '--y': pos.y, '--i': index } as CSSProperties}
      onClick={() => onSelect(t.id)}
      aria-pressed={selected}
      aria-label={`${t.handle} — ICE ${t.defense}, vault ${t.vault} credits, ${t.data} data. ${status}`}
    >
      <span className="node-marker" aria-hidden="true">
        <i />
      </span>
      <span className="node-label">
        <b>{t.handle}</b>
        <small>{status}</small>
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
      className={`map-node hostile ${pos.x > 58 ? 'flip' : ''} ${pos.y > 70 ? 'low' : ''}`}
      style={{ '--x': pos.x, '--y': pos.y } as CSSProperties}
      onClick={onOpen}
      aria-label={`Incoming probe from ${inc.attacker}, ${inc.power} attack — impact in ${remaining.toFixed(1)} seconds. Open defense.`}
    >
      <span className="node-marker" aria-hidden="true">
        <i />
      </span>
      <span className="node-label">
        <b>{inc.attacker}</b>
        <small>PROBE · {remaining.toFixed(1)}s</small>
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/*  NODE DOSSIER (selected target detail)                              */
/* ------------------------------------------------------------------ */

function StatRow({ label, value, note, pct }: { label: string; value: string; note?: string; pct: number }) {
  return (
    <div className="drow">
      <div className="drow-head">
        <span>{label}</span>
        <b>
          {value}
          {note && <em>{note}</em>}
        </b>
      </div>
      <SegBar pct={pct} segments={16} />
    </div>
  );
}

function NodeDossier({
  t,
  clock,
  attack,
  freeSlots,
  activeOp,
  onDeploy,
  onAbort,
}: {
  t: Target;
  clock: number;
  attack: number;
  freeSlots: number;
  activeOp?: Operation;
  onDeploy: (id: string) => void;
  onAbort: (id: string) => void;
}) {
  const remaining = Math.max(0, t.cooldownUntil - clock);
  const cooling = remaining > 0;
  const tier = targetTier(t.defense, attack);
  const chance = successChance(attack, t.defense);
  const duration = hackDuration(attack, t.defense);
  const odds = oddsClass(chance);
  const activePct = activeOp ? clamp((clock - activeOp.startedAt) / activeOp.duration, 0, 1) : 0;
  const coolPct = cooling
    ? clamp(1 - remaining / Math.max(0.1, t.cooldownUntil - t.cooldownStart), 0, 1)
    : 0;
  const state = activeOp ? 'active' : cooling ? 'cooling' : 'open';

  const iceBar = clamp(t.defense / (t.defense + attack), 0, 1);
  const vaultBar = clamp(t.vault / 600, 0.08, 1);
  const dataBar = clamp(t.data / 14, 0.08, 1);

  return (
    <aside className={`node-panel ${cooling ? 'is-cooling' : ''}`} aria-label="Selected target dossier">
      <div className="dossier-visual">
        <span className="dv-grid" aria-hidden="true" />
        <Sigil char={t.sigil} size="lg" />
        <span className="dv-tier">{tier.label}</span>
        <span className="dv-ip">{t.ip}</span>
      </div>

      <div className="dossier-id">
        <div className="dossier-code">
          <i className={`status-dot ${state}`} aria-hidden="true" />
          NODE // {t.region}
        </div>
        <b className="dossier-handle">{t.handle}</b>
        <span className="dossier-sub">{t.archetype}</span>
      </div>

      <p className="dossier-note">{t.note}</p>

      <div className="dossier-rows">
        <StatRow label="FIREWALL" value={`${t.defense}`} note="ICE" pct={iceBar} />
        <StatRow label="VAULT" value={`₵${fmtCompact(t.vault)}`} note="CREDITS" pct={vaultBar} />
        <StatRow label="DATA" value={`+${t.data}`} note="RESEARCH" pct={dataBar} />
      </div>

      {activeOp ? (
        <div className="dossier-state">
          <div className="ds-row">
            <span>
              <i className="blink-dot" aria-hidden="true" /> INTRUSION ACTIVE
            </span>
            <b>{Math.floor(activePct * 100)}%</b>
          </div>
          <SegBar pct={activePct} segments={18} label={`Intrusion ${Math.floor(activePct * 100)} percent complete`} />
          <p>{Math.max(0, activeOp.endsAt - clock).toFixed(1)}s until the vault cracks.</p>
          <button type="button" className="btn dossier-btn ghost" onClick={() => onAbort(activeOp.id)}>
            <span className="btn-label">
              <Icon name="close" size={13} /> ABORT INTRUSION
            </span>
          </button>
        </div>
      ) : cooling ? (
        <div className="dossier-state">
          <div className="ds-row">
            <span>ICE REBUILDING</span>
            <b>{fmtClock(remaining)}</b>
          </div>
          <SegBar pct={coolPct} segments={18} tone="warn" label="Rebuild progress" />
          <p>Their firewall is re-rolling the vault. Case it once it is back online.</p>
        </div>
      ) : (
        <div className="dossier-state">
          <div className="ds-row">
            <span>BREACH ODDS</span>
            <b className={`tone-${odds}`}>{fmtPct(chance)}</b>
          </div>
          <SegBar pct={chance} tone={odds as 'good' | 'warn' | 'bad'} segments={18} label="Breach odds" />
          <div className="ds-foot">
            <span>~{Math.round(duration)}s OPERATION</span>
            <span>
              WIN +₵{fmtCompact(t.vault)} · +{t.data} DATA
            </span>
          </div>
          <button
            type="button"
            className={`btn dossier-btn breach-btn ${freeSlots === 0 ? 'is-blocked' : ''}`}
            disabled={freeSlots === 0}
            onClick={() => onDeploy(t.id)}
          >
            <span className="btn-label">
              <Icon name="target" size={14} />
              {freeSlots === 0 ? 'ALL RAM BUSY' : 'BREACH VAULT'}
              <small>~{Math.round(duration)}s</small>
              <Icon name="arrow" size={14} />
            </span>
          </button>
        </div>
      )}
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/*  DOCK CARDS                                                         */
/* ------------------------------------------------------------------ */

function OpCard({ op, clock, onAbort }: { op: Operation; clock: number; onAbort: (id: string) => void }) {
  const p = clamp((clock - op.startedAt) / op.duration, 0, 1);
  const left = Math.max(0, op.endsAt - clock);
  const phase =
    p < 0.22
      ? 'PROBING PORTS'
      : p < 0.5
        ? 'INJECTING PAYLOAD'
        : p < 0.82
          ? 'ESCALATING PRIVILEGES'
          : 'DRAINING VAULT';
  const tone = oddsClass(op.chance);
  return (
    <article className="dock-card op-card">
      <header className="card-top">
        <span className="card-id">OP // {op.id.slice(-4).toUpperCase()}</span>
        <button type="button" className="card-act" onClick={() => onAbort(op.id)}>
          ABORT <Icon name="close" size={10} />
        </button>
      </header>
      <div className="card-main">
        <Sigil char={op.sigil} size="sm" />
        <div className="card-name">
          <b>{op.targetHandle}</b>
          <small>
            <i className="blink-dot" aria-hidden="true" /> {phase}
          </small>
        </div>
        <span className="card-pct">{Math.floor(p * 100)}%</span>
      </div>
      <SegBar pct={p} segments={20} label={`Intrusion progress ${Math.floor(p * 100)} percent`} />
      <footer className="card-foot">
        <span>{left.toFixed(1)}s LEFT</span>
        <span>
          <em className={`tone-${tone}`}>{fmtPct(op.chance)}</em> ODDS · +₵{fmtCompact(op.lootCredits)} · +{op.lootData}D
        </span>
      </footer>
    </article>
  );
}

function RunnerCard({
  t,
  index,
  selected,
  clock,
  active,
  onSelect,
}: {
  t: Target;
  index: number;
  selected: boolean;
  clock: number;
  active: boolean;
  onSelect: (id: string) => void;
}) {
  const remaining = Math.max(0, t.cooldownUntil - clock);
  const cooling = remaining > 0;
  const state = active ? 'BREACHING' : cooling ? `REBUILD ${fmtClock(remaining)}` : 'OPEN';
  const stateCls = active ? 'active' : cooling ? 'cooling' : 'open';
  return (
    <button
      type="button"
      className={`dock-card runner-card ${selected ? 'on' : ''}`}
      onClick={() => onSelect(t.id)}
      aria-pressed={selected}
    >
      <header className="card-top">
        <span className="card-id">NODE // {String(index + 1).padStart(2, '0')}</span>
        <span className={`card-state ${stateCls}`}>
          <i className={`status-dot ${stateCls}`} aria-hidden="true" /> {state}
        </span>
      </header>
      <div className="card-main">
        <Sigil char={t.sigil} size="sm" />
        <div className="card-name">
          <b>{t.handle}</b>
          <small>
            {t.ip} · {t.archetype}
          </small>
        </div>
      </div>
      <div className="runner-stats">
        <span>
          ICE <b>{t.defense}</b>
        </span>
        <span>
          VAULT <b>₵{fmtCompact(t.vault)}</b>
        </span>
        <span>
          DATA <b>+{t.data}</b>
        </span>
      </div>
      <footer className="card-foot">
        <span>{t.region}</span>
        <span className="card-link">
          DOSSIER <Icon name="arrow" size={11} />
        </span>
      </footer>
    </button>
  );
}

function BriefCards({ st }: { st: GameState }) {
  const steps = [
    { label: 'Breach a runner', done: st.stats.hacksWon > 0 },
    { label: 'Upgrade hardware', done: st.stats.hardwareBuys > 0 },
    { label: 'Install software', done: st.stats.softwareBuys > 0 },
    { label: 'Fortify your ICE', done: st.hardware.firewall > 0 },
  ];
  const completed = steps.filter((s) => s.done).length;
  const cps = getStats(st.hardware, st.software).cps;

  return (
    <>
      <article className="dock-card brief-card">
        <header className="card-top">
          <span className="card-id">ONBOARDING</span>
          <span className="card-state">
            {completed}/{steps.length} DONE
          </span>
        </header>
        <div className="brief-title">
          <b>FIRST STEPS</b>
          <SegBar pct={completed / steps.length} segments={12} />
        </div>
        <ol className="brief-steps">
          {steps.map((s, i) => (
            <li key={s.label} className={s.done ? 'done' : ''}>
              <span className="dir-check">{s.done ? <Icon name="check" size={11} /> : String(i + 1).padStart(2, '0')}</span>
              {s.label}
            </li>
          ))}
        </ol>
      </article>

      <article className="dock-card brief-card">
        <header className="card-top">
          <span className="card-id">MANUAL // 01</span>
          <span className="card-state">BREACHING</span>
        </header>
        <div className="brief-ico">
          <Icon name="target" size={22} />
        </div>
        <div className="brief-copy">
          <b>CRACK THE VAULT</b>
          <p>
            Click a runner node, read its dossier, then hit BREACH VAULT. Ops finish on their own and pay credits
            plus data — abort any that look doomed.
          </p>
        </div>
      </article>

      <article className="dock-card brief-card">
        <header className="card-top">
          <span className="card-id">MANUAL // 02</span>
          <span className="card-state">HEAT / TRACE</span>
        </header>
        <div className="brief-ico">
          <Icon name="warning" size={22} />
        </div>
        <div className="brief-copy">
          <b>KEEP IT COOL</b>
          <p>
            Every intrusion adds heat. At 100% a trace seizes 10% of your credits. Upgraded coolers bleed heat
            faster and hot rigs draw more probes.
          </p>
        </div>
      </article>

      <article className="dock-card brief-card">
        <header className="card-top">
          <span className="card-id">MANUAL // 03</span>
          <span className="card-state">IDLE YIELD</span>
        </header>
        <div className="brief-ico">
          <Icon name="cpu" size={22} />
        </div>
        <div className="brief-copy">
          <b>MINE WHILE AWAY</b>
          <p>
            Your rig mints {cps.toFixed(1)} ¢/s around the clock, even offline (65% yield, up to 8h). Spend those
            credits in RIG before you walk away.
          </p>
        </div>
      </article>
    </>
  );
}
