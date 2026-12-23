import { initAudio, playSfx } from '../game/audio';
import { fmtCompact, fmtCredits, fmtPct, getStats, repelChance } from '../game/stats';
import { useGame } from '../game/store';
import { useUi } from '../state/uiStore';
import { Icon } from './Icon';

export function TopBar() {
  const st = useGame((s) => s.state);
  const setView = useUi((s) => s.setView);
  const muted = useUi((s) => s.muted);
  const toggleMute = useUi((s) => s.toggleMute);
  const feedOpen = useUi((s) => s.feedOpen);
  const toggleFeed = useUi((s) => s.toggleFeed);

  const stats = getStats(st.hardware, st.software);
  const heat = Math.min(100, Math.round(st.heat));
  const heatCls = heat >= 80 ? 'crit' : heat >= 55 ? 'hot' : heat >= 30 ? 'warm' : 'cool';
  const incoming = st.incoming[0];
  const probeOdds = incoming ? repelChance(stats.defense, incoming.power) : 0;
  const slots = Array.from({ length: stats.slots }, (_, i) => i < st.ops.length);

  return (
    <header className="topbar">
      <button
        type="button"
        className="brand"
        onClick={() => {
          initAudio();
          playSfx('click');
          setView('grid');
        }}
        aria-label="ZEROTRACE — go to grid"
      >
        <span className="brand-mark" aria-hidden="true">
          Z<span>//</span>T
        </span>
        <span className="brand-text">
          <b className="glitch" data-text="ZEROTRACE">
            ZERO<span>//</span>TRACE
          </b>
          <small>IDLE NETWAR</small>
        </span>
      </button>

      <div className="hud">
        <div className="hud-chip credits corners">
          <span className="hud-ico">
            <Icon name="coin" size={18} />
          </span>
          <span className="hud-body">
            <small>CREDITS</small>
            <b className="hud-value">{fmtCredits(st.credits)}</b>
          </span>
          <span className="hud-sub">+{fmtCompact(stats.cps, 1)}/s</span>
        </div>

        <div className="hud-chip data corners">
          <span className="hud-ico">
            <Icon name="data" size={18} />
          </span>
          <span className="hud-body">
            <small>DATA</small>
            <b className="hud-value">{fmtCompact(st.data, 1)}</b>
          </span>
          <span className="hud-sub">research</span>
        </div>

        <button
          type="button"
          className={`hud-chip hud-heat corners heat-${heatCls} ${heat >= 75 ? 'pulse' : ''}`}
          onClick={() => setView('defense')}
          aria-label={`Heat ${heat} percent — open defense`}
        >
          <span className="hud-body">
            <small>
              HEAT <em>{heat}%</em>
            </small>
            <span className="heat-mini">
              <i style={{ width: `${heat}%` }} />
            </span>
          </span>
        </button>

        <div className="hud-chip ram corners">
          <span className="hud-body">
            <small>RAM</small>
            <b className="hud-value">
              {st.ops.length}
              <span>/{stats.slots}</span>
            </b>
          </span>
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
            onClick={() => {
              playSfx('click');
              setView('defense');
            }}
          >
            <Icon name="warning" size={15} />
            <span>PROBE INBOUND</span>
            <b>{fmtPct(probeOdds)} REPEL</b>
          </button>
        )}
      </div>

      <div className="top-actions">
        <button
          type="button"
          className="icon-btn feed-btn"
          onClick={() => {
            initAudio();
            playSfx('click');
            toggleFeed();
          }}
          aria-label="Toggle signal feed"
          aria-pressed={feedOpen}
        >
          <Icon name="feed" size={18} />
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
        >
          <Icon name={muted ? 'mute' : 'sound'} size={18} />
        </button>
      </div>
    </header>
  );
}
