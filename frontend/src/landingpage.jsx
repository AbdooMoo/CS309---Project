import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth, getHomePathForRole } from './context/AuthContext';
import { coursesApi, sessionsApi, attendanceApi } from './services/api';
import SignOutConfirmModal from './components/SignOutConfirmModal';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  Clock3,
  Fingerprint,
  GraduationCap,
  LockKeyhole,
  Menu,
  QrCode,
  ScanLine,
  Search,
  ShieldCheck,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react';
import './landingpage.css';

const demoCourses = [
  { id: 'cs301', code: 'CS 301', name: 'Web Basics', sessions: 24, rate: '94%' },
  { id: 'cs305', code: 'CS 305', name: 'Data Structures', sessions: 18, rate: '91%' },
  { id: 'cs307', code: 'CS 307', name: 'Database Systems', sessions: 21, rate: '89%' },
  { id: 'cs309', code: 'CS 309', name: 'Software Engineering', sessions: 20, rate: '92%' },
  { id: 'math204', code: 'MATH 204', name: 'Linear Algebra', sessions: 16, rate: '87%' },
];

const portals = [
  {
    role: 'student',
    title: 'Student portal',
    description: 'Check in with a QR code, review your attendance, and keep your digital student ID close.',
    link: '/student-dashboard',
    action: 'Go to Student Portal',
    icon: GraduationCap,
    tone: 'rose',
  },
  {
    role: 'instructor',
    title: 'Instructor portal',
    description: 'Start attendance windows, share expiring QR codes, and follow check-ins as they happen.',
    link: '/instructor-dashboard',
    action: 'Go to Instructor Portal',
    icon: ScanLine,
    tone: 'gold',
  },
  {
    role: 'admin',
    title: 'Admin portal',
    description: 'See department-wide attendance insights, manage courses, and review audit activity.',
    link: '/admin-dashboard',
    action: 'Go to Admin Portal',
    icon: BarChart3,
    tone: 'sage',
  },
];

const features = [
  {
    title: 'Course & session management',
    description: 'Keep lectures, labs, and sections organized in one clear place.',
    icon: BookOpen,
  },
  {
    title: 'Time-limited QR check-in',
    description: 'Rotating attendance codes expire automatically to help prevent remote sharing.',
    icon: Clock3,
  },
  {
    title: 'Duplicate entry blocking',
    description: 'Smart validation makes sure every student checks in only once per session.',
    icon: Fingerprint,
  },
  {
    title: 'Attendance history & analytics',
    description: 'Follow participation in real time and export dependable attendance records.',
    icon: BarChart3,
  },
];

const reviews = [
  {
    quote: 'Scanning the QR code takes two seconds as I walk into the hall—no more waiting for a paper sheet to reach the back row.',
    name: 'Mariam Hassan',
    course: 'Computer Science · Year 3',
  },
  {
    quote: 'Having my digital student ID and attendance percentage in one place saves me from guessing how many labs I have left.',
    name: 'Omar Abdelrahman',
    course: 'Mathematics · Year 2',
  },
  {
    quote: 'Even in a packed auditorium, check-in is instant and I get immediate confirmation that my attendance was counted.',
    name: 'Salma Reda',
    course: 'Physics · Year 4',
  },
];

function Brand({ light = false }) {
  return (
    <Link className={`brand${light ? ' brand-light' : ''}`} to="/" aria-label="UniTrack home">
      <span className="brand-mark"><QrCode size={21} strokeWidth={2.2} /></span>
      <span className="brand-copy">
        <strong>UniTrack</strong>
        <small>SMART ATTENDANCE &amp; DIGITAL ID</small>
      </span>
    </Link>
  );
}

