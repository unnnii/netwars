import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  BOARDS,
  BOARD_ORDER,
  MAX_PLOT,
  OFFSHORE_SETUP,
  PART_BY_ID,
  PLOT_COSTS,
  SCAN_COOLDOWN,
  SOCKET_DEFS,
  SOCKETS,
  nextPart,
} from '../game/content';
import { clamp, fmtCredits, fmtRate, getServerDerived, getStats, partsForSocket, type ServerDerived } from '../game/stats';
import { useGame } from '../game/store';
import type { BoardId, Server, SocketId } from '../game/types';
import { useUi } from '../state/uiStore';
import { Icon } from './Icon';
import { SpecRow } from './PartBits';
import { Bar, ViewHead } from './ui';

/* ------------------------------------------------------------------ */
/*  BOARD GEOMETRY — percentage boxes on a 340×300 board               */
/* ------------------------------------------------------------------ */

interface Box {
  left: string;
  top: string;
  width: string;
  height: string;
}

const SLOT_POS: Record<SocketId, Box> = {
  cpu: { left: '36%', top: '16%', width: '30%', height: '34%' },
  bandwidth: { left: '4%', top: '5%', width: '27%', height: '16%' },
  cooling: { left: '4%', top: '24%', width: '27%', height: '19%' },
  firewall: { left: '4%', top: '46%', width: '27%', height: '19%' },
  honeypot: { left: '4%', top: '68%', width: '27%', height: '25%' },
  ram1: { left: '70%', top: '5%', width: '26%', height: '25%' },
  ram2: { left: '70%', top: '33%', width: '26%', height: '25%' },
  ram3: { left: '70%', top: '61%', width: '26%', height: '25%' },
};

const BRAND_POS: Box = { left: '36%', top: '54%', width: '30%', height: '36%' };

/** Animated data paths from the CPU out to each socket (viewBox 0 0 340 300). */
const FLOW_PATH: Record<SocketId, string> = {
  cpu: '',
  bandwidth: 'M173 48V39H106',
  cooling: 'M122 100H106',
  firewall: 'M138 150V166H106',
  honeypot: 'M173 150V241H106',
  ram1: 'M205 48V52H238',
  ram2: 'M224 100H238',
  ram3: 'M205 150V220H238',
};

const BOARD_TRACES: string[] = [
  'M14 15H6V285H14',
  'M326 270H334V20H326',
  'M238 90V99',
  'M238 174V183',
  'M173 150V162',
  'M106 241H120V285H173V270',
  'M106 39H90V15H60',
];

/* ------------------------------------------------------------------ */
/*  SMALL PIECES                                                       */
/* ------------------------------------------------------------------ */

function isLocked(srv: Server, socket: SocketId): boolean {
  if (!srv.boardId) return true;
  const board = BOARDS[srv.boardId];
  return board.locked[socket] !== undefined && !srv.unlocked.includes(socket);
}

