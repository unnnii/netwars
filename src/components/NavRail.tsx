import { initAudio, playSfx } from '../game/audio';
import { HARDWARE, HARDWARE_ORDER, MAX_HW_LEVEL, MAX_SW_LEVEL, SOFTWARE, SOFTWARE_ORDER } from '../game/content';
import { useGame } from '../game/store';
import type { ViewId } from '../game/types';
import { useUi } from '../state/uiStore';
import { Icon, type IconName } from './Icon';

interface NavItem {
  id: ViewId;
  label: string;
  icon: IconName;
  num: string;
}

const NAV: NavItem[] = [
  { id: 'home', label: 'HOME', icon: 'terminal', num: '01' },
  { id: 'grid', label: 'MAP', icon: 'grid', num: '02' },
  { id: 'rig', label: 'RIG', icon: 'cpu', num: '03' },
  { id: 'software', label: 'SOFTWARE', icon: 'code', num: '04' },
  { id: 'defense', label: 'DEFENSE', icon: 'shield', num: '05' },
];

export function NavRail() {
  const view = useUi((s) => s.view);
  const setView = useUi((s) => s.setView);
  const incoming = useGame((s) => s.state.incoming.length);
  const st = useGame((s) => s.state);
  const hwReady = HARDWARE_ORDER.some(
    (id) => st.hardware[id] < MAX_HW_LEVEL[id] && st.credits >= HARDWARE[id].tiers[st.hardware[id] + 1].cost,
  );
  const swReady = SOFTWARE_ORDER.some(
    (id) => st.software[id] < MAX_SW_LEVEL[id] && st.data >= SOFTWARE[id].tiers[st.software[id] + 1].cost,
  );

  const jump = (id: ViewId) => {
    initAudio();
    playSfx('click');
    setView(id);
  };

  return (
    <nav className="navrail" aria-label="Main navigation">
      <button type="button" className="rail-logo" onClick={() => jump('home')} aria-label="ZEROTRACE — home">
        <span>Z</span>
      </button>

      <div className="rail-group">
        {NAV.map((item) => {
          const active = view === item.id;
          let badge: 'ready' | 'alert' | null = null;
          if (item.id === 'rig' && hwReady) badge = 'ready';
          if (item.id === 'software' && swReady) badge = 'ready';
          if (item.id === 'defense' && incoming > 0) badge = 'alert';
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${active ? 'active' : ''} ${badge === 'alert' ? 'has-alert' : ''}`}
              onClick={() => jump(item.id)}
              aria-current={active ? 'page' : undefined}
              aria-label={item.label}
            >
              <span className="nav-num" aria-hidden="true">
                {item.num}
              </span>
              <span className="nav-ico">
                <Icon name={item.icon} size={19} />
                {badge === 'ready' && <i className="nav-dot" />}
                {badge === 'alert' && <i className="nav-alert">{incoming}</i>}
              </span>
              <span className="nav-label" aria-hidden="true">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>

      <div className="rail-foot" aria-hidden="true">
        <span>v0.1</span>
        <i className={incoming > 0 ? 'on' : ''} />
      </div>
    </nav>
  );
}
