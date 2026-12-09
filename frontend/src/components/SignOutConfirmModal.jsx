import React, { useEffect } from 'react';
import { LogOut, X } from 'lucide-react';
import './SignOutConfirmModal.css';

export default function SignOutConfirmModal({
  open = true,
  title = 'Sign Out',
  description = 'Are you sure you want to sign out?',
  confirmLabel = 'Sign Out',
  cancelLabel = 'Cancel',
  loading = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !loading) {
        onCancel?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, loading, onCancel]);

  if (!open) return null;

  return (
    <div
      className="unitrack-signout-backdrop"
      onMouseDown={() => {
        if (!loading) onCancel?.();
      }}
    >
      <section
        className="unitrack-signout-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="unitrack-signout-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="unitrack-signout-header">
          <div className="unitrack-signout-head">
            <span className="unitrack-signout-icon" aria-hidden="true">
              <LogOut size={20} />
            </span>
            <div>
              <h2 id="unitrack-signout-title">{title}</h2>
            </div>
          </div>
          <button
            type="button"
            className="unitrack-signout-close"
            onClick={onCancel}
            disabled={loading}
            aria-label="Close confirmation dialog"
          >
            <X size={16} />
          </button>
        </header>

        <div className="unitrack-signout-body">
          <p className="unitrack-signout-desc">{description}</p>
        </div>

        <footer className="unitrack-signout-footer">
          <button
            type="button"
            className="unitrack-signout-btn unitrack-signout-btn-cancel"
            onClick={onCancel}
            disabled={loading}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className="unitrack-signout-btn unitrack-signout-btn-confirm"
            onClick={() => {
              if (!loading) onConfirm?.();
            }}
            disabled={loading}
          >
            {confirmLabel}
          </button>
        </footer>
      </section>
    </div>
  );
}
