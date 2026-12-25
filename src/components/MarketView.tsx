import { useState } from 'react';
import {
  BOARDS,
  BOARD_ORDER,
  CATEGORY_LABELS,
  EXPOSURE_LOCAL,
  EXPOSURE_OFFSHORE,
  MAX_PLOT,
  MAX_PROGRAM_LEVEL,
  MAX_VPN,
  OFFSHORE_RENT_SHARE,
  OFFSHORE_SETUP,
  OFFSHORE_YIELD_MULT,
  PARTS_BY_CATEGORY,
  PART_BY_ID,
  PLOT_COSTS,
  PROGRAMS,
  PROGRAM_ORDER,
  SOCKET_DEFS,
  VPN_COSTS,
} from '../game/content';
import { fmtCredits, fmtPct, fmtRate, getServerDerived, getStats } from '../game/stats';
import { useGame } from '../game/store';
import type { BoardId, PartCategory, ProgramId, Server, SocketId } from '../game/types';
import { useUi } from '../state/uiStore';
import { Icon } from './Icon';
import { SpecRow } from './PartBits';
import { ViewHead } from './ui';

type MarketTab = 'parts' | 'boards' | 'services' | 'programs';

const TABS: { id: MarketTab; label: string }[] = [
  { id: 'parts', label: 'PARTS' },
  { id: 'boards', label: 'BOARDS' },
  { id: 'services', label: 'SERVICES' },
  { id: 'programs', label: 'PROGRAMS' },
];

const CATS: PartCategory[] = ['cpu', 'ram', 'bandwidth', 'cooling', 'firewall', 'honeypot'];

const NON_RAM_SOCKET: Record<Exclude<PartCategory, 'ram'>, SocketId> = {
  cpu: 'cpu',
  bandwidth: 'bandwidth',
  cooling: 'cooling',
  firewall: 'firewall',
  honeypot: 'honeypot',
};

/** Which socket on this server a market purchase of `category` would go into. */
function targetSocket(srv: Server, category: PartCategory): SocketId | null {
  if (!srv.boardId) return null;
  const board = BOARDS[srv.boardId];
  const live = (s: SocketId) => board.locked[s] === undefined || srv.unlocked.includes(s);
  if (category === 'ram') {
    const rams: SocketId[] = ['ram1', 'ram2', 'ram3'];
    const liveRams = rams.filter(live);
    if (liveRams.length === 0) return null;
    const empty = liveRams.find((s) => !srv.parts[s]);
    if (empty) return empty;
    return liveRams.reduce((weak, s) => {
      const a = PART_BY_ID[srv.parts[s] ?? '']?.cost ?? 0;
      const b = PART_BY_ID[srv.parts[weak] ?? '']?.cost ?? 0;
      return a < b ? s : weak;
    }, liveRams[0]);
  }
  const socket = NON_RAM_SOCKET[category];
  return live(socket) ? socket : null;
}

