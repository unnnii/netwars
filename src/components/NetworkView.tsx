import { useState } from 'react';
import {
  BOTNET_LABEL,
  BOTNET_TTL,
  HONEYPOT_TRAP_LOOT_SHARE,
} from '../game/content';
import {
  attackDuration,
  clamp,
  fmtClock,
  fmtCredits,
  fmtPct,
  fmtRate,
  getStats,
  hackDuration,
  repelChance,
  skimRateFor,
  successChance,
  targetTier,
} from '../game/stats';
import { useGame } from '../game/store';
import type { Rival } from '../game/types';
import { useUi } from '../state/uiStore';
import { Icon } from './Icon';
import { Bar, ViewHead } from './ui';

/* ------------------------------------------------------------------ */
/*  MAP GEOMETRY — nine rivals on a ring around your rig               */
/* ------------------------------------------------------------------ */

const NODE_COUNT = 9;
const NODE_R = 35.5;

const NODES = Array.from({ length: NODE_COUNT }, (_, i) => {
  const angle = ((-90 + i * (360 / NODE_COUNT)) * Math.PI) / 180;
  return { x: 50 + NODE_R * Math.cos(angle), y: 50 + NODE_R * Math.sin(angle) };
});

const OP_LABEL: Record<string, string> = {
  probe: 'PROBE',
  raid: 'RAID',
  plant: 'BOTNET IMPLANT',
  counter: 'COUNTER-HACK',
};

function rivalState(r: Rival, clock: number, hasOp: boolean): string {
  if (hasOp) return 'op';
  if (r.cooldownUntil > clock) return 'cooldown';
  return 'ready';
}

