import { initAudio, playSfx } from '../game/audio';
import { fmtCompact, fmtCredits, fmtPct, fmtRate, getStats, repelChance } from '../game/stats';
import { useGame } from '../game/store';
import type { ViewId } from '../game/types';
import { useUi } from '../state/uiStore';
import { Icon } from './Icon';

export function TopBar() {
  const st = useGame((s) => s.state);
  const muted = useUi((s) => s.muted);
  const toggleMute = useUi((s) => s.toggleMute);

  const stats = getStats(st);
  const incoming = st.incoming[0];
  const incomingServer = incoming ? stats.servers.find((d) => d.serverId === incoming.serverId) : null;
  const repelOdds = incoming ? repelChance(incomingServer?.defense ?? 0, incoming.power) : 0;
  const income = stats.cps + stats.skimRate;

  const go = (next: ViewId) => {
    initAudio();
    playSfx('click');
    useUi.getState().setView(next);
  };

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <button type="button" className="brand" onClick={() => go('rig')} aria-label="ZEROTRACE — open rig">
          <span className="brand-mark" aria-hidden="true">
            Z
          </span>
          <span className="brand-name" aria-hidden="true">
            ZERO<span>//</span>TRACE
          </span>
        </button>

        <div className="hud">
          <div
            className="hud-credits"
            aria-label={`Unbanked credits ${fmtCredits(st.credits)}, earning ${fmtCompact(income, 1)} per second`}
          >
            <b>{fmtCredits(st.credits)}</b>
            <em>+₵{fmtRate(income)}/s</em>
          </div>

          <div className="hud-data" aria-label={`Data ${fmtCompact(st.data, 1)}`}>
            <Icon name="data" size={13} />
            <b>{fmtCompact(st.data, 1)}</b>
          </div>

          {incoming && (
            <button
              type="button"
              className="hud-alert"
              onClick={() => go('network')}
              aria-label={`Incoming raid from ${incoming.attacker} on ${incoming.serverName}, ${fmtPct(repelOdds)} repel odds — open network`}
            >
              <i className="live-dot" aria-hidden="true" />
              <span>{st.incoming.length}</span>
            </button>
          )}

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
            <Icon name={muted ? 'mute' : 'sound'} size={15} />
          </button>
        </div>
      </div>
    </header>
  );
}