export function MarketView() {
  const st = useGame((s) => s.state);
  const installPart = useGame((s) => s.installPart);
  const installBoard = useGame((s) => s.installBoard);
  const buyVpn = useGame((s) => s.buyVpn);
  const buySw = useGame((s) => s.buySw);
  const buyServer = useGame((s) => s.buyServer);
  const setHosting = useGame((s) => s.setHosting);

  const selectedId = useUi((s) => s.serverId);
  const selectServer = useUi((s) => s.selectServer);

  const [tab, setTab] = useState<MarketTab>('parts');
  const [cat, setCat] = useState<PartCategory>('cpu');

  const stats = getStats(st);
  const srv = st.servers.find((s) => s.id === selectedId) ?? st.servers[0];
  const d = getServerDerived(srv, st.software);
  const funds = st.credits + st.banked;

  const socket = targetSocket(srv, cat);
  const parts = PARTS_BY_CATEGORY[cat];

  return (
    <div className="view market-view">
      <ViewHead label="MARKET" meta={`${fmtCredits(funds)} TO SPEND`} />

      {/* target server */}
      <section className="market-target" aria-label="Target server">
        <header className="sec-head">
          <span className="overline">TARGET SERVER</span>
          <span className="view-meta">
            {srv.name} · {d.board ? `${d.powerDraw}/${d.powerLimit}W` : 'EMPTY'}
          </span>
        </header>
        <div className="server-row">
          {st.servers.map((s) => {
            const sd = stats.servers.find((x) => x.serverId === s.id);
            const active = s.id === srv.id;
            return (
              <button
                key={s.id}
                type="button"
                className={`server-tab ${active ? 'on' : ''}`}
                onClick={() => selectServer(s.id)}
                aria-pressed={active}
              >
                <span className="server-tab-top">
                  <b>{s.name}</b>
                </span>
                <span className="server-tab-meta">
                  {s.boardId && sd ? `₵${fmtRate(sd.yieldNet)}/s · ${Math.round(sd.temp)}°C` : 'EMPTY'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="seg" role="tablist" aria-label="Market sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`seg-btn ${tab === t.id ? 'on' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ---------------- PARTS ---------------- */}
      {tab === 'parts' && (
        <section className="shop-sec" aria-label="Parts shop">
          <div className="cat-row" role="tablist" aria-label="Part category">
            {CATS.map((c) => (
              <button
                key={c}
                type="button"
                role="tab"
                aria-selected={cat === c}
                className={`chip ${cat === c ? 'on' : ''}`}
                onClick={() => setCat(c)}
              >
                {CATEGORY_LABELS[c]}
              </button>
            ))}
          </div>

          <p className="shop-hint">
            {!srv.boardId
              ? `${srv.name} has no motherboard yet — install one in the BOARDS tab first.`
              : socket
                ? `Buys install into ${srv.name} → ${SOCKET_DEFS[socket].label}. Power ${d.powerDraw}/${d.powerLimit}W.`
                : cat === 'ram'
                  ? `Every RAM socket is locked on ${srv.name} — unlock one in RIG, or switch target server.`
                  : `${SOCKET_DEFS[NON_RAM_SOCKET[cat]].label} is locked on ${srv.name} — unlock it in RIG, or switch target server.`}
          </p>

          <ul className="part-list">
            {parts.map((part) => {
              const installed = socket ? srv.parts[socket] === part.id : false;
              const currentId = socket ? srv.parts[socket] : undefined;
              const cur = currentId ? PART_BY_ID[currentId] : null;
              const newPower = d.powerDraw - (cur?.power ?? 0) + part.power;
              const over = socket ? newPower > d.powerLimit : false;
              const afford = funds >= part.cost;
              const disabled = !socket || installed || over || !afford;
              const label = !srv.boardId
                ? 'NO BOARD'
                : !socket
                  ? 'LOCKED'
                  : installed
                    ? 'OWNED'
                    : over
                      ? 'OVER W'
                      : cur
                        ? 'REPLACE'
                        : 'INSTALL';
              return (
                <li key={part.id} className={`part-row ${installed ? 'is-on' : ''}`}>
                  <div className="part-info">
                    <div className="part-name">
                      <b>{part.name}</b>
                      {socket && <i className="part-tag">→ {SOCKET_DEFS[socket].label}</i>}
                      {installed && <i className="part-tag">INSTALLED</i>}
                    </div>
                    <p className="part-blurb">{part.blurb}</p>
                    <SpecRow part={part} />
                  </div>
                  <button
                    type="button"
                    className="pick-btn"
                    disabled={disabled}
                    onClick={() => socket && installPart(srv.id, socket, part.id)}
                    aria-label={
                      disabled
                        ? `${part.name}: ${label}`
                        : `${cur ? 'Replace with' : 'Install'} ${part.name} on ${srv.name} for ${fmtCredits(part.cost)}`
                    }
                  >
                    <span>{label}</span>
                    {installed ? <small>✓</small> : <small>{over ? `${newPower}W` : fmtCredits(part.cost)}</small>}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* ---------------- BOARDS ---------------- */}
      {tab === 'boards' && (
        <section className="shop-sec" aria-label="Motherboards">
          <p className="shop-hint">
            A motherboard sets the socket count and the power ceiling for {srv.name}. Installed parts stay live.
          </p>
          <ul className="part-list">
            {BOARD_ORDER.map((boardId) => {
              const board = BOARDS[boardId];
              const installed = srv.boardId === boardId;
              const over = d.powerDraw > board.powerLimit;
              const afford = funds >= board.cost;
              const lockedList = (Object.keys(board.locked) as SocketId[]).filter(
                (s) => board.locked[s] !== undefined && !srv.unlocked.includes(s),
              );
              return (
                <li key={boardId} className={`part-row ${installed ? 'is-on' : ''}`}>
                  <div className="part-info">
                    <div className="part-name">
                      <b>{board.name}</b>
                      <i className="part-tag">{board.tag}</i>
                      {installed && <i className="part-tag">INSTALLED</i>}
                    </div>
                    <p className="part-blurb">{board.blurb}</p>
                    <ul className="spec-row">
                      <li>
                        <span>POWER</span>
                        <b>{board.powerLimit}W</b>
                      </li>
                      <li>
                        <span>YIELD</span>
                        <b>×{board.yieldMult}</b>
                      </li>
                      <li>
                        <span>HEAT</span>
                        <b>×{board.heatMult}</b>
                      </li>
                      <li>
                        <span>LOCKED</span>
                        <b>{lockedList.length === 0 ? 'NONE' : lockedList.map((s) => SOCKET_DEFS[s].label).join(', ')}</b>
                      </li>
                    </ul>
                  </div>
                  <button
                    type="button"
                    className="pick-btn"
                    disabled={installed || over || !afford}
                    onClick={() => installBoard(srv.id, boardId as BoardId)}
                    aria-label={
                      installed
                        ? `${board.name} installed`
                        : over
                          ? `${board.name} cannot power current parts`
                          : `Install ${board.name} on ${srv.name} for ${fmtCredits(board.cost)}`
                    }
                  >
                    <span>{installed ? 'OWNED' : over ? 'OVER W' : board.cost === 0 ? 'FREE' : 'INSTALL'}</span>
                    {!installed && <small>{over ? `NEED ${board.powerLimit}W+` : fmtCredits(board.cost)}</small>}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* ---------------- SERVICES ---------------- */}
      {tab === 'services' && (
        <section className="shop-sec" aria-label="Services">
          <article className="svc-card">
            <header className="svc-head">
              <span className="overline">
                <Icon name="bolt" size={12} /> VPN MESH
              </span>
              <span className="view-meta">
                {st.vpnHops}/{MAX_VPN} HOPS
              </span>
            </header>
            <b className="svc-title">
              {st.vpnHops === 0 ? 'No VPN — your identity is exposed' : `VPN ×${st.vpnHops} hops`}
            </b>
            <ul className="svc-list">
              <li>
                <span>Rivals find you</span>
                <b>×{(1 + 0.35 * st.vpnHops).toFixed(2)} rarer</b>
              </li>
              <li>
                <span>Your attacks run</span>
                <b>+{12 * st.vpnHops}% slower</b>
              </li>
              <li>
                <span>Honeypot trace windows</span>
                <b>+{6 * st.vpnHops}s</b>
              </li>
            </ul>
            {st.vpnHops < MAX_VPN ? (
              <button
                type="button"
                className="btn svc-btn"
                disabled={funds < VPN_COSTS[st.vpnHops]}
                onClick={buyVpn}
              >
                ADD VPN HOP <small>{fmtCredits(VPN_COSTS[st.vpnHops])}</small>
              </button>
            ) : (
              <button type="button" className="btn svc-btn" disabled>
                VPN MESH MAXED
              </button>
            )}
          </article>

          <article className="svc-card">
            <header className="svc-head">
              <span className="overline">
                <Icon name="server" size={12} /> HOSTING · {srv.name}
              </span>
              <span className="view-meta">{srv.hosting === 'offshore' ? 'OFFSHORE' : 'LOCAL'}</span>
            </header>
            <b className="svc-title">{srv.hosting === 'offshore' ? 'Offshore — safer, rented, earns less' : 'Local — cheap, exposed, full yield'}</b>
            <ul className="svc-list">
              <li>
                <span>Gross yield</span>
                <b>{srv.hosting === 'offshore' ? `×${OFFSHORE_YIELD_MULT} · rent ${fmtPct(OFFSHORE_RENT_SHARE)} of gross` : '×1 · no rent'}</b>
              </li>
              <li>
                <span>Raid exposure</span>
                <b>
                  ×{srv.hosting === 'offshore' ? EXPOSURE_OFFSHORE : EXPOSURE_LOCAL} (lower is safer)
                </b>
              </li>
              <li>
                <span>Current net yield</span>
                <b>₵{fmtRate(d.yieldNet)}/s</b>
              </li>
            </ul>
            {srv.hosting === 'local' ? (
              <button
                type="button"
                className="btn svc-btn"
                disabled={funds < OFFSHORE_SETUP}
                onClick={() => setHosting(srv.id, 'offshore')}
              >
                MOVE OFFSHORE <small>{fmtCredits(OFFSHORE_SETUP)} SETUP</small>
              </button>
            ) : (
              <button type="button" className="btn ghost svc-btn" onClick={() => setHosting(srv.id, 'local')}>
                MOVE LOCAL <small>FREE</small>
              </button>
            )}
          </article>

          <article className="svc-card">
            <header className="svc-head">
              <span className="overline">
                <Icon name="grid" size={12} /> PLOT EXPANSION
              </span>
              <span className="view-meta">
                {st.servers.length}/{st.plotLimit} SERVERS · MAX {MAX_PLOT}
              </span>
            </header>
            <b className="svc-title">Rack another server on your plot</b>
            <ul className="svc-list">
              <li>
                <span>New chassis</span>
                <b>empty, local, needs a board + CPU</b>
              </li>
              <li>
                <span>Each server</span>
                <b>own temp, power ceiling, hosting, honeypot</b>
              </li>
            </ul>
            {st.plotLimit < MAX_PLOT ? (
              <button
                type="button"
                className="btn svc-btn"
                disabled={funds < PLOT_COSTS[st.plotLimit]}
                onClick={buyServer}
              >
                ADD SERVER <small>{fmtCredits(PLOT_COSTS[st.plotLimit])}</small>
              </button>
            ) : (
              <button type="button" className="btn svc-btn" disabled>
                PLOT FULL
              </button>
            )}
          </article>
        </section>
      )}

      {/* ---------------- PROGRAMS ---------------- */}
      {tab === 'programs' && (
        <section className="shop-sec" aria-label="Programs">
          <p className="shop-hint">
            Programs are global and bought with DATA (+{Math.floor(st.data)} in reserve). Data comes from probes, raids
            and honeypot traces.
          </p>
          <ul className="prog-list">
            {PROGRAM_ORDER.map((id) => (
              <ProgramCard key={id} id={id} level={st.software[id]} data={st.data} onBuy={() => buySw(id)} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function ProgramCard({
  id,
  level,
  data,
  onBuy,
}: {
  id: ProgramId;
  level: number;
  data: number;
  onBuy: () => void;
}) {
  const def = PROGRAMS[id];
  const maxed = level >= MAX_PROGRAM_LEVEL[id];
  const current = def.tiers[level];
  const next = maxed ? null : def.tiers[level + 1];
  const afford = next ? data >= next.cost : false;

  return (
    <li className="prog-card">
      <header className="prog-head">
        <span className="sigil sigil-sm" aria-hidden="true">
          <Icon name={def.icon} size={16} />
        </span>
        <div className="prog-id">
          <b>{def.name}</b>
          <span>
            {def.branch} · LV {level}/{MAX_PROGRAM_LEVEL[id]}
          </span>
        </div>
      </header>
      <p className="prog-tagline">{def.tagline}</p>

      <div className="prog-tier">
        <small>ACTIVE</small>
        <b>{current.name}</b>
        <span>{current.blurb}</span>
      </div>

      {next ? (
        <>
          <div className="prog-tier is-next">
            <small>NEXT</small>
            <b>{next.name}</b>
            <span>{next.blurb}</span>
          </div>
          <button type="button" className="btn svc-btn" disabled={!afford} onClick={onBuy}>
            INSTALL <small>{next.cost} DATA</small>
          </button>
        </>
      ) : (
        <button type="button" className="btn svc-btn" disabled>
          MAXED OUT
        </button>
      )}
    </li>
  );
}
