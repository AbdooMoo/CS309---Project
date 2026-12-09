import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  BookOpen,
  CalendarClock,
  ClipboardCheck,
  MessageSquare,
  UserCheck,
  ShieldCheck,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  GraduationCap,
} from 'lucide-react';

const MAIN_MENU_ITEMS = [
  { id: 'overview', label: 'Overview', to: '/admin', Icon: LayoutDashboard },
  { id: 'users', label: 'User Management', to: '/admin/users', Icon: Users },
  { id: 'courses', label: 'Course Management', to: '/admin/courses', Icon: BookOpen },
  { id: 'sessions', label: 'Sessions Management', to: '/admin/sessions', Icon: CalendarClock },
  { id: 'attendance', label: 'Attendance Records', to: '/admin/attendance', Icon: ClipboardCheck },
  { id: 'reviews', label: 'Student Reviews', to: '/admin/reviews', Icon: MessageSquare },
];

const ACCOUNT_ITEMS = [
  { id: 'profile', label: 'My Profile', to: '/admin/profile', Icon: UserCheck },
  { id: 'security', label: 'Security', to: '/admin/security', Icon: ShieldCheck },
];

function isNavItemActive(itemId, pathname, defaultSection) {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/admin-profile') {
    return itemId === 'profile';
  }
  if (clean === '/admin' || clean === '/admin-dashboard') {
    return itemId === (defaultSection || 'overview');
  }
  return (
    clean === `/admin/${itemId}` ||
    clean === `/admin-dashboard/${itemId}` ||
    clean === `/admin-profile/${itemId}`
  );
}

export default function AdminSidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onRequestLogout,
  defaultSection,
}) {
  const location = useLocation();

  return (
    <>
      {mobileOpen && (
        <div
          className="admin-sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={`admin-sidebar${collapsed ? ' is-collapsed' : ''}${mobileOpen ? ' is-mobile-open' : ''}`}
        aria-label="Admin navigation"
      >
        <div className="admin-sidebar-brand">
          <div className="admin-brand-crest">
            <GraduationCap size={20} strokeWidth={2.2} />
          </div>
          {!collapsed && (
            <div className="admin-brand-copy">
              <span className="admin-brand-title">UniTrack</span>
              <span className="admin-brand-sub">Admin Console</span>
            </div>
          )}
          <button
            type="button"
            className="admin-collapse-btn"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
          <button
            type="button"
            className="admin-mobile-close-btn"
            onClick={onCloseMobile}
            aria-label="Close navigation drawer"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="admin-sidebar-nav">
          <div className="admin-nav-group">
            {!collapsed && <span className="admin-nav-group-label">MAIN MENU</span>}
            {MAIN_MENU_ITEMS.map(({ id, label, to, Icon }) => {
              const active = isNavItemActive(id, location.pathname, defaultSection);
              return (
                <NavLink
                  key={id}
                  to={to}
                  end={id === 'overview'}
                  onClick={onCloseMobile}
                  className={`admin-nav-link${active ? ' is-active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                  title={collapsed ? label : undefined}
                >
                  <Icon size={18} className="admin-nav-icon" aria-hidden="true" />
                  {!collapsed && <span className="admin-nav-text">{label}</span>}
                </NavLink>
              );
            })}
          </div>

          <div className="admin-nav-group">
            {!collapsed && <span className="admin-nav-group-label">ACCOUNT</span>}
            {ACCOUNT_ITEMS.map(({ id, label, to, Icon }) => {
              const active = isNavItemActive(id, location.pathname, defaultSection);
              return (
                <NavLink
                  key={id}
                  to={to}
                  onClick={onCloseMobile}
                  className={`admin-nav-link${active ? ' is-active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                  title={collapsed ? label : undefined}
                >
                  <Icon size={18} className="admin-nav-icon" aria-hidden="true" />
                  {!collapsed && <span className="admin-nav-text">{label}</span>}
                </NavLink>
              );
            })}

            <button
              type="button"
              className="admin-nav-link admin-nav-logout"
              onClick={() => {
                onCloseMobile();
                onRequestLogout();
              }}
              title={collapsed ? 'Logout' : undefined}
            >
              <LogOut size={18} className="admin-nav-icon" aria-hidden="true" />
              {!collapsed && <span className="admin-nav-text">Logout</span>}
            </button>
          </div>
        </nav>

        {!collapsed && (
          <div className="admin-sidebar-footer">
            <span>Cairo University</span>
            <small>Faculty of Science</small>
          </div>
        )}
      </aside>
    </>
  );
}
