import { initAudio, playSfx } from '../game/audio';
import { MAX_PROGRAM_LEVEL, PROGRAMS, PROGRAM_ORDER } from '../game/content';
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
  { id: 'rig', label: 'RIG', icon: 'cpu' },
  { id: 'network', label: 'NETWORK', icon: 'grid' },
  { id: 'ops', label: 'OPS', icon: 'terminal' },
  { id: 'market', label: 'MARKET', icon: 'coin' },
];

export function NavRail() {
  const view = useUi((s) => s.view);
  const setView = useUi((s) => s.setView);
  const st = useGame((s) => s.state);

  const alertCount = st.incoming.length + st.counterOffers.length;
  const rigNeedsBoard = st.servers.some((srv) => srv.boardId === null);
  const marketReady = PROGRAM_ORDER.some(
    (id) => st.software[id] < MAX_PROGRAM_LEVEL[id] && st.data >= PROGRAMS[id].tiers[st.software[id] + 1].cost,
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
        let count = 0;
        if (item.id === 'rig' && rigNeedsBoard) badge = 'ready';
        if (item.id === 'network' && alertCount > 0) {
          badge = 'alert';
          count = alertCount;
        }
        if (item.id === 'ops' && st.ops.length > 0) badge = 'ready';
        if (item.id === 'market' && marketReady) badge = 'ready';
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
              {badge === 'alert' && <i className="nav-alert">{count}</i>}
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
