import React, { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, LogOut, X } from 'lucide-react';

export default function ConfirmationModal({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  loading = false,
  loadingLabel = 'Processing...',
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !loading) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, loading, onCancel]);

  if (!open) return null;

  const Icon =
    variant === 'danger'
      ? AlertTriangle
      : variant === 'logout'
      ? LogOut
      : CheckCircle2;

  const confirmBtnClass =
    variant === 'danger' ? 'btn btn-danger btn-sm' : 'btn btn-primary btn-sm';

  return (
    <div
      className="admin-modal-backdrop"
      onMouseDown={() => {
        if (!loading) onCancel();
      }}
    >
      <section
        className="admin-modal-panel admin-confirm-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-confirm-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="admin-modal-header">
          <div className="admin-confirm-head">
            <span className={`admin-confirm-icon tone-${variant}`} aria-hidden="true">
              <Icon size={20} />
            </span>
            <div>
              <h2 id="admin-confirm-title">{title}</h2>
            </div>
          </div>
          <button
            type="button"
            className="admin-icon-close"
            onClick={onCancel}
            disabled={loading}
            aria-label="Close confirmation dialog"
          >
            <X size={16} />
          </button>
        </header>

        <div className="admin-modal-body">
          <p className="admin-confirm-desc">{description}</p>
        </div>

        <footer className="admin-modal-footer">
          <button
            type="button"
            className="btn btn-cancel btn-sm"
            onClick={onCancel}
            disabled={loading}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={confirmBtnClass}
            onClick={() => {
              if (!loading) onConfirm();
            }}
            disabled={loading}
          >
            {loading ? loadingLabel : confirmLabel}
          </button>
        </footer>
      </section>
    </div>
  );
}
