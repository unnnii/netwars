import { playSfx } from '../game/audio';
import { fmtCompact, fmtSpan } from '../game/stats';
import { useUi } from '../state/uiStore';
import { Icon } from './Icon';
import { WinBar } from './ui';

export function OfflineModal() {
  const report = useUi((s) => s.report);
  const dismiss = useUi((s) => s.dismissReport);
  if (!report) return null;

  const close = () => {
    playSfx('click');
    dismiss();
  };

  return (
    <div className="modal-backdrop" onClick={close}>
      <div
        className="modal win panel"
        role="dialog"
        aria-modal="true"
        aria-label="While you were away"
        onClick={(e) => e.stopPropagation()}
      >
        <WinBar title="SESSION.LOG" code="offline report" right={<span className="win-tag">RECONNECTED</span>} />
        <div className="modal-inner">
          <h2 className="modal-title" data-text="WHILE YOU WERE AWAY">
            WHILE YOU WERE AWAY
          </h2>
          <div className="offline-span">
            <b>{fmtSpan(report.seconds)}</b>
            <span>offline · rigs idle at 65% yield</span>
          </div>

          <div className="offline-grid">
            <div className="offline-cell">
              <small>NET YIELD</small>
              <b className="credit">+₵{fmtCompact(report.credits)}</b>
            </div>
            <div className="offline-cell">
              <small>DATA HARVESTED</small>
              <b className="data">+{fmtCompact(report.data)}</b>
            </div>
            <div className="offline-cell">
              <small>INTRUSIONS WON</small>
              <b className="good">{report.opsWon}</b>
            </div>
            <div className="offline-cell">
              <small>INTRUSIONS BURNED</small>
              <b className="bad">{report.opsFailed}</b>
            </div>
          </div>

          <p className="modal-note">
            Your rig kept mining while you were gone. Incoming probes paused — but the grid kept moving.
          </p>

          <button type="button" className="btn modal-btn" onClick={close}>
            RESUME SESSION <Icon name="arrow" size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
