import type { CSSProperties } from 'react';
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
import { Sigil, ViewHead, Win } from './ui';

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
  const nextFw = st.hardware.firewall < MAX_HW_LEVEL.firewall ? HARDWARE.firewall.tiers[st.hardware.firewall + 1] : null;
  const nextAegis = st.software.aegis < MAX_SW_LEVEL.aegis ? SOFTWARE.aegis.tiers[st.software.aegis + 1] : null;
  const securityLogs = st.log.filter((l) => l.channel === 'intrusion').slice(-6).reverse();
  const nextSweep = Math.max(0, st.nextAttackAt - st.clock);

  return (
    <div className="view defense-view">
      <ViewHead
        eyebrow="// ACTIVE COUNTERMEASURES"
        title="DEFENSE GRID"
        sub="The grid probes back. Repel intruders for data, keep your credits cool, and never let heat hit 100%."
      >
        <div className="head-stats">
          <div className="mini-stat">
            <small>ICE RATING</small>
            <b className="tone-good">{stats.defense}</b>
          </div>
          <div className="mini-stat">
            <small>DETERRENCE</small>
            <b className="tone-cyan">{fmtPct(deterrence)}</b>
          </div>
          <div className="mini-stat">
            <small>REPELLED</small>
            <b>{st.stats.intrusionsRepelled}</b>
          </div>
          <div className="mini-stat">
            <small>BREACHED</small>
            <b className={st.stats.breaches > 0 ? 'tone-bad' : ''}>{st.stats.breaches}</b>
          </div>
        </div>
      </ViewHead>

      <div className="def-grid">
        <Win
          title="ICE.SYS"
          code="perimeter shield"
          accent={HARDWARE.firewall.accent}
          className="def-win def-shield-win"
          bodyClassName="def-shield"
          right={<span className="win-tag">{fmtPct(deterrence, 0)} DETERRENCE</span>}
        >
          <div className="ring-wrap">
            <svg viewBox="0 0 220 220" className="shield-ring" aria-hidden="true">
              <defs>
                <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#00eaff" />
                  <stop offset="100%" stopColor="#b8ff3c" />
                </linearGradient>
              </defs>
              <circle cx="110" cy="110" r="104" className="ring-deco" />
              <circle cx="110" cy="110" r={RING_R} className="ring-track" />
              <circle
                cx="110"
                cy="110"
                r={RING_R}
                className="ring-fill"
                stroke="url(#ringGrad)"
                strokeDasharray={RING_C}
                strokeDashoffset={RING_C * (1 - deterrence)}
                transform="rotate(-90 110 110)"
              />
            </svg>
            <div className="ring-core" />
            <div className="ring-center">
              <small>ICE RATING</small>
              <b>{stats.defense}</b>
              <span>
                DETERRENCE <em>{fmtPct(deterrence, 1)}</em>
              </span>
            </div>
          </div>

          <div className="shield-info">
            <div className="eyebrow">// THEY ARE WATCHING YOUR RIG</div>
            <h3>HOLD THE LINE.</h3>
            <p>
              Every probe you repel leaks <b>+2 data</b>. If one lands, the attacker skims <b>8–14%</b> of the credits
              you are holding. Convert idle cash into hardware before you walk away.
            </p>

            <div className="breakdown">
              <div>
                <span>BLACKWALL</span>
                <b>
                  {firewallTier.value} <small>{firewallTier.name}</small>
                </b>
              </div>
              <div>
                <span>AEGIS SUITE</span>
                <b>
                  +{aegisTier.value} <small>{aegisTier.name}</small>
                </b>
              </div>
              <div>
                <span>AVG PROBE POWER</span>
                <b className="tone-warn">
                  {stats.threatBase} ATK <small>threat level {Math.floor((stats.hwLevels + stats.swLevels) / 2)}</small>
                </b>
              </div>
            </div>

            <div className="def-actions">
              {nextFw ? (
                <button
                  type="button"
                  className={`btn buy-btn sm ${st.credits >= nextFw.cost ? 'is-ready' : 'is-poor'}`}
                  style={{ '--accent': HARDWARE.firewall.accent } as CSSProperties}
                  onClick={() => buyHw('firewall')}
                >
                  <span
                    className="btn-fill"
                    style={{ width: `${clamp(st.credits / nextFw.cost, 0, 1) * 100}%` }}
                  />
                  <span className="btn-label">
                    <Icon name="shield" size={14} /> BLACKWALL {nextFw.value} <b>₵{fmtCompact(nextFw.cost)}</b>
                  </span>
                </button>
              ) : (
                <span className="maxed-tag sm">
                  <Icon name="check" size={13} /> BLACKWALL MAX
                </span>
              )}
              {nextAegis ? (
                <button
                  type="button"
                  className={`btn buy-btn sm ${st.data >= nextAegis.cost ? 'is-ready' : 'is-poor'}`}
                  style={{ '--accent': SOFTWARE.aegis.accent } as CSSProperties}
                  onClick={() => buySw('aegis')}
                >
                  <span
                    className="btn-fill"
                    style={{ width: `${clamp(st.data / nextAegis.cost, 0, 1) * 100}%` }}
                  />
                  <span className="btn-label">
                    <Icon name="shield" size={14} /> AEGIS +{nextAegis.value} <b>{nextAegis.cost} DATA</b>
                  </span>
                </button>
              ) : (
                <span className="maxed-tag sm">
                  <Icon name="check" size={13} /> AEGIS MAX
                </span>
              )}
            </div>
          </div>
        </Win>

        <Win
          title="THERMAL.SYS"
          code="heat / trace"
          className={`def-win def-heat-win heat-${hClass}`}
          bodyClassName="def-heat"
          right={<span className={`heat-chip ${hClass}`}>{HEAT_LABEL[hClass]}</span>}
        >
          <div className="heat-big">
            <b>{Math.round(heat)}</b>
            <span>%</span>
            <small>/ 100 · trace threshold</small>
          </div>

          <div className="heat-bar" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(heat)}>
            <span className="heat-fill" style={{ width: `${heat}%` }} />
            <i className="heat-threshold" style={{ left: '75%' }} />
          </div>
          <div className="heat-scale">
            <span>0</span>
            <span>25</span>
            <span>50</span>
            <span>75</span>
            <span>100</span>
          </div>

          <div className="heat-facts">
            <div>
              <b>+{(7 * stats.heatMult).toFixed(1)}</b>
              <small>per clean breach</small>
            </div>
            <div>
              <b>+{(11 * stats.heatMult).toFixed(1)}</b>
              <small>per burned attempt</small>
            </div>
            <div>
              <b>−{stats.heatDecay.toFixed(1)}/s</b>
              <small>passive bleed</small>
            </div>
          </div>

          <p className="heat-note">
            Hit <b>100%</b> and a trace completes: <b>10% of your credits are seized</b> and heat drops to 35%. Hot
            rigs also draw probes faster. Upgrade the <b>Cryo Loop</b> or run fewer ops at once.
          </p>

          {st.stats.traces > 0 && (
            <div className="heat-traces">
              TRACES BURNED <b>{st.stats.traces}</b>
            </div>
          )}
        </Win>
      </div>

      <Win
        title="NETMON.EXE"
        code="intrusion monitor"
        accent="#ff3b5c"
        className="monitor-win"
        bodyClassName="monitor-body"
        right={
          <span className="win-tag">
            {st.incoming.length > 0 ? 'RESOLVING SOON' : `NEXT SWEEP ~${fmtClock(nextSweep)}`}
          </span>
        }
      >
        {st.incoming.length === 0 ? (
          <div className="probe-idle">
            <div className="radar" aria-hidden="true">
              <i className="radar-sweep" />
              <span />
              <span />
            </div>
            <div>
              <b>NO ACTIVE PROBES</b>
              <p>Next sweep in ~{fmtClock(nextSweep)}. Repelled probes pay +2 data each.</p>
            </div>
          </div>
        ) : (
          <div className="probe-list">
            {st.incoming.map((inc, i) => (
              <ProbeCard key={inc.id} inc={inc} index={i} clock={st.clock} defense={stats.defense} />
            ))}
          </div>
        )}
      </Win>

      <Win
        title="AUTH.LOG"
        code="security events"
        accent="#00eaff"
        className="sec-log-win"
        bodyClassName="sec-log-body"
        right={
          <span className="sec-live">
            <i className="online-dot" /> LIVE
          </span>
        }
      >
        {securityLogs.length === 0 ? (
          <p className="sec-empty">No intrusion attempts logged yet. Give the grid a minute — someone will come knocking.</p>
        ) : (
          <div className="sec-lines">
            {securityLogs.map((e) => (
              <div key={e.id} className={`log-line k-${e.kind}`}>
                <span className="log-time">{fmtTime(e.ts)}</span>
                <span className="log-tag">{logTag(e)}</span>
                <span className="log-text">{e.text}</span>
              </div>
            ))}
          </div>
        )}
      </Win>
    </div>
  );
}