function Sheet({
  title,
  sub,
  onClose,
  children,
}: {
  title: string;
  sub?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Portal to <body> so the sheet always layers above the floating navrail
  // (the view wrapper animates with transforms and would trap it otherwise).
  return createPortal(
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="sheet-head">
          <div className="sheet-title">
            <span className="overline">{title}</span>
            {sub && <span className="sheet-sub">{sub}</span>}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="close" size={15} />
          </button>
        </header>
        <div className="sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------------ */
/*  RIG — plot, vault, selected server status, motherboard builder     */
/* ------------------------------------------------------------------ */

export function RigView() {
  const st = useGame((s) => s.state);
  const bank = useGame((s) => s.bank);
  const scan = useGame((s) => s.scan);
  const buyServer = useGame((s) => s.buyServer);
  const setHosting = useGame((s) => s.setHosting);
  const installBoard = useGame((s) => s.installBoard);
  const installPart = useGame((s) => s.installPart);
  const unlockSocket = useGame((s) => s.unlockSocket);

  const selectedId = useUi((s) => s.serverId);
  const selectServer = useUi((s) => s.selectServer);

  const [selectedSlot, setSelectedSlot] = useState<SocketId>('cpu');
  const [sheet, setSheet] = useState<'parts' | 'board' | null>(null);

  const stats = getStats(st);
  const srv = st.servers.find((s) => s.id === selectedId) ?? st.servers[0];
  const d = getServerDerived(srv, st.software);
  const funds = st.credits + st.banked;
  const income = stats.cps + stats.skimRate;

  const scanWait = SCAN_COOLDOWN - (st.clock - srv.lastScanAt);
  const anomalyClue = Boolean(srv.botnet && srv.botnet.cluesSeen > 0);
  const shieldLeft = st.shieldUntil - st.clock;
  const cooldownLeft = st.raidCooldownUntil - st.clock;
  const statusMeta =
    shieldLeft > 0
      ? `SHIELD ${fmtClockShort(shieldLeft)}`
      : cooldownLeft > 0
        ? `COOLDOWN ${fmtClockShort(cooldownLeft)}`
        : 'EXPOSED';

  const slotLocked = isLocked(srv, selectedSlot);
  const slotDef = SOCKET_DEFS[selectedSlot];
  const cpuInstalled = Boolean(srv.parts.cpu);

  /* ---------------- primary dock action ---------------- */
  let primary: { title: string; sub: string; price: string; enabled: boolean; run: () => void };

  if (!srv.boardId) {
    primary = {
      title: 'CHOOSE MOTHERBOARD',
      sub: `${srv.name} is an empty chassis — board sets slots + power ceiling`,
      price: 'FROM FREE',
      enabled: true,
      run: () => setSheet('board'),
    };
  } else if (slotLocked) {
    const price = BOARDS[srv.boardId].locked[selectedSlot] ?? 0;
    const afford = funds >= price;
    primary = {
      title: `UNLOCK ${slotDef.label} SLOT`,
      sub: afford ? `one-time unlock on ${srv.name}` : `need ${fmtCredits(price - funds)} more`,
      price: fmtCredits(price),
      enabled: afford,
      run: () => unlockSocket(srv.id, selectedSlot),
    };
  } else {
    const currentId = srv.parts[selectedSlot];
    const current = currentId ? PART_BY_ID[currentId] : null;
    const next = nextPart(srv, selectedSlot);
    if (!next) {
      primary = {
        title: `MAXED — ${current?.short ?? '—'}`,
        sub: 'best part available for this slot',
        price: 'OK',
        enabled: false,
        run: () => undefined,
      };
    } else {
      const newPower = d.powerDraw - (current?.power ?? 0) + next.power;
      const over = newPower > d.powerLimit;
      const afford = funds >= next.cost;
      const bits = [`${next.power}W`, next.heat ? `heat +${next.heat}` : null, next.cooling ? `cooling ${next.cooling}` : null]
        .filter(Boolean)
        .join(' · ');
      primary = {
        title: `${current ? 'UPGRADE' : 'INSTALL'} ${slotDef.label} → ${next.short}`,
        sub: over
          ? `over power ceiling (${newPower}/${d.powerLimit}W) — swap the board or another part`
          : !afford
            ? `need ${fmtCredits(next.cost - funds)} more`
            : bits,
        price: fmtCredits(next.cost),
        enabled: !over && afford,
        run: () => installPart(srv.id, selectedSlot, next.id),
      };
    }
  }

  /* ---------------- board flow animation ---------------- */
  const flowDur = `${clamp(2.4 - d.throttle * 1.4, 0.9, 2.4).toFixed(2)}s`;

  const openParts = () => {
    if (!srv.boardId) setSheet('board');
    else setSheet('parts');
  };

  const slotUnlockPrice = srv.boardId ? (BOARDS[srv.boardId].locked[selectedSlot] ?? 0) : 0;

  return (
    <div className="view rig-view">
      <ViewHead label="RIG" meta={statusMeta} />

      {/* ---------------- plot ---------------- */}
      <section className="rig-sec" aria-label="Server plot">
        <header className="sec-head">
          <span className="overline">PLOT</span>
          <span className="view-meta">
            {st.servers.length}/{st.plotLimit} RACKED
          </span>
        </header>
        <div className="server-row">
          {st.servers.map((s) => {
            const sd = stats.servers.find((x) => x.serverId === s.id);
            const active = s.id === srv.id;
            const hot = sd?.overheating ?? false;
            return (
              <button
                key={s.id}
                type="button"
                className={`server-tab ${active ? 'on' : ''}`}
                onClick={() => selectServer(s.id)}
                aria-pressed={active}
                aria-label={`${s.name}${s.boardId ? `, ${fmtCredits(sd?.yieldNet ?? 0)} per second, ${Math.round(sd?.temp ?? 0)} degrees` : ', empty chassis'}`}
              >
                <span className="server-tab-top">
                  <b>{s.name}</b>
                  {s.hosting === 'offshore' && <i className="server-tag">OFF</i>}
                  {s.botnet && s.botnet.cluesSeen > 0 && <i className="server-tag server-tag-warn">?</i>}
                </span>
                <span className="server-tab-meta">
                  {s.boardId ? `₵${fmtRate(sd?.yieldNet ?? 0)}/s · ${Math.round(sd?.temp ?? 0)}°C${hot ? '!' : ''}` : 'EMPTY'}
                </span>
              </button>
            );
          })}
          {st.plotLimit < MAX_PLOT && (
            <button
              type="button"
              className="server-tab add"
              onClick={buyServer}
              aria-label={`Add a server to the plot for ${fmtCredits(PLOT_COSTS[st.plotLimit])}`}
            >
              <span className="server-tab-top">
                <b>+ {fmtCredits(PLOT_COSTS[st.plotLimit])}</b>
              </span>
              <span className="server-tab-meta">ADD SERVER</span>
            </button>
          )}
        </div>
      </section>

      {/* ---------------- vault ---------------- */}
      <section className="vault" aria-label="Credits">
        <div className="vault-cols">
          <div className="vault-col">
            <span className="vault-label">
              <i className="live-dot" aria-hidden="true" /> UNBANKED · AT RISK
            </span>
            <b className="vault-num">{fmtCredits(st.credits)}</b>
            <span className="vault-sub">+₵{fmtRate(income)}/s income</span>
          </div>
          <div className="vault-col">
            <span className="vault-label">BANKED · SAFE</span>
            <b className="vault-num">{fmtCredits(st.banked)}</b>
            <span className="vault-sub">raids can't touch it</span>
          </div>
        </div>
        <button
          type="button"
          className="btn vault-btn"
          onClick={bank}
          disabled={st.credits < 1}
          aria-label="Bank all unbanked credits"
        >
          BANK ALL <small>{fmtCredits(st.credits)}</small>
        </button>
      </section>

      {/* ---------------- selected server ---------------- */}
      <section className="srv-card" aria-label={`${srv.name} status`}>
        <header className="panel-head">
          <span className="overline">
            <i className="live-dot" aria-hidden="true" />
            {srv.name} · {d.board ? d.board.name : 'NO MOTHERBOARD'}
          </span>
          <span className="view-meta">{fmtCredits(d.yieldNet)}/s</span>
        </header>

        {srv.boardId ? (
          <>
            <div className="srv-gauges">
              <div className={`gauge ${d.overheating ? 'is-hot' : ''}`}>
                <div className="gauge-top">
                  <span>TEMPERATURE</span>
                  <b>{Math.round(d.temp)}°C</b>
                </div>
                <Bar
                  pct={d.temp / 100}
                  label={`Hardware temperature ${Math.round(d.temp)} degrees. Throttling starts at 80 degrees.`}
                />
                <div className="gauge-foot">
                  <span>{d.overheating ? `THROTTLED · ${Math.round(d.throttle * 100)}% PERF` : 'NO THROTTLE'}</span>
                  <span>SETTLES {Math.round(d.targetTemp)}°C</span>
                </div>
              </div>
              <div className="gauge">
                <div className="gauge-top">
                  <span>POWER DRAW</span>
                  <b>
                    {d.powerDraw}/{d.powerLimit}W
                  </b>
                </div>
                <Bar
                  pct={d.powerLimit > 0 ? d.powerDraw / d.powerLimit : 0}
                  label={`Power draw ${d.powerDraw} of ${d.powerLimit} watts`}
                />
                <div className="gauge-foot">
                  <span>{Math.max(0, d.powerLimit - d.powerDraw)}W FREE</span>
                  <span>COOLING {d.cooling}</span>
                </div>
              </div>
            </div>

            <div className="fact-row">
              <span className="fact">
                <small>YIELD</small>
                <b>₵{fmtRate(d.yieldNet)}/s</b>
              </span>
              <span className="fact">
                <small>DEFENSE</small>
                <b>{Math.round(d.defense)}</b>
              </span>
              <span className="fact">
                <small>OPS SLOTS</small>
                <b>+{d.ops}</b>
              </span>
              <span className="fact">
                <small>HOSTING</small>
                <b>{srv.hosting === 'offshore' ? 'OFFSHORE' : 'LOCAL'}</b>
              </span>
            </div>

            {srv.hosting === 'offshore' && (
              <p className="srv-note">
                Offshore host takes ₵{fmtRate(d.rent)}/s rent; gross yield is −20% and rivals find this box far less often.
              </p>
            )}
            {anomalyClue && (
              <p className="srv-note srv-note-warn">
                <Icon name="warning" size={12} /> Anomaly clues logged on {srv.name}. Something may be hiding in this box — run SCAN.
              </p>
            )}
            {d.overheating && (
              <p className="srv-note srv-note-warn">
                <Icon name="warning" size={12} /> Overheating: performance throttled to {Math.round(d.throttle * 100)}%. Add cooling or a cooler part.
              </p>
            )}

            <div className="srv-actions">
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => scan(srv.id)}
                disabled={scanWait > 0}
                aria-label={`Scan ${srv.name} for hidden botnets`}
              >
                {scanWait > 0 ? `SCAN ${Math.ceil(scanWait)}s` : anomalyClue ? 'SCAN — ANOMALY ?' : 'SCAN'}
              </button>
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => setHosting(srv.id, srv.hosting === 'local' ? 'offshore' : 'local')}
                aria-label={srv.hosting === 'local' ? `Move ${srv.name} offshore for ${fmtCredits(OFFSHORE_SETUP)}` : `Move ${srv.name} back to local hosting`}
              >
                {srv.hosting === 'local' ? `MOVE OFFSHORE · ${fmtCredits(OFFSHORE_SETUP)}` : 'MOVE LOCAL · FREE'}
              </button>
            </div>
          </>
        ) : (
          <p className="srv-empty">
            Empty chassis. Pick a motherboard to open sockets and set the power ceiling, then install a CPU to start
            earning.
          </p>
        )}
      </section>

      {/* ---------------- motherboard ---------------- */}
      <section className="rig-sec" aria-label="Motherboard builder">
        <header className="sec-head">
          <span className="overline">MOTHERBOARD</span>
          <span className="view-meta">
            {srv.boardId ? `${d.powerDraw}/${d.powerLimit} W · ${d.overheating ? 'HOT' : 'OK'}` : 'NO BOARD'}
          </span>
        </header>

        <div className={`mobo ${srv.boardId ? '' : 'is-empty'} ${d.overheating ? 'is-hot' : ''}`}>
          <svg className="mobo-flow" viewBox="0 0 340 300" preserveAspectRatio="none" aria-hidden="true">
            <g className="trace-base">
              {BOARD_TRACES.map((p) => (
                <path key={p} d={p} />
              ))}
              {SOCKETS.map((s) => (
                <path key={s} d={FLOW_PATH[s]} />
              ))}
            </g>
            {SOCKETS.map((s) => {
              const active = !isLocked(srv, s) && Boolean(srv.parts[s]) && cpuInstalled;
              if (!active) return null;
              return (
                <path
                  key={s}
                  d={FLOW_PATH[s]}
                  className={`trace-flow ${d.overheating ? 'is-hot' : ''}`}
                  style={{ animationDuration: flowDur } as CSSProperties}
                />
              );
            })}
          </svg>

          {SOCKETS.map((s) => {
            const def = SOCKET_DEFS[s];
            const locked = isLocked(srv, s);
            const partId = srv.parts[s];
            const part = partId ? PART_BY_ID[partId] : null;
            const selected = s === selectedSlot;
            const boardPrice = srv.boardId ? BOARDS[srv.boardId].locked[s] : undefined;
            const stateText = !srv.boardId
              ? '—'
              : locked
                ? `LOCKED ${fmtCredits(boardPrice ?? 0)}`
                : part
                  ? part.short
                  : 'EMPTY';
            return (
              <button
                key={s}
                type="button"
                className={`slot ${selected ? 'on' : ''} ${locked ? 'locked' : ''} ${part && !locked ? 'filled' : ''}`}
                style={{ left: SLOT_POS[s].left, top: SLOT_POS[s].top, width: SLOT_POS[s].width, height: SLOT_POS[s].height }}
                onClick={() => setSelectedSlot(s)}
                aria-pressed={selected}
                aria-label={`${def.label} slot: ${stateText}${part && !locked ? `, ${part.name}` : ''}`}
              >
                <span className="slot-ico">
                  <Icon name={locked ? 'lock' : def.icon} size={14} />
                </span>
                <span className="slot-label">{def.label}</span>
                <span className={`slot-val ${part && !locked ? '' : locked ? 'slot-lock' : 'slot-empty'}`}>
                  {stateText}
                </span>
              </button>
            );
          })}

          <div
            className="mobo-brand"
            style={{ left: BRAND_POS.left, top: BRAND_POS.top, width: BRAND_POS.width, height: BRAND_POS.height }}
            aria-hidden="true"
          >
            <span className="mobo-brand-tag">{d.board ? d.board.tag : 'EMPTY'}</span>
            <b>{d.board ? d.board.name : 'NO BOARD'}</b>
            <span className="mobo-brand-meta">
              {d.board ? `₵${fmtRate(d.yieldNet)}/s · ${Math.round(d.temp)}°C` : 'pick a board below'}
            </span>
            {d.overheating && <span className="mobo-warn">THROTTLE {Math.round(d.throttle * 100)}%</span>}
          </div>
        </div>
      </section>

      {/* ---------------- sticky upgrade dock ---------------- */}
      <div className="rig-dock">
        <button
          type="button"
          className="dock-main"
          onClick={primary.run}
          disabled={!primary.enabled}
          aria-label={`${primary.title} — ${primary.sub}`}
        >
          <span className="dock-main-text">
            <b>{primary.title}</b>
            <small>{primary.sub}</small>
          </span>
          <span className="dock-price">{primary.price}</span>
        </button>
        <div className="dock-row">
          <button type="button" className="btn ghost sm" onClick={() => setSheet('board')}>
            MOTHERBOARD
          </button>
          <button type="button" className="btn ghost sm" onClick={openParts}>
            {srv.boardId && slotLocked
              ? `${slotDef.label} · LOCKED ${fmtCredits(slotUnlockPrice)}`
              : `ALL ${slotDef.label} PARTS`}
          </button>
        </div>
      </div>

      {/* ---------------- pickers ---------------- */}
      {sheet === 'parts' && srv.boardId && slotLocked && (
        <Sheet
          title={`${slotDef.label} · ${srv.name}`}
          sub={`POWER ${d.powerDraw}/${d.powerLimit}W · FUNDS ${fmtCredits(funds)}`}
          onClose={() => setSheet(null)}
        >
          <div className="sheet-lock">
            <span className="sheet-lock-ico">
              <Icon name="lock" size={20} />
            </span>
            <b>
              {slotDef.label} socket is locked on {d.board?.name}
            </b>
            <p>Unlock it once and it stays live on this server, whichever board sits in it.</p>
            <button
              type="button"
              className="btn"
              disabled={funds < slotUnlockPrice}
              onClick={() => {
                unlockSocket(srv.id, selectedSlot);
                setSheet(null);
              }}
            >
              UNLOCK {slotDef.label} <small>{fmtCredits(slotUnlockPrice)}</small>
            </button>
          </div>
        </Sheet>
      )}

      {sheet === 'parts' && srv.boardId && !slotLocked && (
        <Sheet
          title={`${slotDef.label} · ${srv.name}`}
          sub={`POWER ${d.powerDraw}/${d.powerLimit}W · FUNDS ${fmtCredits(funds)}`}
          onClose={() => setSheet(null)}
        >
          <ul className="part-list">
            {partsForSocket(selectedSlot).map((part) => {
              const currentId = srv.parts[selectedSlot];
              const installed = currentId === part.id;
              const cur = currentId ? PART_BY_ID[currentId] : null;
              const newPower = d.powerDraw - (cur?.power ?? 0) + part.power;
              const over = newPower > d.powerLimit;
              const afford = funds >= part.cost;
              return (
                <li key={part.id} className={`part-row ${installed ? 'is-on' : ''}`}>
                  <div className="part-info">
                    <div className="part-name">
                      <b>{part.name}</b>
                      {installed && <i className="part-tag">INSTALLED</i>}
                    </div>
                    <p className="part-blurb">{part.blurb}</p>
                    <SpecRow part={part} />
                  </div>
                  <button
                    type="button"
                    className="pick-btn"
                    disabled={installed || over || !afford}
                    onClick={() => {
                      installPart(srv.id, selectedSlot, part.id);
                      setSheet(null);
                    }}
                    aria-label={
                      installed
                        ? `${part.name} installed`
                        : over
                          ? `${part.name} exceeds the power ceiling`
                          : `${cur ? 'Replace with' : 'Install'} ${part.name} for ${fmtCredits(part.cost)}`
                    }
                  >
                    <span>{installed ? 'OWNED' : over ? 'OVER W' : cur ? 'REPLACE' : 'INSTALL'}</span>
                    {!installed && <small>{over ? `${newPower}W` : fmtCredits(part.cost)}</small>}
                  </button>
                </li>
              );
            })}
          </ul>
        </Sheet>
      )}

      {sheet === 'board' && (
        <Sheet
          title={`MOTHERBOARD · ${srv.name}`}
          sub={`CURRENT ${d.board ? d.board.name : 'NONE'} · FUNDS ${fmtCredits(funds)}`}
          onClose={() => setSheet(null)}
        >
          <ul className="part-list">
            {BOARD_ORDER.map((boardId) => {
              const board = BOARDS[boardId];
              const installed = srv.boardId === boardId;
              const over = d.powerDraw > board.powerLimit;
              const afford = funds >= board.cost;
              const lockedList = (Object.keys(board.locked) as SocketId[]).filter((s) => board.locked[s] !== undefined && !srv.unlocked.includes(s));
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
                    onClick={() => {
                      installBoard(srv.id, boardId as BoardId);
                      setSheet(null);
                    }}
                    aria-label={
                      installed
                        ? `${board.name} installed`
                        : over
                          ? `${board.name} cannot power current parts`
                          : `Install ${board.name} for ${fmtCredits(board.cost)}`
                    }
                  >
                    <span>{installed ? 'OWNED' : over ? 'OVER W' : board.cost === 0 ? 'FREE' : 'INSTALL'}</span>
                    {!installed && <small>{over ? `NEED ${board.powerLimit}W+` : fmtCredits(board.cost)}</small>}
                  </button>
                </li>
              );
            })}
          </ul>
        </Sheet>
      )}
    </div>
  );
}

/** Compact mm:ss for status labels. */
function fmtClockShort(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

export type { ServerDerived };
