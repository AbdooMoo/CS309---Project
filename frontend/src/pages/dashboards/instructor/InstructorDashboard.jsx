import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  GraduationCap,
  Home,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  User,
  Users,
  X,
} from 'lucide-react';
import './InstructorDashboard.css';
import { useAuth } from '../../../context/AuthContext';
import { coursesApi, sessionsApi, attendanceApi, usersApi, reviewsApi } from '../../../services/api';
import InstructorCourses from './InstructorCourses';
import InstructorSessions from './InstructorSessions';
import InstructorStudents from './InstructorStudents';
import InstructorRecords from './InstructorRecords';
import InstructorReviews from './InstructorReviews';
import InstructorProfile from './InstructorProfile';
import LiveQRModal from './modals/LiveQRModal';
import StudentDetailModal from './modals/StudentDetailModal';
import NewSessionModal from './modals/NewSessionModal';
import NewCourseModal from './modals/NewCourseModal';
import SignOutConfirmModal from '../../../components/SignOutConfirmModal';
import {
  INITIAL_COURSES,
  INITIAL_SESSIONS,
  INITIAL_STUDENTS,
  INITIAL_RECORDS,
} from './instructorData';

const mainSections = [
  { id: 'courses', label: 'Courses', Icon: BookOpen },
  { id: 'sessions', label: 'Sessions', Icon: CalendarDays },
  { id: 'students', label: 'Students', Icon: Users },
  { id: 'records', label: 'Records', Icon: ClipboardCheck },
  { id: 'reviews', label: 'Reviews', Icon: MessageSquare },
];

const accountSections = [
  { id: 'profile', label: 'My Profile', Icon: User },
];

const sections = [...mainSections, ...accountSections];

const headings = {
  courses: ['Teaching', 'My courses'],
  sessions: ['Attendance', 'Class sessions'],
  students: ['Teaching', 'Student directory'],
  records: ['Attendance', 'Attendance records'],
  reviews: ['Feedback', 'Student reviews'],
  profile: ['Faculty', 'My profile'],
};

function mapCourse(c, studentCount, allSessions, allRecords) {
  const courseSessions = allSessions.filter((s) => s.courseCode === c.code);
  const possibleCheckIns = courseSessions.length * Math.max(1, studentCount);
  const actualCheckIns = allRecords.filter(
    (r) => r.courseCode === c.code && (r.status === 'Present' || r.status === 'Late')
  ).length;
  const attendanceRate =
    courseSessions.length > 0 && studentCount > 0
      ? Math.min(100, Math.round((actualCheckIns / possibleCheckIns) * 100))
      : 0;
  return {
    id: c._id || c.id || c.code,
    code: c.code,
    name: c.name,
    section: c.section || 'Section 1',
    level: 'Level 3',
    semester: 'Fall 2026',
    creditHours: 3,
    department: c.department || 'Computer Science',
    enrolledCount: studentCount,
    attendanceRate,
    schedule: c.schedule || 'Sun · 10:00 AM',
    hall: c.hall || 'Hall 4',
    status: 'Active',
    hasLiveSession: courseSessions.some((s) => s.status === 'Live'),
  };
}

function mapSession(s, allRecords, studentCount) {
  const sid = String(s._id || s.id);
  const matching = allRecords.filter((r) => String(r.sessionId) === sid);
  const enrolled = studentCount;
  const presentCount = matching.filter((r) => r.status === 'Present' || r.status === 'Late').length;
  return {
    id: sid,
    courseCode: s.courseCode,
    courseName: s.courseName,
    sessionType: s.sessionType || 'Lecture',
    topic: s.topic || s.sessionType || 'Lecture',
    date: s.date,
    time: s.startTime || s.time || '10:00 AM',
    hall: s.hall || 'Lecture Hall 4',
    enrolledTotal: enrolled,
    presentCount,
    absentCount: Math.max(0, enrolled - presentCount),
    excusedCount: matching.filter((r) => r.status === 'Excused').length,
    attendanceRate: enrolled > 0 ? Math.min(100, Math.round((presentCount / enrolled) * 100)) : 0,
    status: s.status || 'Live',
    qrEnabled: true,
    qrToken: s.qrToken || '',
    expiresInSeconds: 180,
    dynamicRefreshSeconds: 60,
  };
}

