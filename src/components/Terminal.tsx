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
        <span className="term-title">
          <i className="term-dot" aria-hidden="true" /> SIGNAL.STREAM
        </span>
        <span className="term-net">// LIVE FEED</span>
        <button type="button" className="icon-btn term-close" onClick={closeFeed} aria-label="Close signal feed">
          <Icon name="close" size={15} />
        </button>
      </header>

      <div className="term-strip" aria-hidden="true">
        <span>NODE 10.42.0.11</span>
        <span>CH 0x2A</span>
        <span>{log.length} EVENTS</span>
      </div>

      <div className="term-body" ref={bodyRef}>
        {log.map((e) => (
          <div key={e.id} className={`log-line k-${e.kind}`}>
            <span className="log-time">{fmtTime(e.ts)}</span>
            <span className="log-tag">{TAGS[e.kind]}</span>
            <span className="log-text">{e.text}</span>
          </div>
        ))}
        <div className="term-prompt" aria-hidden="true">
          <span className="prompt-user">root@zerotrace</span>
          <span className="prompt-path">:~$</span>
          <span className="prompt-cursor" />
        </div>
      </div>

      <footer className="term-foot">
        <span>
          <i className="foot-dot" /> AUTOSAVE · 4s
        </span>
        <span>SIM NET // NO MERCY</span>
      </footer>
    </div>
  );
}