function ProbeCard({
  inc,
  index,
  clock,
  defense,
}: {
  inc: Incoming;
  index: number;
  clock: number;
  defense: number;
}) {
  const p = clamp((clock - inc.startedAt) / Math.max(0.1, inc.resolveAt - inc.startedAt), 0, 1);
  const remaining = Math.max(0, inc.resolveAt - clock);
  const odds = repelChance(defense, inc.power);
  const tone = odds >= 0.7 ? 'good' : odds >= 0.45 ? 'warn' : 'bad';

  return (
    <div
      className={`probe-card corners tone-${tone}`}
      style={{ '--hue': inc.hue, '--i': index } as CSSProperties}
    >
      <div className="probe-alert">
        <Icon name="warning" size={22} />
      </div>
      <Sigil char={inc.sigil} hue={inc.hue} size="sm" />
      <div className="probe-body">
        <div className="probe-top">
          <b className="probe-name">{inc.attacker}</b>
          <span className="probe-tag">
            <i className="blink-dot red" /> PROBING YOUR ICE
          </span>
          <span className="probe-eta">IMPACT IN {remaining.toFixed(1)}s</span>
        </div>
        <div className="probe-bar">
          <span style={{ width: `${p * 100}%` }} />
        </div>
        <div className="probe-meta">
          <span>
            ATTACK <b>{inc.power}</b>
          </span>
          <span>
            YOUR ICE <b>{defense}</b>
          </span>
          <span>
            REPEL ODDS <b className={`tone-${tone}`}>{fmtPct(odds)}</b>
          </span>
        </div>
      </div>
    </div>
  );
}