export function NetworkView() {
  const st = useGame((s) => s.state);
  const raid = useGame((s) => s.raid);
  const probe = useGame((s) => s.probe);
  const plant = useGame((s) => s.plant);
  const counter = useGame((s) => s.counter);
  const selectServer = useUi((s) => s.selectServer);
  const setView = useUi((s) => s.setView);

  const [selectedRival, setSelectedRival] = useState<string | null>(null);

  const stats = getStats(st);
  const r = st.rivals.find((x) => x.id === selectedRival) ?? st.rivals[0];
  const shieldLeft = st.shieldUntil - st.clock;
  const cooldownLeft = st.raidCooldownUntil - st.clock;

  const readyCount = st.rivals.filter((x) => rivalState(x, st.clock, st.ops.some((o) => o.targetId === x.id)) === 'ready').length;

  return (
    <div className="view network-view">
      <ViewHead label="NETWORK" meta={`${readyCount}/${st.rivals.length} READY`} />

      <div className="net-status" role="status" aria-label="Defence status">
        <span className={`status-pill ${shieldLeft > 0 ? 'is-on' : ''}`}>
          <Icon name="shield" size={12} /> {shieldLeft > 0 ? `SHIELD ${fmtClock(shieldLeft)}` : cooldownLeft > 0 ? `COOLDOWN ${fmtClock(cooldownLeft)}` : 'EXPOSED'}
        </span>
        <span className="status-pill">
          <Icon name="bolt" size={12} /> VPN ×{st.vpnHops}
        </span>
        <span className="status-pill">
          OPS {st.ops.length}/{stats.slots}
        </span>
      </div>

      {st.incoming.length > 0 && (
        <section className="alert-list" aria-label="Incoming raids">
          <header className="sec-head">
            <span className="overline">
              <i className="live-dot" aria-hidden="true" /> INCOMING
            </span>
            <span className="view-meta">HARDEN TARGETS IN RIG</span>
          </header>
          {st.incoming.map((inc) => {
            const sd = stats.servers.find((x) => x.serverId === inc.serverId);
            const odds = repelChance(sd?.defense ?? 0, inc.power);
            const total = Math.max(0.01, inc.resolveAt - inc.startedAt);
            const pct = clamp((st.clock - inc.startedAt) / total, 0, 1);
            return (
              <article key={inc.id} className={`incoming-card ${inc.kind === 'counter' ? 'is-counter' : ''}`}>
                <div className="incoming-head">
                  <span className="incoming-title">
                    <i className="live-dot" aria-hidden="true" />
                    {inc.kind === 'counter' ? 'COUNTER-RAID INBOUND' : 'RAID INBOUND'}
                  </span>
                  <span className="incoming-eta">{fmtClock(inc.resolveAt - st.clock)}</span>
                </div>
                <div className="incoming-body">
                  <span className="sigil sigil-sm" aria-hidden="true">
                    {inc.sigil}
                  </span>
                  <div className="incoming-main">
                    <b>
                      {inc.attacker} → {inc.serverName}
                    </b>
                    <span>
                      {inc.power} ATK vs {Math.round(sd?.defense ?? 0)} DEF · {fmtPct(odds)} repel odds
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn ghost sm incoming-go"
                    onClick={() => {
                      selectServer(inc.serverId);
                      setView('rig');
                    }}
                  >
                    HARDEN
                  </button>
                </div>
                <Bar pct={pct} />
              </article>
            );
          })}
        </section>
      )}

      {st.counterOffers.length > 0 && (
        <section className="counter-list" aria-label="Honeypot traces">
          <header className="sec-head">
            <span className="overline">
              <Icon name="target" size={12} /> HONEYPOT TRACES
            </span>
            <span className="view-meta">COUNTERS CAN'T CHAIN</span>
          </header>
          {st.counterOffers.map((offer) => {
            const odds = successChance(stats.attack * 1.25, offer.power * 0.7);
            const dataGain = 4 + Math.floor(offer.power / 6);
            return (
              <article key={offer.id} className="counter-card">
                <div className="incoming-head">
                  <span className="incoming-title">
                    <Icon name="target" size={12} /> TRACE LOCKED
                  </span>
                  <span className="incoming-eta">{fmtClock(offer.expiresAt - st.clock)}</span>
                </div>
                <div className="incoming-body">
                  <span className="sigil sigil-sm" aria-hidden="true">
                    {offer.sigil}
                  </span>
                  <div className="incoming-main">
                    <b>{offer.attacker}</b>
                    <span>
                      +{fmtCredits(offer.vault)} · +{dataGain} data · {fmtPct(odds)} odds
                    </span>
                  </div>
                  <button type="button" className="btn sm counter-go" onClick={() => counter(offer.id)}>
                    COUNTER
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* ---------------- map ---------------- */}
      <section className="net-map-wrap" aria-label="Rival network">
        <div className="net-map">
          <svg className="net-lines" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r={NODE_R} className="net-ring" />
            <circle cx="50" cy="50" r="21" className="net-ring net-ring-2" />
            {st.rivals.map((x, i) => {
              const n = NODES[i % NODE_COUNT];
              return (
                <line
                  key={x.id}
                  x1="50"
                  y1="50"
                  x2={n.x.toFixed(2)}
                  y2={n.y.toFixed(2)}
                  className={`net-spoke ${x.id === r?.id ? 'is-on' : ''}`}
                />
              );
            })}
          </svg>

          <div className={`net-core ${st.incoming.length > 0 ? 'is-alert' : ''}`} aria-hidden="true">
            <Icon name="server" size={16} />
            <b>YOUR RIG</b>
            <span>{st.servers.length} SRV</span>
          </div>

          {st.rivals.map((x, i) => {
            const n = NODES[i % NODE_COUNT];
            const hasOp = st.ops.some((o) => o.targetId === x.id);
            const state = rivalState(x, st.clock, hasOp);
            const selected = x.id === r?.id;
            const probed = x.probedUntil > st.clock;
            const bot = Boolean(x.botnet && x.botnet.expiresAt > st.clock);
            return (
              <button
                key={x.id}
                type="button"
                className={`net-node is-${state} ${selected ? 'on' : ''} ${bot ? 'has-bot' : ''}`}
                style={{ left: `${n.x.toFixed(2)}%`, top: `${n.y.toFixed(2)}%` }}
                onClick={() => setSelectedRival(x.id)}
                aria-pressed={selected}
                aria-label={`${x.handle}: ${state === 'op' ? 'operation running' : state === 'cooldown' ? 'rebuilding ICE' : 'available'}${probed ? `, defense ${x.defense}, vault ${x.vault} dollars` : ', unprobed'}`}
              >
                <span className="node-sigil" aria-hidden="true">
                  {x.sigil}
                </span>
                {hasOp && <i className="node-badge node-op" aria-hidden="true" />}
                {bot && <i className="node-badge node-bot" aria-hidden="true" />}
                {state === 'cooldown' && <i className="node-badge node-cd" aria-hidden="true" />}
                {x.id === r?.id && probed && x.honeypot && <i className="node-badge node-trap" aria-hidden="true">!</i>}
              </button>
            );
          })}
        </div>
        <div className="net-legend" aria-hidden="true">
          <span>
            <i className="leg leg-ready" /> READY
          </span>
          <span>
            <i className="leg leg-op" /> OP
          </span>
          <span>
            <i className="leg leg-cd" /> REBUILDING
          </span>
          <span>
            <i className="leg leg-bot" /> YOUR BOTNET
          </span>
        </div>
      </section>

      {/* ---------------- selected rival ---------------- */}
      {r && (
        <RivalPanel
          key={r.id}
          rival={r}
          onProbe={() => probe(r.id)}
          onRaid={() => raid(r.id)}
          onPlant={(mode) => plant(r.id, mode)}
        />
      )}
    </div>
  );
}

function RivalPanel({
  rival: r,
  onProbe,
  onRaid,
  onPlant,
}: {
  rival: Rival;
  onProbe: () => void;
  onRaid: () => void;
  onPlant: (mode: 'skim' | 'lend') => void;
}) {
  const st = useGame((s) => s.state);
  const stats = getStats(st);

  const op = st.ops.find((o) => o.targetId === r.id);
  const probed = r.probedUntil > st.clock;
  const onCooldown = r.cooldownUntil > st.clock;
  const botnet = r.botnet && r.botnet.expiresAt > st.clock ? r.botnet : null;

  const tier = targetTier(r.defense, stats.attack);
  const chance = successChance(stats.attack, r.defense);
  const duration = attackDuration(hackDuration(stats.attack, r.defense), st.vpnHops, stats);
  const trapMapped = r.honeypot && probed;
  const loot = Math.round(r.vault * (trapMapped ? HONEYPOT_TRAP_LOOT_SHARE : 1));
  const plantChance = clamp(successChance(stats.attack, r.defense) * 0.85, 0.05, 0.9);
  const plantDur = attackDuration(clamp(hackDuration(stats.attack, r.defense) * 0.8, 5, 13), st.vpnHops, stats);

  const opPct = op ? clamp((st.clock - op.startedAt) / Math.max(0.01, op.duration), 0, 1) : 0;

  return (
    <section className="rival-card" aria-label={`Rival ${r.handle}`}>
      <header className="rival-head">
        <span className="sigil sigil-md" aria-hidden="true">
          {r.sigil}
        </span>
        <div className="rival-id">
          <b className="rival-handle">{r.handle}</b>
          <span className="rival-meta">
            {r.archetype} · {r.region} · {r.ip}
          </span>
        </div>
        <span className={`tier tier-${tier.key}`}>{tier.label}</span>
      </header>

      <p className="rival-note">{r.note}</p>

      <div className="rival-intel">
        <span className="intel">
          <small>DEFENSE</small>
          <b>{probed ? r.defense : '?'}</b>
        </span>
        <span className="intel">
          <small>VAULT</small>
          <b>{probed ? fmtCredits(r.vault) : '?'}</b>
        </span>
        <span className="intel">
          <small>DATA</small>
          <b>{probed ? `+${r.data}` : '?'}</b>
        </span>
        <span className="intel">
          <small>HONEYPOT</small>
          <b>{probed ? (r.honeypot ? 'YES' : 'NO') : '?'}</b>
        </span>
      </div>

      {probed ? (
        <p className="intel-line">
          Intel fresh for {fmtClock(r.probedUntil - st.clock)} ·{' '}
          {r.honeypot ? 'honeypot detected' : 'no trap detected'}
        </p>
      ) : (
        <p className="intel-line">
          Unprobed — defense and vault are rough estimates. Probe to reveal the trap.
        </p>
      )}
      {!probed && (
        <p className="intel-warn">
          Raiding a hidden honeypot feeds you fake loot and sends a counter-raid back at one of your servers.
        </p>
      )}
      {probed && trapMapped && (
        <p className="intel-warn">
          Trap mapped: a raid skims {Math.round(HONEYPOT_TRAP_LOOT_SHARE * 100)}% of the vault and never trips the trace.
        </p>
      )}

      {op ? (
        <div className="rival-op">
          <div className="rival-op-top">
            <span className="overline">
              <i className="live-dot" aria-hidden="true" /> {OP_LABEL[op.kind]} RUNNING
            </span>
            <b>{fmtClock(op.endsAt - st.clock)}</b>
          </div>
          <Bar pct={opPct} label={`${OP_LABEL[op.kind]} progress`} />
          <p className="rival-op-sub">Disconnect early from OPS if you want to scrub it.</p>
        </div>
      ) : (
        <>
          <div className="rival-calc">
            <span>
              YOUR ATTACK <b>{stats.attack}</b>
            </span>
            <span>
              RAID <b>{fmtPct(chance)}</b> · <b>{Math.round(duration)}s</b>
            </span>
            <span>
              OP SLOTS <b>{st.ops.length}/{stats.slots}</b>
            </span>
          </div>
          <div className="rival-btns">
            <button
              type="button"
              className="btn ghost sm"
              onClick={onProbe}
              aria-label={`Probe ${r.handle} for ${r.honeypot ? 'defense, vault and honeypot' : 'defense, vault and traps'}`}
            >
              PROBE
            </button>
            <button
              type="button"
              className="btn sm rival-raid"
              onClick={onRaid}
              disabled={onCooldown}
              aria-label={onCooldown ? `${r.handle} is rebuilding ICE` : `Raid ${r.handle}${probed ? ` for ${fmtCredits(loot)}` : ''}`}
            >
              {onCooldown ? (
                `REBUILDING ${fmtClock(r.cooldownUntil - st.clock)}`
              ) : (
                <>
                  RAID <small>{probed ? fmtCredits(loot) : 'VAULT ?'}</small>
                </>
              )}
            </button>
          </div>
        </>
      )}

      <div className="botnet-box">
        {botnet ? (
          <div className="botnet-on">
            <span className="overline">
              YOUR {BOTNET_LABEL[botnet.mode]} BOTNET · ACTIVE
            </span>
            <b>
              {botnet.mode === 'skim'
                ? `+$${fmtRate(skimRateFor(r.vault))}/s skimmed into unbanked`
                : '+8% attack while it lends you CPU'}
            </b>
            <small>
              Undetected · {fmtClock(botnet.expiresAt - st.clock)} of {fmtClock(BOTNET_TTL)} left
            </small>
          </div>
        ) : (
          <>
            <div className="botnet-title">
              <span className="overline">PLANT BOTNET</span>
              <small>
                undetected · {fmtPct(plantChance)} odds · {Math.round(plantDur)}s · lasts 5m · traps ignore implants
              </small>
            </div>
            <div className="rival-btns two">
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => onPlant('skim')}
                disabled={onCooldown}
                aria-label={`Plant skim botnet on ${r.handle}: skims dollars every second`}
              >
                SKIM <small>+$/s</small>
              </button>
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => onPlant('lend')}
                disabled={onCooldown}
                aria-label={`Plant lend botnet on ${r.handle}: borrows CPU for attack power`}
              >
                LEND <small>+8% ATK</small>
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
