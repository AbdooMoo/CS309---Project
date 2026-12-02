import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CalendarDays, ClipboardCheck, LogOut, Menu, QrCode, User, Users, X } from 'lucide-react';
import './InstructorDashboard.css';
import { useAuth } from '../../../context/AuthContext';
import { coursesApi, sessionsApi, attendanceApi, usersApi } from '../../../services/api';
import InstructorCourses from './InstructorCourses';
import InstructorSessions from './InstructorSessions';
import InstructorStudents from './InstructorStudents';
import InstructorRecords from './InstructorRecords';
import InstructorProfile from './InstructorProfile';
import LiveQRModal from './modals/LiveQRModal';
import StudentDetailModal from './modals/StudentDetailModal';
import NewSessionModal from './modals/NewSessionModal';
import NewCourseModal from './modals/NewCourseModal';
import LogOutConfirmModal from './modals/LogOutConfirmModal';
import {
  INITIAL_COURSES,
  INITIAL_SESSIONS,
  INITIAL_STUDENTS,
  INITIAL_RECORDS,
} from './instructorData';

const sections = [
  { id: 'courses', label: 'Courses', Icon: BookOpen },
  { id: 'sessions', label: 'Sessions', Icon: CalendarDays },
  { id: 'students', label: 'Students', Icon: Users },
  { id: 'records', label: 'Records', Icon: ClipboardCheck },
  { id: 'profile', label: 'Profile', Icon: User },
];

const headings = {
  courses: ['Teaching', 'My courses'],
  sessions: ['Attendance', 'Class sessions'],
  students: ['Teaching', 'Student directory'],
  records: ['Attendance', 'Attendance records'],
  profile: ['Faculty', 'My profile'],
};

function mapCourse(c) {
  return {
    id: c._id || c.id || c.code,
    code: c.code,
    name: c.name,
    section: c.section || 'Section 1',
    level: 'Level 3',
    semester: 'Fall 2026',
    creditHours: 3,
    department: c.department || 'Computer Science',
    enrolledCount: c.enrolledCount || 45,
    attendanceRate: 88,
    schedule: c.schedule || 'Sun · 10:00 AM',
    hall: c.hall || 'Hall 4',
    status: 'Active',
    hasLiveSession: false,
  };
}

