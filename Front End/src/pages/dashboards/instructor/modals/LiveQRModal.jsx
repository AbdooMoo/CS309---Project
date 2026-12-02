import React, { useEffect, useMemo, useState } from 'react';
import Modal from './Modal';
import { generateQrMatrix } from './qrGenerator';
import { attendanceApi, sessionsApi } from '../../../../services/api';

export default function LiveQRModal({ session, sessionRecords = [], onRecordAdded, onClose, onSessionUpdated }) {
  const [seconds, setSeconds] = useState(session.dynamicRefreshSeconds || 15);
  const [token, setToken] = useState(
    session.qrToken || 'CU-' + Math.random().toString(36).slice(2, 8).toUpperCase()
  );
  const [studentName, setStudentName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [manualFeedback, setManualFeedback] = useState('');
  const showQr = Boolean(session.qrEnabled && session.status === 'Live');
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
    const timer = window.setInterval(() => {
      setSeconds((remaining) => {
        if (remaining <= 1) {
          const nextToken = 'CU-' + Math.random().toString(36).slice(2, 8).toUpperCase();
          setToken(nextToken);
          sessionsApi.update(session.id, { qrToken: nextToken }).catch(() => {});
          return session.dynamicRefreshSeconds || 15;
        }
        return remaining - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [session.dynamicRefreshSeconds, session.id]);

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
      description={`${session.sessionType} · ${session.hall}`}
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
      <div className="attendance-code" aria-label="Attendance session code">{token}</div>
      <div className="attendance-summary">
        <span><strong>{present}</strong> / {session.enrolledTotal} present</span>
        <span>Code refreshes in <strong>{seconds}s</strong></span>
      </div>

      <div className="live-checkin-feed">
        <p className="modal-copy">Live Checked-In Students ({sessionRecords.length})</p>
        {sessionRecords.length === 0 ? (
          <p className="live-checkin-empty">Waiting for students to scan QR code...</p>
        ) : (
          <ul className="live-checkin-list">
            {sessionRecords.map((rec) => (
              <li key={rec.id} className="live-checkin-item">
                <span><strong>{rec.studentName}</strong> ({rec.academicId})</span>
                <span className="live-checkin-time">{rec.time} &middot; {rec.verificationMethod}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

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
    </Modal>
  );
}
