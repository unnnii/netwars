import { useEffect, useRef } from 'react';
import { fmtTime } from '../game/stats';
import { useGame } from '../game/store';
import type { LogKind } from '../game/types';
import { useUi } from '../state/uiStore';
import { Icon } from './Icon';

const TAGS: Record<LogKind, string> = {
  sys: '>>',
  info: '::',
  good: '++',
  bad: '!!',
  warn: '!',
  ambient: '//',
  hack: '$$',
};

export function Terminal() {
  const log = useGame((s) => s.state.log);
  const closeFeed = useUi((s) => s.closeFeed);
  const bodyRef = useRef<HTMLDivElement>(null);
  const lastId = log.length > 0 ? log[log.length - 1].id : 0;

  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [lastId]);

  return (
    <div className="terminal">
      <header className="term-head">
        <span className="win-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="term-title">
          <i className="term-dot" /> SIGNAL FEED
        </span>
        <span className="term-net">SIMULATED NET</span>
        <button type="button" className="term-close" onClick={closeFeed} aria-label="Close signal feed">
          <Icon name="close" size={16} />
        </button>
      </header>

      <div className="term-body" ref={bodyRef}>
        {log.map((e) => (
          <div key={e.id} className={`log-line k-${e.kind}`}>
            <span className="log-time">{fmtTime(e.ts)}</span>
            <span className="log-tag">{TAGS[e.kind]}</span>
            <span className="log-text">{e.text}</span>
          </div>
        ))}
        <div className="term-prompt">
          <span className="prompt-user">root@zerotrace</span>
          <span className="prompt-path">:~$</span>
          <span className="prompt-cursor" />
        </div>
      </div>

      <footer className="term-foot">
        <span>
          <i className="foot-dot" /> AUTOSAVE ON
        </span>
        <span>NO MERCY</span>
      </footer>
    </div>
  );
}
