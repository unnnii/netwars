import { useEffect, useState } from 'react';
import { initAudio, playSfx } from '../game/audio';
import { fmtCompact, fmtCredits, fmtPct, getStats, repelChance } from '../game/stats';
import { useGame } from '../game/store';
import type { ViewId } from '../game/types';
import { useUi } from '../state/uiStore';
import { Icon } from './Icon';

const TABS: { id: ViewId; num: string; label: string }[] = [
  { id: 'home', num: '01', label: 'OVERVIEW' },
  { id: 'grid', num: '02', label: 'UNIT MAP' },
  { id: 'rig', num: '03', label: 'RIG' },
  { id: 'software', num: '04', label: 'SOFTWARE' },
  { id: 'defense', num: '05', label: 'DEFENSE' },
];

export function TopBar() {
  const st = useGame((s) => s.state);
  const view = useUi((s) => s.view);
  const setView = useUi((s) => s.setView);
  const muted = useUi((s) => s.muted);
  const toggleMute = useUi((s) => s.toggleMute);
  const feedOpen = useUi((s) => s.feedOpen);
  const toggleFeed = useUi((s) => s.toggleFeed);
  const [clock, setClock] = useState(() => new Date().toISOString().slice(11, 19));

  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date().toISOString().slice(11, 19)), 1000);
    return () => window.clearInterval(id);
  }, []);

  const stats = getStats(st.hardware, st.software);
  const heat = Math.min(100, Math.round(st.heat));
  const heatCls = heat >= 80 ? 'crit' : heat >= 55 ? 'hot' : heat >= 30 ? 'warm' : 'cool';
  const incoming = st.incoming[0];
  const probeOdds = incoming ? repelChance(stats.defense, incoming.power) : 0;
  const slots = Array.from({ length: stats.slots }, (_, i) => i < st.ops.length);

  const go = (next: ViewId) => {
    initAudio();
    playSfx('click');
    setView(next);
  };

  return (
    <header className="topbar">
      <button
        type="button"
        className="brand"
        onClick={() => go('home')}
        aria-label="ZEROTRACE — go to system overview"
      >
        <span className="brand-mark" aria-hidden="true">
          Z
        </span>
        <span className="brand-text">
          <b>
            ZERO<span>//</span>TRACE
          </b>
          <small>IDLE NETWAR · v0.1</small>
        </span>
      </button>

      <nav className="top-tabs" aria-label="Views">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`top-tab ${view === tab.id ? 'on' : ''}`}
            onClick={() => go(tab.id)}
            aria-current={view === tab.id ? 'page' : undefined}
          >
            <i>{tab.num}</i>
            {tab.label}
          </button>
        ))}
      </nav>

      <div className="top-meta" aria-hidden="true">
        <span>
          <i className="meta-dot" /> SIM NET
        </span>
        <span>10.42.0.0/24</span>
        <span className="top-clock">{clock} UTC</span>
      </div>

      <div className="hud-strip">
        <div className="hud-cell credits">
          <small>CREDITS</small>
          <b>{fmtCredits(st.credits)}</b>
          <em className="hud-sub">+{fmtCompact(stats.cps, 1)}/s</em>
        </div>

        <div className="hud-cell data">
          <small>DATA</small>
          <b>{fmtCompact(st.data, 1)}</b>
          <em className="hud-sub">RESEARCH</em>
        </div>

        <button
          type="button"
          className={`hud-cell heat heat-${heatCls}`}
          onClick={() => go('defense')}
          aria-label={`Heat ${heat} percent — open defense`}
        >
          <small>
            HEAT <em>{heat}%</em>
          </small>
          <span className="heat-mini" aria-hidden="true">
            <i style={{ width: `${heat}%` }} />
          </span>
        </button>

        <div className="hud-cell ram">
          <small>RAM</small>
          <b>
            {st.ops.length}
            <span>/{stats.slots}</span>
          </b>
          <span className="hud-pips" aria-hidden="true">
            {slots.map((on, i) => (
              <i key={i} className={on ? 'on' : ''} />
            ))}
          </span>
        </div>

        {incoming && (
          <button
            type="button"
            className="hud-alert"
            onClick={() => go('defense')}
            aria-label={`Incoming probe from ${incoming.attacker}, ${fmtPct(probeOdds)} repel odds — open defense`}
          >
            <i className="blink-dot red" aria-hidden="true" />
            <span>PROBE</span>
            <b>{fmtPct(probeOdds)}</b>
          </button>
        )}
      </div>

      <div className="top-actions">
        <button
          type="button"
          className={`icon-btn feed-btn ${feedOpen ? 'on' : ''}`}
          onClick={() => {
            initAudio();
            playSfx('click');
            toggleFeed();
          }}
          aria-label="Toggle signal feed"
          aria-pressed={feedOpen}
        >
          <Icon name="feed" size={16} />
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={() => {
            initAudio();
            toggleMute();
            playSfx('click');
          }}
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          aria-pressed={muted}
        >
          <Icon name={muted ? 'mute' : 'sound'} size={16} />
        </button>
      </div>
    </header>
  );
}
