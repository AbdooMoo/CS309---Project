import React, { useEffect, useMemo, useState } from 'react';
import Modal from './Modal';
import { generateQrMatrix } from './qrGenerator';
import { attendanceApi, sessionsApi } from '../../../../services/api';

export default function LiveQRModal({
  session,
  sessionRecords = [],
  onRecordAdded,
  onSelectStudentByCode,
  onClose,
  onSessionUpdated,
}) {
  const refreshIntervalSeconds = session.dynamicRefreshSeconds || 60;
  const [seconds, setSeconds] = useState(refreshIntervalSeconds);
  const [token, setToken] = useState(
    session.qrToken || 'CU-' + Math.random().toString(36).slice(2, 8).toUpperCase()
  );
  const [studentName, setStudentName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [manualFeedback, setManualFeedback] = useState('');
  const isLive = session.status === 'Live';
  const showQr = Boolean(session.qrEnabled && isLive);
  const present = sessionRecords.length > 0 ? sessionRecords.length : session.presentCount || 0;

  const attendanceUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/student-profile?sessionId=${encodeURIComponent(session.id)}&course=${encodeURIComponent(session.courseCode)}&token=${encodeURIComponent(token)}`;
  }, [session.id, session.courseCode, token]);

  const qrMatrix = useMemo(
    () => (showQr ? generateQrMatrix(attendanceUrl) : null),
    [showQr, attendanceUrl]
  );

  const qrPath = useMemo(() => {
    if (!qrMatrix) return '';
    let d = '';
    for (let r = 0; r < qrMatrix.length; r += 1) {
      for (let c = 0; c < qrMatrix.length; c += 1) {
        if (qrMatrix[r][c]) {
          d += `M${c + 2},${r + 2}h1v1h-1z`;
        }
      }
    }
    return d;
  }, [qrMatrix]);

  useEffect(() => {
    if (!isLive) return undefined;
    const timer = window.setInterval(() => {
      setSeconds((remaining) => {
        if (remaining <= 1) {
          const nextToken = 'CU-' + Math.random().toString(36).slice(2, 8).toUpperCase();
          setToken(nextToken);
          sessionsApi.update(session.id, { qrToken: nextToken }).catch(() => {});
          return refreshIntervalSeconds;
        }
        return remaining - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isLive, refreshIntervalSeconds, session.id]);

  const addCheckIn = async (event) => {
    event.preventDefault();
    if (!studentName.trim() || !studentId.trim()) return;
    setManualFeedback('');
    try {
      await attendanceApi.create({
        sessionId: session.id,
        courseCode: session.courseCode,
        studentId: studentId.trim(),
        studentName: studentName.trim(),
        status: 'Present',
        verificationMethod: 'Instructor manual check-in',
      });
      setStudentName('');
      setStudentId('');
      setManualFeedback(`Recorded ${studentName.trim()}.`);
      if (onRecordAdded) onRecordAdded();
    } catch (error) {
      setManualFeedback(error.message || 'Unable to record check-in.');
    }
  };

  const finishSession = () => {
    onSessionUpdated({
      ...session,
      status: 'Closed',
      presentCount: present,
      absentCount: Math.max(0, session.enrolledTotal - present),
      attendanceRate: session.enrolledTotal > 0 ? Math.round((present / session.enrolledTotal) * 100) : 0,
    });
    onClose();
  };

  return (
    <Modal
      title={`${session.courseCode} attendance`}
      description={`${session.sessionType} · ${session.hall} · ${session.date}`}
      onClose={onClose}
    >
      {qrMatrix && (
        <div className="attendance-qr-frame" aria-label="Session QR code">
          <svg
            className="attendance-qr-svg"
            viewBox={`0 0 ${qrMatrix.length + 4} ${qrMatrix.length + 4}`}
            role="img"
            aria-label={`QR code for ${session.courseCode} session ${session.id}`}
          >
            <rect width={qrMatrix.length + 4} height={qrMatrix.length + 4} fill="#ffffff" />
            <path d={qrPath} fill="#1f191b" />
          </svg>
          <p className="attendance-qr-caption">
            Scan to check in &middot; {session.courseCode}
          </p>
        </div>
      )}
      {isLive && <div className="attendance-code" aria-label="Attendance session code">{token}</div>}
      <div className="attendance-summary">
        <span><strong>{present}</strong> / {session.enrolledTotal} present</span>
        <span>{isLive ? <>Code refreshes in <strong>{seconds}s</strong></> : <>Status: <strong>{session.status}</strong></>}</span>
      </div>

      <div className="live-checkin-feed">
        <p className="modal-copy">
          {isLive ? 'Live Checked-In Students' : 'Session Attendees'} ({sessionRecords.length}) — click a student to view details
        </p>
        {sessionRecords.length === 0 ? (
          <p className="live-checkin-empty">
            {isLive ? 'Waiting for students to scan QR code...' : 'No attendance records found for this session.'}
          </p>
        ) : (
          <ul className="live-checkin-list">
            {sessionRecords.map((rec) => (
              <li key={rec.id}>
                <button
                  type="button"
                  className="live-checkin-item live-checkin-btn"
                  onClick={() => onSelectStudentByCode?.(rec.academicId, rec.studentName, rec.studentEmail)}
                >
                  <span><strong>{rec.studentName}</strong> ({rec.academicId})</span>
                  <span className="live-checkin-time">{rec.status} &middot; {rec.time}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {isLive ? (
        <form className="modal-form manual-checkin" onSubmit={addCheckIn}>
          <p className="modal-copy">Record a manual check-in</p>
          {manualFeedback && <p className="live-checkin-note">{manualFeedback}</p>}
          <div className="modal-grid">
            <label className="modal-field">
              Student name
              <input value={studentName} onChange={(event) => setStudentName(event.target.value)} required />
            </label>
            <label className="modal-field">
              Academic ID
              <input value={studentId} onChange={(event) => setStudentId(event.target.value)} required />
            </label>
          </div>
          <div className="modal-actions">
            <button className="button button-secondary" type="submit" disabled={present >= session.enrolledTotal}>
              Record check-in
            </button>
            <button className="button button-primary" type="button" onClick={finishSession}>End session</button>
          </div>
        </form>
      ) : (
        <div className="modal-actions">
          <button className="button button-primary" type="button" onClick={onClose}>Close</button>
        </div>
      )}
    </Modal>
  );
}
