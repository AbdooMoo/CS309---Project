import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  LayoutDashboard,
  CreditCard,
  BookOpen,
  ClipboardCheck,
  QrCode,
  Bell,
  MessageSquare,
  UserCheck,
  Settings,
  GraduationCap,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  Home,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart, normalizeCartCode } from '../../context/CartContext';
import { authApi, coursesApi, sessionsApi, attendanceApi, reviewsApi, usersApi } from '../../services/api';
import SignOutConfirmModal from '../../components/SignOutConfirmModal';
import Pagination, { usePagination } from '../../components/Pagination';
import { processProfileImage, ALLOWED_IMAGE_ACCEPT } from '../../utils/imageUpload';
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
  { key: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard, group: 'main' },
  { key: 'digital-id', label: 'My Digital ID', Icon: CreditCard, group: 'main' },
  { key: 'courses', label: 'My Courses', Icon: BookOpen, group: 'main' },
  { key: 'attendance', label: 'Attendance', Icon: ClipboardCheck, group: 'main' },
  { key: 'scan-qr', label: 'Scan QR Code', Icon: QrCode, group: 'main' },
  { key: 'notifications', label: 'Notifications', Icon: Bell, group: 'main' },
  { key: 'reviews', label: 'Reviews', Icon: MessageSquare, group: 'main' },
  { key: 'my-profile', label: 'My Profile', Icon: UserCheck, group: 'account' },
  { key: 'settings', label: 'Settings', Icon: Settings, group: 'account' },
];

function computeStudentEnrollmentAttendance({
  enrolledCodes,
  enrollmentDates,
  sessionsArr,
  recordsArr,
}) {
  const enrolledSet = new Set(
    (Array.isArray(enrolledCodes) ? enrolledCodes : [])
      .map((c) => String(c || '').trim().toUpperCase())
      .filter(Boolean)
  );
  const datesMap = enrollmentDates && typeof enrollmentDates === 'object' ? enrollmentDates : {};

  const getEnrolledAtMs = (code) => {
    const raw = datesMap[code];
    if (!raw) return 0;
    const ms = new Date(raw).getTime();
    return Number.isFinite(ms) ? ms : 0;
  };

  const enrolledRecords = recordsArr.filter((r) => {
    const code = String(r.courseCode || '').trim().toUpperCase();
    if (!enrolledSet.has(code)) return false;
    if (r.status === 'Absent') {
      const enrolledAtMs = getEnrolledAtMs(code);
      const recordMs = r.checkedInAt ? new Date(r.checkedInAt).getTime() : 0;
      if (enrolledAtMs > 0 && recordMs > 0 && recordMs < enrolledAtMs) {
        return false;
      }
    }
    return true;
  });

  const recordBySessionId = new Map();
  enrolledRecords.forEach((r) => {
    const sid = String(r.sessionId || '');
    if (sid) recordBySessionId.set(sid, r);
  });

  const countedSessions = sessionsArr.filter((s) => {
    const code = String(s.courseCode || '').trim().toUpperCase();
    if (!enrolledSet.has(code)) return false;
    const sid = String(s._id || s.id || '');
    const rec = recordBySessionId.get(sid);
    const enrolledAtMs = getEnrolledAtMs(code);
    const sessionMs = s.createdAt ? new Date(s.createdAt).getTime() : 0;
    if (rec) {
      if (rec.status !== 'Absent') return true;
      return !enrolledAtMs || !sessionMs || sessionMs >= enrolledAtMs;
    }
    if (s.status === 'Live') return false;
    return !enrolledAtMs || !sessionMs || sessionMs >= enrolledAtMs;
  });

  return {
    enrolledSet,
    enrolledRecords,
    recordBySessionId,
    countedSessions,
  };
}

function requestBrowserLocationAccess() {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    try {
      navigator.geolocation.getCurrentPosition(done, done, {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 60000,
      });
    } catch {
      done();
    }
  });
}

