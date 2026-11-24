import React, { useState } from 'react';
import './Profile.css';

const COURSES_DATA = [
  {
    code: 'CS309',
    name: 'Web Development',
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
    attendance: 90,
    totalLectures: 20,
    attended: 18,
    credits: '4 Cr',
    statusNote: 'Excellent: Full exam qualification',
    isSafe: true
  }
];

export default function Profile({ onNavigateHome }) {
  const [photoPreview, setPhotoPreview] = useState(null);
  const [liveCheckedIn, setLiveCheckedIn] = useState(false);

  const handlePhotoChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        setPhotoPreview(evt.target.result);
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="profile-page-wrapper">
      <header className="profile-navbar">
        <div className="profile-nav-container">
          <div className="profile-brand-group">
            <div className="profile-brand-icon">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2L2 7l10 5 10-5-10-5z" />
                <path d="M2 17l10 5 10-5" />
                <path d="M2 12l10 5 10-5" />
              </svg>
            </div>
            <div className="profile-brand-titles">
              <h1>UniTrack</h1>
              <span>Faculty of Science &bull; Cairo University</span>
            </div>
          </div>

          <div className="profile-nav-actions">
            <div className="academic-term-badge">
              <span className="pulse-dot"></span>
              <span>Semester 2 (2025/2026)</span>
            </div>
          </div>
        </div>
      </header>

      <main className="profile-main-layout">
        <section className="hero-split-grid">
          <article className="student-dossier-card">
            <div className="dossier-top">
              <label className="dossier-avatar-box" htmlFor="studentProfileUpload">
                <input
                  type="file"
                  id="studentProfileUpload"
                  accept="image/*"
                  onChange={handlePhotoChange}
                />
                {photoPreview ? (
                  <img src={photoPreview} alt="Student Profile" className="photo-preview" />
                ) : (
                  <div className="photo-default-content">
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                      <circle cx="12" cy="7" r="4"></circle>
                    </svg>
                    <span className="dossier-avatar-label">Add Photo</span>
                  </div>
                )}
              </label>

              <div className="dossier-info">
                <span className="university-subtag">Cairo University &bull; Enrolled Regular</span>
                <h2 className="student-fullname">Sarah Ahmed</h2>
                <p className="student-major-text">Computer Science &bull; 3rd Academic Level</p>
              </div>
            </div>

            <div className="dossier-metrics-grid">
              <div className="dossier-metric-item">
                <span className="metric-item-label">Student ID</span>
                <span className="metric-item-value">20210145</span>
              </div>
              <div className="dossier-metric-item">
                <span className="metric-item-label">CGPA</span>
                <span className="metric-item-value">3.84 / Excellent</span>
              </div>
              <div className="dossier-metric-item">
                <span className="metric-item-label">Total Credits</span>
                <span className="metric-item-value">94 / 136 Cr</span>
              </div>
            </div>
          </article>

          <article className="digital-badge-card">
            <svg class="badge-card-watermark" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="1.5">
              <path d="M12 2L2 7l10 5 10-5-10-5z" />
              <path d="M2 17l10 5 10-5" />
              <path d="M2 12l10 5 10-5" />
            </svg>

            <div className="badge-header">
              <div className="badge-header-left">
                <span className="badge-header-title">Faculty of Science ID</span>
                <span className="badge-header-system">UniTrack Digital Pass</span>
              </div>
              <div className="smart-chip-visual"></div>
            </div>

            <div className="badge-body-flex">
              <div className="badge-qr-box">
                <svg viewBox="0 0 25 25" shapeRendering="crispEdges">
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
              </div>

              <div className="badge-credentials">
                <span className="badge-cred-name">Sarah Ahmed</span>
                <span className="badge-cred-id">ID: 20210145</span>
                <span className="badge-cred-note">Valid for Main Campus Gates & Exam Halls</span>
              </div>
            </div>

            <div className="badge-footer-strip">
              <span>Active Token &bull; Encrypted</span>
              <span>Verified Student</span>
            </div>
          </article>
        </section>

        <section className="live-session-alert">
          <div className="live-alert-left">
            <div className="alert-radar-icon">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"></circle>
                <path d="M12 6v6l4 2"></path>
              </svg>
            </div>
            <div className="alert-text-block">
              <div className="alert-title-row">
                <span className="alert-course-tag">CS309 &bull; Web Development</span>
                <span className="alert-live-indicator">
                  {liveCheckedIn ? 'Attendance Confirmed' : 'Session Now Open'}
                </span>
              </div>
              <span className="alert-details-sub">
                {liveCheckedIn
                  ? 'Your attendance has been recorded successfully at Hall 4.'
                  : 'Lecture Hall 4 &bull; Attendance window closes in 18 minutes'}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="alert-action-btn"
            onClick={() => setLiveCheckedIn(true)}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
            <span>{liveCheckedIn ? 'Checked In' : 'Record Attendance'}</span>
          </button>
        </section>

        <section className="attendance-kpi-bar">
          <div className="kpi-card">
            <span className="kpi-label">Cumulative Attendance</span>
            <div className="kpi-value-row">
              <span className="kpi-value">76.3%</span>
              <span className="kpi-badge kpi-badge-good">Above 75% Rule</span>
            </div>
          </div>

          <div className="kpi-card">
            <span className="kpi-label">Total Held Lectures</span>
            <div className="kpi-value-row">
              <span className="kpi-value">55</span>
              <span className="kpi-badge kpi-badge-neutral">4 Courses</span>
            </div>
          </div>

          <div className="kpi-card">
            <span className="kpi-label">Attended Lectures</span>
            <div className="kpi-value-row">
              <span className="kpi-value">{liveCheckedIn ? 43 : 42}</span>
              <span className="kpi-badge kpi-badge-good">On Track</span>
            </div>
          </div>

          <div className="kpi-card">
            <span className="kpi-label">Exam Eligibility</span>
            <div className="kpi-value-row">
              <span className="kpi-value">Eligible</span>
              <span className="kpi-badge kpi-badge-good">Good Standing</span>
            </div>
          </div>
        </section>

        <div className="section-title-bar">
          <h2 className="section-main-heading">Enrolled Courses & Attendance Status</h2>
          <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#000000' }}>
            4 Registered Subjects
          </span>
        </div>

        <section className="courses-grid">
          {COURSES_DATA.map((course) => (
            <article key={course.code} className="course-card">
              <header className="course-header">
                <div className="course-identity">
                  <span className="course-code">{course.code}</span>
                  <span className="course-name">{course.name}</span>
                </div>
                <span className="attendance-pill">{course.attendance}%</span>
              </header>
              <div className="course-body">
                <div className="progress-meta-row">
                  <span className="progress-title-text">Course Attendance</span>
                  <span className="progress-fraction-text">
                    {course.attended} / {course.totalLectures} Lectures
                  </span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${course.attendance}%` }}
                  ></div>
                </div>
                <div className="stats-pair-grid">
                  <div className="stat-metric-box">
                    <span className="stat-label-black">Total Lectures</span>
                    <span className="stat-val-black">{course.totalLectures}</span>
                  </div>
                  <div className="stat-metric-box">
                    <span className="stat-label-black">Attended</span>
                    <span className="stat-val-black">{course.attended}</span>
                  </div>
                </div>
                <div className="course-footer-notes">
                  <span className={course.isSafe ? 'absence-safe' : 'absence-warning'}>
                    &bull; {course.statusNote}
                  </span>
                  <span>{course.credits}</span>
                </div>
              </div>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}
