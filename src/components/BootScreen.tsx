import { useRef, useState } from 'react';
import { initAudio, playSfx } from '../game/audio';
import { useUi } from '../state/uiStore';
import { Icon } from './Icon';

const BOOT_LINES: { text: string; ok: string }[] = [
  { text: 'mounting neural deck', ok: 'OK' },
  { text: 'routing through 7 anonymising relays', ok: 'OK' },
  { text: 'spoofing hardware fingerprint', ok: 'OK' },
  { text: 'scanning local subnet', ok: '9 RUNNERS ONLINE' },
  { text: 'warning: everyone here is a target. including you.', ok: '' },
];

export function BootScreen() {
  const [leaving, setLeaving] = useState(false);
  const done = useRef(false);

  const enter = () => {
    if (done.current) return;
    done.current = true;
    initAudio();
    playSfx('boot');
    setLeaving(true);
    window.setTimeout(() => useUi.getState().finishBoot(), 640);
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
      aria-label="Jack in and start the game"
    >
      <div className="boot-scan" aria-hidden="true" />
      <div className="boot-inner">
        <div className="boot-kicker">
          <span>SECURE SHELL</span> <i>//</i> <span>v0.1.0</span> <i>//</i> <span>SIMULATED NETWORK</span>
        </div>

        <h1 className="boot-logo" data-text="ZEROTRACE">
          ZERO<span>//</span>TRACE
        </h1>
        <p className="boot-tag">IDLE NETWAR · BUILD THE RIG · BREACH THE GRID · HOLD THE LINE</p>

        <div className="boot-term" aria-hidden="true">
          {BOOT_LINES.map((line, i) => (
            <div
              key={line.text}
              className={`boot-line ${line.ok ? '' : 'warn'}`}
              style={{ animationDelay: `${0.25 + i * 0.24}s` }}
            >
              <span className="boot-caret">&gt;</span>
              <span className="boot-text">{line.text}</span>
              <span className="boot-dots" />
              <span className="boot-ok">{line.ok || '!'}</span>
            </div>
          ))}
        </div>

        <button
          type="button"
          className="btn boot-btn"
          onClick={(e) => {
            e.stopPropagation();
            enter();
          }}
        >
          JACK IN <Icon name="arrow" size={17} />
        </button>
        <div className="boot-hint">click anywhere to boot · progress autosaves locally</div>
      </div>
    </div>
  );
}
