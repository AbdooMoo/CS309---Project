import React, { useState } from 'react';
import { Lock, Info, Eye, EyeOff, ShieldAlert } from 'lucide-react';

export default function AdminSecurity({ onNotify }) {
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordForm((prev) => ({ ...prev, [name]: value }));
    if (passwordErrors[name]) {
      setPasswordErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const togglePasswordVisibility = (field) => {
    setShowPasswords((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const handleSavePassword = (e) => {
    e.preventDefault();
    const pErrs = {};

    if (!passwordForm.currentPassword) {
      pErrs.currentPassword = 'Current password is required.';
    }

    if (!passwordForm.newPassword) {
      pErrs.newPassword = 'New password is required.';
    } else if (passwordForm.newPassword.length < 6) {
      pErrs.newPassword = 'New password must be at least 6 characters.';
    } else if (!/[A-Z]/.test(passwordForm.newPassword)) {
      pErrs.newPassword = 'New password must contain at least one uppercase letter.';
    } else if (!/[0-9]/.test(passwordForm.newPassword)) {
      pErrs.newPassword = 'New password must contain at least one number.';
    } else if (!/[^A-Za-z0-9]/.test(passwordForm.newPassword)) {
      pErrs.newPassword = 'New password must contain at least one special character.';
    } else if (
      passwordForm.currentPassword &&
      passwordForm.newPassword === passwordForm.currentPassword
    ) {
      pErrs.newPassword = 'New password must be different from current password.';
    }

    if (!passwordForm.confirmPassword) {
      pErrs.confirmPassword = 'Confirmation password is required.';
    } else if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      pErrs.confirmPassword = 'Passwords do not match.';
    }

    if (Object.keys(pErrs).length > 0) {
      setPasswordErrors(pErrs);
      return;
    }

    setPasswordErrors({});
    setPasswordForm({
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    });

    if (onNotify) {
      onNotify(
        'info',
        'Password format validated in demo mode. The current backend does not provide a secure current-password verification endpoint, so no password was permanently changed.'
      );
    }
  };

  const handleCancelPassword = () => {
    setPasswordForm({
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    });
    setPasswordErrors({});
  };

  return (
    <div className="admin-profile-view">
      <section className="profile-card security-card-full">
        <div className="card-header-bar">
          <div className="card-title-group">
            <div className="card-icon-box">
              <Lock size={18} aria-hidden="true" />
            </div>
            <div>
              <h3 className="card-title">Security &amp; Password</h3>
              <p className="card-subtitle">
                Update your system access credentials and review password policies
              </p>
            </div>
          </div>
        </div>

        <div className="security-info-box">
          <Info size={18} className="security-info-icon" aria-hidden="true" />
          <span>
            Passwords must be at least 6 characters and contain at least one uppercase letter, one number, and one special character.
          </span>
        </div>

        <div className="security-notice-box" role="note">
          <ShieldAlert size={18} aria-hidden="true" />
          <span>
            Backend Limitation Notice: The current API lacks a dedicated password-change endpoint that verifies your current password. Submitting this form validates your input locally without altering stored database credentials.
          </span>
        </div>

        <form onSubmit={handleSavePassword} noValidate>
          <div className="form-inputs-grid">
            <div className="input-field-group">
              <label className="field-label" htmlFor="currentPassword">
                Current Password <span className="field-required">*</span>
              </label>
              <div className="password-input-wrapper">
                <input
                  id="currentPassword"
                  name="currentPassword"
                  type={showPasswords.current ? 'text' : 'password'}
                  className={`form-input ${passwordErrors.currentPassword ? 'form-input-error' : ''}`}
                  placeholder="Enter current password"
                  value={passwordForm.currentPassword}
                  onChange={handlePasswordChange}
                  aria-invalid={!!passwordErrors.currentPassword}
                  aria-describedby={passwordErrors.currentPassword ? 'currentPassword-error' : undefined}
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => togglePasswordVisibility('current')}
                  aria-label={showPasswords.current ? 'Hide current password' : 'Show current password'}
                >
                  {showPasswords.current ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {passwordErrors.currentPassword && (
                <span id="currentPassword-error" className="form-error-msg">
                  {passwordErrors.currentPassword}
                </span>
              )}
            </div>

            <div className="input-field-group">
              <label className="field-label" htmlFor="newPassword">
                New Password <span className="field-required">*</span>
              </label>
              <div className="password-input-wrapper">
                <input
                  id="newPassword"
                  name="newPassword"
                  type={showPasswords.new ? 'text' : 'password'}
                  className={`form-input ${passwordErrors.newPassword ? 'form-input-error' : ''}`}
                  placeholder="Enter new password (min. 6 characters)"
                  value={passwordForm.newPassword}
                  onChange={handlePasswordChange}
                  aria-invalid={!!passwordErrors.newPassword}
                  aria-describedby={passwordErrors.newPassword ? 'newPassword-error' : undefined}
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => togglePasswordVisibility('new')}
                  aria-label={showPasswords.new ? 'Hide new password' : 'Show new password'}
                >
                  {showPasswords.new ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {passwordErrors.newPassword && (
                <span id="newPassword-error" className="form-error-msg">
                  {passwordErrors.newPassword}
                </span>
              )}
            </div>

            <div className="input-field-group info-field-full">
              <label className="field-label" htmlFor="confirmPassword">
                Confirm New Password <span className="field-required">*</span>
              </label>
              <div className="password-input-wrapper">
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showPasswords.confirm ? 'text' : 'password'}
                  className={`form-input ${passwordErrors.confirmPassword ? 'form-input-error' : ''}`}
                  placeholder="Confirm new password"
                  value={passwordForm.confirmPassword}
                  onChange={handlePasswordChange}
                  aria-invalid={!!passwordErrors.confirmPassword}
                  aria-describedby={passwordErrors.confirmPassword ? 'confirmPassword-error' : undefined}
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => togglePasswordVisibility('confirm')}
                  aria-label={
                    showPasswords.confirm ? 'Hide confirmation password' : 'Show confirmation password'
                  }
                >
                  {showPasswords.confirm ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {passwordErrors.confirmPassword && (
                <span id="confirmPassword-error" className="form-error-msg">
                  {passwordErrors.confirmPassword}
                </span>
              )}
            </div>
          </div>

          <div className="card-actions-bar">
            <button type="button" className="btn btn-cancel" onClick={handleCancelPassword}>
              Clear
            </button>
            <button type="submit" className="btn btn-primary">
              <Lock size={15} aria-hidden="true" />
              <span>Save Password</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
