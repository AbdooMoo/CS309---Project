import React from 'react';
import { Link } from 'react-router-dom';
import { Menu, RefreshCw, Home, LogOut } from 'lucide-react';
import { getInitials } from '../utils/adminHelpers';

export default function AdminHeader({
  title,
  subtitle,
  onOpenMobileMenu,
  onRefresh,
  loading,
  adminUser,
  onRequestLogout,
}) {
  const displayName = adminUser?.fullName || 'Administrator';
  const avatarSrc = adminUser?.profilePicture || '';

  return (
    <header className="admin-topbar">
      <div className="admin-topbar-left">
        <button
          type="button"
          className="admin-mobile-menu-btn"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </button>
        <div className="admin-header-titles">
          <span className="admin-header-kicker">UNITRACK &bull; ADMIN PORTAL</span>
          <h1 className="admin-header-title">{title}</h1>
          {subtitle && <p className="admin-header-subtitle">{subtitle}</p>}
        </div>
      </div>

      <div className="admin-topbar-right">
        {onRefresh && (
          <button
            type="button"
            className="btn btn-secondary btn-sm admin-header-btn"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Refresh system data"
          >
            <RefreshCw size={15} className={loading ? 'admin-spin' : ''} aria-hidden="true" />
            <span className="admin-hide-xs">Refresh</span>
          </button>
        )}

        <Link to="/" className="btn btn-secondary btn-sm admin-header-btn" aria-label="Go to UniTrack Home">
          <Home size={15} aria-hidden="true" />
          <span className="admin-hide-xs">Home</span>
        </Link>

        <Link to="/admin/profile" className="admin-header-profile-pill" aria-label="Open My Profile">
          <span className="admin-header-avatar">
            {avatarSrc ? (
              <img src={avatarSrc} alt={displayName} />
            ) : (
              <span>{getInitials(displayName)}</span>
            )}
          </span>
          <span className="admin-header-user-meta">
            <strong>{displayName}</strong>
            <small>Administrator</small>
          </span>
        </Link>

        <button
          type="button"
          className="btn btn-primary btn-sm admin-header-btn"
          onClick={onRequestLogout}
          aria-label="Sign out"
        >
          <LogOut size={15} aria-hidden="true" />
          <span className="admin-hide-sm">Sign Out</span>
        </button>
      </div>
    </header>
  );
}
