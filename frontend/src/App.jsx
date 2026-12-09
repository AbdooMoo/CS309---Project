import React, { useEffect, useState } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation, Link } from 'react-router-dom';
import LandingPage from './landingpage';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import ResetPassword from './pages/auth/ResetPassword';
import Profile from './pages/profile/Profile';
import InstructorDashboard from './pages/dashboards/instructor/InstructorDashboard';
import AdminDashboard from './pages/admin/AdminDashboard';
import { useAuth, getHomePathForRole } from './context/AuthContext';
import { useCart, normalizeCartCode } from './context/CartContext';
import { useFavorites } from './context/FavoritesContext';
import { coursesApi, sessionsApi, attendanceApi, usersApi } from './services/api';
import { ArrowLeft, ArrowRight, BookOpen, LogOut } from 'lucide-react';
import SignOutConfirmModal from './components/SignOutConfirmModal';
import './App.css';

const destinations = {
  '/reports-builder': {
    title: 'Combined attendance report',
    description: 'Your selected courses are ready to be combined into an attendance report.',
    icon: BookOpen,
  },
};

function ProtectedRoute({ allowedRoles, children }) {
  const { user, authLoading } = useAuth();
  const location = useLocation();

  if (authLoading) {
    return (
      <main className="destination-page">
        <div className="destination-card">
          <span className="destination-kicker">UNITRACK</span>
          <p>Verifying session...</p>
        </div>
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (
    user.role === 'instructor' &&
    (user.approvalStatus === 'Pending' || user.approvalStatus === 'Rejected')
  ) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  return children;
}

const FALLBACK_REPORT_COURSES = [
  { code: 'CS301', name: 'Web Basics', sessionsCount: 24, rate: '94%' },
  { code: 'CS305', name: 'Database Systems', sessionsCount: 21, rate: '89%' },
  { code: 'CS307', name: 'Data Structures', sessionsCount: 18, rate: '91%' },
  { code: 'CS309', name: 'Web Development', sessionsCount: 18, rate: '90%' },
];

function DestinationPage({ onLogout }) {
  const location = useLocation();
  const { user } = useAuth();
  const cart = useCart();
  const favorites = useFavorites();
  const isStudent = user?.role === 'student';
  const activeCodes = isStudent ? favorites.favoriteCodes : cart.cartCodes;
  const isSelectedCourse = isStudent ? favorites.isFavorite : cart.isInCart;
  const toggleSelectedCourse = isStudent ? favorites.toggleFavoriteCourse : cart.toggleCartCourse;
  const clearSelectedCourses = isStudent ? favorites.clearFavorites : cart.clearCart;
  const busyCode = isStudent ? favorites.favoriteBusyCode : cart.cartBusyCode;
  const listLabel = isStudent ? 'favorite courses' : 'report cart';
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [allCourses, setAllCourses] = useState(FALLBACK_REPORT_COURSES);
  const destination = destinations[location.pathname];

  useEffect(() => {
    if (!destination) return;
    Promise.all([
      coursesApi.getAll().catch(() => []),
      sessionsApi.getAll().catch(() => []),
      attendanceApi.getAll().catch(() => []),
      usersApi.getAll().catch(() => []),
    ]).then(([dbCourses, dbSessions, dbRecords, dbUsers]) => {
      const sessionsArr = Array.isArray(dbSessions) ? dbSessions : [];
      const recordsArr = Array.isArray(dbRecords) ? dbRecords : [];
      const studentCount = Array.isArray(dbUsers)
        ? dbUsers.filter((u) => u.role === 'student').length
        : 0;
      if (Array.isArray(dbCourses) && dbCourses.length > 0) {
        setAllCourses(
          dbCourses.map((c) => {
            const normCode = normalizeCartCode(c.code);
            const cSessions = sessionsArr.filter((s) => normalizeCartCode(s.courseCode) === normCode);
            const cRecords = recordsArr.filter(
              (r) =>
                normalizeCartCode(r.courseCode) === normCode &&
                (r.status === 'Present' || r.status === 'Late')
            );
            const denom = cSessions.length * Math.max(1, studentCount);
            const pct = cSessions.length > 0 && studentCount > 0
              ? Math.min(100, Math.round((cRecords.length / denom) * 100))
              : 0;
            return {
              code: normCode,
              name: c.name,
              department: c.department || '',
              sessionsCount: cSessions.length,
              rate: `${pct}%`,
            };
          })
        );
      }
    });
  }, [destination]);

  if (!destination) return <NotFoundPage onLogout={onLogout} />;
  const Icon = destination.icon;

  const toggleReportCourse = (course) => {
    toggleSelectedCourse(course);
  };

  const selectedRows = allCourses.filter((c) => isSelectedCourse(c.code));
  const extraCartRows = activeCodes
    .filter((code) => !allCourses.some((c) => normalizeCartCode(c.code) === code))
    .map((code) => ({ code, name: code, sessionsCount: 0, rate: '0%' }));
  const combinedSelectedRows = [...selectedRows, ...extraCartRows];

  return (
    <main className="destination-page">
      <div className="destination-card destination-card-wide">
        <Link className="destination-brand" to="/">
          UniTrack <span>FACULTY OF SCIENCE</span>
        </Link>
        <div className="destination-icon">
          <Icon size={28} />
        </div>
        <span className="destination-kicker">SMART ATTENDANCE &amp; DIGITAL ID</span>
        <h1>{destination.title}</h1>
        <p>{destination.description}</p>
        {location.pathname === '/reports-builder' && (
          <div className="report-cart-summary">
            <div className="destination-selection">
              {combinedSelectedRows.length
                ? `${combinedSelectedRows.length} course${combinedSelectedRows.length === 1 ? '' : 's'} in your ${listLabel} (saved to database).`
                : `Select one or more courses below to save to your ${listLabel}.`}
            </div>
            <div className="report-cart-pills">
              {allCourses.map((c) => {
                const active = isSelectedCourse(c.code);
                const isBusy = busyCode === normalizeCartCode(c.code);
                return (
                  <button
                    key={c.code}
                    type="button"
                    className={`report-pill-btn${active ? ' active' : ''}`}
                    disabled={isBusy}
                    onClick={() => toggleReportCourse(c)}
                  >
                    {active ? '✓ ' : '+ '}
                    {c.code} · {c.name}
                  </button>
                );
              })}
            </div>
            {combinedSelectedRows.length > 0 && (
              <div className="report-cart-table-wrap">
                <table className="report-cart-table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Course</th>
                      <th>Sessions</th>
                      <th>Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {combinedSelectedRows.map((c) => (
                      <tr key={c.code}>
                        <td><strong>{c.code}</strong></td>
                        <td>{c.name}</td>
                        <td>{c.sessionsCount}</td>
                        <td>{c.rate}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', marginTop: '0.75rem' }}>
                  <button
                    type="button"
                    className="report-print-btn"
                    onClick={() => window.print()}
                  >
                    Print / Save Combined Report
                  </button>
                  <button
                    type="button"
                    className="report-pill-btn"
                    disabled={busyCode === 'ALL'}
                    onClick={clearSelectedCourses}
                  >
                    {isStudent ? 'Clear Favorites' : 'Clear Cart'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
        <Link className="destination-link" to="/">
          <ArrowLeft size={16} /> Back to UniTrack home
        </Link>
        <Link className="destination-login" to={user ? getHomePathForRole(user.role) : '/login'}>
          {user ? 'Go to portal' : 'Sign in'} <ArrowRight size={15} />
        </Link>
        {user && (
          <button
            type="button"
            className="destination-link"
            style={{ background: 'transparent', border: 0, cursor: 'pointer', marginLeft: '16px' }}
            onClick={() => setShowLogoutConfirm(true)}
          >
            <LogOut size={15} /> Sign Out
          </button>
        )}
      </div>
      <SignOutConfirmModal
        open={showLogoutConfirm}
        onCancel={() => setShowLogoutConfirm(false)}
        onConfirm={() => {
          setShowLogoutConfirm(false);
          onLogout?.();
        }}
      />
    </main>
  );
}

function NotFoundPage({ onLogout }) {
  const { user } = useAuth();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  return (
    <main className="destination-page">
      <div className="destination-card">
        <span className="destination-kicker">UNITRACK</span>
        <h1>We can’t find that page.</h1>
        <p>Head back to the home page to find the right portal.</p>
        <Link className="destination-link" to="/">
          <ArrowLeft size={16} /> Back to UniTrack home
        </Link>
        {user && (
          <button
            type="button"
            className="destination-link"
            style={{ background: 'transparent', border: 0, cursor: 'pointer', marginLeft: '16px' }}
            onClick={() => setShowLogoutConfirm(true)}
          >
            <LogOut size={15} /> Sign Out
          </button>
        )}
      </div>
      <SignOutConfirmModal
        open={showLogoutConfirm}
        onCancel={() => setShowLogoutConfirm(false)}
        onConfirm={() => {
          setShowLogoutConfirm(false);
          onLogout?.();
        }}
      />
    </main>
  );
}

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, login, logout } = useAuth();

  const handleLoginSuccess = (authenticatedUser) => {
    login(authenticatedUser);
    const fromLocation = location.state?.from;
    if (fromLocation && fromLocation.pathname) {
      navigate(`${fromLocation.pathname}${fromLocation.search || ''}`, { replace: true });
      return;
    }
    navigate(getHomePathForRole(authenticatedUser?.role));
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="app-root">
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/home" element={<LandingPage />} />
        <Route
          path="/login"
          element={
            user ? (
              <Navigate to={getHomePathForRole(user.role)} replace />
            ) : (
              <Login
                onLoginSuccess={handleLoginSuccess}
                onNavigateToRegister={() => navigate('/register')}
              />
            )
          }
        />
        <Route
          path="/register"
          element={
            user ? (
              <Navigate to={getHomePathForRole(user.role)} replace />
            ) : (
              <Register
                onNavigateToLogin={() => navigate('/login')}
                onRegisterVerified={handleLoginSuccess}
              />
            )
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute allowedRoles={['student']}>
              <Profile onNavigateHome={() => navigate('/')} onLogout={handleLogout} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student"
          element={
            <ProtectedRoute allowedRoles={['student']}>
              <Profile onNavigateHome={() => navigate('/')} onLogout={handleLogout} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student-profile"
          element={
            <ProtectedRoute allowedRoles={['student']}>
              <Profile onNavigateHome={() => navigate('/')} onLogout={handleLogout} />
            </ProtectedRoute>
          }
        />
        <Route path="/student-profile.html" element={<Navigate to="/student-profile" replace />} />
        <Route path="/student-profile-concept.html" element={<Navigate to="/student-profile" replace />} />
        <Route
          path="/student-dashboard"
          element={
            <ProtectedRoute allowedRoles={['student']}>
              <Profile onNavigateHome={() => navigate('/')} onLogout={handleLogout} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/instructor/*"
          element={
            <ProtectedRoute allowedRoles={['instructor']}>
              <InstructorDashboard onLogout={handleLogout} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/instructor-dashboard/*"
          element={
            <ProtectedRoute allowedRoles={['instructor']}>
              <InstructorDashboard onLogout={handleLogout} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/*"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminDashboard onLogout={handleLogout} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin-profile/*"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminDashboard onLogout={handleLogout} defaultSection="profile" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin-dashboard/*"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminDashboard onLogout={handleLogout} />
            </ProtectedRoute>
          }
        />
        <Route path="/reset-password" element={<ResetPassword />} />
        {Object.keys(destinations).map((path) => (
          <Route key={path} path={path} element={<DestinationPage onLogout={handleLogout} />} />
        ))}
        <Route path="*" element={<NotFoundPage onLogout={handleLogout} />} />
      </Routes>
    </div>
  );
}
