import React from 'react';
import Modal from './Modal';

export default function StudentDetailModal({ student, onClose }) {
  const coursesList = Array.isArray(student.coursesEnrolled) ? student.coursesEnrolled : [];

  return (
    <Modal title={student.name} description={`Student Code · ${student.academicId}`} onClose={onClose}>
      <p className="modal-copy"><strong>Email:</strong> {student.email || 'Not provided'}</p>
      <p className="modal-copy"><strong>Department:</strong> {student.department || 'Computer Science'}</p>
      <p className="modal-copy"><strong>Academic Level:</strong> {student.level || '3rd Year'}</p>
      {student.phone && <p className="modal-copy"><strong>Phone:</strong> {student.phone}</p>}
      <div className="student-summary">
        <span><strong>{student.overallAttendance ?? 0}%</strong> attendance</span>
        <span><strong>{student.attendedSessions ?? 0}</strong> attended</span>
        <span><strong>{student.excusedSessions ?? 0}</strong> excused</span>
        <span><strong>{student.absentSessions ?? 0}</strong> absent</span>
      </div>
      {coursesList.length > 0 && (
        <p className="modal-copy"><strong>Courses:</strong> {coursesList.join(', ')}</p>
      )}
      <div className="modal-actions">
        <button className="button button-primary" type="button" onClick={onClose}>Close</button>
      </div>
    </Modal>
  );
}
