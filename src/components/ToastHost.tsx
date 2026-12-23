import { useUi } from '../state/uiStore';

export function ToastHost() {
  const toast = useUi((s) => s.toast);
  if (!toast) return null;
  return (
    <div className="toast-host" aria-live="polite">
      <div key={toast.id} className={`toast toast-${toast.tone}`}>
        <span className="toast-mark">!</span>
        <span>{toast.text}</span>
      </div>
    </div>
  );
}