export default function Profile({ onNavigateHome, onLogout }) {
  const { user, logout, updateUser } = useAuth();
  const { cartCodes, cartCount, isInCart, toggleCartCourse, clearCart, cartBusyCode } = useCart();
  const [searchParams, setSearchParams] = useSearchParams();
  const favSavingRef = useRef(false);
  const [activeView, setActiveView] = useState('dashboard');
  const [photoPreview, setPhotoPreview] = useState(user?.profilePicture || null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [catalogCourses, setCatalogCourses] = useState([]);
  const [rawSessions, setRawSessions] = useState([]);
  const [enrollBusyCode, setEnrollBusyCode] = useState('');
  const [enrollFeedback, setEnrollFeedback] = useState('');
  const [liveSessions, setLiveSessions] = useState([]);
  const [selectedSessionId, setSelectedSessionId] = useState('');
  const [qrCodeInput, setQrCodeInput] = useState('');
  const [attendanceHistory, setAttendanceHistory] = useState([]);
  const [rawRecords, setRawRecords] = useState([]);
  const [liveCheckedIn, setLiveCheckedIn] = useState(false);
  const [scanStatus, setScanStatus] = useState('idle');
  const [scanMessage, setScanMessage] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [filterCourse, setFilterCourse] = useState('all');
  const [courseSearch, setCourseSearch] = useState('');
  const [appliedCourseSearch, setAppliedCourseSearch] = useState('');
  const [searchCourseResults, setSearchCourseResults] = useState(null);
  const [searchActivityResults, setSearchActivityResults] = useState(null);
  const [searchingCourses, setSearchingCourses] = useState(false);
  const [courseSearchError, setCourseSearchError] = useState('');
  const [favoriteCourses, setFavoriteCourses] = useState(() =>
    Array.isArray(user?.favoriteCourses) ? user.favoriteCourses : []
  );
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [reviewCourse, setReviewCourse] = useState('');
  const [userRating, setUserRating] = useState(0);
  const [userComment, setUserComment] = useState('');
  const [reviews, setReviews] = useState([]);
  const [reviewFeedback, setReviewFeedback] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [allMarkedRead, setAllMarkedRead] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [settingsForm, setSettingsForm] = useState({ emailNotif: true, sessionAlerts: true, darkMode: false, language: 'English' });
  const [profileForm, setProfileForm] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
  });
  const [profileSavedMsg, setProfileSavedMsg] = useState('');

  const studentName = user?.fullName || profileForm.fullName || 'Student';
  const studentId = user?.universityId || 'Not assigned';
  const department = user?.department || 'Computer Science';
  const academicLevel = user?.academicYear || '3rd Academic Level';

  const fetchCanonicalUser = useCallback(async () => {
    const id = user?._id;
    const isMongoId = typeof id === 'string' && /^[a-f\d]{24}$/i.test(id);
    if (isMongoId) {
      return usersApi.getById(id, user?.email);
    }
    if (user?.email) {
      const res = await authApi.me();
      return res?.user || null;
    }
    return null;
  }, [user?._id, user?.email]);

  useEffect(() => {
    let active = true;
    if (!user?._id && !user?.email) return undefined;
    fetchCanonicalUser()
      .then((freshUser) => {
        if (!active || !freshUser) return;
        updateUser(freshUser);
        setProfileForm({
          fullName: freshUser.fullName || '',
          phone: freshUser.phone || '',
        });
        if (freshUser.profilePicture) {
          setPhotoPreview(freshUser.profilePicture);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?._id, user?.email, fetchCanonicalUser]);

  const loadStudentData = useCallback(async () => {
    try {
      const [dbCourses, dbSessions, dbRecords, dbReviews, freshUser] = await Promise.all([
        coursesApi.getAll(),
        sessionsApi.getAll(),
        attendanceApi.getAll(`?studentId=${encodeURIComponent(studentId)}`),
        reviewsApi.getAll(),
        user?._id || user?.email ? fetchCanonicalUser().catch(() => null) : Promise.resolve(null),
      ]);

      if (freshUser) {
        const nextCodes = Array.isArray(freshUser.enrolledCourses) ? freshUser.enrolledCourses : [];
        const prevCodes = Array.isArray(user?.enrolledCourses) ? user.enrolledCourses : [];
        const nextDates = freshUser.enrollmentDates || {};
        const prevDates = user?.enrollmentDates || {};
        const nextFavs = Array.isArray(freshUser.favoriteCourses) ? freshUser.favoriteCourses : [];
        const prevFavs = Array.isArray(user?.favoriteCourses) ? user.favoriteCourses : [];
        if (!favSavingRef.current) {
          setFavoriteCourses((prev) =>
            JSON.stringify(prev) === JSON.stringify(nextFavs) ? prev : nextFavs
          );
        }
        if (
          !favSavingRef.current &&
          (freshUser._id !== user?._id ||
            JSON.stringify(nextCodes) !== JSON.stringify(prevCodes) ||
            JSON.stringify(nextDates) !== JSON.stringify(prevDates) ||
            JSON.stringify(nextFavs) !== JSON.stringify(prevFavs))
        ) {
          updateUser(freshUser);
        }
      }

      const sessionsArr = Array.isArray(dbSessions) ? dbSessions : [];
      const recordsArr = Array.isArray(dbRecords) ? dbRecords : [];
      const coursesArr = Array.isArray(dbCourses) ? dbCourses : [];
      const activeEnrolledList = Array.isArray(freshUser?.enrolledCourses)
        ? freshUser.enrolledCourses
        : Array.isArray(user?.enrolledCourses)
          ? user.enrolledCourses
          : [];
      const activeEnrollmentDates =
        freshUser?.enrollmentDates || user?.enrollmentDates || {};

      const {
        enrolledSet: activeEnrolledCodes,
        enrolledRecords,
        recordBySessionId,
        countedSessions,
      } = computeStudentEnrollmentAttendance({
        enrolledCodes: activeEnrolledList,
        enrollmentDates: activeEnrollmentDates,
        sessionsArr,
        recordsArr,
      });

      setRawSessions(sessionsArr);
      setRawRecords(recordsArr);

      const mappedCourses = coursesArr.map((c) => {
        const code = String(c.code || '').trim().toUpperCase();
        const courseSessions = countedSessions.filter(
          (s) => String(s.courseCode || '').trim().toUpperCase() === code
        );
        const total = courseSessions.length;
        const courseRecords = enrolledRecords.filter(
          (r) => String(r.courseCode || '').trim().toUpperCase() === code
        );
        const attended = courseRecords.filter(
          (r) => r.status === 'Present' || r.status === 'Late'
        ).length;
        const attendance = total > 0 ? Math.min(100, Math.round((attended / total) * 100)) : 0;
        let statusNote = 'No sessions held yet';
        if (total > 0) {
          statusNote = attendance >= 75 ? 'Safe: Good standing' : 'Warning: Below 75% threshold';
        }
        return {
          code: c.code,
          name: c.name,
          department: c.department || 'Computer Science',
          schedule: c.schedule || '',
          hall: c.hall || '',
          section: c.section || '',
          instructor: c.instructorName || 'Faculty Staff',
          attendance,
          totalLectures: total,
          attended,
          credits: '3 Cr',
          statusNote,
          isSafe: total === 0 || attendance >= 75,
        };
      });
      setCatalogCourses(mappedCourses);
      const enrolledMapped = mappedCourses.filter((c) =>
        activeEnrolledCodes.has(String(c.code || '').trim().toUpperCase())
      );
      const defaultReviewSource = enrolledMapped.length > 0 ? enrolledMapped : mappedCourses;
      if (defaultReviewSource.length > 0) {
        setReviewCourse((prev) => prev || `${defaultReviewSource[0].code} – ${defaultReviewSource[0].name}`);
      }

      const active = sessionsArr.filter((s) => s.status === 'Live');
      setLiveSessions(active);
      setSelectedSessionId((prev) => {
        if (prev && active.some((s) => s._id === prev)) return prev;
        return active[0]?._id || '';
      });

      const recordedRows = enrolledRecords.map((r) => ({
        course: r.courseCode,
        date: r.checkedInAt
          ? new Date(r.checkedInAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
          : 'Today',
        session: r.verificationMethod || 'QR Scan',
        status: r.status || 'Present',
        sortMs: r.checkedInAt ? new Date(r.checkedInAt).getTime() : 0,
      }));
      const missedClosedRows = countedSessions
        .filter((s) => s.status !== 'Live' && !recordBySessionId.has(String(s._id || s.id || '')))
        .map((s) => ({
          course: s.courseCode,
          date: s.createdAt
            ? new Date(s.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
            : s.date || 'Recent',
          session: s.topic || s.sessionType || 'Closed Session',
          status: 'Absent',
          sortMs: s.createdAt ? new Date(s.createdAt).getTime() : 0,
        }));
      const mappedHistory = [...recordedRows, ...missedClosedRows].sort(
        (a, b) => b.sortMs - a.sortMs
      );
      setAttendanceHistory(mappedHistory);

      const enrolledLive = active.filter((s) =>
        activeEnrolledCodes.has(String(s.courseCode || '').trim().toUpperCase())
      );
      const liveNotifs = enrolledLive.map((s) => ({
        type: 'session',
        title: `Live Session Open: ${s.courseCode}`,
        body: `${s.courseName} · ${s.hall || 'Hall 4'} (Code: ${s.qrToken})`,
        time: `${s.date} · ${s.startTime}`,
        read: allMarkedRead,
      }));
      const recordNotifs = enrolledRecords.slice(0, 5).map((r) => ({
        type: 'success',
        title: `Attendance ${r.status}: ${r.courseCode}`,
        body: `Verified via ${r.verificationMethod || 'QR Scan'}`,
        time: r.checkedInAt
          ? new Date(r.checkedInAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
          : 'Recent',
        read: allMarkedRead,
      }));
      setNotifications([...liveNotifs, ...recordNotifs]);

      if (Array.isArray(dbReviews)) {
        setReviews(dbReviews.filter((r) => r.status === 'Approved'));
      }
    } catch {
      return;
    }
  }, [studentId, allMarkedRead, user?._id, user?.email, user?.enrolledCourses, fetchCanonicalUser, updateUser]);

  const handleToggleCourseEnrollment = async (courseCode, isCurrentlyEnrolled) => {
    if ((!user?._id && !user?.email) || !courseCode || enrollBusyCode) return;
    setEnrollBusyCode(courseCode);
    setEnrollFeedback('');
    const userMeta = {
      email: user?.email,
      universityId: user?.universityId,
      fullName: user?.fullName,
      role: user?.role,
      department: user?.department,
      academicYear: user?.academicYear,
    };
    try {
      const updated = isCurrentlyEnrolled
        ? await usersApi.unenrollCourse(user._id || 'pending', courseCode, userMeta)
        : await usersApi.enrollCourse(user._id || 'pending', courseCode, userMeta);
      updateUser(updated);
      if (isCurrentlyEnrolled) {
        setFavoriteCourses((prev) =>
          prev.filter((c) => String(c).toUpperCase() !== String(courseCode).toUpperCase())
        );
      }
      setEnrollFeedback(
        isCurrentlyEnrolled
          ? `Removed ${courseCode} from your registered courses.`
          : `Successfully enrolled in ${courseCode}.`
      );
      await loadStudentData();
    } catch (error) {
      setEnrollFeedback(error.message || 'Failed to update course enrollment.');
    } finally {
      setEnrollBusyCode('');
    }
  };

  useEffect(() => {
    loadStudentData();
    const timer = window.setInterval(loadStudentData, 5000);
    return () => window.clearInterval(timer);
  }, [loadStudentData]);

  const performQrCheckIn = useCallback(async ({ sessionId, qrToken }) => {
    setScanStatus('scanning');
    setScanMessage('');
    await requestBrowserLocationAccess();
    try {
      const result = await attendanceApi.checkIn({
        sessionId,
        qrToken,
        studentId,
        studentName,
        studentEmail: user?.email || '',
      });
      setScanStatus('success');
      setScanMessage(result.message || 'Your attendance has been recorded.');
      setLiveCheckedIn(true);
      await loadStudentData();
    } catch (error) {
      if (error.message && error.message.toLowerCase().includes('already checked in')) {
        setScanStatus('already');
        setScanMessage(error.message);
        setLiveCheckedIn(true);
      } else {
        setScanStatus('error');
        setScanMessage(error.message || 'Unable to record attendance.');
      }
    }
  }, [studentId, studentName, user?.email, loadStudentData]);

  useEffect(() => {
    const paramSessionId = searchParams.get('sessionId');
    const paramToken = searchParams.get('token');
    if (paramSessionId || paramToken) {
      setActiveView('scan-qr');
      performQrCheckIn({ sessionId: paramSessionId, qrToken: paramToken });
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, performQrCheckIn]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const startCameraScan = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setScanMessage('Camera not available in this browser. Use the session code or active session scan below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 100);

      if ('BarcodeDetector' in window) {
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        const interval = window.setInterval(async () => {
          if (!videoRef.current || !streamRef.current) {
            window.clearInterval(interval);
            return;
          }
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0) {
              const rawValue = codes[0].rawValue || '';
              window.clearInterval(interval);
              stopCamera();
              try {
                const parsed = new URL(rawValue);
                performQrCheckIn({
                  sessionId: parsed.searchParams.get('sessionId'),
                  qrToken: parsed.searchParams.get('token'),
                });
              } catch {
                performQrCheckIn({ qrToken: rawValue });
              }
            }
          } catch {
            return;
          }
        }, 500);
      }
    } catch {
      setScanMessage('Camera permission denied. You can enter the session code or scan the active session below.');
    }
  };

  const saveStudentPhoto = async (dataUrl) => {
    if (!user?._id && !user?.email) {
      setPhotoError('Unable to save: no authenticated student account found.');
      return;
    }

    setPhotoUploading(true);
    setPhotoError('');
    setProfileSavedMsg('');
    try {
      const updated = await usersApi.update(user._id || 'pending', {
        profilePicture: dataUrl,
        email: user?.email,
        universityId: user?.universityId,
      });
      updateUser(updated);
      setPhotoPreview(updated.profilePicture ?? dataUrl);
      setProfileSavedMsg('Profile photo updated.');
    } catch (error) {
      setPhotoError(error.message || 'Failed to save profile photo. Please try again.');
    } finally {
      setPhotoUploading(false);
    }
  };

  const handlePhotoChange = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file || photoUploading) return;

    setPhotoError('');
    setProfileSavedMsg('');

    try {
      const { dataUrl } = await processProfileImage(file);
      setPhotoPreview(dataUrl);
      await saveStudentPhoto(dataUrl);
    } catch (error) {
      setPhotoError(error.message || 'Could not process the selected image.');
    }
  };

  const handleRemovePhoto = async () => {
    if (photoUploading || !photoPreview) return;
    if (!user?._id && !user?.email) {
      setPhotoError('Unable to remove: no authenticated student account found.');
      return;
    }

    setPhotoUploading(true);
    setPhotoError('');
    setProfileSavedMsg('');
    try {
      const updated = await usersApi.update(user._id || 'pending', {
        profilePicture: '',
        email: user?.email,
        universityId: user?.universityId,
      });
      updateUser(updated);
      setPhotoPreview(null);
      setProfileSavedMsg('Profile photo removed.');
    } catch (error) {
      setPhotoError(error.message || 'Failed to remove profile photo. Please try again.');
    } finally {
      setPhotoUploading(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileSavedMsg('');
    if (user?._id || user?.email) {
      try {
        const updated = await usersApi.update(user._id || 'pending', {
          ...profileForm,
          email: user?.email,
          universityId: user?.universityId,
        });
        updateUser(updated);
        setProfileSavedMsg('Profile changes saved to database.');
      } catch (error) {
        setProfileSavedMsg(error.message || 'Could not save profile changes.');
      }
    } else {
      updateUser(profileForm);
      setProfileSavedMsg('Profile changes saved.');
    }
  };

  const handleScanQR = () => {
    if (qrCodeInput.trim()) {
      performQrCheckIn({ qrToken: qrCodeInput.trim() });
      return;
    }
    const targetSession = liveSessions.find((s) => s._id === selectedSessionId) || liveSessions[0];
    if (!targetSession) {
      setScanStatus('error');
      setScanMessage('No live attendance session is currently open. Ask your instructor to start a session or enter the session code.');
      return;
    }
    performQrCheckIn({ sessionId: targetSession._id, qrToken: targetSession.qrToken });
  };

  const saveFavoriteCourses = async (nextList) => {
    const previousList = favoriteCourses;
    setFavoriteCourses(nextList);
    if (!user?._id && !user?.email) return;
    favSavingRef.current = true;
    try {
      const updated = await usersApi.update(user._id || 'pending', {
        favoriteCourses: nextList,
        email: user?.email,
        universityId: user?.universityId,
      });
      if (updated) {
        updateUser(updated);
      }
    } catch (error) {
      setFavoriteCourses(previousList);
      setEnrollFeedback(error?.message || 'Failed to update favorite courses in database.');
    } finally {
      favSavingRef.current = false;
    }
  };

  const toggleFavoriteCourse = (courseCode) => {
    const code = String(courseCode || '').trim().toUpperCase();
    if (!code) return;
    const exists = favoriteCourses.some((c) => String(c).toUpperCase() === code);
    const nextList = exists
      ? favoriteCourses.filter((c) => String(c).toUpperCase() !== code)
      : [...favoriteCourses, code];
    if (nextList.length === 0) {
      setShowFavoritesOnly(false);
    }
    saveFavoriteCourses(nextList);
  };

  const clearFavoriteCourses = () => {
    setShowFavoritesOnly(false);
    saveFavoriteCourses([]);
  };

  const submitReview = async () => {
    if (!userRating || !userComment.trim() || submittingReview) return;
    setReviewFeedback('');
    setSubmittingReview(true);
    try {
      await reviewsApi.create({
        course: reviewCourse,
        session: 'Latest Session',
        rating: userRating,
        comment: userComment.trim(),
        author: `${studentName} (${studentId})`,
        studentId,
      });
      setUserRating(0);
      setUserComment('');
      setReviewFeedback('Review submitted! It is pending admin approval before appearing publicly.');
    } catch (error) {
      setReviewFeedback(error?.message || 'Failed to submit review. Please try again.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const markAllRead = () => {
    setAllMarkedRead(true);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const enrolledCourseCodes = Array.isArray(user?.enrolledCourses)
    ? user.enrolledCourses.map((c) => String(c || '').trim().toUpperCase())
    : [];
  const {
    enrolledSet: enrolledCourseSet,
    enrolledRecords,
    countedSessions: enrolledSessions,
  } = computeStudentEnrollmentAttendance({
    enrolledCodes: enrolledCourseCodes,
    enrollmentDates: user?.enrollmentDates,
    sessionsArr: rawSessions,
    recordsArr: rawRecords,
  });
  const coursesList = catalogCourses.filter((c) =>
    enrolledCourseSet.has(String(c.code || '').trim().toUpperCase())
  );

  const unreadCount = notifications.filter((n) => !n.read).length;
  const totalAttended = enrolledRecords.filter(
    (r) => r.status === 'Present' || r.status === 'Late'
  ).length;
  const totalExcused = enrolledRecords.filter((r) => r.status === 'Excused').length;
  const totalLectures = enrolledSessions.length;
  const totalAbsent = Math.max(0, totalLectures - totalAttended - totalExcused);
  const overallRate = totalLectures > 0 ? Math.min(100, Math.round((totalAttended / totalLectures) * 100)) : 0;

  const effectiveFilterCourse =
    filterCourse === 'all' ||
    enrolledCourseSet.has(String(filterCourse || '').trim().toUpperCase())
      ? filterCourse
      : 'all';

  const filteredHistory = effectiveFilterCourse === 'all'
    ? attendanceHistory
    : attendanceHistory.filter((r) => r.course.includes(effectiveFilterCourse));

  const {
    currentPage: catalogPage,
    setCurrentPage: setCatalogPage,
    paginatedItems: paginatedCatalogCourses,
    totalItems: totalCatalogCourses,
  } = usePagination(catalogCourses, 6, []);

  const {
    currentPage: historyPage,
    setCurrentPage: setHistoryPage,
    paginatedItems: paginatedHistory,
    totalItems: totalHistoryItems,
  } = usePagination(filteredHistory, 8, [effectiveFilterCourse]);

  const {
    currentPage: notifPage,
    setCurrentPage: setNotifPage,
    paginatedItems: paginatedNotifications,
    totalItems: totalNotifications,
  } = usePagination(notifications, 8, []);

  const {
    currentPage: reviewsPage,
    setCurrentPage: setReviewsPage,
    paginatedItems: paginatedReviews,
    totalItems: totalReviews,
  } = usePagination(reviews, 6, []);

  const executeDashboardSearch = async (nextQuery) => {
    const trimmed = String(nextQuery || '').trim();
    if (!trimmed) {
      setSearchCourseResults(null);
      setSearchActivityResults(null);
      setAppliedCourseSearch('');
      setCourseSearchError('');
      return;
    }
    setSearchingCourses(true);
    setCourseSearchError('');
    try {
      const [dbCourses, dbRecords] = await Promise.all([
        coursesApi.getAll({ search: trimmed }),
        attendanceApi.getAll({ studentId, search: trimmed }),
      ]);
      const coursesByCode = new Map(
        coursesList.map((c) => [String(c.code || '').trim().toUpperCase(), c])
      );
      const matchedCourses = (Array.isArray(dbCourses) ? dbCourses : [])
        .map((c) => String(c.code || '').trim().toUpperCase())
        .filter((code) => enrolledCourseSet.has(code))
        .map((code) => coursesByCode.get(code))
        .filter(Boolean);
      const matchedActivity = (Array.isArray(dbRecords) ? dbRecords : [])
        .filter((r) => enrolledCourseSet.has(String(r.courseCode || '').trim().toUpperCase()))
        .map((r) => ({
          course: r.courseCode,
          date: r.checkedInAt ? new Date(r.checkedInAt).toLocaleDateString('en-GB') : 'Today',
          session: r.verificationMethod || 'QR Scan',
          status: r.status || 'Present',
        }));
      setSearchCourseResults(matchedCourses);
      setSearchActivityResults(matchedActivity);
      setAppliedCourseSearch(trimmed);
    } catch (error) {
      setCourseSearchError(error?.message || 'Failed to search courses.');
    } finally {
      setSearchingCourses(false);
    }
  };

  const filteredDashboardCourses = searchCourseResults !== null ? searchCourseResults : coursesList;
  const filteredDashboardActivity =
    searchActivityResults !== null ? searchActivityResults : attendanceHistory.slice(0, 5);

  return (
    <div
      className={`sd-root${sidebarCollapsed ? ' sd-sidebar-collapsed' : ''}${
        mobileMenuOpen ? ' sd-mobile-menu-open' : ''
      }`}
    >
      {mobileMenuOpen && (
        <div
          className="sd-mobile-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside className="sd-sidebar" aria-label="Student navigation">
        <div className="sd-sidebar-brand">
          <div className="sd-brand-logo">
            <GraduationCap size={20} strokeWidth={2.2} />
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
            onClick={() => {
              if (window.innerWidth <= 900) {
                setMobileMenuOpen(false);
              } else {
                setSidebarCollapsed((v) => !v);
              }
            }}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
          <button
            type="button"
            className="sd-mobile-close-btn"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation drawer"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sd-nav" aria-label="Student sections">
          <div className="sd-nav-group">
            {!sidebarCollapsed && <span className="sd-nav-group-label">MAIN MENU</span>}
            {NAV_ITEMS.filter((item) => item.group === 'main').map(({ key, label, Icon }) => (
              <button
                key={key}
                type="button"
                className={`sd-nav-item${activeView === key ? ' active' : ''}`}
                aria-current={activeView === key ? 'page' : undefined}
                onClick={() => {
                  setActiveView(key);
                  setMobileMenuOpen(false);
                }}
                title={sidebarCollapsed ? label : undefined}
              >
                <Icon size={18} className="sd-nav-icon" aria-hidden="true" />
                {!sidebarCollapsed && <span className="sd-nav-label">{label}</span>}
                {key === 'notifications' && unreadCount > 0 && !sidebarCollapsed && (
                  <span className="sd-nav-badge">{unreadCount}</span>
                )}
              </button>
            ))}
          </div>

          <div className="sd-nav-group">
            {!sidebarCollapsed && <span className="sd-nav-group-label">ACCOUNT</span>}
            {NAV_ITEMS.filter((item) => item.group === 'account').map(({ key, label, Icon }) => (
              <button
                key={key}
                type="button"
                className={`sd-nav-item${activeView === key ? ' active' : ''}`}
                aria-current={activeView === key ? 'page' : undefined}
                onClick={() => {
                  setActiveView(key);
                  setMobileMenuOpen(false);
                }}
                title={sidebarCollapsed ? label : undefined}
              >
                <Icon size={18} className="sd-nav-icon" aria-hidden="true" />
                {!sidebarCollapsed && <span className="sd-nav-label">{label}</span>}
              </button>
            ))}

            <button
              type="button"
              className="sd-nav-item sd-nav-logout"
              title={sidebarCollapsed ? 'Sign Out' : undefined}
              onClick={() => {
                setMobileMenuOpen(false);
                setShowLogoutConfirm(true);
              }}
            >
              <LogOut size={18} className="sd-nav-icon" aria-hidden="true" />
              {!sidebarCollapsed && <span className="sd-nav-label">Sign Out</span>}
            </button>
          </div>
        </nav>

        {!sidebarCollapsed && (
          <div className="sd-sidebar-footer">
            <span>Cairo University</span>
            <small>Faculty of Science</small>
          </div>
        )}
      </aside>

      <div className="sd-main-area">
        <header className="sd-topbar">
          <div className="sd-topbar-start">
            <button
              type="button"
              className="sd-mobile-menu-btn"
              onClick={() => {
                setSidebarCollapsed(false);
                setMobileMenuOpen((v) => !v);
              }}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>
            <div className="sd-topbar-left">
              <span className="sd-topbar-kicker">UNITRACK &bull; STUDENT PORTAL</span>
              <h1 className="sd-topbar-section">
                {NAV_ITEMS.find((n) => n.key === activeView)?.label || 'Dashboard'}
              </h1>
              <span className="sd-topbar-breadcrumb">Faculty of Science &bull; Cairo University &bull; Semester 2 (2025/2026)</span>
            </div>
          </div>
          <div className="sd-topbar-right">
            <div className="sd-term-pill">
              <span className="sd-pulse"></span>
              <span className="sd-hide-sm">Live Sessions Active</span>
            </div>
            <button
              type="button"
              className="sd-home-btn"
              onClick={() => { if (onNavigateHome) onNavigateHome(); }}
              aria-label="Go to UniTrack Home"
            >
              <Home size={15} aria-hidden="true" />
              <span className="sd-hide-xs">Home</span>
            </button>
            <button
              type="button"
              className="sd-home-btn sd-signout-top-btn"
              onClick={() => setShowLogoutConfirm(true)}
              aria-label="Sign out"
            >
              <LogOut size={15} aria-hidden="true" />
              <span className="sd-hide-sm">Sign Out</span>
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

              <div className="sd-search-bar-card">
                <div className="sd-search-field-wrap">
                  <label htmlFor="dashboardCourseSearch" className="sd-search-label">Search Courses</label>
                  <form
                    className="sd-search-input-row"
                    onSubmit={(e) => {
                      e.preventDefault();
                      executeDashboardSearch(courseSearch);
                    }}
                  >
                    <input
                      id="dashboardCourseSearch"
                      type="text"
                      className="sd-search-input"
                      placeholder="Search by course name or code (e.g. Web Development, CS309)..."
                      value={courseSearch}
                      onChange={(e) => setCourseSearch(e.target.value)}
                    />
                    {courseSearch && (
                      <button
                        type="button"
                        className="sd-search-clear-btn"
                        onClick={() => {
                          setCourseSearch('');
                          if (appliedCourseSearch) executeDashboardSearch('');
                        }}
                      >
                        Clear
                      </button>
                    )}
                    <button
                      type="submit"
                      className="sd-search-submit-btn"
                      disabled={searchingCourses}
                    >
                      {searchingCourses ? 'Searching...' : 'Search'}
                    </button>
                  </form>
                  {courseSearchError && <p className="sd-search-empty-note">{courseSearchError}</p>}
                </div>
                <span className="sd-search-result-count">
                  {filteredDashboardCourses.length} of {coursesList.length} courses
                </span>
              </div>

              <div className="sd-dashboard-grid">
                <div className="sd-dash-block">
                  <div className="sd-block-header">
                    <h2 className="sd-block-title">Recent Attendance Activity</h2>
                    <button type="button" className="sd-block-link" onClick={() => setActiveView('attendance')}>View All</button>
                  </div>
                  <div className="sd-recent-list">
                    {filteredDashboardActivity.length === 0 ? (
                      <p className="sd-search-empty-note">No attendance activity matches "{appliedCourseSearch}".</p>
                    ) : (
                      filteredDashboardActivity.map((item, i) => (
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
                      ))
                    )}
                  </div>
                </div>

                <div className="sd-dash-block">
                  <div className="sd-block-header">
                    <h2 className="sd-block-title">My Courses Overview</h2>
                    <button type="button" className="sd-block-link" onClick={() => setActiveView('courses')}>View All</button>
                  </div>
                  <div className="sd-mini-courses">
                    {coursesList.length === 0 ? (
                      <div className="sd-empty-courses-inline">
                        <p className="sd-search-empty-note">You have not registered for any courses yet.</p>
                        <button type="button" className="sd-enroll-cta-btn" onClick={() => setActiveView('courses')}>
                          Choose Courses to Enroll
                        </button>
                      </div>
                    ) : filteredDashboardCourses.length === 0 ? (
                      <p className="sd-search-empty-note">No courses match &quot;{appliedCourseSearch}&quot;.</p>
                    ) : (
                      filteredDashboardCourses.map((c) => (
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
                      ))
                    )}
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
                    <span className="sd-live-course">
                      {liveSessions[0] ? `${liveSessions[0].courseCode} • ${liveSessions[0].courseName}` : 'No Active Session Open'}
                    </span>
                    <span className="sd-live-status">
                      {liveCheckedIn ? 'Attendance Confirmed' : liveSessions[0] ? 'Session Now Open' : 'Waiting for Instructor'}
                    </span>
                    <span className="sd-live-sub">
                      {liveSessions[0]
                        ? `${liveSessions[0].hall || 'Lecture Hall 4'} • Code: ${liveSessions[0].qrToken || 'Active'}`
                        : 'Open Scan QR Code to check in when a session starts'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  className="sd-checkin-btn"
                  onClick={() => setActiveView('scan-qr')}
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>{liveCheckedIn ? 'Checked In' : 'Scan Session QR'}</span>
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
                      <input
                        type="file"
                        id="idPhotoUpload"
                        accept={ALLOWED_IMAGE_ACCEPT}
                        disabled={photoUploading}
                        onChange={handlePhotoChange}
                      />
                      {photoPreview
                        ? <img src={photoPreview} alt="Profile" className="sd-id-photo-img" />
                        : (
                          <div className="sd-id-photo-placeholder">
                            <svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
                            </svg>
                            <span>{photoUploading ? 'Saving...' : 'Add Photo'}</span>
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

              {enrollFeedback && (
                <div className="sd-enroll-feedback" role="status">
                  {enrollFeedback}
                </div>
              )}

              <div className="sd-cart-bar">
                <div className="sd-cart-info">
                  <strong>Favorite Courses ({favoriteCourses.length})</strong>
                  {favoriteCourses.length > 0 ? (
                    <div className="sd-fav-pills">
                      {favoriteCourses.map((code) => (
                        <span key={code} className="sd-fav-pill">
                          <span>{code}</span>
                          <button
                            type="button"
                            className="sd-fav-pill-remove"
                            onClick={() => toggleFavoriteCourse(code)}
                            aria-label={`Remove ${code} from favorite courses`}
                          >
                            &times;
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span>Mark your registered courses as favorites for quick access</span>
                  )}
                </div>
                <div className="sd-fav-actions">
                  <button
                    type="button"
                    className={`sd-checkin-btn${showFavoritesOnly ? ' is-filtering' : ''}`}
                    disabled={favoriteCourses.length === 0}
                    onClick={() => setShowFavoritesOnly((prev) => !prev)}
                  >
                    {showFavoritesOnly ? 'Show All Courses' : 'Show Favorites Only'}
                  </button>
                  {favoriteCourses.length > 0 && (
                    <button
                      type="button"
                      className="sd-course-drop-btn"
                      onClick={clearFavoriteCourses}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div className="sd-cart-bar">
                <div className="sd-cart-info">
                  <strong>Report Cart ({cartCount})</strong>
                  {cartCount > 0 ? (
                    <div className="sd-fav-pills">
                      {cartCodes.map((code) => (
                        <span key={code} className="sd-fav-pill">
                          <span>{code}</span>
                          <button
                            type="button"
                            className="sd-fav-pill-remove"
                            disabled={cartBusyCode === code}
                            onClick={() => toggleCartCourse(code)}
                            aria-label={`Remove ${code} from report cart`}
                          >
                            &times;
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span>Add courses to your report cart (synced with database)</span>
                  )}
                </div>
                <div className="sd-fav-actions">
                  <Link
                    to="/reports-builder"
                    className={`sd-checkin-btn${cartCount === 0 ? ' is-disabled' : ''}`}
                    style={{ textDecoration: 'none' }}
                    aria-disabled={cartCount === 0}
                    onClick={(event) => {
                      if (cartCount === 0) event.preventDefault();
                    }}
                  >
                    Open Report Builder ({cartCount})
                  </Link>
                  {cartCount > 0 && (
                    <button
                      type="button"
                      className="sd-course-drop-btn"
                      disabled={cartBusyCode === 'ALL'}
                      onClick={clearCart}
                    >
                      Clear Cart
                    </button>
                  )}
                </div>
              </div>

              {coursesList.length === 0 ? (
                <div className="sd-dash-block sd-empty-enroll-card">
                  <p className="sd-empty-enroll-title">No Registered Courses Yet</p>
                  <p className="sd-empty-enroll-sub">
                    Select the courses you want to register for from the catalog below. Your registered courses will appear here and on your academic dashboard.
                  </p>
                </div>
              ) : (
                <div className="sd-courses-grid">
                  {coursesList
                    .filter(
                      (course) =>
                        !showFavoritesOnly ||
                        favoriteCourses.some(
                          (c) => String(c).toUpperCase() === String(course.code).toUpperCase()
                        )
                    )
                    .map((course) => {
                    const isFavorite = favoriteCourses.some(
                      (c) => String(c).toUpperCase() === String(course.code).toUpperCase()
                    );
                    const isBusy = enrollBusyCode === course.code;
                    return (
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
                      <div className="sd-course-actions sd-course-actions-row">
                        <button type="button" className="sd-course-detail-btn" onClick={() => setActiveView('attendance')}>
                          View Details
                        </button>
                        <button
                          type="button"
                          className={`sd-cart-toggle-btn${isFavorite ? ' in-cart' : ''}`}
                          onClick={() => toggleFavoriteCourse(course.code)}
                        >
                          {isFavorite ? '\u2605 Favorited' : '\u2606 Add to Favorites'}
                        </button>
                        <button
                          type="button"
                          className={`sd-cart-toggle-btn${isInCart(course.code) ? ' in-cart' : ''}`}
                          disabled={cartBusyCode === normalizeCartCode(course.code)}
                          onClick={() => toggleCartCourse(course)}
                        >
                          {isInCart(course.code) ? '\u2713 In Cart' : '+ Add to Cart'}
                        </button>
                        <button
                          type="button"
                          className="sd-course-drop-btn"
                          disabled={isBusy}
                          onClick={() => handleToggleCourseEnrollment(course.code, true)}
                        >
                          {isBusy ? 'Updating...' : 'Drop'}
                        </button>
                      </div>
                    </article>
                    );
                  })}
                </div>
              )}

              <div className="sd-catalog-section">
                <div className="sd-view-header">
                  <h2 className="sd-view-title">Course Registration Catalog</h2>
                  <span className="sd-view-count">{catalogCourses.length} Available Courses</span>
                </div>
                {catalogCourses.length === 0 ? (
                  <p className="sd-search-empty-note">No courses are currently configured in the catalog.</p>
                ) : (
                  <div className="sd-catalog-grid">
                    {paginatedCatalogCourses.map((course) => {
                      const isEnrolled = enrolledCourseSet.has(String(course.code || '').trim().toUpperCase());
                      const isBusy = enrollBusyCode === course.code;
                      return (
                        <article key={course.code} className={`sd-catalog-card${isEnrolled ? ' is-enrolled' : ''}`}>
                          <div className="sd-catalog-head">
                            <span className="sd-course-code">{course.code}</span>
                            <span className={`sd-catalog-status ${isEnrolled ? 'status-enrolled' : 'status-open'}`}>
                              {isEnrolled ? 'Enrolled' : 'Open'}
                            </span>
                          </div>
                          <h3 className="sd-catalog-title">{course.name}</h3>
                          <p className="sd-catalog-meta">
                            {course.instructor}
                            {course.department ? ` · ${course.department}` : ''}
                          </p>
                          {(course.schedule || course.hall || course.section) && (
                            <p className="sd-catalog-meta">
                              {[course.section, course.schedule, course.hall].filter(Boolean).join(' · ')}
                            </p>
                          )}
                          <div className="sd-catalog-actions" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className={isEnrolled ? 'sd-course-drop-btn' : 'sd-enroll-btn'}
                              disabled={isBusy}
                              onClick={() => handleToggleCourseEnrollment(course.code, isEnrolled)}
                            >
                              {isBusy
                                ? 'Saving...'
                                : isEnrolled
                                  ? 'Drop Course'
                                  : '+ Enroll Course'}
                            </button>
                            <button
                              type="button"
                              className={`sd-cart-toggle-btn${isInCart(course.code) ? ' in-cart' : ''}`}
                              disabled={cartBusyCode === normalizeCartCode(course.code)}
                              onClick={() => toggleCartCourse(course)}
                            >
                              {isInCart(course.code) ? '\u2713 In Cart' : '+ Add to Cart'}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
                <Pagination
                  currentPage={catalogPage}
                  totalItems={totalCatalogCourses}
                  itemsPerPage={6}
                  onPageChange={setCatalogPage}
                  itemLabel="courses"
                />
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
                  value={effectiveFilterCourse}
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
                    {filteredHistory.length === 0 ? (
                      <tr>
                        <td colSpan={4} style={{ textAlign: 'center', padding: '1.5rem', color: '#6b7280' }}>
                          No attendance records found yet.
                        </td>
                      </tr>
                    ) : (
                      paginatedHistory.map((row, i) => (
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
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination
                currentPage={historyPage}
                totalItems={totalHistoryItems}
                itemsPerPage={8}
                onPageChange={setHistoryPage}
                itemLabel="records"
              />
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
                    {cameraActive ? (
                      <div className="sd-camera-box">
                        <video ref={videoRef} autoPlay playsInline muted className="sd-camera-preview" />
                        <button type="button" className="sd-scan-reset-btn" onClick={stopCamera}>
                          Stop Camera
                        </button>
                      </div>
                    ) : scanStatus === 'idle' ? (
                      <div className="sd-scan-frame">
                        <div className="sd-scan-corner sd-corner-tl"></div>
                        <div className="sd-scan-corner sd-corner-tr"></div>
                        <div className="sd-scan-corner sd-corner-bl"></div>
                        <div className="sd-scan-corner sd-corner-br"></div>
                        <div className="sd-scan-line"></div>
                        <span className="sd-scan-placeholder-text">
                          {liveSessions.length > 0
                            ? 'Ready to check in to active session'
                            : 'Enter session code or open camera'}
                        </span>
                      </div>
                    ) : null}
                    {scanStatus === 'scanning' && !cameraActive && (
                      <div className="sd-scan-frame sd-scanning-active">
                        <div className="sd-scan-corner sd-corner-tl"></div>
                        <div className="sd-scan-corner sd-corner-tr"></div>
                        <div className="sd-scan-corner sd-corner-bl"></div>
                        <div className="sd-scan-corner sd-corner-br"></div>
                        <div className="sd-scan-line sd-line-animated"></div>
                        <span className="sd-scan-placeholder-text">Verifying with server...</span>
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
                        <p className="sd-result-body">{scanMessage || 'Your attendance has been recorded.'}</p>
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
                        <p className="sd-result-body">{scanMessage || 'You have already recorded attendance for this session.'}</p>
                      </div>
                    )}
                    {scanStatus === 'error' && (
                      <div className="sd-scan-result sd-result-already">
                        <div className="sd-result-icon">
                          <svg viewBox="0 0 24 24" width="52" height="52" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" />
                          </svg>
                        </div>
                        <h3 className="sd-result-title">Check-In Failed</h3>
                        <p className="sd-result-body">{scanMessage}</p>
                      </div>
                    )}
                  </div>

                  {liveSessions.length > 0 && (
                    <div className="sd-scan-code-form">
                      <label className="sd-pf-label" htmlFor="activeSessionSelect">Active Live Session</label>
                      <select
                        id="activeSessionSelect"
                        className="sd-form-select"
                        value={selectedSessionId}
                        onChange={(e) => setSelectedSessionId(e.target.value)}
                      >
                        {liveSessions.map((s) => (
                          <option key={s._id} value={s._id}>
                            {s.courseCode} – {s.courseName} ({s.hall || 'Hall 4'} · Code: {s.qrToken})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="sd-scan-code-form">
                    <label className="sd-pf-label" htmlFor="qrTokenManualInput">Or Enter Session QR Code</label>
                    <input
                      id="qrTokenManualInput"
                      type="text"
                      className="sd-pf-input"
                      placeholder="e.g. CU-XXXXXX"
                      value={qrCodeInput}
                      onChange={(e) => setQrCodeInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleScanQR();
                        }
                      }}
                    />
                  </div>

                  {scanMessage && scanStatus === 'idle' && (
                    <p className="sd-scan-inline-msg">{scanMessage}</p>
                  )}

                  <div className="sd-scan-actions">
                    {(scanStatus === 'idle' || scanStatus === 'scanning') && (
                      <>
                        <button type="button" className="sd-scan-btn" onClick={handleScanQR} disabled={scanStatus === 'scanning'}>
                          {scanStatus === 'scanning' ? 'Checking in...' : qrCodeInput.trim() ? 'Submit Code' : 'Scan Active Session QR'}
                        </button>
                        {!cameraActive && (
                          <button type="button" className="sd-scan-reset-btn" onClick={startCameraScan}>
                            Open Camera
                          </button>
                        )}
                      </>
                    )}
                    {(scanStatus === 'success' || scanStatus === 'already' || scanStatus === 'error') && (
                      <button type="button" className="sd-scan-reset-btn" onClick={() => { setScanStatus('idle'); setScanMessage(''); setQrCodeInput(''); }}>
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
                      <span className="sd-guide-text">Scan the projector QR with your camera or select the active session</span>
                    </div>
                    <div className="sd-guide-step">
                      <span className="sd-guide-num">3</span>
                      <span className="sd-guide-text">Or type the rotating session code shown on the projector</span>
                    </div>
                    <div className="sd-guide-step">
                      <span className="sd-guide-num">4</span>
                      <span className="sd-guide-text">Your name appears immediately on the instructor&apos;s live roster</span>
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
                {notifications.length === 0 ? (
                  <p className="sd-search-empty-note">No notifications yet. Live sessions and check-ins will appear here.</p>
                ) : (
                  paginatedNotifications.map((n, i) => (
                    <div key={i} className={`sd-notif-item ${!n.read ? 'notif-unread' : ''}`}>
                      <div className={`sd-notif-dot notif-type-${n.type}`}></div>
                      <div className="sd-notif-body">
                        <span className="sd-notif-title">{n.title}</span>
                        <span className="sd-notif-text">{n.body}</span>
                        <span className="sd-notif-time">{n.time}</span>
                      </div>
                      {!n.read && <span className="sd-notif-unread-badge">New</span>}
                    </div>
                  ))
                )}
              </div>
              <Pagination
                currentPage={notifPage}
                totalItems={totalNotifications}
                itemsPerPage={8}
                onPageChange={setNotifPage}
                itemLabel="notifications"
              />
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
                  <select
                    className="sd-form-select"
                    value={reviewCourse}
                    onChange={(e) => setReviewCourse(e.target.value)}
                  >
                    {coursesList.map((c) => (
                      <option key={c.code} value={`${c.code} – ${c.name}`}>{c.code} – {c.name}</option>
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
                {reviewFeedback && <p className="sd-profile-feedback">{reviewFeedback}</p>}
                <button
                  type="button"
                  className="sd-submit-review-btn"
                  disabled={submittingReview}
                  onClick={submitReview}
                >
                  {submittingReview ? 'Submitting...' : 'Submit Review'}
                </button>
              </div>

              <div className="sd-reviews-list">
                {paginatedReviews.map((r, i) => (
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
              <Pagination
                currentPage={reviewsPage}
                totalItems={totalReviews}
                itemsPerPage={6}
                onPageChange={setReviewsPage}
                itemLabel="reviews"
              />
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
                    <input
                      type="file"
                      id="profilePhotoMain"
                      accept={ALLOWED_IMAGE_ACCEPT}
                      disabled={photoUploading}
                      onChange={handlePhotoChange}
                    />
                    {photoPreview
                      ? <img src={photoPreview} alt="Profile" className="sd-profile-photo-img" />
                      : (
                        <div className="sd-profile-photo-placeholder">
                          <svg viewBox="0 0 24 24" width="52" height="52" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
                          </svg>
                          <span>{photoUploading ? 'Saving...' : 'Upload Photo'}</span>
                        </div>
                      )}
                    <span className="sd-photo-edit-hint">
                      {photoUploading ? 'Optimizing and saving...' : 'Click to change photo'}
                    </span>
                  </label>
                  <h2 className="sd-profile-name">{studentName}</h2>
                  <span className="sd-profile-id-badge">ID: {studentId}</span>
                  {photoPreview && (
                    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', marginTop: '0.75rem', flexWrap: 'wrap' }}>
                      {photoError && (
                        <button
                          type="button"
                          className="sd-save-btn"
                          style={{ padding: '0.4rem 0.9rem', fontSize: '0.82rem' }}
                          disabled={photoUploading}
                          onClick={() => saveStudentPhoto(photoPreview)}
                        >
                          {photoUploading ? 'Retrying...' : 'Retry Upload'}
                        </button>
                      )}
                      <button
                        type="button"
                        className="sd-cancel-btn"
                        style={{ padding: '0.4rem 0.9rem', fontSize: '0.82rem' }}
                        disabled={photoUploading}
                        onClick={handleRemovePhoto}
                      >
                        Remove Photo
                      </button>
                    </div>
                  )}
                  {photoError && (
                    <p role="alert" style={{ color: '#b91c1c', fontSize: '0.85rem', marginTop: '0.6rem', textAlign: 'center' }}>
                      {photoError}
                    </p>
                  )}
                  {profileSavedMsg && !photoError && (
                    <p role="status" style={{ color: '#15803d', fontSize: '0.85rem', marginTop: '0.6rem', textAlign: 'center' }}>
                      {profileSavedMsg}
                    </p>
                  )}
                </div>

                <form className="sd-profile-fields-block" onSubmit={handleSaveProfile}>
                  <div className="sd-profile-field-grid">
                    <div className="sd-profile-field">
                      <label className="sd-pf-label">Full Name</label>
                      <input
                        type="text"
                        className="sd-pf-input"
                        value={profileForm.fullName}
                        onChange={(e) => setProfileForm((p) => ({ ...p, fullName: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="sd-profile-field">
                      <label className="sd-pf-label">Phone Number</label>
                      <input
                        type="text"
                        className="sd-pf-input"
                        placeholder="+20 100 000 0000"
                        value={profileForm.phone}
                        onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                      />
                    </div>
                    <div className="sd-profile-field">
                      <label className="sd-pf-label">Student ID</label>
                      <input type="text" className="sd-pf-input" value={studentId} readOnly />
                    </div>
                    <div className="sd-profile-field">
                      <label className="sd-pf-label">University Email</label>
                      <input type="email" className="sd-pf-input" value={user?.email || ''} readOnly />
                    </div>
                    <div className="sd-profile-field">
                      <label className="sd-pf-label">Department</label>
                      <input type="text" className="sd-pf-input" value={department} readOnly />
                    </div>
                    <div className="sd-profile-field">
                      <label className="sd-pf-label">Academic Year</label>
                      <input type="text" className="sd-pf-input" value={academicLevel} readOnly />
                    </div>
                    <div className="sd-profile-field">
                      <label className="sd-pf-label">Faculty</label>
                      <input type="text" className="sd-pf-input" value="Faculty of Science" readOnly />
                    </div>
                  </div>
                  {profileSavedMsg && <p className="sd-profile-feedback">{profileSavedMsg}</p>}
                  <button type="submit" className="sd-save-profile-btn">Save Changes</button>
                </form>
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
                    onClick={() => setShowLogoutConfirm(true)}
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

      <SignOutConfirmModal
        open={showLogoutConfirm}
        onCancel={() => setShowLogoutConfirm(false)}
        onConfirm={() => {
          setShowLogoutConfirm(false);
          if (onLogout) onLogout();
          else if (logout) logout();
        }}
      />
    </div>
  );
}