function QrPattern() {
  const cells = [
    '11111010110111111',
    '10001001100100001',
    '10101011010101011',
    '10001000100100001',
    '11111010110111111',
    '00000011001000000',
    '10110100101101101',
    '01101111010010110',
    '11010001101101001',
    '00101110010110110',
    '11100101111001011',
    '00000010100111000',
    '11111001101011101',
    '10001011011000110',
    '10101000101110101',
    '10001011000101100',
    '11111001011010011',
  ];

  return (
    <svg className="qr-pattern" viewBox="0 0 17 17" role="img" aria-label="Sample attendance QR code">
      <rect width="17" height="17" fill="#fff" />
      {cells.flatMap((row, y) =>
        [...row].map((cell, x) => (cell === '1' ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" /> : null))
      )}
    </svg>
  );
}

function LandingPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [selectedCourses, setSelectedCourses] = useState([]);
  const [courseSearch, setCourseSearch] = useState('');
  const [appliedCourseSearch, setAppliedCourseSearch] = useState('');
  const [searchedCourses, setSearchedCourses] = useState(null);
  const [searchingCourses, setSearchingCourses] = useState(false);
  const [courseSearchError, setCourseSearchError] = useState('');
  const [reportPreviewOpen, setReportPreviewOpen] = useState(false);
  const [heroSession, setHeroSession] = useState({ code: 'CS 301', name: 'WEB BASICS', checkedIn: 0 });
  const [previewSeconds, setPreviewSeconds] = useState(15);
  const [demoOpen, setDemoOpen] = useState(false);
  const [demoSeconds, setDemoSeconds] = useState(60);
  const [checkedIn, setCheckedIn] = useState(false);
  const [showDuplicate, setShowDuplicate] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      sessionsApi.getAll().catch(() => []),
      attendanceApi.getAll().catch(() => []),
    ]).then(([dbSessions, dbRecords]) => {
      if (!active) return;
      const sessionsArr = Array.isArray(dbSessions) ? dbSessions : [];
      const recordsArr = Array.isArray(dbRecords) ? dbRecords : [];

      const activeSess = sessionsArr.find((s) => s.status === 'Live') || sessionsArr[0];
      if (activeSess) {
        const count = recordsArr.filter((r) => String(r.sessionId) === String(activeSess._id)).length;
        setHeroSession({
          code: activeSess.courseCode,
          name: activeSess.courseName.toUpperCase(),
          checkedIn: count,
        });
      } else {
        setHeroSession((prev) => ({ ...prev, checkedIn: recordsArr.length }));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setPreviewSeconds((current) => (current <= 1 ? 15 : current - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!demoOpen) return undefined;
    const timer = window.setInterval(() => {
      setDemoSeconds((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [demoOpen]);

  useEffect(() => {
    if (demoSeconds === 0) setDemoOpen(false);
  }, [demoSeconds]);

  useEffect(() => {
    if (!showLogoutConfirm) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setShowLogoutConfirm(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showLogoutConfirm]);

  const toggleCourse = (id) => {
    setSelectedCourses((current) => {
      const next = current.includes(id)
        ? current.filter((courseId) => courseId !== id)
        : [...current, id];
      if (next.length === 0) setReportPreviewOpen(false);
      return next;
    });
  };

  const startDemo = () => {
    setDemoSeconds(60);
    setCheckedIn(false);
    setShowDuplicate(false);
    setDemoOpen(true);
  };

  const formatTime = (seconds) => `00:${String(seconds).padStart(2, '0')}`;
  const canOpenPortal = (role) => !user || user.role === role;
  const executeCourseSearch = async (nextQuery) => {
    const trimmed = String(nextQuery || '').trim();
    if (!trimmed) {
      setSearchedCourses(null);
      setAppliedCourseSearch('');
      setCourseSearchError('');
      return;
    }
    setSearchingCourses(true);
    setCourseSearchError('');
    try {
      const dbCourses = await coursesApi.getAll({ search: trimmed });
      const list = Array.isArray(dbCourses) ? dbCourses : [];
      const demoByCode = new Map(
        demoCourses.map((c) => [String(c.code || '').replace(/\s+/g, '').toUpperCase(), c])
      );
      const mapped = list.map((c) => {
        const normCode = String(c.code || '').replace(/\s+/g, '').toUpperCase();
        const existing = demoByCode.get(normCode);
        if (existing) return existing;
        return {
          id: c._id || normCode,
          code: c.code,
          name: c.name,
          rate: '90%',
        };
      });
      setSearchedCourses(mapped);
      setAppliedCourseSearch(trimmed);
    } catch (error) {
      setCourseSearchError(error?.message || 'Failed to search courses.');
    } finally {
      setSearchingCourses(false);
    }
  };

  const filteredCourses = searchedCourses !== null ? searchedCourses : demoCourses;
  const selectedDemoCourses = demoCourses.filter((course) => selectedCourses.includes(course.id));

  return (
    <div className="landing-page">
      <header className="site-header">
        <div className="header-inner">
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
          <nav className={`main-nav${mobileMenuOpen ? ' nav-open' : ''}`} aria-label="Main navigation">
            <a href="#features" onClick={() => setMobileMenuOpen(false)}>Features</a>
            <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)}>How it works</a>
            <a href="#reviews" onClick={() => setMobileMenuOpen(false)}>Reviews</a>
            <a className="nav-report-link" href="#report-builder" onClick={() => setMobileMenuOpen(false)}>
              Report builder
              <span className="cart-count" aria-label={`${selectedCourses.length} selected courses`}>{selectedCourses.length}</span>
            </a>
          </nav>
          <div className="header-actions">
            {user ? (
              <>
                <Link className="button button-outline button-small" to={getHomePathForRole(user.role)}>
                  My Portal
                </Link>
                <button
                  type="button"
                  className="button button-primary button-small"
                  onClick={() => setShowLogoutConfirm(true)}
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link className="button button-outline button-small" to="/register">Sign up</Link>
                <Link className="button button-primary button-small" to="/login">Sign in <ArrowUpRight size={15} /></Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <section className="hero-section">
          <div className="hero-inner content-width">
            <div className="hero-copy">
              <div className="eyebrow"><span className="eyebrow-dot" /> FACULTY OF SCIENCE <span className="eyebrow-separator">•</span> SMART ATTENDANCE SYSTEM</div>
              <h1>Attendance,<br /><em>without the paper.</em></h1>
              <p className="hero-description">
                Replace paper attendance sheets with digital class sessions. Instructors open a timed
                attendance window, students check in via dynamic QR codes, and verified records sync
                instantly to course dashboards.
              </p>
              <div className="hero-actions">
                <Link className="button button-primary button-large" to="/register">Get started <ArrowRight size={17} /></Link>
                <a className="button button-quiet button-large" href="#portals">Explore portals <ArrowDown size={16} /></a>
              </div>
              <div className="hero-proof">
                <div className="avatar-stack" aria-hidden="true">
                  <span>M</span><span>O</span><span>S</span><span><UsersRound size={15} /></span>
                </div>
                <span>Made for the rhythm of campus life</span>
              </div>
            </div>

            <div className="hero-visual" aria-label="Live attendance preview">
              <div className="visual-orbit orbit-one" />
              <div className="visual-orbit orbit-two" />
              <div className="session-preview">
                <div className="preview-topline">
                  <span className="live-status"><span /> SESSION LIVE</span>
                  <span className="secure-label"><LockKeyhole size={12} /> Verified</span>
                </div>
                <div className="preview-course">
                  <div>
                    <span className="preview-course-code">{heroSession.code} · {heroSession.name}</span>
                    <h2>Attendance check-in</h2>
                    <p>Dynamic code · refreshes automatically</p>
                  </div>
                  <div className="preview-icon"><ScanLine size={20} /></div>
                </div>
                <div className="preview-checkin">
                  <div className="preview-qr"><QrPattern /></div>
                  <div className="preview-expiry">
                    <span>CODE EXPIRES IN</span>
                    <strong>{formatTime(previewSeconds)}</strong>
                    <div className="expiry-track"><span style={{ width: `${(previewSeconds / 15) * 100}%` }} /></div>
                    <small><ShieldCheck size={13} /> Secure for this class only</small>
                  </div>
                </div>
                <div className="preview-footer"><span><UsersRound size={14} /> {heroSession.checkedIn} checked in</span><span className="preview-live-pulse" /> Updating live</div>
              </div>
              <div className="digital-id-card">
                <div className="id-card-heading"><span>FACULTY OF SCIENCE</span><ShieldCheck size={16} /></div>
                <div className="id-card-body">
                  <div className="student-avatar"><UserRound size={27} /></div>
                  <div><strong>Youssef Adel</strong><span>Computer Science</span></div>
                </div>
                <div className="id-card-number"><span>STUDENT ID</span><strong>2024 · 03184</strong></div>
                <div className="id-verified"><CheckCircle2 size={13} /> VERIFIED STUDENT</div>
              </div>
              <div className="verified-float"><span><Check size={14} /></span> Check-in verified</div>
            </div>
          </div>
          <div className="hero-bottom-rule content-width"><span>SMARTER CLASSROOMS START HERE</span><span>SCROLL TO EXPLORE ↓</span></div>
        </section>

        <section className="portals-section section-pad" id="portals">
          <div className="content-width">
            <div className="section-heading heading-centered">
              <span className="section-kicker">ONE CAMPUS, EVERY ROLE</span>
              <h2>Navigate anywhere.</h2>
              <p>Choose your destination and explore UniTrack without signing in first.</p>
            </div>
            <div className="portal-grid">
              {portals.map((portal, index) => {
                const allowed = canOpenPortal(portal.role);
                return (
                  <article
                    className={`portal-card portal-${portal.tone}${allowed ? '' : ' portal-card-locked'}`}
                    key={portal.link}
                  >
                    <div className="portal-card-top"><span className="portal-icon"><portal.icon size={22} /></span><span className="portal-number">0{index + 1}</span></div>
                    <h3>{portal.title}</h3>
                    <p>{portal.description}</p>
                    {allowed ? (
                      <Link to={portal.link} className="text-link">{portal.action}<ArrowRight size={16} /></Link>
                    ) : (
                      <span className="text-link portal-link-locked" aria-disabled="true">
                        {portal.action}<ArrowRight size={16} />
                      </span>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="features-section section-pad" id="features">
          <div className="content-width features-layout">
            <div className="section-heading feature-intro">
              <span className="section-kicker">LESS PAPER. MORE PRESENCE.</span>
              <h2>Everything attendance should be.</h2>
              <p>From the first scan to the final report, every step is designed around the way your faculty teaches.</p>
              <a className="text-link" href="#how-it-works">See how it works <ArrowRight size={16} /></a>
            </div>
            <div className="feature-grid">
              {features.map((feature) => (
                <article className="feature-item" key={feature.title}>
                  <span className="feature-icon"><feature.icon size={20} /></span>
                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="report-section section-pad" id="report-builder">
          <div className="content-width report-layout">
            <div className="report-intro">
              <span className="section-kicker">THE COURSE REPORT BUILDER</span>
              <h2>All your classes.<br /><em>One clear picture.</em></h2>
              <p>Try adding sample courses below to see how UniTrack combines attendance records into one report.</p>
              <div className="report-assurance"><ShieldCheck size={15} /> Sample preview only · nothing saved to database</div>
            </div>
            <div className="report-builder-card">
              <div className="builder-header">
                <div><span className="builder-overline">INTERACTIVE DEMO · SAMPLE COURSES</span><h3>Build a report</h3></div>
                <span className="builder-counter">{selectedCourses.length} selected</span>
              </div>
              <form
                className="builder-search-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  executeCourseSearch(courseSearch);
                }}
              >
                <div className="builder-search">
                  <Search className="builder-search-icon" size={13} aria-hidden="true" />
                  <input
                    type="text"
                    className="builder-search-input"
                    placeholder="Search by course name or code..."
                    aria-label="Search courses by name or code"
                    value={courseSearch}
                    onChange={(event) => setCourseSearch(event.target.value)}
                  />
                  {courseSearch && (
                    <button
                      type="button"
                      className="builder-search-clear"
                      onClick={() => {
                        setCourseSearch('');
                        if (appliedCourseSearch) executeCourseSearch('');
                      }}
                      aria-label="Clear course search"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  className="button button-primary button-small builder-search-submit"
                  disabled={searchingCourses}
                >
                  {searchingCourses ? '...' : 'Search'}
                </button>
              </form>
              {courseSearchError && (
                <div className="course-empty"><span>{courseSearchError}</span></div>
              )}
              <div className="course-list">
                {filteredCourses.length > 0 ? (
                  filteredCourses.map((course) => {
                    const selected = selectedCourses.includes(course.id);
                    return (
                      <div className={`course-row${selected ? ' course-selected' : ''}`} key={course.id}>
                        <div className="course-symbol"><BookOpen size={13} /></div>
                        <div className="course-row-copy"><strong>{course.code}</strong><span>{course.name}</span></div>
                        <div className="course-stat"><strong>{course.rate}</strong><span>attendance</span></div>
                        <button
                          type="button"
                          className={`course-toggle${selected ? ' toggle-selected' : ''}`}
                          onClick={() => toggleCourse(course.id)}
                          aria-pressed={selected}
                        >
                          {selected ? <><Check size={12} /> Added</> : 'Add to report'}
                        </button>
                      </div>
                    );
                  })
                ) : (
                  <div className="course-empty">
                    <span>No courses match "{appliedCourseSearch}".</span>
                  </div>
                )}
              </div>
              <div className="builder-footer">
                <span><span className="builder-dot" /> {selectedCourses.length ? 'Sample selection ready to preview' : 'Click “Add to report” on any sample course'}</span>
                <button
                  type="button"
                  className={`button button-primary builder-submit${selectedCourses.length === 0 ? ' button-disabled' : ''}`}
                  disabled={selectedCourses.length === 0}
                  onClick={() => setReportPreviewOpen(true)}
                >
                  Preview sample report <ArrowRight size={15} />
                </button>
              </div>
              {reportPreviewOpen && selectedDemoCourses.length > 0 && (
                <div className="demo-feedback success-feedback">
                  <CheckCircle2 size={16} />
                  <span>
                    Demo preview ready for {selectedDemoCourses.map((c) => c.code).join(', ')} · local test only (not saved to database)
                  </span>
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="demo-section section-pad" id="how-it-works">
          <div className="content-width">
            <div className="section-heading heading-centered">
              <span className="section-kicker">SEE IT IN ACTION</span>
              <h2>From open session to checked in.</h2>
              <p>A little preview of the instructor-to-student flow.</p>
            </div>
            <div className="flow-card">
              <div className="flow-panel instructor-panel">
                <div className="flow-panel-heading"><span className="flow-step">01</span><div><span>INSTRUCTOR VIEW</span><h3>Start the session</h3></div><div className="flow-heading-icon"><QrCode size={19} /></div></div>
                <p>Open a timed window for CS 301. Students can scan while the code is live.</p>
                <div className={`demo-code-area${demoOpen ? ' code-active' : ''}`}>
                  <div className="demo-code-icon">{demoOpen ? <QrPattern /> : <QrCode size={36} />}</div>
                  <div><strong>{demoOpen ? 'CS 301 · SESSION OPEN' : 'No active session'}</strong><span>{demoOpen ? `Code expires in ${formatTime(demoSeconds)}` : 'Your class is ready when you are'}</span></div>
                  {demoOpen && <span className="demo-live-dot" />}
                </div>
                <button className="button button-primary demo-open-button" type="button" onClick={startDemo}>
                  {demoOpen ? 'Restart 60s attendance window' : 'Open 60s attendance window'} <ArrowRight size={16} />
                </button>
              </div>
              <div className="flow-divider"><span><ArrowRight size={16} /></span></div>
              <div className="flow-panel student-panel">
                <div className="flow-panel-heading"><span className="flow-step">02</span><div><span>STUDENT VIEW</span><h3>Scan and you’re in</h3></div><div className="flow-heading-icon"><ScanLine size={19} /></div></div>
                <p>Scan the current class code. Your check-in is verified against your student ID.</p>
                <div className={`student-checkin-preview${checkedIn ? ' checkin-success' : ''}`}>
                  <div className="mini-avatar"><UserRound size={21} /></div>
                  <div className="checkin-student-copy"><strong>Youssef Adel</strong><span>Student · CS 301</span></div>
                  {checkedIn && <span className="checkin-tick"><Check size={14} /></span>}
                </div>
                <button
                  className="button button-outline demo-scan-button"
                  type="button"
                  disabled={!demoOpen}
                  onClick={() => {
                    if (checkedIn) setShowDuplicate(true);
                    else setCheckedIn(true);
                  }}
                >
                  <ScanLine size={16} /> {checkedIn ? 'Simulate another scan' : 'Simulate QR scan & check-in'}
                </button>
                {!demoOpen && <span className="scan-hint">Open an attendance window first</span>}
                {checkedIn && !showDuplicate && <div className="demo-feedback success-feedback"><CheckCircle2 size={16} /> Check-in verified · attendance recorded</div>}
                {showDuplicate && <div className="demo-feedback duplicate-feedback"><ShieldCheck size={16} /> Duplicate entry blocked · already checked in</div>}
              </div>
            </div>
          </div>
        </section>

        <section className="reviews-section section-pad" id="reviews">
          <div className="content-width">
            <div className="review-heading-row">
              <div className="section-heading"><span className="section-kicker">BETTER CLASSROOM ROUTINES</span><h2>Students say it best.</h2></div>
              <div className="review-rating"><span aria-label="5 out of 5 stars">★★★★★</span><strong>4.9 / 5</strong><small>Student experience</small></div>
            </div>
            <div className="review-grid">
              {reviews.map((review, index) => (
                <article className="review-card" key={`${review.name}-${index}`}>
                  <div className="review-stars" aria-label="5 out of 5 stars">★★★★★</div>
                  <blockquote>“{review.quote}”</blockquote>
                  <div className="review-author"><span className="review-avatar">{review.name.charAt(0)}</span><div><strong>{review.name}</strong><span>{review.course}</span></div><CheckCircle2 className="review-verified" size={16} aria-label="Verified student" /></div>
                </article>
              ))}
            </div>
            <p className="review-note">Student feedback from Faculty of Science attendance sessions.</p>
          </div>
        </section>

        <section className="final-cta-section">
          <div className="content-width final-cta">
            <div><span className="section-kicker">YOUR NEXT CLASS, MADE SIMPLE</span><h2>Ready to leave the paper behind?</h2><p>Take a look around UniTrack and see what a smoother class day feels like.</p></div>
            <div className="final-cta-actions">
              {user ? (
                <Link className="button button-light" to={getHomePathForRole(user.role)}>
                  Go to my portal <ArrowRight size={16} />
                </Link>
              ) : (
                <>
                  <Link className="button button-light" to="/register">Create an account <ArrowRight size={16} /></Link>
                  <Link className="final-signin" to="/login">Already have an account? Sign in</Link>
                </>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="content-width footer-main">
          <div className="footer-brand"><Brand light /><p>A smarter attendance experience<br />for the Faculty of Science.</p></div>
          <div className="footer-links">
            <div>
              <span>EXPLORE</span>
              <Link to="/login">Sign in</Link>
              <Link to="/register">Sign up</Link>
              {canOpenPortal('student') ? (
                <Link to="/student-dashboard">Student portal</Link>
              ) : (
                <span className="footer-link-disabled" aria-disabled="true">Student portal</span>
              )}
            </div>
            <div>
              <span>MORE</span>
              {canOpenPortal('instructor') ? (
                <Link to="/instructor-dashboard">Instructor portal</Link>
              ) : (
                <span className="footer-link-disabled" aria-disabled="true">Instructor portal</span>
              )}
              {canOpenPortal('admin') ? (
                <Link to="/admin-dashboard">Admin portal</Link>
              ) : (
                <span className="footer-link-disabled" aria-disabled="true">Admin portal</span>
              )}
              <Link to="/reports-builder">Report builder</Link>
            </div>
          </div>
        </div>
        <div className="content-width footer-bottom"><span>© {new Date().getFullYear()} UniTrack · Faculty of Science</span><span>Built for a better class day <span className="footer-heart">✦</span></span></div>
      </footer>

      <SignOutConfirmModal
        open={showLogoutConfirm}
        onCancel={() => setShowLogoutConfirm(false)}
        onConfirm={() => {
          setShowLogoutConfirm(false);
          logout();
          navigate('/');
        }}
      />
    </div>
  );
}

export default LandingPage;
