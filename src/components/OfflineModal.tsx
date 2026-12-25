import { playSfx } from '../game/audio';
import { fmtCompact, fmtSpan } from '../game/stats';
import { useUi } from '../state/uiStore';
import { Icon } from './Icon';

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
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label="While you were away"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-head">
          <span className="overline">
            <i className="live-dot" aria-hidden="true" /> AWAY {fmtSpan(report.seconds)}
          </span>
          <span className="modal-meta">OFFLINE YIELD 65%</span>
        </header>

        <h2 className="modal-title">WHILE YOU WERE AWAY</h2>

        <div className="modal-grid">
          <div>
            <small>UNBANKED DOLLARS</small>
            <b>+${fmtCompact(report.credits)}</b>
          </div>
          <div>
            <small>DATA</small>
            <b>+{fmtCompact(report.data)}</b>
          </div>
          <div>
            <small>OPS WON</small>
            <b>{report.opsWon}</b>
          </div>
          <div>
            <small>OPS LOST</small>
            <b>{report.opsFailed}</b>
          </div>
        </div>

        <p className="modal-note">Rivals don't raid while you're offline. Your unbanked income is waiting — bank it in RIG.</p>

        <button type="button" className="btn" onClick={close}>
          RESUME <Icon name="arrow" size={14} />
        </button>
      </div>
    </div>
  );
}
