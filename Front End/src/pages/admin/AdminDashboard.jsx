import React, { useState, useEffect, useCallback } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { usersApi, coursesApi, sessionsApi, attendanceApi, reviewsApi } from '../../services/api';
import AdminLayout from './AdminLayout';
import AdminProfile from './AdminProfile';
import AdminSecurity from './components/AdminSecurity';
import OverviewDashboard from './components/OverviewDashboard';
import UserManagement from './components/UserManagement';
import CourseManagement from './components/CourseManagement';
import SessionsManagement from './components/SessionsManagement';
import AttendanceManagement from './components/AttendanceManagement';
import ReviewsManagement from './components/ReviewsManagement';
import ConfirmationModal from './components/ConfirmationModal';
import './AdminLayout.css';

const PAGE_METADATA = {
  overview: {
    title: 'Admin Overview',
  },
  users: {
    title: 'User Management',
  },
  courses: {
    title: 'Course Management',
  },
  sessions: {
    title: 'Sessions Management',
  },
  attendance: {
    title: 'Attendance Records',
  },
  reviews: {
    title: 'Student Reviews',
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
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState('');
  const [toast, setToast] = useState(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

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
      const [u, c, s, r, rev] = await Promise.all([
        usersApi.getAll(),
        coursesApi.getAll(),
        sessionsApi.getAll(),
        attendanceApi.getAll(),
        reviewsApi.getAll().catch(() => []),
      ]);
      setUsers(Array.isArray(u) ? u : []);
      setCourses(Array.isArray(c) ? c : []);
      setSessions(Array.isArray(s) ? s : []);
      setRecords(Array.isArray(r) ? r : []);
      setReviews(Array.isArray(rev) ? rev : []);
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

  const handleProfileUpdated = useCallback((updatedUser) => {
    if (!updatedUser?._id) return;
    setUsers((prev) =>
      prev.map((item) => (item._id === updatedUser._id ? updatedUser : item))
    );
  }, []);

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
      onRequestLogout={() => setShowLogoutConfirm(true)}
      defaultSection={defaultSection}
    >
      <Routes>
        <Route
          index
          element={
            defaultSection === 'profile' ? (
              <AdminProfile onNotify={notify} onProfileUpdated={handleProfileUpdated} />
            ) : (
              <OverviewDashboard
                adminUser={user}
                users={users}
                courses={courses}
                sessions={sessions}
                records={records}
                loading={loading}
                apiError={apiError}
                onRetry={loadAllData}
              />
            )
          }
        />
        <Route
          path="users"
          element={
            <UserManagement
              users={users}
              setUsers={setUsers}
              courses={courses}
              loading={loading}
              onNotify={notify}
            />
          }
        />
        <Route
          path="courses"
          element={
            <CourseManagement
              courses={courses}
              setCourses={setCourses}
              sessions={sessions}
              loading={loading}
              onNotify={notify}
            />
          }
        />
        <Route
          path="sessions"
          element={
            <SessionsManagement
              sessions={sessions}
              setSessions={setSessions}
              courses={courses}
              records={records}
              loading={loading}
              onNotify={notify}
            />
          }
        />
        <Route
          path="attendance"
          element={
            <AttendanceManagement
              records={records}
              setRecords={setRecords}
              sessions={sessions}
              courses={courses}
              loading={loading}
              onNotify={notify}
            />
          }
        />
        <Route
          path="reviews"
          element={
            <ReviewsManagement
              reviews={reviews}
              setReviews={setReviews}
              courses={courses}
              loading={loading}
              onNotify={notify}
            />
          }
        />
        <Route
          path="profile"
          element={<AdminProfile onNotify={notify} onProfileUpdated={handleProfileUpdated} />}
        />
        <Route
          path="security"
          element={<AdminSecurity onNotify={notify} />}
        />
        <Route path="*" element={<Navigate to="" replace />} />
      </Routes>

      <ConfirmationModal
        open={showLogoutConfirm}
        title="Sign Out"
        description="Are you sure you want to sign out?"
        confirmLabel="Sign Out"
        cancelLabel="Cancel"
        variant="logout"
        onConfirm={() => {
          setShowLogoutConfirm(false);
          executeLogout();
        }}
        onCancel={() => setShowLogoutConfirm(false)}
      />
    </AdminLayout>
  );
}
