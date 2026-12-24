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
}

const NAV: NavItem[] = [
  { id: 'home', label: 'HOME', icon: 'terminal' },
  { id: 'grid', label: 'GRID', icon: 'grid' },
  { id: 'rig', label: 'RIG', icon: 'cpu' },
  { id: 'software', label: 'TOOLS', icon: 'code' },
  { id: 'defense', label: 'DEFENSE', icon: 'shield' },
];

export function NavRail() {
  const view = useUi((s) => s.view);
  const setView = useUi((s) => s.setView);
  const st = useGame((s) => s.state);
  const incoming = st.incoming.length;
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
            className={`nav-item ${active ? 'active' : ''}`}
            onClick={() => jump(item.id)}
            aria-current={active ? 'page' : undefined}
            aria-label={item.label}
          >
            <span className="nav-ico">
              <Icon name={item.icon} size={18} />
              {badge === 'ready' && <i className="nav-dot" />}
              {badge === 'alert' && <i className="nav-alert">{incoming}</i>}
            </span>
            <span className="nav-label" aria-hidden="true">
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
