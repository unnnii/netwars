import { HARDWARE, MAX_HW_LEVEL, MAX_SW_LEVEL, SOFTWARE } from '../game/content';
import {
  clamp,
  fmtClock,
  fmtCompact,
  fmtPct,
  fmtTime,
  getStats,
  repelChance,
} from '../game/stats';
import { useGame } from '../game/store';
import type { Incoming, LogEntry } from '../game/types';
import { Icon } from './Icon';
import { Bar, Sigil, StatStrip, ViewHead } from './ui';

const RING_R = 92;
const RING_C = 2 * Math.PI * RING_R;

const HEAT_LABEL: Record<string, string> = {
  cool: 'STEALTHY',
  warm: 'WARM',
  hot: 'HOT',
  critical: 'CRITICAL',
};

function heatClass(heat: number): string {
  if (heat >= 80) return 'critical';
  if (heat >= 55) return 'hot';
  if (heat >= 30) return 'warm';
  return 'cool';
}

function logTag(e: LogEntry): string {
  if (e.kind === 'good') return '++';
  if (e.kind === 'bad') return '!!';
  if (e.kind === 'warn') return '!';
  return '::';
}

export function DefenseView() {
  const st = useGame((s) => s.state);
  const buyHw = useGame((s) => s.buyHw);
  const buySw = useGame((s) => s.buySw);
  const stats = getStats(st.hardware, st.software);

  const heat = clamp(st.heat, 0, 100);
  const hClass = heatClass(heat);
  const deterrence = repelChance(stats.defense, stats.threatBase);
  const firewallTier = HARDWARE.firewall.tiers[st.hardware.firewall];
  const aegisTier = SOFTWARE.aegis.tiers[st.software.aegis];
  const nextFw =
    st.hardware.firewall < MAX_HW_LEVEL.firewall
      ? HARDWARE.firewall.tiers[st.hardware.firewall + 1]
      : null;
  const nextAegis =
    st.software.aegis < MAX_SW_LEVEL.aegis ? SOFTWARE.aegis.tiers[st.software.aegis + 1] : null;
  const securityLogs = st.log.filter((l) => l.channel === 'intrusion').slice(-6).reverse();
  const nextSweep = Math.max(0, st.nextAttackAt - st.clock);

  return (
    <div className="view defense-view">
      <ViewHead
        label="DEFENSE"
        meta={st.incoming.length > 0 ? 'PROBE INBOUND' : `NEXT SWEEP ${fmtClock(nextSweep)}`}
      />

      <StatStrip
        label="Defense stats"
        items={[
          { label: 'ICE', value: String(stats.defense) },
          { label: 'REPEL', value: fmtPct(deterrence) },
          { label: 'REPELLED', value: String(st.stats.intrusionsRepelled) },
          { label: 'BREACHED', value: String(st.stats.breaches) },
        ]}
      />

      <section className="panel shield-panel" aria-label="ICE shield">
        <header className="panel-head">
          <span className="overline">ICE</span>
          <span className="panel-meta">{fmtPct(deterrence)} DETERRENCE</span>
        </header>

        <div className="shield-body">
          <div className="ring-wrap">
            <svg viewBox="0 0 220 220" className="shield-ring" aria-hidden="true">
              <circle cx="110" cy="110" r="104" className="ring-deco" />
              <circle cx="110" cy="110" r={RING_R} className="ring-track" />
              <circle
                cx="110"
                cy="110"
                r={RING_R}
                className="ring-fill"
                strokeDasharray={RING_C}
                strokeDashoffset={RING_C * (1 - deterrence)}
                transform="rotate(-90 110 110)"
              />
            </svg>
            <div className="ring-center">
              <small>ICE RATING</small>
              <b>{stats.defense}</b>
              <span>DETERRENCE {fmtPct(deterrence, 1)}</span>
            </div>
          </div>

          <div className="shield-info">
            <ul className="kv">
              <li>
                <span>BLACKWALL</span>
                <b>
                  {firewallTier.value} <small>{firewallTier.name}</small>
                </b>
              </li>
              <li>
                <span>AEGIS</span>
                <b>
                  {aegisTier.value > 0 ? `+${aegisTier.value}` : '0'}{' '}
                  <small>{aegisTier.value > 0 ? aegisTier.name : 'OFF'}</small>
                </b>
              </li>
              <li>
                <span>AVG PROBE</span>
                <b>
                  {stats.threatBase} <small>ATK</small>
                </b>
              </li>
            </ul>

            <div className="def-actions">
              {nextFw ? (
                <BuyButton
                  label={`BLACKWALL ${nextFw.value}`}
                  cost={`₵${fmtCompact(nextFw.cost)}`}
                  pct={clamp(st.credits / nextFw.cost, 0, 1) * 100}
                  ready={st.credits >= nextFw.cost}
                  onClick={() => buyHw('firewall')}
                  ariaLabel={`Upgrade Blackwall for ${nextFw.cost} credits`}
                />
              ) : (
                <span className="maxed">
                  <Icon name="check" size={12} /> BLACKWALL MAX
                </span>
              )}
              {nextAegis ? (
                <BuyButton
                  label={`AEGIS +${nextAegis.value}`}
                  cost={`${nextAegis.cost} DATA`}
                  pct={clamp(st.data / nextAegis.cost, 0, 1) * 100}
                  ready={st.data >= nextAegis.cost}
                  onClick={() => buySw('aegis')}
                  ariaLabel={`Install Aegis ${nextAegis.name} for ${nextAegis.cost} data`}
                />
              ) : (
                <span className="maxed">
                  <Icon name="check" size={12} /> AEGIS MAX
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className={`panel heat-panel heat-${hClass}`} aria-label="Heat">
        <header className="panel-head">
          <span className="overline">HEAT</span>
          <span className={`heat-chip ${hClass}`}>{HEAT_LABEL[hClass]}</span>
        </header>

        <div className="heat-top">
          <div className="heat-big">
            <b>{Math.round(heat)}</b>
            <span>%</span>
          </div>
          <small>TRACE AT 100</small>
        </div>

        <div
          className="heat-bar"
          role="meter"
          aria-label="Heat"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(heat)}
        >
          <span className="heat-fill" style={{ width: `${heat}%` }} />
          <i className="heat-threshold" style={{ left: '75%' }} aria-hidden="true" />
        </div>

        <div className="heat-facts">
          <div>
            <b>+{(7 * stats.heatMult).toFixed(1)}</b>
            <small>PER BREACH</small>
          </div>
          <div>
            <b>+{(11 * stats.heatMult).toFixed(1)}</b>
            <small>PER FAIL</small>
          </div>
          <div>
            <b>−{stats.heatDecay.toFixed(1)}/s</b>
            <small>COOLING</small>
          </div>
        </div>

        <p className="panel-note">A full trace seizes 10% of your credits.</p>
      </section>

      <section className="panel monitor-panel" aria-label="Incoming probes">
        <header className="panel-head">
          <span className="overline">INTRUSIONS</span>
          <span className="panel-meta">
            {st.incoming.length > 0 ? 'ACTIVE' : `NEXT ${fmtClock(nextSweep)}`}
          </span>
        </header>

        {st.incoming.length === 0 ? (
          <div className="probe-idle">
            <div className="radar" aria-hidden="true" />
            <div>
              <b>NO ACTIVE PROBES</b>
              <p>Next sweep in {fmtClock(nextSweep)}.</p>
            </div>
          </div>
        ) : (
          <div className="probe-list">
            {st.incoming.map((inc) => (
              <Probe key={inc.id} inc={inc} clock={st.clock} defense={stats.defense} />
            ))}
          </div>
        )}
      </section>

      <section className="panel log-panel" aria-label="Security log">
        <header className="panel-head">
          <span className="overline">SECURITY LOG</span>
          <span className="panel-meta live">
            <i className="live-dot" aria-hidden="true" /> LIVE
          </span>
        </header>

        {securityLogs.length === 0 ? (
          <p className="log-empty">No events yet.</p>
        ) : (
          <div className="log-list">
            {securityLogs.map((e) => (
              <div key={e.id} className={`log-line k-${e.kind}`}>
                <span className="log-time">{fmtTime(e.ts)}</span>
                <span className="log-tag">{logTag(e)}</span>
                <span className="log-text">{e.text}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function BuyButton({
  label,
  cost,
  pct,
  ready,
  onClick,
  ariaLabel,
}: {
  label: string;
  cost: string;
  pct: number;
  ready: boolean;
  onClick: () => void;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      className={`btn sm buy-btn ${ready ? 'is-ready' : 'is-poor'}`}
      onClick={onClick}
      aria-label={ariaLabel}
    >
      {!ready && <span className="btn-fill" style={{ width: `${pct}%` }} />}
      <span className="btn-label">
        <span>{label}</span>
        <b>{cost}</b>
      </span>
    </button>
  );
}

function Probe({ inc, clock, defense }: { inc: Incoming; clock: number; defense: number }) {
  const p = clamp((clock - inc.startedAt) / Math.max(0.1, inc.resolveAt - inc.startedAt), 0, 1);
  const remaining = Math.max(0, inc.resolveAt - clock);
  const odds = repelChance(defense, inc.power);
  const tone = odds >= 0.7 ? 'good' : odds >= 0.45 ? 'warn' : 'bad';

  return (
    <div className="probe">
      <Sigil char={inc.sigil} size="sm" />
      <div className="probe-body">
        <div className="probe-top">
          <b>{inc.attacker}</b>
          <span>{remaining.toFixed(1)}s</span>
        </div>
        <Bar pct={p} label={`Probe progress ${Math.floor(p * 100)} percent`} />
        <div className="probe-meta">
          <span>
            ATK <b>{inc.power}</b>
          </span>
          <span>
            ICE <b>{defense}</b>
          </span>
          <span>
            ODDS <b className={`odds-${tone}`}>{fmtPct(odds)}</b>
          </span>
        </div>
      </div>
    </div>
  );
}
