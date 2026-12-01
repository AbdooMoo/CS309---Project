import React, { useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import AdminSidebar from './components/AdminSidebar';
import AdminHeader from './components/AdminHeader';

export default function AdminLayout({
  title,
  subtitle,
  adminUser,
  loading,
  onRefresh,
  toast,
  onDismissToast,
  onRequestLogout,
  defaultSection,
  children,
}) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className={`admin-shell${sidebarCollapsed ? ' is-sidebar-collapsed' : ''}`}>
      <AdminSidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onRequestLogout={onRequestLogout}
        defaultSection={defaultSection}
      />

      <div className="admin-main-wrapper">
        <AdminHeader
          title={title}
          subtitle={subtitle}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onRefresh={onRefresh}
          loading={loading}
          adminUser={adminUser}
          onRequestLogout={onRequestLogout}
        />

        <main className="admin-main-content">
          {toast && (
            <div
              className={`admin-toast admin-toast-${toast.type}`}
              role="status"
              aria-live="polite"
            >
              <div className="admin-toast-content">
                {toast.type === 'success' && <CheckCircle2 size={18} aria-hidden="true" />}
                {toast.type === 'error' && <AlertCircle size={18} aria-hidden="true" />}
                {toast.type === 'info' && <Info size={18} aria-hidden="true" />}
                <span>{toast.message}</span>
              </div>
              <button
                type="button"
                className="admin-toast-close"
                onClick={onDismissToast}
                aria-label="Dismiss notification"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {children}
        </main>
      </div>
    </div>
  );
}
