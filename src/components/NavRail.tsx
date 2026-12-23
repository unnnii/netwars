import type { CSSProperties } from 'react';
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
  accent: string;
  num: string;
}

const NAV: NavItem[] = [
  { id: 'grid', label: 'GRID', icon: 'grid', accent: '#00eaff', num: '01' },
  { id: 'rig', label: 'RIG', icon: 'cpu', accent: '#8b5cff', num: '02' },
  { id: 'software', label: 'SOFTWARE', icon: 'code', accent: '#ff2bd6', num: '03' },
  { id: 'defense', label: 'DEFENSE', icon: 'shield', accent: '#b8ff3c', num: '04' },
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

  return (
    <nav className="navrail" aria-label="Main navigation">
      {NAV.map((item) => {
        const active = view === item.id;
        let badge: string | null = null;
        if (item.id === 'rig' && hwReady) badge = 'ready';
        if (item.id === 'software' && swReady) badge = 'ready';
        if (item.id === 'defense' && incoming > 0) badge = 'alert';
        return (
          <button
            key={item.id}
            type="button"
            className={`nav-item ${active ? 'active' : ''} ${badge === 'alert' ? 'has-alert' : ''}`}
            style={{ '--accent': item.accent } as CSSProperties}
            onClick={() => {
              initAudio();
              playSfx('click');
              setView(item.id);
            }}
            aria-current={active ? 'page' : undefined}
          >
            <span className="nav-num">{item.num}</span>
            <span className="nav-ico">
              <Icon name={item.icon} size={22} />
              {badge === 'ready' && <i className="nav-dot" />}
              {badge === 'alert' && <i className="nav-alert">{incoming}</i>}
            </span>
            <span className="nav-label">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
