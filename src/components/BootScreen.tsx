import { useRef, useState } from 'react';
import { initAudio, playSfx } from '../game/audio';
import { useUi } from '../state/uiStore';
import { Icon } from './Icon';

export function BootScreen() {
  const [leaving, setLeaving] = useState(false);
  const done = useRef(false);

  const enter = () => {
    if (done.current) return;
    done.current = true;
    initAudio();
    playSfx('boot');
    setLeaving(true);
    window.setTimeout(() => useUi.getState().finishBoot(), 560);
  };

  return (
    <div
      className={`boot ${leaving ? 'leaving' : ''}`}
      onClick={enter}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') enter();
      }}
      aria-label="Enter ZEROTRACE"
    >
      <div className="boot-inner">
        <div className="boot-mark" aria-hidden="true">
          Z
        </div>
        <h1 className="boot-logo">
          ZERO<span>//</span>TRACE
        </h1>
        <p className="boot-tag">IDLE NETWAR</p>
        <span className="boot-btn">
          ENTER <Icon name="arrow" size={14} />
        </span>
      </div>
    </div>
  );
}
