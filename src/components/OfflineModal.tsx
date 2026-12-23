import { playSfx } from '../game/audio';
import { fmtCompact, fmtSpan } from '../game/stats';
import { useUi } from '../state/uiStore';
import { Icon } from './Icon';
import { PanelHead } from './ui';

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
        className="modal panel"
        role="dialog"
        aria-modal="true"
        aria-label="While you were away"
        onClick={(e) => e.stopPropagation()}
      >
        <PanelHead
          label="SESSION.LOG"
          title="OFFLINE REPORT"
          right={<span className="panel-tag">RECONNECTED</span>}
        />
        <div className="modal-inner">
          <div className="eyebrow">// CATCH-UP SUMMARY</div>
          <h2 className="modal-title">WHILE YOU WERE AWAY</h2>
          <div className="offline-span">
            <b>{fmtSpan(report.seconds)}</b>
            <span>offline · rigs idle at 65% yield</span>
          </div>

          <div className="offline-grid">
            <div className="offline-cell">
              <small>NET YIELD</small>
              <b>+₵{fmtCompact(report.credits)}</b>
            </div>
            <div className="offline-cell">
              <small>DATA HARVESTED</small>
              <b>+{fmtCompact(report.data)}</b>
            </div>
            <div className="offline-cell">
              <small>INTRUSIONS WON</small>
              <b className="tone-good">{report.opsWon}</b>
            </div>
            <div className="offline-cell">
              <small>INTRUSIONS BURNED</small>
              <b className="tone-bad">{report.opsFailed}</b>
            </div>
          </div>

          <p className="modal-note">
            Your rig kept mining while you were gone. Incoming probes paused — but the grid kept moving.
          </p>

          <button type="button" className="btn modal-btn" onClick={close}>
            <span className="btn-label">
              <span>RESUME SESSION</span>
              <Icon name="arrow" size={14} />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
