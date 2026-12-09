import React, { useState, useMemo } from 'react';
import {
  ClipboardCheck,
  Search,
  X,
  Plus,
  Edit3,
  Trash2,
} from 'lucide-react';
import { attendanceApi } from '../../../services/api';
import ConfirmationModal from './ConfirmationModal';
import Pagination, { usePagination } from '../../../components/Pagination';
import { formatDateTime, matchesSearch, normalizeText } from '../utils/adminHelpers';

const EMPTY_RECORD = {
  sessionId: '',
  courseCode: '',
  studentId: '',
  studentName: '',
  studentEmail: '',
  status: 'Present',
  verificationMethod: 'Instructor update',
};

export default function AttendanceManagement({
  records,
  setRecords,
  sessions,
  courses,
  loading,
  onNotify,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [searching, setSearching] = useState(false);
  const [courseFilter, setCourseFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [recordForm, setRecordForm] = useState(EMPTY_RECORD);
  const [submitting, setSubmitting] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [pendingUpdate, setPendingUpdate] = useState(null);

  const courseOptions = useMemo(() => {
    const set = new Set();
    courses.forEach((c) => {
      if (c.code) set.add(c.code.toUpperCase());
    });
    records.forEach((r) => {
      if (r.courseCode) set.add(r.courseCode.toUpperCase());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [courses, records]);

  const executeSearch = async (nextQuery) => {
    const trimmed = String(nextQuery || '').trim();
    setSearching(true);
    try {
      const data = await attendanceApi.getAll({ search: trimmed });
      setRecords(Array.isArray(data) ? data : []);
      setAppliedSearch(trimmed);
    } catch (error) {
      if (onNotify) onNotify('error', error?.message || 'Failed to search attendance records.');
    } finally {
      setSearching(false);
    }
  };

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (
        courseFilter !== 'all' &&
        normalizeText(r.courseCode) !== normalizeText(courseFilter)
      ) {
        return false;
      }
      if (
        statusFilter !== 'all' &&
        normalizeText(r.status) !== normalizeText(statusFilter)
      ) {
        return false;
      }
      return true;
    });
  }, [records, courseFilter, statusFilter]);

  const {
    currentPage,
    setCurrentPage,
    paginatedItems: paginatedRecords,
    totalItems: totalRecordsCount,
  } = usePagination(filteredRecords, 10, [courseFilter, statusFilter, appliedSearch]);

  const hasActiveFilters =
    Boolean(appliedSearch) || courseFilter !== 'all' || statusFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setCourseFilter('all');
    setStatusFilter('all');
    if (appliedSearch) executeSearch('');
  };

  const resetForm = () => {
    setEditingId(null);
    setShowForm(false);
    setRecordForm(EMPTY_RECORD);
  };

  const handleOpenCreate = () => {
    setEditingId(null);
    setRecordForm(EMPTY_RECORD);
    setShowForm(true);
  };

  const handleOpenEdit = (r) => {
    setEditingId(r._id);
    setRecordForm({
      sessionId: r.sessionId || '',
      courseCode: r.courseCode || '',
      studentId: r.studentId || '',
      studentName: r.studentName || '',
      studentEmail: r.studentEmail || '',
      status: r.status || 'Present',
      verificationMethod: r.verificationMethod || 'Instructor update',
    });
    setShowForm(true);
  };

  const handleSaveRecord = async (e) => {
    e.preventDefault();
    if (editingId) {
      setPendingUpdate({
        id: editingId,
        label: `${recordForm.studentName} (${recordForm.courseCode})`,
        payload: { ...recordForm },
      });
      return;
    }

    setSubmitting(true);
    try {
      const created = await attendanceApi.create(recordForm);
      setRecords((prev) => [created, ...prev]);
      onNotify('success', `Recorded attendance for ${created.studentName}.`);
      resetForm();
    } catch (error) {
      onNotify('error', error.message || 'Failed to save attendance record.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmUpdate = async () => {
    if (!pendingUpdate || submitting) return;
    setSubmitting(true);
    try {
      const updated = await attendanceApi.update(pendingUpdate.id, pendingUpdate.payload);
      setRecords((prev) =>
        prev.map((item) => (item._id === pendingUpdate.id ? updated : item))
      );
      onNotify('success', `Updated attendance record for ${updated.studentName}.`);
      setPendingUpdate(null);
      resetForm();
    } catch (error) {
      setPendingUpdate(null);
      onNotify('error', error.message || 'Failed to update attendance record.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      await attendanceApi.remove(pendingDelete.id);
      setRecords((prev) => prev.filter((item) => item._id !== pendingDelete.id));
      onNotify('success', `Deleted attendance record for ${pendingDelete.label}.`);
      setPendingDelete(null);
    } catch (error) {
      onNotify('error', error.message || 'Failed to delete attendance record.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="admin-section-stack">
      <section className="admin-card">
        <div className="admin-card-header">
          <div className="admin-card-title-group">
            <div className="admin-card-icon">
              <ClipboardCheck size={18} aria-hidden="true" />
            </div>
            <div>
              <h2 className="admin-card-title">System Management &bull; Attendance Records</h2>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleOpenCreate}
          >
            <Plus size={15} aria-hidden="true" />
            <span>Add Record</span>
          </button>
        </div>

        <div className="admin-controls-bar">
          <form
            className="admin-search-form"
            onSubmit={(e) => {
              e.preventDefault();
              executeSearch(searchQuery);
            }}
          >
            <div className="admin-search-box">
              <Search size={16} className="admin-search-icon" aria-hidden="true" />
              <input
                type="text"
                className="admin-search-input"
                placeholder="Search student name, student ID, or course code..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search attendance records"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="admin-search-clear"
                  onClick={() => {
                    setSearchQuery('');
                    if (appliedSearch) executeSearch('');
                  }}
                  aria-label="Clear search"
                >
                  <X size={15} />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="btn btn-primary btn-sm admin-search-submit"
              disabled={searching}
            >
              {searching ? 'Searching...' : 'Search'}
            </button>
          </form>

          <div className="admin-filters-group">
            <select
              className="admin-filter-control"
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              aria-label="Filter attendance by course"
            >
              <option value="all">All Courses</option>
              {courseOptions.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>

            <select
              className="admin-filter-control"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter attendance by status"
            >
              <option value="all">All Statuses</option>
              <option value="Present">Present</option>
              <option value="Late">Late</option>
              <option value="Absent">Absent</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={resetFilters}
              >
                Clear Filters
              </button>
            )}
          </div>
        </div>

        {showForm && (
          <form className="admin-inline-form" onSubmit={handleSaveRecord}>
            <div className="admin-form-head">
              <h3>{editingId ? 'Edit Attendance Record' : 'Create Attendance Record'}</h3>
              <button
                type="button"
                className="admin-icon-close"
                onClick={resetForm}
                aria-label="Close attendance form"
              >
                <X size={16} />
              </button>
            </div>
            <div className="admin-form-grid">
              <div className="admin-form-field">
                <label htmlFor="att-sessionId">Session {!editingId ? '*' : ''}</label>
                <select
                  id="att-sessionId"
                  value={recordForm.sessionId}
                  onChange={(e) => {
                    const selected = sessions.find((s) => s._id === e.target.value);
                    setRecordForm({
                      ...recordForm,
                      sessionId: e.target.value,
                      courseCode: selected ? selected.courseCode : recordForm.courseCode,
                    });
                  }}
                  required={!editingId}
                >
                  <option value="">Select Session</option>
                  {sessions.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.courseCode} - {s.date} ({s.startTime})
                    </option>
                  ))}
                </select>
              </div>
              <div className="admin-form-field">
                <label htmlFor="att-courseCode">Course Code *</label>
                <input
                  id="att-courseCode"
                  type="text"
                  placeholder="Course Code"
                  value={recordForm.courseCode}
                  onChange={(e) =>
                    setRecordForm({ ...recordForm, courseCode: e.target.value })
                  }
                  required
                />
              </div>
              <div className="admin-form-field">
                <label htmlFor="att-studentId">Student ID *</label>
                <input
                  id="att-studentId"
                  type="text"
                  placeholder="Student ID"
                  value={recordForm.studentId}
                  onChange={(e) =>
                    setRecordForm({ ...recordForm, studentId: e.target.value })
                  }
                  required
                />
              </div>
              <div className="admin-form-field">
                <label htmlFor="att-studentName">Student Name *</label>
                <input
                  id="att-studentName"
                  type="text"
                  placeholder="Student Name"
                  value={recordForm.studentName}
                  onChange={(e) =>
                    setRecordForm({ ...recordForm, studentName: e.target.value })
                  }
                  required
                />
              </div>
              <div className="admin-form-field">
                <label htmlFor="att-studentEmail">Student Email</label>
                <input
                  id="att-studentEmail"
                  type="email"
                  placeholder="student@science.cu.edu.eg"
                  value={recordForm.studentEmail}
                  onChange={(e) =>
                    setRecordForm({ ...recordForm, studentEmail: e.target.value })
                  }
                />
              </div>
              <div className="admin-form-field">
                <label htmlFor="att-status">Attendance Status</label>
                <select
                  id="att-status"
                  value={recordForm.status}
                  onChange={(e) =>
                    setRecordForm({ ...recordForm, status: e.target.value })
                  }
                >
                  <option value="Present">Present</option>
                  <option value="Late">Late</option>
                  <option value="Absent">Absent</option>
                </select>
              </div>
              <div className="admin-form-field">
                <label htmlFor="att-verificationMethod">Verification Method</label>
                <input
                  id="att-verificationMethod"
                  type="text"
                  placeholder="e.g. QR Scan"
                  value={recordForm.verificationMethod}
                  onChange={(e) =>
                    setRecordForm({ ...recordForm, verificationMethod: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="admin-form-actions">
              <button
                type="button"
                className="btn btn-cancel btn-sm"
                onClick={resetForm}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={submitting}
              >
                {submitting
                  ? 'Saving...'
                  : editingId
                  ? 'Save Changes'
                  : 'Create Record'}
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="admin-empty-box">
            <p>Loading attendance records...</p>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="admin-empty-box">
            <ClipboardCheck size={24} aria-hidden="true" />
            <p>
              {hasActiveFilters
                ? 'No attendance records match the selected filters or search query.'
                : 'No attendance records available.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={resetFilters}
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Student Name</th>
                  <th>Student ID</th>
                  <th>Course Code</th>
                  <th>Session ID</th>
                  <th>Status</th>
                  <th>Verification</th>
                  <th>Check-in Date</th>
                  <th className="admin-actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedRecords.map((r) => (
                  <tr key={r._id}>
                    <td>
                      <span className="admin-cell-truncate" title={r.studentName}>
                        <strong>{r.studentName}</strong>
                      </span>
                    </td>
                    <td>
                      <span className="admin-code-pill">{r.studentId}</span>
                    </td>
                    <td>
                      <span className="admin-code-pill">{r.courseCode}</span>
                    </td>
                    <td>
                      <code
                        className="admin-code-pill admin-cell-truncate"
                        title={String(r.sessionId || '')}
                      >
                        {r.sessionId ? String(r.sessionId).slice(-8) : '-'}
                      </code>
                    </td>
                    <td>
                      <span
                        className={`admin-badge status-${normalizeText(r.status || 'present')}`}
                      >
                        {r.status || 'Present'}
                      </span>
                    </td>
                    <td>
                      <span className="admin-cell-truncate" title={r.verificationMethod || '-'}>
                        {r.verificationMethod || '-'}
                      </span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {formatDateTime(r.checkedInAt || r.createdAt)}
                    </td>
                    <td className="admin-actions-cell">
                      <div className="admin-row-actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm admin-action-btn"
                          onClick={() => handleOpenEdit(r)}
                          aria-label={`Edit attendance for ${r.studentName}`}
                        >
                          <Edit3 size={14} aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm admin-action-btn"
                          onClick={() =>
                            setPendingDelete({
                              id: r._id,
                              label: `${r.studentName} (${r.courseCode})`,
                            })
                          }
                          aria-label={`Delete attendance for ${r.studentName}`}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination
          currentPage={currentPage}
          totalItems={totalRecordsCount}
          itemsPerPage={10}
          onPageChange={setCurrentPage}
          itemLabel="records"
        />
      </section>

      <ConfirmationModal
        open={Boolean(pendingDelete)}
        title="Are you sure you want to delete this item?"
        description={
          pendingDelete
            ? `You are about to permanently delete ${pendingDelete.label}. This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        loading={deleting}
        loadingLabel="Deleting..."
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!deleting) setPendingDelete(null);
        }}
      />

      <ConfirmationModal
        open={Boolean(pendingUpdate)}
        title="Confirm Your Changes"
        description={
          pendingUpdate
            ? `Save the updated information for ${pendingUpdate.label}?`
            : ''
        }
        confirmLabel="Confirm & Save"
        cancelLabel="Go Back"
        variant="primary"
        loading={submitting}
        loadingLabel="Saving..."
        onConfirm={handleConfirmUpdate}
        onCancel={() => {
          if (!submitting) setPendingUpdate(null);
        }}
      />
    </div>
  );
}
