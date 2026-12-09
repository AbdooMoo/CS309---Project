import React, { useState, useMemo } from 'react';
import {
  CalendarClock,
  Search,
  X,
  Plus,
  Eye,
  Edit3,
  Trash2,
  ClipboardCheck,
} from 'lucide-react';
import { sessionsApi } from '../../../services/api';
import ConfirmationModal from './ConfirmationModal';
import Pagination, { usePagination } from '../../../components/Pagination';
import { formatDateTime, matchesSearch, normalizeText } from '../utils/adminHelpers';

const EMPTY_SESSION = {
  courseCode: '',
  courseName: '',
  instructorName: '',
  date: new Date().toISOString().slice(0, 10),
  startTime: '10:00 AM',
  qrToken: '',
  status: 'Live',
};

export default function SessionsManagement({
  sessions,
  setSessions,
  courses,
  records,
  loading,
  onNotify,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [searching, setSearching] = useState(false);
  const [courseFilter, setCourseFilter] = useState('all');
  const [instructorFilter, setInstructorFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [sessionForm, setSessionForm] = useState(EMPTY_SESSION);
  const [submitting, setSubmitting] = useState(false);
  const [selectedSession, setSelectedSession] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [pendingUpdate, setPendingUpdate] = useState(null);

  const courseOptions = useMemo(() => {
    const set = new Set();
    courses.forEach((c) => {
      if (c.code) set.add(c.code.toUpperCase());
    });
    sessions.forEach((s) => {
      if (s.courseCode) set.add(s.courseCode.toUpperCase());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [courses, sessions]);

  const instructorOptions = useMemo(() => {
    const set = new Set();
    sessions.forEach((s) => {
      if (s.instructorName && s.instructorName.trim()) {
        set.add(s.instructorName.trim());
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [sessions]);

  const executeSearch = async (nextQuery) => {
    const trimmed = String(nextQuery || '').trim();
    setSearching(true);
    try {
      const data = await sessionsApi.getAll({ search: trimmed });
      setSessions(Array.isArray(data) ? data : []);
      setAppliedSearch(trimmed);
    } catch (error) {
      if (onNotify) onNotify('error', error?.message || 'Failed to search sessions.');
    } finally {
      setSearching(false);
    }
  };

  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      if (
        courseFilter !== 'all' &&
        normalizeText(s.courseCode) !== normalizeText(courseFilter)
      ) {
        return false;
      }
      if (
        instructorFilter !== 'all' &&
        normalizeText(s.instructorName) !== normalizeText(instructorFilter)
      ) {
        return false;
      }
      if (dateFilter && String(s.date || '') !== dateFilter) {
        return false;
      }
      if (
        statusFilter !== 'all' &&
        normalizeText(s.status) !== normalizeText(statusFilter)
      ) {
        return false;
      }
      return true;
    });
  }, [sessions, courseFilter, instructorFilter, dateFilter, statusFilter]);

  const {
    currentPage,
    setCurrentPage,
    paginatedItems: paginatedSessions,
    totalItems: totalSessionsCount,
  } = usePagination(filteredSessions, 10, [courseFilter, instructorFilter, dateFilter, statusFilter, appliedSearch]);

  const sessionRecords = useMemo(() => {
    if (!selectedSession) return [];
    return records.filter((r) => String(r.sessionId) === String(selectedSession._id));
  }, [selectedSession, records]);

  const hasActiveFilters =
    Boolean(appliedSearch) ||
    courseFilter !== 'all' ||
    instructorFilter !== 'all' ||
    Boolean(dateFilter) ||
    statusFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setCourseFilter('all');
    setInstructorFilter('all');
    setDateFilter('');
    setStatusFilter('all');
    if (appliedSearch) executeSearch('');
  };

  const resetForm = () => {
    setEditingId(null);
    setShowForm(false);
    setSessionForm(EMPTY_SESSION);
  };

  const handleOpenCreate = () => {
    setEditingId(null);
    setSessionForm(EMPTY_SESSION);
    setShowForm(true);
  };

  const handleOpenEdit = (s) => {
    setEditingId(s._id);
    setSessionForm({
      courseCode: s.courseCode || '',
      courseName: s.courseName || '',
      instructorName: s.instructorName || '',
      date: s.date || '',
      startTime: s.startTime || '',
      qrToken: s.qrToken || '',
      status: s.status || 'Live',
    });
    setShowForm(true);
  };

  const handleSaveSession = async (e) => {
    e.preventDefault();
    if (editingId) {
      setPendingUpdate({
        id: editingId,
        label: `${sessionForm.courseCode} (${sessionForm.date})`,
        payload: { ...sessionForm },
      });
      return;
    }

    setSubmitting(true);
    try {
      const created = await sessionsApi.create(sessionForm);
      setSessions((prev) => [created, ...prev]);
      onNotify('success', `Created session for ${created.courseCode}.`);
      resetForm();
    } catch (error) {
      onNotify('error', error.message || 'Failed to save session.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmUpdate = async () => {
    if (!pendingUpdate || submitting) return;
    setSubmitting(true);
    try {
      const updated = await sessionsApi.update(pendingUpdate.id, pendingUpdate.payload);
      setSessions((prev) =>
        prev.map((item) => (item._id === pendingUpdate.id ? updated : item))
      );
      if (selectedSession && selectedSession._id === pendingUpdate.id) {
        setSelectedSession(updated);
      }
      onNotify('success', `Updated session for ${updated.courseCode}.`);
      setPendingUpdate(null);
      resetForm();
    } catch (error) {
      setPendingUpdate(null);
      onNotify('error', error.message || 'Failed to update session.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      await sessionsApi.remove(pendingDelete.id);
      setSessions((prev) => prev.filter((item) => item._id !== pendingDelete.id));
      if (selectedSession && selectedSession._id === pendingDelete.id) {
        setSelectedSession(null);
      }
      onNotify('success', `Deleted session for ${pendingDelete.label}.`);
      setPendingDelete(null);
    } catch (error) {
      onNotify('error', error.message || 'Failed to delete session.');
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
              <CalendarClock size={18} aria-hidden="true" />
            </div>
            <div>
              <h2 className="admin-card-title">System Management &bull; Sessions</h2>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleOpenCreate}
          >
            <Plus size={15} aria-hidden="true" />
            <span>Add Session</span>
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
                placeholder="Search course, instructor, token, or date..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search sessions"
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
              aria-label="Filter sessions by course"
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
              value={instructorFilter}
              onChange={(e) => setInstructorFilter(e.target.value)}
              aria-label="Filter sessions by instructor"
            >
              <option value="all">All Instructors</option>
              {instructorOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>

            <input
              type="date"
              className="admin-filter-control"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter sessions by date"
            />

            <select
              className="admin-filter-control"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter sessions by status"
            >
              <option value="all">All Statuses</option>
              <option value="Live">Live</option>
              <option value="Scheduled">Scheduled</option>
              <option value="Closed">Closed</option>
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
          <form className="admin-inline-form" onSubmit={handleSaveSession}>
            <div className="admin-form-head">
              <h3>{editingId ? 'Edit Session' : 'Create New Session'}</h3>
              <button
                type="button"
                className="admin-icon-close"
                onClick={resetForm}
                aria-label="Close session form"
              >
                <X size={16} />
              </button>
            </div>
            <div className="admin-form-grid">
              <div className="admin-form-field">
                <label htmlFor="session-courseCode">Course Code *</label>
                <input
                  id="session-courseCode"
                  type="text"
                  placeholder="e.g. CS301"
                  value={sessionForm.courseCode}
                  onChange={(e) => {
                    const code = e.target.value;
                    const matched = courses.find(
                      (c) => normalizeText(c.code) === normalizeText(code)
                    );
                    setSessionForm((prev) => ({
                      ...prev,
                      courseCode: code,
                      courseName: matched && !prev.courseName ? matched.name : prev.courseName,
                      instructorName:
                        matched && !prev.instructorName
                          ? matched.instructorName
                          : prev.instructorName,
                    }));
                  }}
                  required
                />
              </div>
              <div className="admin-form-field">
                <label htmlFor="session-courseName">Course Name *</label>
                <input
                  id="session-courseName"
                  type="text"
                  placeholder="Course Name"
                  value={sessionForm.courseName}
                  onChange={(e) =>
                    setSessionForm({ ...sessionForm, courseName: e.target.value })
                  }
                  required
                />
              </div>
              <div className="admin-form-field">
                <label htmlFor="session-instructorName">Instructor Name</label>
                <input
                  id="session-instructorName"
                  type="text"
                  placeholder="Instructor Name"
                  value={sessionForm.instructorName}
                  onChange={(e) =>
                    setSessionForm({ ...sessionForm, instructorName: e.target.value })
                  }
                />
              </div>
              <div className="admin-form-field">
                <label htmlFor="session-date">Date *</label>
                <input
                  id="session-date"
                  type="date"
                  value={sessionForm.date}
                  onChange={(e) => setSessionForm({ ...sessionForm, date: e.target.value })}
                  required
                />
              </div>
              <div className="admin-form-field">
                <label htmlFor="session-startTime">Start Time *</label>
                <input
                  id="session-startTime"
                  type="text"
                  placeholder="e.g. 10:00 AM"
                  value={sessionForm.startTime}
                  onChange={(e) =>
                    setSessionForm({ ...sessionForm, startTime: e.target.value })
                  }
                  required
                />
              </div>
              <div className="admin-form-field">
                <label htmlFor="session-qrToken">QR Token</label>
                <input
                  id="session-qrToken"
                  type="text"
                  placeholder="e.g. UT-CS301-8492"
                  value={sessionForm.qrToken}
                  onChange={(e) =>
                    setSessionForm({ ...sessionForm, qrToken: e.target.value })
                  }
                />
              </div>
              <div className="admin-form-field">
                <label htmlFor="session-status">Session Status</label>
                <select
                  id="session-status"
                  value={sessionForm.status}
                  onChange={(e) => setSessionForm({ ...sessionForm, status: e.target.value })}
                >
                  <option value="Live">Live</option>
                  <option value="Scheduled">Scheduled</option>
                  <option value="Closed">Closed</option>
                </select>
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
                  : 'Create Session'}
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="admin-empty-box">
            <p>Loading sessions...</p>
          </div>
        ) : filteredSessions.length === 0 ? (
          <div className="admin-empty-box">
            <CalendarClock size={24} aria-hidden="true" />
            <p>
              {hasActiveFilters
                ? 'No sessions match the selected filters or search query.'
                : 'No class sessions found.'}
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
                  <th>Course Code</th>
                  <th>Course Name</th>
                  <th>Date</th>
                  <th>Start Time</th>
                  <th>Instructor</th>
                  <th>QR Token</th>
                  <th>Status</th>
                  <th className="admin-actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedSessions.map((s) => (
                  <tr key={s._id}>
                    <td>
                      <span className="admin-code-pill">{s.courseCode}</span>
                    </td>
                    <td>
                      <span className="admin-cell-truncate" title={s.courseName}>
                        <strong>{s.courseName}</strong>
                      </span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{s.date || '-'}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{s.startTime || '-'}</td>
                    <td>
                      <span className="admin-cell-truncate" title={s.instructorName || '-'}>
                        {s.instructorName || '-'}
                      </span>
                    </td>
                    <td>
                      {s.qrToken ? (
                        <code className="admin-code-pill">{s.qrToken}</code>
                      ) : (
                        <span>-</span>
                      )}
                    </td>
                    <td>
                      <span
                        className={`admin-badge status-${normalizeText(s.status || 'live')}`}
                      >
                        {s.status || 'Live'}
                      </span>
                    </td>
                    <td className="admin-actions-cell">
                      <div className="admin-row-actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm admin-action-btn"
                          onClick={() => setSelectedSession(s)}
                          aria-label={`View session ${s.courseCode} on ${s.date}`}
                        >
                          <Eye size={14} aria-hidden="true" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm admin-action-btn"
                          onClick={() => handleOpenEdit(s)}
                          aria-label={`Edit session ${s.courseCode}`}
                        >
                          <Edit3 size={14} aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm admin-action-btn"
                          onClick={() =>
                            setPendingDelete({
                              id: s._id,
                              label: `${s.courseCode} session (${s.date})`,
                            })
                          }
                          aria-label={`Delete session ${s.courseCode}`}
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
          totalItems={totalSessionsCount}
          itemsPerPage={10}
          onPageChange={setCurrentPage}
          itemLabel="sessions"
        />
      </section>

      {selectedSession && (
        <div
          className="admin-modal-backdrop"
          onMouseDown={() => setSelectedSession(null)}
        >
          <section
            className="admin-modal-panel admin-modal-wide"
            role="dialog"
            aria-modal="true"
            aria-label={`Session details for ${selectedSession.courseCode}`}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <header className="admin-modal-header">
              <div>
                <h2>
                  {selectedSession.courseCode} &ndash; {selectedSession.courseName}
                </h2>
                <p>
                  {selectedSession.date} &bull; {selectedSession.startTime}
                </p>
              </div>
              <button
                type="button"
                className="admin-icon-close"
                onClick={() => setSelectedSession(null)}
                aria-label="Close session details"
              >
                <X size={18} />
              </button>
            </header>

            <div className="admin-modal-body">
              <div className="admin-detail-grid">
                <div className="admin-detail-box">
                  <span>Course Code</span>
                  <strong>{selectedSession.courseCode}</strong>
                </div>
                <div className="admin-detail-box">
                  <span>Course Name</span>
                  <strong>{selectedSession.courseName}</strong>
                </div>
                <div className="admin-detail-box">
                  <span>Instructor</span>
                  <strong>{selectedSession.instructorName || 'Not specified'}</strong>
                </div>
                <div className="admin-detail-box">
                  <span>Session Status</span>
                  <strong>{selectedSession.status || 'Live'}</strong>
                </div>
                <div className="admin-detail-box">
                  <span>Date &amp; Time</span>
                  <strong>
                    {selectedSession.date} at {selectedSession.startTime}
                  </strong>
                </div>
                <div className="admin-detail-box">
                  <span>QR Token</span>
                  <strong>{selectedSession.qrToken || 'Not generated'}</strong>
                </div>
                <div className="admin-detail-box">
                  <span>Session ID</span>
                  <strong>{selectedSession._id}</strong>
                </div>
                <div className="admin-detail-box">
                  <span>Created At</span>
                  <strong>{formatDateTime(selectedSession.createdAt)}</strong>
                </div>
              </div>

              <div className="admin-detail-section">
                <h4>Session Attendance Check-ins ({sessionRecords.length})</h4>
                {sessionRecords.length === 0 ? (
                  <div className="admin-detail-notice" role="note">
                    <ClipboardCheck size={16} aria-hidden="true" />
                    <span>No attendance check-ins recorded for this session yet.</span>
                  </div>
                ) : (
                  <ul className="admin-sublist">
                    {sessionRecords.map((rec) => (
                      <li key={rec._id} className="admin-sublist-item">
                        <div>
                          <strong>
                            {rec.studentName} ({rec.studentId})
                          </strong>
                          <small>
                            {rec.verificationMethod || 'QR Scan'} &bull;{' '}
                            {formatDateTime(rec.checkedInAt || rec.createdAt)}
                          </small>
                        </div>
                        <span
                          className={`admin-badge status-${normalizeText(rec.status || 'present')}`}
                        >
                          {rec.status || 'Present'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <footer className="admin-modal-footer">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  const target = selectedSession;
                  setSelectedSession(null);
                  handleOpenEdit(target);
                }}
              >
                Edit Session
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setSelectedSession(null)}
              >
                Close
              </button>
            </footer>
          </section>
        </div>
      )}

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
