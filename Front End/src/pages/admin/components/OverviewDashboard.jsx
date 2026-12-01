import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  GraduationCap,
  BookOpen,
  Radio,
  UserPlus,
  BookPlus,
  ClipboardCheck,
  Activity,
  BarChart3,
  AlertTriangle,
  RefreshCw,
  Clock,
} from 'lucide-react';
import StatisticsCard from './StatisticsCard';
import {
  getInitials,
  formatRoleLabel,
  formatDateTime,
  getRecordTimestamp,
} from '../utils/adminHelpers';

export default function OverviewDashboard({
  adminUser,
  users,
  courses,
  sessions,
  records,
  loading,
  apiError,
  onRetry,
}) {
  const navigate = useNavigate();

  const adminName = adminUser?.fullName || 'Administrator';
  const adminPhoto = adminUser?.profilePicture || '';
  const adminEmail = adminUser?.email || '';

  const stats = useMemo(() => {
    const totalStudents = users.filter(
      (u) => String(u.role || '').toLowerCase() === 'student'
    ).length;
    const totalInstructors = users.filter(
      (u) => String(u.role || '').toLowerCase() === 'instructor'
    ).length;
    const totalCourses = courses.length;
    const activeSessions = sessions.filter((s) =>
      ['live', 'active'].includes(String(s.status || '').toLowerCase())
    ).length;

    return {
      totalStudents,
      totalInstructors,
      totalCourses,
      activeSessions,
    };
  }, [users, courses, sessions]);

  const attendanceSummary = useMemo(() => {
    const total = records.length;
    const counts = {
      Present: 0,
      Late: 0,
      Absent: 0,
    };

    records.forEach((record) => {
      const normalized = String(record.status || '').toLowerCase();
      if (normalized === 'present') counts.Present += 1;
      else if (normalized === 'late') counts.Late += 1;
      else if (normalized === 'absent') counts.Absent += 1;
    });

    const pct = (count) => (total > 0 ? Math.round((count / total) * 100) : 0);

    return {
      total,
      items: [
        { label: 'Present', count: counts.Present, percent: pct(counts.Present), tone: 'success' },
        { label: 'Late', count: counts.Late, percent: pct(counts.Late), tone: 'warning' },
        { label: 'Absent', count: counts.Absent, percent: pct(counts.Absent), tone: 'danger' },
      ],
    };
  }, [records]);

  const recentRecords = useMemo(() => {
    const combined = [];

    users.forEach((u) => {
      const ts = getRecordTimestamp(u);
      if (!ts) return;
      const isUpdated =
        u.updatedAt &&
        u.createdAt &&
        new Date(u.updatedAt).getTime() - new Date(u.createdAt).getTime() > 2000;
      combined.push({
        id: `user-${u._id || u.email}`,
        category: 'User',
        title: `${isUpdated ? 'User updated' : 'User registered'}: ${u.fullName || u.email}`,
        meta: `${formatRoleLabel(u.role)}${u.department ? ` · ${u.department}` : ''}`,
        timestamp: ts,
        rawDate: u.updatedAt || u.createdAt,
        tone: 'burgundy',
        Icon: Users,
      });
    });

    courses.forEach((c) => {
      const ts = getRecordTimestamp(c);
      if (!ts) return;
      const isUpdated =
        c.updatedAt &&
        c.createdAt &&
        new Date(c.updatedAt).getTime() - new Date(c.createdAt).getTime() > 2000;
      combined.push({
        id: `course-${c._id || c.code}`,
        category: 'Course',
        title: `${isUpdated ? 'Course updated' : 'Course created'}: ${c.code} – ${c.name}`,
        meta: c.instructorName ? `Instructor: ${c.instructorName}` : c.department || 'Department course',
        timestamp: ts,
        rawDate: c.updatedAt || c.createdAt,
        tone: 'gold',
        Icon: BookOpen,
      });
    });

    sessions.forEach((s) => {
      const ts = getRecordTimestamp(s);
      if (!ts) return;
      const isUpdated =
        s.updatedAt &&
        s.createdAt &&
        new Date(s.updatedAt).getTime() - new Date(s.createdAt).getTime() > 2000;
      combined.push({
        id: `session-${s._id}`,
        category: 'Session',
        title: `${isUpdated ? 'Session updated' : 'Session created'}: ${s.courseCode} – ${s.courseName}`,
        meta: `${s.date || ''} ${s.startTime || ''} · Status: ${s.status || 'Live'}`,
        timestamp: ts,
        rawDate: s.updatedAt || s.createdAt,
        tone: 'info',
        Icon: Radio,
      });
    });

    records.forEach((r) => {
      const ts = getRecordTimestamp(r);
      if (!ts) return;
      combined.push({
        id: `att-${r._id}`,
        category: 'Attendance',
        title: `Check-in recorded: ${r.studentName || r.studentId} (${r.courseCode})`,
        meta: `Status: ${r.status || 'Present'} · ${r.verificationMethod || 'QR Scan'}`,
        timestamp: ts,
        rawDate: r.checkedInAt || r.updatedAt || r.createdAt,
        tone: 'success',
        Icon: ClipboardCheck,
      });
    });

    return combined.sort((a, b) => b.timestamp - a.timestamp).slice(0, 8);
  }, [users, courses, sessions, records]);

  return (
    <div className="admin-overview">
      <section className="admin-welcome-card">
        <div className="admin-welcome-left">
          <div className="admin-welcome-avatar">
            {adminPhoto ? (
              <img src={adminPhoto} alt={adminName} />
            ) : (
              <span>{getInitials(adminName)}</span>
            )}
          </div>
          <div className="admin-welcome-copy">
            <div className="admin-welcome-badges">
              <span className="admin-role-badge">Administrator</span>
              {adminEmail && <span className="admin-welcome-email">{adminEmail}</span>}
            </div>
            <h2 className="admin-welcome-title">Welcome Back, {adminName}!</h2>
            <p className="admin-welcome-desc">
              Monitor live attendance metrics, manage faculty and student accounts, organize course offerings, and oversee class sessions across the Faculty of Science.
            </p>
          </div>
        </div>
        <div className="admin-welcome-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => navigate('/admin/profile')}
          >
            My Profile
          </button>
        </div>
      </section>

      {apiError && (
        <div className="admin-error-panel" role="alert">
          <div className="admin-error-panel-text">
            <AlertTriangle size={18} aria-hidden="true" />
            <span>Failed to retrieve latest system records: {apiError}</span>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
            <RefreshCw size={14} aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      <section className="admin-stats-grid" aria-label="System statistics">
        <StatisticsCard
          label="Total Students"
          value={stats.totalStudents}
          caption="Registered student accounts"
          Icon={GraduationCap}
          tone="burgundy"
          loading={loading}
          onClick={() => navigate('/admin/users', { state: { defaultFilterRole: 'student' } })}
        />
        <StatisticsCard
          label="Total Instructors"
          value={stats.totalInstructors}
          caption="Faculty & teaching staff"
          Icon={Users}
          tone="gold"
          loading={loading}
          onClick={() => navigate('/admin/users', { state: { defaultFilterRole: 'instructor' } })}
        />
        <StatisticsCard
          label="Total Courses"
          value={stats.totalCourses}
          caption="Active academic courses"
          Icon={BookOpen}
          tone="info"
          loading={loading}
          onClick={() => navigate('/admin/courses')}
        />
        <StatisticsCard
          label="Active Sessions"
          value={stats.activeSessions}
          caption="Live attendance windows"
          Icon={Radio}
          tone="success"
          loading={loading}
          onClick={() => navigate('/admin/sessions')}
        />
      </section>

      <section className="admin-card">
        <div className="admin-card-header">
          <div className="admin-card-title-group">
            <div className="admin-card-icon">
              <Activity size={18} aria-hidden="true" />
            </div>
            <div>
              <h3 className="admin-card-title">Quick Actions</h3>
              <p className="admin-card-subtitle">Jump directly to common administrative workflows</p>
            </div>
          </div>
        </div>
        <div className="admin-quick-actions-grid">
          <button
            type="button"
            className="admin-quick-action-btn"
            onClick={() => navigate('/admin/users', { state: { openCreate: true, defaultRole: 'student' } })}
          >
            <span className="admin-qa-icon">
              <UserPlus size={18} aria-hidden="true" />
            </span>
            <span className="admin-qa-copy">
              <strong>Add Student</strong>
              <small>Register a new student account</small>
            </span>
          </button>

          <button
            type="button"
            className="admin-quick-action-btn"
            onClick={() => navigate('/admin/users', { state: { openCreate: true, defaultRole: 'instructor' } })}
          >
            <span className="admin-qa-icon">
              <UserPlus size={18} aria-hidden="true" />
            </span>
            <span className="admin-qa-copy">
              <strong>Add Instructor</strong>
              <small>Onboard faculty member</small>
            </span>
          </button>

          <button
            type="button"
            className="admin-quick-action-btn"
            onClick={() => navigate('/admin/courses', { state: { openCreate: true } })}
          >
            <span className="admin-qa-icon">
              <BookPlus size={18} aria-hidden="true" />
            </span>
            <span className="admin-qa-copy">
              <strong>Add Course</strong>
              <small>Create a new course offering</small>
            </span>
          </button>

          <button
            type="button"
            className="admin-quick-action-btn"
            onClick={() => navigate('/admin/attendance')}
          >
            <span className="admin-qa-icon">
              <ClipboardCheck size={18} aria-hidden="true" />
            </span>
            <span className="admin-qa-copy">
              <strong>View Attendance Records</strong>
              <small>Inspect student check-in logs</small>
            </span>
          </button>
        </div>
      </section>

      <div className="admin-overview-split">
        <section className="admin-card">
          <div className="admin-card-header">
            <div className="admin-card-title-group">
              <div className="admin-card-icon">
                <BarChart3 size={18} aria-hidden="true" />
              </div>
              <div>
                <h3 className="admin-card-title">Attendance Overview</h3>
                <p className="admin-card-subtitle">
                  Distribution across {attendanceSummary.total} recorded attendance entries
                </p>
              </div>
            </div>
          </div>

          {loading ? (
            <p className="admin-empty-text">Loading attendance summary...</p>
          ) : attendanceSummary.total === 0 ? (
            <div className="admin-empty-box">
              <ClipboardCheck size={24} aria-hidden="true" />
              <p>No attendance records available yet.</p>
            </div>
          ) : (
            <div className="admin-attendance-bars">
              {attendanceSummary.items.map((item) => (
                <div key={item.label} className="admin-attendance-row">
                  <div className="admin-attendance-row-head">
                    <span className={`admin-status-label tone-${item.tone}`}>{item.label}</span>
                    <span className="admin-attendance-counts">
                      <strong>{item.count}</strong> ({item.percent}%)
                    </span>
                  </div>
                  <div className="admin-progress-track" aria-hidden="true">
                    <div
                      className={`admin-progress-fill tone-${item.tone}`}
                      style={{ width: `${item.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="admin-card">
          <div className="admin-card-header">
            <div className="admin-card-title-group">
              <div className="admin-card-icon">
                <Clock size={18} aria-hidden="true" />
              </div>
              <div>
                <h3 className="admin-card-title">Recent Database Records</h3>
                <p className="admin-card-subtitle">
                  Latest additions and updates from API timestamps
                </p>
              </div>
            </div>
          </div>

          {loading ? (
            <p className="admin-empty-text">Loading recent records...</p>
          ) : recentRecords.length === 0 ? (
            <div className="admin-empty-box">
              <Clock size={24} aria-hidden="true" />
              <p>No timestamped database records found.</p>
            </div>
          ) : (
            <ul className="admin-recent-list">
              {recentRecords.map((item) => {
                const ItemIcon = item.Icon;
                return (
                  <li key={item.id} className="admin-recent-item">
                    <span className={`admin-recent-icon tone-${item.tone}`} aria-hidden="true">
                      <ItemIcon size={16} />
                    </span>
                    <div className="admin-recent-body">
                      <div className="admin-recent-title-row">
                        <strong className="admin-recent-title">{item.title}</strong>
                        <span className="admin-recent-badge">{item.category}</span>
                      </div>
                      <div className="admin-recent-meta-row">
                        <span>{item.meta}</span>
                        <time>{formatDateTime(item.rawDate)}</time>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