function mapRecord(r) {
  const dt = r.checkedInAt ? new Date(r.checkedInAt) : new Date();
  return {
    id: r._id || r.id,
    sessionId: String(r.sessionId || ''),
    studentName: r.studentName,
    academicId: r.studentId,
    studentEmail: r.studentEmail || '',
    courseCode: r.courseCode,
    sessionType: 'Lecture',
    date: dt.toISOString().slice(0, 10),
    time: dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    status: r.status || 'Present',
    verificationMethod: r.verificationMethod || 'QR Scan',
    notes: r.verificationMethod || 'QR Scan',
  };
}

export default function InstructorDashboard({ onLogout }) {
  const { user } = useAuth();
  const [activeSection, setActiveSection] = useState('courses');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [courses, setCourses] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [records, setRecords] = useState([]);
  const [students, setStudents] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [realStudentCount, setRealStudentCount] = useState(0);
  const [projectingSession, setProjectingSession] = useState(null);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [newSessionCourse, setNewSessionCourse] = useState('');
  const [showNewSession, setShowNewSession] = useState(false);
  const [showNewCourse, setShowNewCourse] = useState(false);
  const [showLogout, setShowLogout] = useState(false);
  const [studentCourseFilter, setStudentCourseFilter] = useState('All');

  const handleSearchCourses = useCallback(async (query) => {
    const dbCourses = await coursesApi.getAll({ search: query });
    const list = Array.isArray(dbCourses) ? dbCourses : [];
    const countByCode = new Map(courses.map((c) => [String(c.code || '').trim().toUpperCase(), c.enrolledCount || 0]));
    return list.map((c) => {
      const code = String(c.code || '').trim().toUpperCase();
      return mapCourse(c, countByCode.get(code) || 0, sessions, records);
    });
  }, [courses, sessions, records]);

  const handleSearchStudents = useCallback(async (query) => {
    const dbUsers = await usersApi.getAll({ role: 'student', search: query });
    const list = Array.isArray(dbUsers) ? dbUsers : [];
    const byId = new Map(students.map((s) => [String(s.id), s]));
    return list.map((u, idx) => {
      const existing = byId.get(String(u._id));
      if (existing) return existing;
      const userEnrolled = Array.isArray(u.enrolledCourses)
        ? u.enrolledCourses.map((x) => String(x || '').trim().toUpperCase()).filter(Boolean)
        : [];
      return {
        id: u._id || `STU-${idx}`,
        name: u.fullName,
        academicId: u.universityId || 'Not assigned',
        email: u.email,
        phone: u.phone || '',
        department: u.department || 'Computer Science',
        level: u.academicYear || '3rd Year',
        coursesEnrolled: userEnrolled,
        overallAttendance: 0,
        attendedSessions: 0,
        excusedSessions: 0,
        absentSessions: 0,
        totalSessions: 0,
        digitalIdStatus: 'Verified & Active',
      };
    });
  }, [students]);

  const handleSearchRecords = useCallback(async (query) => {
    const dbRecords = await attendanceApi.getAll({ search: query });
    return (Array.isArray(dbRecords) ? dbRecords : []).map(mapRecord);
  }, []);

  const handleSearchReviews = useCallback(async (query) => {
    const dbReviews = await reviewsApi.getAll({ search: query });
    return Array.isArray(dbReviews) ? dbReviews : [];
  }, []);

  const syncFromServer = useCallback(async () => {
    try {
      const [dbCourses, dbSessions, dbRecords, dbUsers, dbReviews] = await Promise.all([
        coursesApi.getAll(),
        sessionsApi.getAll(),
        attendanceApi.getAll(),
        usersApi.getAll(),
        reviewsApi.getAll().catch(() => []),
      ]);
      if (Array.isArray(dbReviews)) {
        setReviews(dbReviews);
      }

      const sessionsArr = Array.isArray(dbSessions) ? dbSessions : [];
      const recordsArr = Array.isArray(dbRecords) ? dbRecords : [];
      const coursesArr = Array.isArray(dbCourses) ? dbCourses : [];
      const usersArr = Array.isArray(dbUsers) ? dbUsers : [];
      const studentUsersRaw = usersArr.filter((u) => u.role === 'student');
      setRealStudentCount(studentUsersRaw.length);

      const courseEnrolledCountMap = new Map();
      coursesArr.forEach((c) => {
        const code = String(c.code || '').trim().toUpperCase();
        const enrolledForCourse = studentUsersRaw.filter(
          (u) =>
            Array.isArray(u.enrolledCourses) &&
            u.enrolledCourses.some((x) => String(x || '').trim().toUpperCase() === code)
        ).length;
        courseEnrolledCountMap.set(code, enrolledForCourse);
      });

      const mappedRecords = recordsArr.map(mapRecord);
      setRecords(mappedRecords);

      setCourses(
        coursesArr.map((c) => {
          const code = String(c.code || '').trim().toUpperCase();
          return mapCourse(c, courseEnrolledCountMap.get(code) || 0, sessionsArr, recordsArr);
        })
      );

      const mappedSessions = sessionsArr.map((s) => {
        const code = String(s.courseCode || '').trim().toUpperCase();
        return mapSession(s, recordsArr, courseEnrolledCountMap.get(code) || 0);
      });
      setSessions(mappedSessions);
      setProjectingSession((current) => {
        if (!current) return null;
        const updated = mappedSessions.find((item) => item.id === current.id);
        return updated ? { ...current, ...updated } : current;
      });

      const mappedStudents = studentUsersRaw.map((u, idx) => {
        const userEnrolled = Array.isArray(u.enrolledCourses)
          ? u.enrolledCourses.map((x) => String(x || '').trim().toUpperCase()).filter(Boolean)
          : [];
        const userEnrolledSet = new Set(userEnrolled);
        const enrollmentDates =
          u.enrollmentDates && typeof u.enrollmentDates === 'object' ? u.enrollmentDates : {};
        const getEnrolledAtMs = (code) => {
          const raw = enrollmentDates[code];
          if (!raw) return 0;
          const ms = new Date(raw).getTime();
          return Number.isFinite(ms) ? ms : 0;
        };

        const rawStuRecords = recordsArr.filter((r) => {
          if (r.studentId !== u.universityId) return false;
          const code = String(r.courseCode || '').trim().toUpperCase();
          if (!userEnrolledSet.has(code)) return false;
          if (r.status === 'Absent') {
            const enrolledAtMs = getEnrolledAtMs(code);
            const recMs = r.checkedInAt ? new Date(r.checkedInAt).getTime() : 0;
            if (enrolledAtMs > 0 && recMs > 0 && recMs < enrolledAtMs) return false;
          }
          return true;
        });

        const recBySid = new Map();
        rawStuRecords.forEach((r) => {
          const sid = String(r.sessionId || '');
          if (sid) recBySid.set(sid, r);
        });

        const userSessionsCount = sessionsArr.filter((s) => {
          const code = String(s.courseCode || '').trim().toUpperCase();
          if (!userEnrolledSet.has(code)) return false;
          const sid = String(s._id || s.id || '');
          const rec = recBySid.get(sid);
          const enrolledAtMs = getEnrolledAtMs(code);
          const sessionMs = s.createdAt ? new Date(s.createdAt).getTime() : 0;
          if (rec) {
            if (rec.status !== 'Absent') return true;
            return !enrolledAtMs || !sessionMs || sessionMs >= enrolledAtMs;
          }
          if (s.status === 'Live') return false;
          return !enrolledAtMs || !sessionMs || sessionMs >= enrolledAtMs;
        }).length;

        const attendedSessions = rawStuRecords.filter((r) => r.status === 'Present' || r.status === 'Late').length;
        const excusedSessions = rawStuRecords.filter((r) => r.status === 'Excused').length;
        const explicitAbsent = rawStuRecords.filter((r) => r.status === 'Absent').length;
        const absentSessions = Math.max(explicitAbsent, Math.max(0, userSessionsCount - attendedSessions - excusedSessions));
        const overallAttendance =
          userSessionsCount > 0 ? Math.min(100, Math.round((attendedSessions / userSessionsCount) * 100)) : 0;
        return {
          id: u._id || `STU-${idx}`,
          name: u.fullName,
          academicId: u.universityId || 'Not assigned',
          email: u.email,
          phone: u.phone || '',
          department: u.department || 'Computer Science',
          level: u.academicYear || '3rd Year',
          coursesEnrolled: userEnrolled,
          overallAttendance,
          attendedSessions,
          excusedSessions,
          absentSessions,
          status: u.status || 'Active',
        };
      });
      setStudents(mappedStudents);
    } catch {
      return;
    }
  }, []);

  useEffect(() => {
    syncFromServer();
    const timer = window.setInterval(syncFromServer, 3000);
    return () => window.clearInterval(timer);
  }, [syncFromServer]);

  const startSession = (courseCode = '') => {
    setNewSessionCourse(courseCode);
    setShowNewSession(true);
  };

  const addCourse = async (course) => {
    try {
      const created = await coursesApi.create({
        code: course.code,
        name: course.name,
        department: course.department,
        instructorName: user?.fullName || 'Instructor',
        instructorEmail: user?.email || '',
        schedule: course.schedule,
        hall: course.hall,
        section: course.section,
        enrolledCount: course.enrolledCount,
      });
      const mapped = mapCourse(created, realStudentCount, sessions, records);
      setCourses((current) => [mapped, ...current]);
    } catch {
      setCourses((current) => [...current, course]);
    }
  };

  const addSession = async (session) => {
    try {
      const created = await sessionsApi.create({
        courseCode: session.courseCode,
        courseName: session.courseName,
        instructorName: user?.fullName || 'Instructor',
        sessionType: session.sessionType,
        topic: session.topic,
        hall: session.hall,
        enrolledTotal: session.enrolledTotal,
        date: session.date,
        startTime: session.time,
        status: 'Live',
      });
      const mapped = mapSession(created, records, realStudentCount);
      setSessions((current) => [mapped, ...current]);
      setProjectingSession(mapped);
    } catch {
      setSessions((current) => [session, ...current]);
      setProjectingSession(session);
    }
  };

  const updateSession = async (updatedSession) => {
    const nextStatus = updatedSession.status === 'Completed' ? 'Closed' : updatedSession.status;
    setSessions((current) =>
      current.map((session) =>
        session.id === updatedSession.id ? { ...updatedSession, status: nextStatus } : session
      )
    );
    try {
      await sessionsApi.update(updatedSession.id, { status: nextStatus });
    } catch {
      return;
    }
  };

  const updateRecord = async (recordId, status) => {
    setRecords((current) =>
      current.map((record) =>
        record.id === recordId
          ? { ...record, status, verificationMethod: 'Instructor update', notes: 'Instructor update' }
          : record
      )
    );
    try {
      await attendanceApi.update(recordId, {
        status,
        verificationMethod: 'Instructor update',
      });
    } catch {
      return;
    }
  };

  const navigateToStudents = (courseCode = 'All') => {
    setStudentCourseFilter(courseCode);
    setActiveSection('students');
  };

  const openStudentByCode = async (academicId, fallbackName = 'Student', fallbackEmail = '') => {
    const stuRecords = records.filter((r) => r.academicId === academicId);
    const attendedSessions = stuRecords.filter((r) => r.status === 'Present' || r.status === 'Late').length;
    const excusedSessions = stuRecords.filter((r) => r.status === 'Excused').length;
    const explicitAbsent = stuRecords.filter((r) => r.status === 'Absent').length;
    const total = sessions.length;
    const absentSessions = Math.max(explicitAbsent, Math.max(0, total - attendedSessions - excusedSessions));
    const overallAttendance = total > 0 ? Math.min(100, Math.round((attendedSessions / total) * 100)) : 0;
    const courseCodes = Array.from(new Set(stuRecords.map((r) => r.courseCode)));

    try {
      const dbUser = await usersApi.getByCode(academicId);
      setSelectedStudent({
        id: dbUser._id,
        name: dbUser.fullName || fallbackName,
        academicId: dbUser.universityId || academicId,
        email: dbUser.email || fallbackEmail,
        phone: dbUser.phone || '',
        department: dbUser.department || 'Computer Science',
        level: dbUser.academicYear || '3rd Year',
        coursesEnrolled: courseCodes.length > 0 ? courseCodes : courses.map((c) => c.code),
        overallAttendance,
        attendedSessions,
        excusedSessions,
        absentSessions,
      });
    } catch {
      const localMatch = students.find((s) => s.academicId === academicId);
      setSelectedStudent(
        localMatch || {
          id: academicId,
          name: fallbackName,
          academicId,
          email: fallbackEmail,
          department: 'Computer Science',
          level: '3rd Year',
          coursesEnrolled: courseCodes,
          overallAttendance,
          attendedSessions,
          excusedSessions,
          absentSessions,
        }
      );
    }
  };

  const [eyebrow, title] = headings[activeSection];
  const liveSession = sessions.find((session) => session.status === 'Live');
  const initials = (user?.fullName || 'MH')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className={`instructor-page instructor-shell${sidebarCollapsed ? ' is-sidebar-collapsed' : ''}`}>
      {mobileMenuOpen && (
        <div
          className="instructor-sidebar-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside
        className={`instructor-sidebar${sidebarCollapsed ? ' is-collapsed' : ''}${mobileMenuOpen ? ' is-mobile-open' : ''}`}
        aria-label="Instructor navigation"
      >
        <div className="instructor-sidebar-brand">
          <div className="instructor-brand-crest">
            <GraduationCap size={20} strokeWidth={2.2} />
          </div>
          {!sidebarCollapsed && (
            <div className="instructor-brand-copy">
              <span className="instructor-brand-title">UniTrack</span>
              <span className="instructor-brand-sub">Instructor Portal</span>
            </div>
          )}
          <button
            type="button"
            className="instructor-collapse-btn"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
          <button
            type="button"
            className="instructor-mobile-close-btn"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation drawer"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="instructor-sidebar-nav" aria-label="Instructor sections">
          <div className="instructor-nav-group">
            {!sidebarCollapsed && <span className="instructor-nav-group-label">MAIN MENU</span>}
            {mainSections.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                className={`instructor-nav-link${activeSection === id ? ' is-active' : ''}`}
                aria-current={activeSection === id ? 'page' : undefined}
                title={sidebarCollapsed ? label : undefined}
                onClick={() => {
                  setActiveSection(id);
                  setMobileMenuOpen(false);
                }}
              >
                <Icon size={18} className="instructor-nav-icon" aria-hidden="true" />
                {!sidebarCollapsed && <span className="instructor-nav-text">{label}</span>}
              </button>
            ))}
          </div>

          <div className="instructor-nav-group">
            {!sidebarCollapsed && <span className="instructor-nav-group-label">ACCOUNT</span>}
            {accountSections.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                className={`instructor-nav-link${activeSection === id ? ' is-active' : ''}`}
                aria-current={activeSection === id ? 'page' : undefined}
                title={sidebarCollapsed ? label : undefined}
                onClick={() => {
                  setActiveSection(id);
                  setMobileMenuOpen(false);
                }}
              >
                <Icon size={18} className="instructor-nav-icon" aria-hidden="true" />
                {!sidebarCollapsed && <span className="instructor-nav-text">{label}</span>}
              </button>
            ))}

            <button
              type="button"
              className="instructor-nav-link instructor-nav-logout"
              title={sidebarCollapsed ? 'Sign Out' : undefined}
              onClick={() => {
                setMobileMenuOpen(false);
                setShowLogout(true);
              }}
            >
              <LogOut size={18} className="instructor-nav-icon" aria-hidden="true" />
              {!sidebarCollapsed && <span className="instructor-nav-text">Sign Out</span>}
            </button>
          </div>
        </nav>

        {!sidebarCollapsed && (
          <div className="instructor-sidebar-footer">
            <span>UniTrack Instructor Portal</span>
            <small>Cairo University &bull; Fall 2026</small>
          </div>
        )}
      </aside>

      <div className="instructor-main-wrapper">
        <header className="instructor-topbar">
          <div className="instructor-topbar-left">
            <button
              type="button"
              className="instructor-mobile-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>
            <div className="instructor-header-titles">
              <span className="instructor-header-kicker">UNITRACK &bull; INSTRUCTOR PORTAL</span>
              <h1 className="instructor-header-title">{title}</h1>
              <p className="instructor-header-subtitle">{eyebrow} &middot; Fall 2026</p>
            </div>
          </div>

          <div className="instructor-topbar-right">
            {liveSession && (
              <button
                type="button"
                className="live-link"
                onClick={() => setProjectingSession(liveSession)}
              >
                <span className="live-dot" />
                <span className="instructor-hide-sm">Resume {liveSession.courseCode}</span>
              </button>
            )}

            <Link to="/" className="button button-secondary button-small instructor-topbar-btn" aria-label="Go to UniTrack Home">
              <Home size={15} aria-hidden="true" />
              <span className="instructor-hide-xs">Home</span>
            </Link>

            <button className="button button-primary button-small instructor-topbar-btn" type="button" onClick={() => startSession()}>
              <Plus size={15} aria-hidden="true" />
              <span className="instructor-hide-xs">New session</span>
            </button>

            <button
              type="button"
              className="instructor-header-profile-pill"
              aria-label="Open My Profile"
              title={user?.fullName || 'Instructor Profile'}
              onClick={() => setActiveSection('profile')}
            >
              <span className="instructor-header-avatar">
                {user?.profilePicture ? (
                  <img src={user.profilePicture} alt={user.fullName || 'Instructor'} />
                ) : (
                  <span>{initials || 'IN'}</span>
                )}
              </span>
              <span className="instructor-header-user-meta">
                <strong>{user?.fullName || 'Instructor'}</strong>
                <small>Instructor</small>
              </span>
            </button>

            <button
              className="button button-secondary button-small instructor-topbar-btn"
              type="button"
              onClick={() => setShowLogout(true)}
              aria-label="Sign out"
            >
              <LogOut size={15} aria-hidden="true" />
              <span className="instructor-hide-sm">Sign Out</span>
            </button>
          </div>
        </header>

        <main className="instructor-main">

        {activeSection === 'courses' && (
          <InstructorCourses
            courses={courses}
            onSearch={handleSearchCourses}
            onAddCourse={() => setShowNewCourse(true)}
            onStartSession={startSession}
            onViewStudents={navigateToStudents}
          />
        )}
        {activeSection === 'sessions' && (
          <InstructorSessions
            sessions={sessions}
            courses={courses}
            onStartSession={startSession}
            onOpenSession={setProjectingSession}
          />
        )}
        {activeSection === 'students' && (
          <InstructorStudents
            students={students}
            courses={courses}
            initialCourseFilter={studentCourseFilter}
            onSearch={handleSearchStudents}
            onSelectStudent={setSelectedStudent}
          />
        )}
        {activeSection === 'records' && (
          <InstructorRecords
            records={records}
            courses={courses}
            onSearch={handleSearchRecords}
            onUpdateRecordStatus={updateRecord}
            onSelectStudentByCode={openStudentByCode}
          />
        )}
        {activeSection === 'reviews' && (
          <InstructorReviews
            reviews={reviews}
            courses={courses}
            onSearch={handleSearchReviews}
            onSelectStudentByCode={openStudentByCode}
          />
        )}
        {activeSection === 'profile' && <InstructorProfile />}
      </main>
      </div>

      {showNewSession && (
        <NewSessionModal
          courses={courses}
          initialCourseCode={newSessionCourse}
          onClose={() => setShowNewSession(false)}
          onSessionCreated={addSession}
        />
      )}
      {showNewCourse && (
        <NewCourseModal
          onClose={() => setShowNewCourse(false)}
          onCourseCreated={addCourse}
        />
      )}
      {projectingSession && (
        <LiveQRModal
          session={projectingSession}
          sessionRecords={records.filter((r) => String(r.sessionId) === String(projectingSession.id))}
          onRecordAdded={syncFromServer}
          onSelectStudentByCode={openStudentByCode}
          onClose={() => setProjectingSession(null)}
          onSessionUpdated={updateSession}
        />
      )}
      {selectedStudent && (
        <StudentDetailModal
          student={selectedStudent}
          onClose={() => setSelectedStudent(null)}
        />
      )}
      {showLogout && (
        <SignOutConfirmModal
          open={showLogout}
          onCancel={() => setShowLogout(false)}
          onConfirm={() => {
            setShowLogout(false);
            onLogout?.();
          }}
        />
      )}
    </div>
  );
}
