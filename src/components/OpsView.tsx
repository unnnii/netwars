import { useState } from 'react';
import { BOTNET_LABEL, BOTNET_TTL } from '../game/content';
import { clamp, fmtClock, fmtCredits, fmtPct, fmtRate, fmtTime, getStats, skimRateFor } from '../game/stats';
import { useGame } from '../game/store';
import type { Operation } from '../game/types';
import { useUi } from '../state/uiStore';
import { Icon } from './Icon';
import { Bar, ViewHead } from './ui';

const OP_LABEL: Record<Operation['kind'], string> = {
  probe: 'PROBE',
  raid: 'RAID',
  plant: 'BOTNET IMPLANT',
  counter: 'COUNTER-HACK',
};

type FeedFilter = 'all' | 'hack' | 'intrusion' | 'system';

const FILTERS: { id: FeedFilter; label: string }[] = [
  { id: 'all', label: 'ALL' },
  { id: 'hack', label: 'HACK' },
  { id: 'intrusion', label: 'INTRUSION' },
  { id: 'system', label: 'SYS' },
];

function opRewardText(op: Operation): string {
  switch (op.kind) {
    case 'probe':
      return `reveals intel · +${op.lootData} data`;
    case 'counter':
      return `${fmtPct(op.chance)} odds · +${fmtCredits(op.lootCredits)} · +${op.lootData} data`;
    case 'plant':
      return `${op.botnetMode === 'skim' ? 'SKIM · +$/s' : 'LEND · +8% ATK'} · ${fmtPct(op.chance)} odds`;
    case 'raid':
      return `${fmtPct(op.chance)} odds · +${fmtCredits(op.lootCredits)}${op.trapMapped ? ' (trap mapped)' : ''} · +${op.lootData} data`;
  }
}

export function OpsView() {
  const st = useGame((s) => s.state);
  const abort = useGame((s) => s.abort);
  const setView = useUi((s) => s.setView);

  const [filter, setFilter] = useState<FeedFilter>('all');

  const stats = getStats(st);
  const botnets = st.rivals.filter((r) => r.botnet && r.botnet.expiresAt > st.clock);

  const entries = st.log
    .filter((e) => {
      if (filter === 'all') return true;
      if (filter === 'hack') return e.channel === 'hack';
      if (filter === 'intrusion') return e.channel === 'intrusion';
      return e.channel === 'system' || e.channel === 'ambient' || e.kind === 'sys';
    })
    .slice(-36)
    .reverse();

  return (
    <div className="view ops-view">
      <ViewHead label="OPS" meta={`${st.ops.length}/${stats.slots} SLOTS BUSY`} />

      {/* ---------------- active operations ---------------- */}
      <section className="ops-sec" aria-label="Active operations">
        <header className="sec-head">
          <span className="overline">ACTIVE OPERATIONS</span>
          <span className="view-meta">DISCONNECT ANYTIME</span>
        </header>

        {st.ops.length === 0 ? (
          <div className="empty-card">
            <p>No operations running. Pick a rival in NETWORK, probe it, then raid or plant a botnet.</p>
            <button type="button" className="btn ghost sm" onClick={() => setView('network')}>
              OPEN NETWORK
            </button>
          </div>
        ) : (
          <ul className="op-list">
            {st.ops.map((op) => {
              const pct = clamp((st.clock - op.startedAt) / Math.max(0.01, op.duration), 0, 1);
              const left = Math.max(0, op.endsAt - st.clock);
              return (
                <li key={op.id} className="op-card">
                  <header className="op-head">
                    <span className="op-id">
                      <span className="sigil sigil-sm" aria-hidden="true">
                        {op.sigil}
                      </span>
                      <span className="op-id-text">
                        <b>{OP_LABEL[op.kind]}</b>
                        <span>→ {op.targetHandle}</span>
                      </span>
                    </span>
                    <span className="op-eta">{fmtClock(left)}</span>
                  </header>
                  <Bar pct={pct} label={`${OP_LABEL[op.kind]} on ${op.targetHandle} progress`} />
                  <footer className="op-foot">
                    <span className="op-reward">{opRewardText(op)}</span>
                    <button
                      type="button"
                      className="btn ghost sm op-abort"
                      onClick={() => abort(op.id)}
                      aria-label={`Disconnect ${OP_LABEL[op.kind]} on ${op.targetHandle}`}
                    >
                      DISCONNECT
                    </button>
                  </footer>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* ---------------- botnets ---------------- */}
      <section className="ops-sec" aria-label="Deployed botnets">
        <header className="sec-head">
          <span className="overline">YOUR BOTNETS</span>
          <span className="view-meta">{botnets.length} ACTIVE</span>
        </header>
        {botnets.length === 0 ? (
          <div className="empty-card">
            <p>No botnets deployed. Plant SKIM or LEND implants on rivals from NETWORK — traps don't detect them, and owners only notice clues.</p>
          </div>
        ) : (
          <ul className="botnet-list">
            {botnets.map((r) => {
              const b = r.botnet!;
              const left = Math.max(0, b.expiresAt - st.clock);
              return (
                <li key={r.id} className="botnet-row">
                  <span className="sigil sigil-sm" aria-hidden="true">
                    {r.sigil}
                  </span>
                  <div className="botnet-row-main">
                    <div className="botnet-row-top">
                      <b>
                        {r.handle} · {BOTNET_LABEL[b.mode]}
                      </b>
                      <span>{fmtClock(left)}</span>
                    </div>
                    <span className="botnet-row-sub">
                      {b.mode === 'skim' ? `+$${fmtRate(skimRateFor(r.vault))}/s skimmed (unbanked)` : '+8% attack power lent from its CPU'}
                    </span>
                    <Bar pct={clamp(left / BOTNET_TTL, 0, 1)} label={`${BOTNET_LABEL[b.mode]} botnet time remaining`} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* ---------------- feed ---------------- */}
      <section className="ops-sec" aria-label="Event feed">
        <header className="sec-head">
          <span className="overline">
            <Icon name="feed" size={12} /> FEED
          </span>
          <span className="view-meta">{entries.length} LINES</span>
        </header>

        <div className="feed-filter" role="tablist" aria-label="Filter feed">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              className={`chip ${filter === f.id ? 'on' : ''}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        {entries.length === 0 ? (
          <div className="empty-card">
            <p>Nothing on this channel yet.</p>
          </div>
        ) : (
          <ol className="feed" aria-live="polite">
            {entries.map((e) => (
              <li key={e.id} className={`feed-line feed-${e.kind}`}>
                <time className="feed-time" dateTime={new Date(e.ts).toISOString()}>
                  {fmtTime(e.ts)}
                </time>
                <span className="feed-mark" aria-hidden="true">
                  {e.channel === 'hack' ? '>' : e.channel === 'intrusion' ? '!' : e.kind === 'sys' ? '#' : '·'}
                </span>
                <span className="feed-text">{e.text}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
