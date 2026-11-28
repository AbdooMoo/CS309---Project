import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { coursesApi } from '../../services/api';
import './Profile.css';

const COURSES_DATA = [
  {
    code: 'CS309',
    name: 'Web Development',
    instructor: 'Dr. Ahmed Farouk',
    attendance: 50,
    totalLectures: 10,
    attended: 5,
    credits: '3 Cr',
    statusNote: 'Warning: Needs 3 consecutive check-ins',
    isSafe: false
  },
  {
    code: 'CS301',
    name: 'Data Structures',
    instructor: 'Dr. Mona Hassan',
    attendance: 80,
    totalLectures: 15,
    attended: 12,
    credits: '4 Cr',
    statusNote: 'Safe: 1 allowed absence remaining',
    isSafe: true
  },
  {
    code: 'CS305',
    name: 'Database Systems',
    instructor: 'Dr. Khaled Ibrahim',
    attendance: 70,
    totalLectures: 10,
    attended: 7,
    credits: '3 Cr',
    statusNote: 'Warning: Borderline 75% limit',
    isSafe: false
  },
  {
    code: 'CS310',
    name: 'Operating Systems',
    instructor: 'Dr. Sara Mostafa',
    attendance: 90,
    totalLectures: 20,
    attended: 18,
    credits: '4 Cr',
    statusNote: 'Excellent: Full exam qualification',
    isSafe: true
  }
];

const ATTENDANCE_HISTORY = [
  { course: 'CS309 – Web Development', date: '22 Nov 2026', session: 'Session 10', status: 'Present' },
  { course: 'CS301 – Data Structures', date: '21 Nov 2026', session: 'Session 15', status: 'Present' },
  { course: 'CS305 – Database Systems', date: '21 Nov 2026', session: 'Session 10', status: 'Absent' },
  { course: 'CS310 – Operating Systems', date: '20 Nov 2026', session: 'Session 20', status: 'Present' },
  { course: 'CS309 – Web Development', date: '19 Nov 2026', session: 'Session 9', status: 'Absent' },
  { course: 'CS301 – Data Structures', date: '18 Nov 2026', session: 'Session 14', status: 'Present' },
  { course: 'CS305 – Database Systems', date: '17 Nov 2026', session: 'Session 9', status: 'Present' },
  { course: 'CS310 – Operating Systems', date: '16 Nov 2026', session: 'Session 19', status: 'Present' },
];

const NOTIFICATIONS_DATA = [
  { type: 'session', title: 'New Attendance Session Available', body: 'CS309 Web Development – Session 11 is now open.', time: '5 min ago', read: false },
  { type: 'success', title: 'Attendance Successfully Recorded', body: 'Your attendance for CS301 Data Structures Session 15 has been confirmed.', time: '2 hours ago', read: false },
  { type: 'course', title: 'New Course Material Added', body: 'Dr. Khaled uploaded new slides for CS305 Database Systems.', time: '1 day ago', read: true },
  { type: 'warning', title: 'Session Closed', body: 'CS310 Operating Systems – Session 19 attendance window has closed.', time: '2 days ago', read: true },
  { type: 'info', title: 'Exam Schedule Released', body: 'Final exam schedule for Semester 2 (2025/2026) is now available.', time: '3 days ago', read: true },
];

const REVIEWS_DATA = [
  { course: 'CS309 – Web Development', session: 'Session 9', rating: 4, comment: 'Great session, the QR check-in worked perfectly.', date: '19 Nov 2026', author: 'Student #20210145' },
  { course: 'CS301 – Data Structures', session: 'Session 14', rating: 5, comment: 'Very smooth attendance process, no delays.', date: '18 Nov 2026', author: 'Student #20210289' },
  { course: 'CS305 – Database Systems', session: 'Session 8', rating: 3, comment: 'QR scan took longer than usual, but worked eventually.', date: '14 Nov 2026', author: 'Student #20210412' },
];

const NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'digital-id', label: 'My Digital ID' },
  { key: 'courses', label: 'My Courses' },
  { key: 'attendance', label: 'Attendance' },
  { key: 'scan-qr', label: 'Scan QR Code' },
  { key: 'notifications', label: 'Notifications' },
  { key: 'reviews', label: 'Reviews' },
  { key: 'cart', label: 'My Cart' },
  { key: 'my-profile', label: 'My Profile' },
  { key: 'settings', label: 'Settings' },
];

