import React, { useState, useEffect, useCallback } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { usersApi, coursesApi, sessionsApi, attendanceApi } from '../../services/api';
import AdminLayout from './AdminLayout';
import AdminProfile from './AdminProfile';
import AdminCrudManager from './AdminCrudManager';
import './AdminLayout.css';

const PAGE_METADATA = {
  overview: {
    title: 'Admin Overview',
    subtitle: 'System insights, recent database records, and quick management tools',
  },
  users: {
    title: 'User Management',
    subtitle: 'Manage students, instructors, and administrator accounts',
  },
  courses: {
    title: 'Course Management',
    subtitle: 'Organize academic courses, instructors, and schedules',
  },
  sessions: {
    title: 'Sessions Management',
    subtitle: 'Monitor attendance class sessions, schedules, and QR tokens',
  },
  attendance: {
    title: 'Attendance Records',
    subtitle: 'Review and manage student attendance logs and verification status',
  },
  profile: {
    title: 'My Profile',
    subtitle: 'Manage your administrator personal details and account credentials',
  },
  security: {
    title: 'Security',
    subtitle: 'Review password requirements and update account security settings',
  },
};

function resolveActiveSection(pathname, defaultSection) {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/admin-profile') return 'profile';
  const segments = clean.split('/').filter(Boolean);
  const sub = segments[1];
  if (sub && PAGE_METADATA[sub]) return sub;
  return defaultSection || 'overview';
}

export default function AdminDashboard({ onLogout, defaultSection = 'overview' }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [users, setUsers] = useState([]);
  const [courses, setCourses] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState('');
  const [toast, setToast] = useState(null);

  const notify = useCallback((type, message) => {
    setToast({ type, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      setToast(null);
    }, 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    setApiError('');
    try {
      const [u, c, s, r] = await Promise.all([
        usersApi.getAll(),
        coursesApi.getAll(),
        sessionsApi.getAll(),
        attendanceApi.getAll(),
      ]);
      setUsers(Array.isArray(u) ? u : []);
      setCourses(Array.isArray(c) ? c : []);
      setSessions(Array.isArray(s) ? s : []);
      setRecords(Array.isArray(r) ? r : []);
    } catch (error) {
      const message = error?.message || 'Unable to load dashboard data from the server.';
      setApiError(message);
      notify('error', message);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const executeLogout = () => {
    if (onLogout) {
      onLogout();
    } else {
      logout();
    }
  };

  const activeSection = resolveActiveSection(location.pathname, defaultSection);
  const meta = PAGE_METADATA[activeSection] || PAGE_METADATA.overview;

  return (
    <AdminLayout
      title={meta.title}
      subtitle={meta.subtitle}
      adminUser={user}
      loading={loading}
      onRefresh={loadAllData}
      toast={toast}
      onDismissToast={() => setToast(null)}
      onRequestLogout={executeLogout}
      defaultSection={defaultSection}
    >
      <Routes>
        <Route
          index
          element={
            defaultSection === 'profile' ? (
              <AdminProfile onLogout={executeLogout} embedded />
            ) : (
              <div className="admin-card">
                <div className="admin-card-header">
                  <div>
                    <h2 className="admin-card-title">Welcome Back, {user?.fullName || 'Administrator'}!</h2>
                    <p className="admin-card-subtitle">
                      System Overview &bull; {users.length} users, {courses.length} courses, {sessions.length} sessions, {records.length} attendance records
                    </p>
                  </div>
                </div>
                {apiError && <p className="admin-card-subtitle">{apiError}</p>}
              </div>
            )
          }
        />
        <Route
          path="users"
          element={<AdminCrudManager onNotify={notify} initialTab="users" />}
        />
        <Route
          path="courses"
          element={<AdminCrudManager onNotify={notify} initialTab="courses" />}
        />
        <Route
          path="sessions"
          element={<AdminCrudManager onNotify={notify} initialTab="sessions" />}
        />
        <Route
          path="attendance"
          element={<AdminCrudManager onNotify={notify} initialTab="attendance" />}
        />
        <Route
          path="profile"
          element={<AdminProfile onLogout={executeLogout} embedded />}
        />
        <Route
          path="security"
          element={<AdminProfile onLogout={executeLogout} embedded />}
        />
        <Route path="*" element={<Navigate to="" replace />} />
      </Routes>
    </AdminLayout>
  );
}
