import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { validatePasswordPolicy } from '../../utils/validation';
import { authApi } from '../../services/api';
import sciBuildingImg from '../../assets/SCI-CU.jpg';
import './Login.css';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [isCompleted, setIsCompleted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!token) {
      setFeedback({ type: 'error', message: 'Reset token is missing or invalid.' });
      return;
    }

    const policy = validatePasswordPolicy(newPassword);
    if (!policy.isValid) {
      setFeedback({ type: 'error', message: policy.error });
      return;
    }

    if (newPassword !== confirmPassword) {
      setFeedback({ type: 'error', message: 'Passwords do not match.' });
      return;
    }

    setIsLoading(true);
    setFeedback(null);

    try {
      const data = await authApi.resetPassword({ token, newPassword });
      setIsCompleted(true);
      setFeedback({
        type: 'success',
        message: data.message || 'Your password has been reset successfully.',
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        message: error.message || 'Reset link is invalid or has expired.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="unitrack-auth-wrapper">
      <div className="unitrack-auth-card">
        <section className="auth-hero-pane">
          <div
            className="hero-bg-image"
            style={{ backgroundImage: `url(${sciBuildingImg})` }}
          />
          <div className="hero-gradient-overlay" />
          <div className="hero-content">
            <div className="brand-badge">
              <div className="brand-icon-box">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </div>
              <div className="brand-titles">
                <span className="brand-name">UniTrack</span>
                <span className="brand-sub">SMART ATTENDANCE SYSTEM</span>
              </div>
            </div>

            <div className="hero-main-copy">
              <div className="academic-pill">
                <span className="gold-dot" />
                FACULTY OF SCIENCE &bull; ACCOUNT RECOVERY
              </div>
              <h1>
                Set a new <br />
                <span className="hero-accent">account password</span>
              </h1>
              <p className="hero-description">
                Choose a strong password with at least 6 characters, one uppercase letter, one number, and one special character.
              </p>
            </div>

            <div className="hero-footer">
              <span>Cairo University</span>
              <span className="footer-sep">&bull;</span>
              <span>Faculty of Science</span>
            </div>
          </div>
        </section>

        <section className="auth-form-pane">
          <div className="form-inner-container">
            <header className="form-header">
              <h2>Reset Password</h2>
              <p>Create a new password for your UniTrack account</p>
            </header>

            {feedback && (
              <div className={`feedback-alert ${feedback.type}`} role="status">
                <span>{feedback.message}</span>
              </div>
            )}

            {!token ? (
              <div style={{ marginTop: '1.25rem' }}>
                <p style={{ color: '#6b7280', marginBottom: '1.25rem' }}>
                  This password reset link is incomplete or invalid. Please request a new reset link from the login page.
                </p>
                <button
                  type="button"
                  className="submit-button"
                  onClick={() => navigate('/login')}
                >
                  <span>Back to Sign In</span>
                  <span className="submit-arrow">&rarr;</span>
                </button>
              </div>
            ) : isCompleted ? (
              <div style={{ marginTop: '1.25rem' }}>
                <button
                  type="button"
                  className="submit-button"
                  onClick={() => navigate('/login')}
                >
                  <span>Continue to Sign In</span>
                  <span className="submit-arrow">&rarr;</span>
                </button>
              </div>
            ) : (
              <form className="login-form" onSubmit={handleSubmit} noValidate>
                <div className="input-field-group">
                  <label htmlFor="reset-new-password" className="field-label">
                    NEW PASSWORD
                  </label>
                  <div className="input-control-wrapper">
                    <input
                      id="reset-new-password"
                      type={showPassword ? 'text' : 'password'}
                      className="text-input has-toggle"
                      placeholder="Enter new password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="password-visibility-btn"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>

                <div className="input-field-group">
                  <label htmlFor="reset-confirm-password" className="field-label">
                    CONFIRM NEW PASSWORD
                  </label>
                  <div className="input-control-wrapper">
                    <input
                      id="reset-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      className="text-input has-toggle"
                      placeholder="Re-enter new password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="password-visibility-btn"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    >
                      {showConfirmPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>

                <button type="submit" className="submit-button" disabled={isLoading}>
                  {isLoading ? (
                    <span className="spinner-wrapper">
                      <span className="button-spinner" />
                      Updating Password...
                    </span>
                  ) : (
                    <>
                      <span>Reset Password</span>
                      <span className="submit-arrow">&rarr;</span>
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