export default function Profile({ onNavigateHome, onLogout }) {
  const { user, logout } = useAuth();
  const [activeView, setActiveView] = useState('dashboard');
  const [photoPreview, setPhotoPreview] = useState(user?.profilePicture || null);
  const [coursesList, setCoursesList] = useState(COURSES_DATA);
  const [liveCheckedIn, setLiveCheckedIn] = useState(false);
  const [scanStatus, setScanStatus] = useState('idle');
  const [filterCourse, setFilterCourse] = useState('all');
  const [cartCourses, setCartCourses] = useState([]);
  const [userRating, setUserRating] = useState(0);
  const [userComment, setUserComment] = useState('');
  const [reviews, setReviews] = useState(REVIEWS_DATA);
  const [notifications, setNotifications] = useState(NOTIFICATIONS_DATA);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [settingsForm, setSettingsForm] = useState({ emailNotif: true, sessionAlerts: true, darkMode: false, language: 'English' });

  useEffect(() => {
    let active = true;
    coursesApi
      .getAll()
      .then((data) => {
        if (active && Array.isArray(data) && data.length > 0) {
          setCoursesList(
            data.map((c, idx) => {
              const fb = COURSES_DATA[idx % COURSES_DATA.length];
              const total = c.sessionsCount || fb.totalLectures || 12;
              const attended = Math.max(1, Math.round(total * 0.85));
              const attendance = Math.round((attended / total) * 100);
              return {
                code: c.code || fb.code,
                name: c.name || fb.name,
                instructor: fb.instructor,
                attendance,
                totalLectures: total,
                attended,
                credits: fb.credits || '3 Cr',
                statusNote: attendance >= 75 ? 'Safe: Good standing' : 'Warning: Below 75% threshold',
                isSafe: attendance >= 75
              };
            })
          );
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const handlePhotoChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (evt) => setPhotoPreview(evt.target.result);
      reader.readAsDataURL(file);
    }
  };

  const handleScanQR = () => {
    setScanStatus('scanning');
    setTimeout(() => {
      setScanStatus(liveCheckedIn ? 'already' : 'success');
      if (!liveCheckedIn) setLiveCheckedIn(true);
    }, 2000);
  };

  const toggleCart = (code) => {
    setCartCourses((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const submitReview = () => {
    if (!userRating || !userComment.trim()) return;
    setReviews((prev) => [
      {
        course: 'CS309 – Web Development',
        session: 'Session 10',
        rating: userRating,
        comment: userComment,
        date: 'Today',
        author: `Student #${user?.universityId || '20210145'}`
      },
      ...prev
    ]);
    setUserRating(0);
    setUserComment('');
  };

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const unreadCount = notifications.filter((n) => !n.read).length;
  const studentName = user?.fullName || 'Sarah Ahmed';
  const studentId = user?.universityId || '20210145';
  const department = user?.department || 'Computer Science';
  const academicLevel = user?.academicYear || '3rd Academic Level';
  const totalAttended = coursesList.reduce((s, c) => s + c.attended, 0);
  const totalLectures = coursesList.reduce((s, c) => s + c.totalLectures, 0);
  const totalAbsent = totalLectures - totalAttended;
  const overallRate = totalLectures > 0 ? Math.round((totalAttended / totalLectures) * 100) : 0;

  const filteredHistory = filterCourse === 'all'
    ? ATTENDANCE_HISTORY
    : ATTENDANCE_HISTORY.filter((r) => r.course.includes(filterCourse));

  const cartItems = coursesList.filter((c) => cartCourses.includes(c.code));

  return (
    <div className={`sd-root${sidebarCollapsed ? ' sd-sidebar-collapsed' : ''}`}>
      <aside className="sd-sidebar">
        <div className="sd-sidebar-brand">
          <div className="sd-brand-logo">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2L2 7l10 5 10-5-10-5z" />
              <path d="M2 17l10 5 10-5" />
              <path d="M2 12l10 5 10-5" />
            </svg>
          </div>
          {!sidebarCollapsed && (
            <div className="sd-brand-text">
              <span className="sd-brand-name">UniTrack</span>
              <span className="sd-brand-sub">Student Portal</span>
            </div>
          )}
          <button
            type="button"
            className="sd-collapse-btn"
            onClick={() => setSidebarCollapsed((v) => !v)}
            title={sidebarCollapsed ? 'Expand' : 'Collapse'}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              {sidebarCollapsed
                ? <path d="M9 18l6-6-6-6" />
                : <path d="M15 18l-6-6 6-6" />}
            </svg>
          </button>
        </div>

        <nav className="sd-nav">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`sd-nav-item${activeView === item.key ? ' active' : ''}`}
              onClick={() => setActiveView(item.key)}
              title={sidebarCollapsed ? item.label : ''}
            >
              <span className="sd-nav-dot"></span>
              {!sidebarCollapsed && <span className="sd-nav-label">{item.label}</span>}
              {item.key === 'notifications' && unreadCount > 0 && !sidebarCollapsed && (
                <span className="sd-nav-badge">{unreadCount}</span>
              )}
              {item.key === 'cart' && cartCourses.length > 0 && !sidebarCollapsed && (
                <span className="sd-nav-badge sd-nav-badge-gold">{cartCourses.length}</span>
              )}
            </button>
          ))}
        </nav>

        <button
          type="button"
          className="sd-logout-btn"
          onClick={() => { if (onLogout) onLogout(); else if (logout) logout(); }}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
          {!sidebarCollapsed && <span>Logout</span>}
        </button>
      </aside>

      <div className="sd-main-area">
        <header className="sd-topbar">
          <div className="sd-topbar-left">
            <span className="sd-topbar-section">
              {NAV_ITEMS.find((n) => n.key === activeView)?.label || 'Dashboard'}
            </span>
            <span className="sd-topbar-breadcrumb">Faculty of Science &bull; Cairo University &bull; Semester 2 (2025/2026)</span>
          </div>
          <div className="sd-topbar-right">
            <div className="sd-term-pill">
              <span className="sd-pulse"></span>
              <span>Live Sessions Active</span>
            </div>
            <button
              type="button"
              className="sd-home-btn"
              onClick={() => { if (onNavigateHome) onNavigateHome(); }}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
              <span>Home</span>
            </button>
          </div>
        </header>

        <main className="sd-content">

          {activeView === 'dashboard' && (
            <div className="sd-view">
              <div className="sd-welcome-banner">
                <div className="sd-welcome-left">
                  <h1 className="sd-welcome-title">Welcome back, {studentName.split(' ')[0]}</h1>
                  <p className="sd-welcome-sub">Student ID: {studentId} &bull; {department} &bull; {academicLevel}</p>
                </div>
                <div className="sd-welcome-right">
                  <span className="sd-semester-badge">Semester 2 &bull; 2025/2026</span>
                </div>
              </div>

              <div className="sd-stats-grid">
                <div className="sd-stat-card">
                  <div className="sd-stat-icon sd-stat-icon-wine">
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                    </svg>
                  </div>
                  <div className="sd-stat-info">
                    <span className="sd-stat-label">Enrolled Courses</span>
                    <span className="sd-stat-value">{coursesList.length}</span>
                  </div>
                </div>

                <div className="sd-stat-card">
                  <div className="sd-stat-icon sd-stat-icon-gold">
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                    </svg>
                  </div>
                  <div className="sd-stat-info">
                    <span className="sd-stat-label">Attendance Rate</span>
                    <span className="sd-stat-value">{overallRate}%</span>
                  </div>
                </div>

                <div className="sd-stat-card">
                  <div className="sd-stat-icon sd-stat-icon-green">
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </div>
                  <div className="sd-stat-info">
                    <span className="sd-stat-label">Attended Sessions</span>
                    <span className="sd-stat-value">{totalAttended}</span>
                  </div>
                </div>

                <div className="sd-stat-card">
                  <div className="sd-stat-icon sd-stat-icon-red">
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </div>
                  <div className="sd-stat-info">
                    <span className="sd-stat-label">Absent Sessions</span>
                    <span className="sd-stat-value">{totalAbsent}</span>
                  </div>
                </div>
              </div>

              <div className="sd-dashboard-grid">
                <div className="sd-dash-block">
                  <div className="sd-block-header">
                    <h2 className="sd-block-title">Recent Attendance Activity</h2>
                    <button type="button" className="sd-block-link" onClick={() => setActiveView('attendance')}>View All</button>
                  </div>
                  <div className="sd-recent-list">
                    {ATTENDANCE_HISTORY.slice(0, 5).map((item, i) => (
                      <div key={i} className="sd-recent-row">
                        <div className="sd-recent-left">
                          <span className={`sd-status-dot ${item.status === 'Present' ? 'dot-present' : 'dot-absent'}`}></span>
                          <div className="sd-recent-info">
                            <span className="sd-recent-course">{item.course}</span>
                            <span className="sd-recent-meta">{item.date} &bull; {item.session}</span>
                          </div>
                        </div>
                        <span className={`sd-recent-pill ${item.status === 'Present' ? 'pill-present' : 'pill-absent'}`}>{item.status}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="sd-dash-block">
                  <div className="sd-block-header">
                    <h2 className="sd-block-title">My Courses Overview</h2>
                    <button type="button" className="sd-block-link" onClick={() => setActiveView('courses')}>View All</button>
                  </div>
                  <div className="sd-mini-courses">
                    {coursesList.map((c) => (
                      <div key={c.code} className="sd-mini-course-row">
                        <div className="sd-mini-course-info">
                          <span className="sd-mini-code">{c.code}</span>
                          <span className="sd-mini-name">{c.name}</span>
                        </div>
                        <div className="sd-mini-bar-wrap">
                          <div className="sd-mini-bar">
                            <div className="sd-mini-fill" style={{ width: `${c.attendance}%` }}></div>
                          </div>
                          <span className="sd-mini-pct">{c.attendance}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="sd-live-alert">
                <div className="sd-live-left">
                  <div className="sd-live-radar">
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" />
                    </svg>
                  </div>
                  <div className="sd-live-text">
                    <span className="sd-live-course">CS309 &bull; Web Development</span>
                    <span className="sd-live-status">{liveCheckedIn ? 'Attendance Confirmed' : 'Session Now Open'}</span>
                    <span className="sd-live-sub">
                      {liveCheckedIn ? 'Your attendance has been recorded at Hall 4.' : 'Lecture Hall 4 &bull; Closes in 18 minutes'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  className="sd-checkin-btn"
                  onClick={() => { setLiveCheckedIn(true); setActiveView('scan-qr'); setScanStatus('success'); }}
                  disabled={liveCheckedIn}
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>{liveCheckedIn ? 'Checked In' : 'Record Attendance'}</span>
                </button>
              </div>
            </div>
          )}

          {activeView === 'digital-id' && (
            <div className="sd-view">
              <div className="sd-id-wrapper">
                <div className="sd-id-card">
                  <svg className="sd-id-watermark" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="1.2">
                    <path d="M12 2L2 7l10 5 10-5-10-5z" /><path d="M2 17l10 5 10-5" /><path d="M2 12l10 5 10-5" />
                  </svg>

                  <div className="sd-id-top-strip">
                    <span className="sd-id-uni">Faculty of Science &bull; Cairo University</span>
                    <span className="sd-id-system">UniTrack Digital ID</span>
                  </div>

                  <div className="sd-id-body">
                    <label className="sd-id-photo-label" htmlFor="idPhotoUpload">
                      <input type="file" id="idPhotoUpload" accept="image/*" onChange={handlePhotoChange} />
                      {photoPreview
                        ? <img src={photoPreview} alt="Profile" className="sd-id-photo-img" />
                        : (
                          <div className="sd-id-photo-placeholder">
                            <svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
                            </svg>
                            <span>Add Photo</span>
                          </div>
                        )}
                    </label>

                    <div className="sd-id-details">
                      <h2 className="sd-id-name">{studentName}</h2>
                      <div className="sd-id-fields">
                        <div className="sd-id-field"><span className="sd-id-field-label">Student ID</span><span className="sd-id-field-val">{studentId}</span></div>
                        <div className="sd-id-field"><span className="sd-id-field-label">University Email</span><span className="sd-id-field-val">{user?.email || `${studentName.toLowerCase().replace(' ', '.')}@science.cu.edu.eg`}</span></div>
                        <div className="sd-id-field"><span className="sd-id-field-label">Faculty</span><span className="sd-id-field-val">Faculty of Science</span></div>
                        <div className="sd-id-field"><span className="sd-id-field-label">Department</span><span className="sd-id-field-val">{department}</span></div>
                        <div className="sd-id-field"><span className="sd-id-field-label">Academic Year</span><span className="sd-id-field-val">{academicLevel}</span></div>
                      </div>
                    </div>

                    <div className="sd-id-qr-wrap">
                      <svg viewBox="0 0 25 25" shapeRendering="crispEdges" className="sd-id-qr-svg">
                        <rect x="0" y="0" width="7" height="7" fill="#200a0e" />
                        <rect x="1" y="1" width="5" height="5" fill="#FFFFFF" />
                        <rect x="2" y="2" width="3" height="3" fill="#200a0e" />
                        <rect x="18" y="0" width="7" height="7" fill="#200a0e" />
                        <rect x="19" y="1" width="5" height="5" fill="#FFFFFF" />
                        <rect x="20" y="2" width="3" height="3" fill="#200a0e" />
                        <rect x="0" y="18" width="7" height="7" fill="#200a0e" />
                        <rect x="1" y="19" width="5" height="5" fill="#FFFFFF" />
                        <rect x="2" y="20" width="3" height="3" fill="#200a0e" />
                        <rect x="8" y="6" width="1" height="1" fill="#200a0e" />
                        <rect x="10" y="6" width="1" height="1" fill="#200a0e" />
                        <rect x="12" y="6" width="1" height="1" fill="#200a0e" />
                        <rect x="14" y="6" width="1" height="1" fill="#200a0e" />
                        <rect x="16" y="6" width="1" height="1" fill="#200a0e" />
                        <rect x="6" y="8" width="1" height="1" fill="#200a0e" />
                        <rect x="6" y="10" width="1" height="1" fill="#200a0e" />
                        <rect x="6" y="12" width="1" height="1" fill="#200a0e" />
                        <rect x="6" y="14" width="1" height="1" fill="#200a0e" />
                        <rect x="6" y="16" width="1" height="1" fill="#200a0e" />
                        <path fill="#200a0e" d="M8,1h1v1h-1z M10,1h2v1h-2z M13,1h1v1h-1z M15,1h2v1h-2z M8,3h2v1h-2z M12,3h1v1h-1z M14,3h2v1h-2z M9,4h3v1h-3z M13,4h1v1h-1z M15,4h1v1h-1z M8,8h2v2h-2z M11,8h1v1h-1z M13,8h2v1h-2z M16,8h1v2h-1z M19,8h2v1h-2z M22,8h2v1h-2z M8,10h1v1h-1z M10,10h2v1h-2z M13,10h1v2h-1z M17,10h2v1h-2z M21,10h1v1h-1z M23,10h1v1h-1z M9,12h2v1h-2z M12,12h2v1h-2z M16,12h1v1h-1z M18,12h2v2h-2z M21,12h3v1h-3z M8,14h1v2h-1z M10,14h2v1h-2z M13,14h1v1h-1z M15,14h2v1h-2z M22,14h2v1h-2z M9,16h3v1h-3z M14,16h2v1h-2z M18,16h1v1h-1z M20,16h2v2h-2z M23,16h1v1h-1z M8,18h2v1h-2z M11,18h1v2h-1z M14,18h1v1h-1z M17,18h2v1h-2z M21,18h1v1h-1z M8,20h1v1h-1z M10,20h2v1h-2z M13,20h2v1h-2z M17,20h1v2h-1z M19,20h2v1h-2z M23,20h1v2h-1z M9,22h1v2h-1z M11,22h3v1h-3z M15,22h1v1h-1z M18,22h2v1h-2z M21,22h2v1h-2z M10,24h2v1h-2z M13,24h1v1h-1z M16,24h3v1h-3z M20,24h1v1h-1z M23,24h1v1h-1z" />
                      </svg>
                      <span className="sd-id-qr-note">Digital ID Code</span>
                    </div>
                  </div>

                  <div className="sd-id-footer">
                    <span>Active &bull; Encrypted &bull; Academic Year 2025/2026</span>
                    <span>Valid for Campus Gates &amp; Exam Halls</span>
                  </div>
                </div>

                <div className="sd-id-note-box">
                  <p className="sd-id-note-title">About Your Digital ID</p>
                  <p className="sd-id-note-body">This QR code is your <strong>Personal University Digital ID</strong>. It identifies you at campus gates, library, and exam halls. It is different from the <strong>Attendance QR</strong> used to record session presence.</p>
                  <button type="button" className="sd-id-scan-btn" onClick={() => setActiveView('scan-qr')}>
                    Go to Scan QR for Attendance
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeView === 'courses' && (
            <div className="sd-view">
              <div className="sd-view-header">
                <h2 className="sd-view-title">My Courses</h2>
                <span className="sd-view-count">{coursesList.length} Registered Subjects</span>
              </div>
              <div className="sd-courses-grid">
                {coursesList.map((course) => (
                  <article key={course.code} className="sd-course-card">
                    <div className="sd-course-top">
                      <div className="sd-course-identity">
                        <span className="sd-course-code">{course.code}</span>
                        <span className={`sd-course-pill ${course.isSafe ? 'pill-safe' : 'pill-warn'}`}>
                          {course.attendance}%
                        </span>
                      </div>
                      <h3 className="sd-course-name">{course.name}</h3>
                      <p className="sd-course-instructor">{course.instructor}</p>
                    </div>
                    <div className="sd-course-body">
                      <div className="sd-progress-row">
                        <span className="sd-progress-label">Attendance</span>
                        <span className="sd-progress-fraction">{course.attended} / {course.totalLectures} Lectures</span>
                      </div>
                      <div className="sd-progress-track">
                        <div className="sd-progress-fill" style={{ width: `${course.attendance}%` }}></div>
                      </div>
                      <div className="sd-course-stats">
                        <div className="sd-course-stat">
                          <span className="sd-course-stat-label">Total Lectures</span>
                          <span className="sd-course-stat-val">{course.totalLectures}</span>
                        </div>
                        <div className="sd-course-stat">
                          <span className="sd-course-stat-label">Attended</span>
                          <span className="sd-course-stat-val">{course.attended}</span>
                        </div>
                        <div className="sd-course-stat">
                          <span className="sd-course-stat-label">Credits</span>
                          <span className="sd-course-stat-val">{course.credits}</span>
                        </div>
                      </div>
                      <p className={`sd-course-note ${course.isSafe ? 'note-safe' : 'note-warn'}`}>{course.statusNote}</p>
                    </div>
                    <div className="sd-course-actions">
                      <button type="button" className="sd-course-detail-btn" onClick={() => setActiveView('attendance')}>
                        View Details
                      </button>
                      <button
                        type="button"
                        className={`sd-cart-toggle-btn ${cartCourses.includes(course.code) ? 'in-cart' : ''}`}
                        onClick={() => toggleCart(course.code)}
                      >
                        {cartCourses.includes(course.code) ? 'Remove from Cart' : 'Add to Cart'}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {activeView === 'attendance' && (
            <div className="sd-view">
              <div className="sd-view-header">
                <h2 className="sd-view-title">Attendance History</h2>
                <span className="sd-view-count">{totalLectures} Total Sessions</span>
              </div>

              <div className="sd-att-kpi-row">
                <div className="sd-att-kpi">
                  <span className="sd-att-kpi-label">Total Sessions</span>
                  <span className="sd-att-kpi-val">{totalLectures}</span>
                </div>
                <div className="sd-att-kpi">
                  <span className="sd-att-kpi-label">Attended</span>
                  <span className="sd-att-kpi-val sd-kpi-green">{totalAttended}</span>
                </div>
                <div className="sd-att-kpi">
                  <span className="sd-att-kpi-label">Absent</span>
                  <span className="sd-att-kpi-val sd-kpi-red">{totalAbsent}</span>
                </div>
                <div className="sd-att-kpi">
                  <span className="sd-att-kpi-label">Attendance Rate</span>
                  <span className="sd-att-kpi-val sd-kpi-gold">{overallRate}%</span>
                </div>
              </div>

              <div className="sd-filter-bar">
                <label className="sd-filter-label">Filter by Course:</label>
                <select
                  className="sd-filter-select"
                  value={filterCourse}
                  onChange={(e) => setFilterCourse(e.target.value)}
                >
                  <option value="all">All Courses</option>
                  {coursesList.map((c) => (
                    <option key={c.code} value={c.code}>{c.code} – {c.name}</option>
                  ))}
                </select>
              </div>

              <div className="sd-att-table-wrap">
                <table className="sd-att-table">
                  <thead>
                    <tr>
                      <th>Course</th>
                      <th>Date</th>
                      <th>Session</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredHistory.map((row, i) => (
                      <tr key={i}>
                        <td>{row.course}</td>
                        <td>{row.date}</td>
                        <td>{row.session}</td>
                        <td>
                          <span className={`sd-table-pill ${row.status === 'Present' ? 'pill-present' : 'pill-absent'}`}>
                            {row.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeView === 'scan-qr' && (
            <div className="sd-view">
              <div className="sd-view-header">
                <h2 className="sd-view-title">Scan QR Code</h2>
                <span className="sd-view-count">Record Your Attendance</span>
              </div>
              <div className="sd-scan-wrapper">
                <div className="sd-scan-card">
                  <div className="sd-scan-frame-wrap">
                    {scanStatus === 'idle' && (
                      <div className="sd-scan-frame">
                        <div className="sd-scan-corner sd-corner-tl"></div>
                        <div className="sd-scan-corner sd-corner-tr"></div>
                        <div className="sd-scan-corner sd-corner-bl"></div>
                        <div className="sd-scan-corner sd-corner-br"></div>
                        <div className="sd-scan-line"></div>
                        <span className="sd-scan-placeholder-text">Point camera at session QR code</span>
                      </div>
                    )}
                    {scanStatus === 'scanning' && (
                      <div className="sd-scan-frame sd-scanning-active">
                        <div className="sd-scan-corner sd-corner-tl"></div>
                        <div className="sd-scan-corner sd-corner-tr"></div>
                        <div className="sd-scan-corner sd-corner-bl"></div>
                        <div className="sd-scan-corner sd-corner-br"></div>
                        <div className="sd-scan-line sd-line-animated"></div>
                        <span className="sd-scan-placeholder-text">Scanning...</span>
                      </div>
                    )}
                    {scanStatus === 'success' && (
                      <div className="sd-scan-result sd-result-success">
                        <div className="sd-result-icon">
                          <svg viewBox="0 0 24 24" width="52" height="52" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="10" /><polyline points="20 6 9 17 4 12" />
                          </svg>
                        </div>
                        <h3 className="sd-result-title">Attendance Successful!</h3>
                        <p className="sd-result-body">Your attendance for <strong>CS309 Web Development</strong> – Session 10 has been recorded.</p>
                      </div>
                    )}
                    {scanStatus === 'already' && (
                      <div className="sd-scan-result sd-result-already">
                        <div className="sd-result-icon">
                          <svg viewBox="0 0 24 24" width="52" height="52" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                          </svg>
                        </div>
                        <h3 className="sd-result-title">Already Checked In</h3>
                        <p className="sd-result-body">You have already recorded attendance for this session.</p>
                      </div>
                    )}
                  </div>

                  <div className="sd-scan-info-row">
                    <div className="sd-scan-info-item">
                      <span className="sd-scan-info-label">Current Session</span>
                      <span className="sd-scan-info-val">CS309 – Web Development</span>
                    </div>
                    <div className="sd-scan-info-item">
                      <span className="sd-scan-info-label">Location</span>
                      <span className="sd-scan-info-val">Lecture Hall 4</span>
                    </div>
                    <div className="sd-scan-info-item">
                      <span className="sd-scan-info-label">Window Closes</span>
                      <span className="sd-scan-info-val">In 18 minutes</span>
                    </div>
                  </div>

                  <div className="sd-scan-actions">
                    {(scanStatus === 'idle' || scanStatus === 'scanning') && (
                      <button type="button" className="sd-scan-btn" onClick={handleScanQR} disabled={scanStatus === 'scanning'}>
                        {scanStatus === 'scanning' ? 'Scanning...' : 'Start QR Scan'}
                      </button>
                    )}
                    {(scanStatus === 'success' || scanStatus === 'already') && (
                      <button type="button" className="sd-scan-reset-btn" onClick={() => setScanStatus('idle')}>
                        Scan Another
                      </button>
                    )}
                  </div>
                </div>

                <div className="sd-scan-guide">
                  <h3 className="sd-guide-title">How to Check In</h3>
                  <div className="sd-guide-steps">
                    <div className="sd-guide-step">
                      <span className="sd-guide-num">1</span>
                      <span className="sd-guide-text">Wait for the instructor to open the attendance session</span>
                    </div>
                    <div className="sd-guide-step">
                      <span className="sd-guide-num">2</span>
                      <span className="sd-guide-text">Tap <strong>Start QR Scan</strong> to activate your camera</span>
                    </div>
                    <div className="sd-guide-step">
                      <span className="sd-guide-num">3</span>
                      <span className="sd-guide-text">Point your camera at the session QR on the projector</span>
                    </div>
                    <div className="sd-guide-step">
                      <span className="sd-guide-num">4</span>
                      <span className="sd-guide-text">Wait for the green confirmation screen</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeView === 'notifications' && (
            <div className="sd-view">
              <div className="sd-view-header">
                <h2 className="sd-view-title">Notifications</h2>
                <button type="button" className="sd-mark-read-btn" onClick={markAllRead}>Mark All as Read</button>
              </div>
              <div className="sd-notif-list">
                {notifications.map((n, i) => (
                  <div key={i} className={`sd-notif-item ${!n.read ? 'notif-unread' : ''}`}>
                    <div className={`sd-notif-dot notif-type-${n.type}`}></div>
                    <div className="sd-notif-body">
                      <span className="sd-notif-title">{n.title}</span>
                      <span className="sd-notif-text">{n.body}</span>
                      <span className="sd-notif-time">{n.time}</span>
                    </div>
                    {!n.read && <span className="sd-notif-unread-badge">New</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeView === 'reviews' && (
            <div className="sd-view">
              <div className="sd-view-header">
                <h2 className="sd-view-title">Reviews</h2>
                <span className="sd-view-count">{reviews.length} Reviews</span>
              </div>

              <div className="sd-review-form">
                <h3 className="sd-form-title">Rate Your Experience</h3>
                <div className="sd-rating-row">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      className={`sd-star-btn ${userRating >= star ? 'star-active' : ''}`}
                      onClick={() => setUserRating(star)}
                    >
                      &#9733;
                    </button>
                  ))}
                  <span className="sd-rating-label">{userRating > 0 ? `${userRating} / 5` : 'Select rating'}</span>
                </div>
                <div className="sd-form-row">
                  <select className="sd-form-select">
                    {coursesList.map((c) => (
                      <option key={c.code}>{c.code} – {c.name}</option>
                    ))}
                  </select>
                </div>
                <textarea
                  className="sd-review-textarea"
                  placeholder="Write your comment about the attendance experience..."
                  value={userComment}
                  onChange={(e) => setUserComment(e.target.value)}
                  rows={4}
                />
                <button type="button" className="sd-submit-review-btn" onClick={submitReview}>
                  Submit Review
                </button>
              </div>

              <div className="sd-reviews-list">
                {reviews.map((r, i) => (
                  <div key={i} className="sd-review-card">
                    <div className="sd-review-top">
                      <div className="sd-review-meta">
                        <span className="sd-review-course">{r.course}</span>
                        <span className="sd-review-session">{r.session} &bull; {r.date}</span>
                      </div>
                      <div className="sd-review-stars">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <span key={s} className={s <= r.rating ? 'star-filled' : 'star-empty'}>&#9733;</span>
                        ))}
                      </div>
                    </div>
                    <p className="sd-review-comment">{r.comment}</p>
                    <span className="sd-review-author">{r.author}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeView === 'cart' && (
            <div className="sd-view">
              <div className="sd-view-header">
                <h2 className="sd-view-title">My Cart</h2>
                <span className="sd-view-count">{cartCourses.length} Courses Selected</span>
              </div>

              {cartCourses.length === 0 ? (
                <div className="sd-cart-empty">
                  <svg viewBox="0 0 24 24" width="52" height="52" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" />
                    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                  </svg>
                  <p className="sd-cart-empty-text">Your cart is empty. Add courses from My Courses to build a combined attendance report.</p>
                  <button type="button" className="sd-cart-empty-btn" onClick={() => setActiveView('courses')}>
                    Browse My Courses
                  </button>
                </div>
              ) : (
                <>
                  <div className="sd-cart-list">
                    {cartItems.map((c) => (
                      <div key={c.code} className="sd-cart-item">
                        <div className="sd-cart-item-info">
                          <span className="sd-cart-code">{c.code}</span>
                          <span className="sd-cart-name">{c.name}</span>
                          <span className="sd-cart-instructor">{c.instructor}</span>
                        </div>
                        <div className="sd-cart-item-stats">
                          <span className="sd-cart-att">{c.attendance}% Attendance</span>
                          <span className="sd-cart-lectures">{c.attended}/{c.totalLectures} Lectures</span>
                        </div>
                        <button type="button" className="sd-cart-remove-btn" onClick={() => toggleCart(c.code)}>
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="sd-cart-report-box">
                    <h3 className="sd-cart-report-title">Combined Attendance Report</h3>
                    <p className="sd-cart-report-desc">
                      Summary for {cartCourses.length} selected course{cartCourses.length !== 1 ? 's' : ''}:
                    </p>
                    <div className="sd-cart-summary-grid">
                      <div className="sd-cart-summary-item">
                        <span className="sd-cart-sum-label">Total Lectures</span>
                        <span className="sd-cart-sum-val">{cartItems.reduce((s, c) => s + c.totalLectures, 0)}</span>
                      </div>
                      <div className="sd-cart-summary-item">
                        <span className="sd-cart-sum-label">Total Attended</span>
                        <span className="sd-cart-sum-val">{cartItems.reduce((s, c) => s + c.attended, 0)}</span>
                      </div>
                      <div className="sd-cart-summary-item">
                        <span className="sd-cart-sum-label">Combined Rate</span>
                        <span className="sd-cart-sum-val">
                          {cartItems.length > 0
                            ? Math.round((cartItems.reduce((s, c) => s + c.attended, 0) / cartItems.reduce((s, c) => s + c.totalLectures, 0)) * 100)
                            : 0}%
                        </span>
                      </div>
                    </div>
                    <button type="button" className="sd-generate-report-btn">
                      Generate Combined Report
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {activeView === 'my-profile' && (
            <div className="sd-view">
              <div className="sd-view-header">
                <h2 className="sd-view-title">My Profile</h2>
              </div>
              <div className="sd-profile-layout">
                <div className="sd-profile-photo-block">
                  <label className="sd-profile-photo-label" htmlFor="profilePhotoMain">
                    <input type="file" id="profilePhotoMain" accept="image/*" onChange={handlePhotoChange} />
                    {photoPreview
                      ? <img src={photoPreview} alt="Profile" className="sd-profile-photo-img" />
                      : (
                        <div className="sd-profile-photo-placeholder">
                          <svg viewBox="0 0 24 24" width="52" height="52" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
                          </svg>
                          <span>Upload Photo</span>
                        </div>
                      )}
                    <span className="sd-photo-edit-hint">Click to change photo</span>
                  </label>
                  <h2 className="sd-profile-name">{studentName}</h2>
                  <span className="sd-profile-id-badge">ID: {studentId}</span>
                </div>

                <div className="sd-profile-fields-block">
                  <div className="sd-profile-field-grid">
                    <div className="sd-profile-field">
                      <label className="sd-pf-label">Full Name</label>
                      <input type="text" className="sd-pf-input" defaultValue={studentName} />
                    </div>
                    <div className="sd-profile-field">
                      <label className="sd-pf-label">Student ID</label>
                      <input type="text" className="sd-pf-input" defaultValue={studentId} readOnly />
                    </div>
                    <div className="sd-profile-field">
                      <label className="sd-pf-label">University Email</label>
                      <input type="email" className="sd-pf-input" defaultValue={user?.email || `${studentName.toLowerCase().replace(' ', '.')}@science.cu.edu.eg`} />
                    </div>
                    <div className="sd-profile-field">
                      <label className="sd-pf-label">Department</label>
                      <input type="text" className="sd-pf-input" defaultValue={department} readOnly />
                    </div>
                    <div className="sd-profile-field">
                      <label className="sd-pf-label">Academic Year</label>
                      <input type="text" className="sd-pf-input" defaultValue={academicLevel} readOnly />
                    </div>
                    <div className="sd-profile-field">
                      <label className="sd-pf-label">Faculty</label>
                      <input type="text" className="sd-pf-input" defaultValue="Faculty of Science" readOnly />
                    </div>
                  </div>
                  <button type="button" className="sd-save-profile-btn">Save Changes</button>
                </div>
              </div>
            </div>
          )}

          {activeView === 'settings' && (
            <div className="sd-view">
              <div className="sd-view-header">
                <h2 className="sd-view-title">Settings</h2>
              </div>
              <div className="sd-settings-layout">
                <div className="sd-settings-section">
                  <h3 className="sd-settings-heading">Notifications</h3>
                  <div className="sd-toggle-row">
                    <div className="sd-toggle-info">
                      <span className="sd-toggle-label">Email Notifications</span>
                      <span className="sd-toggle-desc">Receive attendance updates via email</span>
                    </div>
                    <button
                      type="button"
                      className={`sd-toggle-switch ${settingsForm.emailNotif ? 'toggle-on' : ''}`}
                      onClick={() => setSettingsForm((p) => ({ ...p, emailNotif: !p.emailNotif }))}
                    >
                      <span className="sd-toggle-knob"></span>
                    </button>
                  </div>
                  <div className="sd-toggle-row">
                    <div className="sd-toggle-info">
                      <span className="sd-toggle-label">Session Alerts</span>
                      <span className="sd-toggle-desc">Get notified when a new session opens</span>
                    </div>
                    <button
                      type="button"
                      className={`sd-toggle-switch ${settingsForm.sessionAlerts ? 'toggle-on' : ''}`}
                      onClick={() => setSettingsForm((p) => ({ ...p, sessionAlerts: !p.sessionAlerts }))}
                    >
                      <span className="sd-toggle-knob"></span>
                    </button>
                  </div>
                </div>

                <div className="sd-settings-section">
                  <h3 className="sd-settings-heading">Language</h3>
                  <select
                    className="sd-settings-select"
                    value={settingsForm.language}
                    onChange={(e) => setSettingsForm((p) => ({ ...p, language: e.target.value }))}
                  >
                    <option>English</option>
                    <option>Arabic</option>
                  </select>
                </div>

                <div className="sd-settings-section">
                  <h3 className="sd-settings-heading">Account</h3>
                  <button
                    type="button"
                    className="sd-danger-btn"
                    onClick={() => { if (onLogout) onLogout(); else if (logout) logout(); }}
                  >
                    Sign Out of All Devices
                  </button>
                </div>

                <button type="button" className="sd-save-settings-btn">Save Settings</button>
              </div>
            </div>
          )}

        </main>
      </div>
    </div>
  );
}