function mapSession(s, allRecords) {
  const sid = String(s._id || s.id);
  const matching = allRecords.filter((r) => String(r.sessionId) === sid);
  const enrolled = s.enrolledTotal || 60;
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
    attendanceRate: enrolled > 0 ? Math.round((presentCount / enrolled) * 100) : 0,
    status: s.status || 'Live',
    qrEnabled: true,
    qrToken: s.qrToken || '',
    expiresInSeconds: 180,
    dynamicRefreshSeconds: 15,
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

function Brand() {
  return (
    <Link className="brand instructor-brand" to="/" aria-label="UniTrack home">
      <span className="brand-mark"><QrCode size={21} strokeWidth={2.2} /></span>
      <span className="brand-copy">
        <strong>UniTrack</strong>
        <small>SMART ATTENDANCE &amp; DIGITAL ID</small>
      </span>
    </Link>
  );
}

export default function InstructorDashboard({ onLogout }) {
  const { user } = useAuth();
  const [activeSection, setActiveSection] = useState('courses');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [courses, setCourses] = useState(INITIAL_COURSES);
  const [sessions, setSessions] = useState(INITIAL_SESSIONS);
  const [records, setRecords] = useState(INITIAL_RECORDS);
  const [students, setStudents] = useState(INITIAL_STUDENTS);
  const [projectingSession, setProjectingSession] = useState(null);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [newSessionCourse, setNewSessionCourse] = useState('');
  const [showNewSession, setShowNewSession] = useState(false);
  const [showNewCourse, setShowNewCourse] = useState(false);
  const [showLogout, setShowLogout] = useState(false);
  const [studentCourseFilter, setStudentCourseFilter] = useState('All');

  const syncFromServer = useCallback(async () => {
    try {
      const [dbCourses, dbSessions, dbRecords, dbUsers] = await Promise.all([
        coursesApi.getAll(),
        sessionsApi.getAll(),
        attendanceApi.getAll(),
        usersApi.getAll(),
      ]);

      const mappedRecords = Array.isArray(dbRecords) ? dbRecords.map(mapRecord) : [];
      if (Array.isArray(dbRecords)) {
        setRecords(mappedRecords);
      }

      if (Array.isArray(dbCourses) && dbCourses.length > 0) {
        setCourses(dbCourses.map(mapCourse));
      }

      if (Array.isArray(dbSessions)) {
        const mappedSessions = dbSessions.map((s) => mapSession(s, dbRecords || []));
        setSessions(mappedSessions);
        setProjectingSession((current) => {
          if (!current) return null;
          const updated = mappedSessions.find((item) => item.id === current.id);
          return updated ? { ...current, ...updated } : current;
        });
      }

      if (Array.isArray(dbUsers)) {
        const allCourseCodes = (dbCourses || []).map((c) => c.code);
        const studentUsers = dbUsers
          .filter((u) => u.role === 'student')
          .map((u, idx) => {
            const stuRecords = mappedRecords.filter((r) => r.academicId === u.universityId);
            const attendedSessions = stuRecords.filter((r) => r.status === 'Present' || r.status === 'Late').length;
            const excusedSessions = stuRecords.filter((r) => r.status === 'Excused').length;
            const absentSessions = stuRecords.filter((r) => r.status === 'Absent').length;
            const total = attendedSessions + excusedSessions + absentSessions;
            const overallAttendance = total > 0 ? Math.round((attendedSessions / total) * 100) : 100;
            return {
              id: u._id || `STU-${idx}`,
              name: u.fullName,
              academicId: u.universityId || '20230000',
              email: u.email,
              phone: u.phone || '',
              department: u.department || 'Computer Science',
              level: u.academicYear || '3rd Year',
              coursesEnrolled: allCourseCodes,
              overallAttendance,
              attendedSessions,
              excusedSessions,
              absentSessions,
              status: u.status || 'Active',
            };
          });
        if (studentUsers.length > 0) {
          setStudents(studentUsers);
        }
      }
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
      const mapped = mapCourse(created);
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
      const mapped = mapSession(created, records);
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
    const absentSessions = stuRecords.filter((r) => r.status === 'Absent').length;
    const total = attendedSessions + excusedSessions + absentSessions;
    const overallAttendance = total > 0 ? Math.round((attendedSessions / total) * 100) : 100;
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
    <div className="instructor-page">
      <header className="instructor-header">
        <div className="header-inner instructor-header-inner">
          <Brand />
          <button
            type="button"
            className="mobile-menu-toggle"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
          <nav className={`main-nav instructor-nav${mobileMenuOpen ? ' nav-open' : ''}`} aria-label="Instructor sections">
            {sections.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                className={activeSection === id ? 'active' : ''}
                aria-current={activeSection === id ? 'page' : undefined}
                onClick={() => {
                  setActiveSection(id);
                  setMobileMenuOpen(false);
                }}
              >
                <Icon size={15} aria-hidden="true" />
                {label}
              </button>
            ))}
          </nav>
          <div className="header-actions instructor-header-actions">
            <button
              type="button"
              className="instructor-header-avatar-btn"
              aria-label="Open instructor profile"
              title={user?.fullName || 'Instructor Profile'}
              onClick={() => {
                setActiveSection('profile');
                setMobileMenuOpen(false);
              }}
            >
              {user?.profilePicture ? (
                <img src={user.profilePicture} alt={user.fullName || 'Instructor'} className="instructor-header-avatar-img" />
              ) : (
                <span>{initials || 'IN'}</span>
              )}
            </button>
            <button className="button button-primary button-small" type="button" onClick={() => startSession()}>
              New session
            </button>
            <button
              className="button button-quiet button-small sign-out-button"
              type="button"
              onClick={() => setShowLogout(true)}
            >
              <LogOut size={15} /> Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="content-width instructor-main">
        <div className="instructor-page-heading">
          <div>
            <p className="instructor-kicker">{eyebrow} <span>·</span> Fall 2026</p>
            <h1>{title}</h1>
          </div>
          {liveSession && (
            <button
              type="button"
              className="live-link"
              onClick={() => setProjectingSession(liveSession)}
            >
              <span className="live-dot" /> Resume {liveSession.courseCode} attendance
            </button>
          )}
        </div>

        {activeSection === 'courses' && (
          <InstructorCourses
            courses={courses}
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
            onSelectStudent={setSelectedStudent}
          />
        )}
        {activeSection === 'records' && (
          <InstructorRecords
            records={records}
            courses={courses}
            onUpdateRecordStatus={updateRecord}
            onSelectStudentByCode={openStudentByCode}
          />
        )}
        {activeSection === 'profile' && <InstructorProfile />}
      </main>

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
        <LogOutConfirmModal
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
