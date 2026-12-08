import React, { useState, useMemo, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Search,
  X,
  Plus,
  Eye,
  Edit3,
  Trash2,
  CalendarClock,
  ShoppingCart,
  Check,
} from 'lucide-react';
import { coursesApi } from '../../../services/api';
import { useCart, normalizeCartCode } from '../../../context/CartContext';
import ConfirmationModal from './ConfirmationModal';
import Pagination, { usePagination } from '../../../components/Pagination';
import { formatDate, matchesSearch, normalizeText } from '../utils/adminHelpers';

const EMPTY_COURSE = {
  code: '',
  name: '',
  department: 'Computer Science',
  instructorName: '',
  instructorEmail: '',
  schedule: '',
};

export default function CourseManagement({
  courses,
  setCourses,
  sessions,
  loading,
  onNotify,
}) {
  const { cartCount, isInCart, toggleCartCourse, refreshCart, cartBusyCode } = useCart();
  const location = useLocation();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [searching, setSearching] = useState(false);
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [courseForm, setCourseForm] = useState(EMPTY_COURSE);
  const [submitting, setSubmitting] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [pendingUpdate, setPendingUpdate] = useState(null);

  useEffect(() => {
    const state = location.state;
    if (!state) return;

    if (state.openCreate) {
      setEditingId(null);
      setCourseForm(EMPTY_COURSE);
      setShowForm(true);
    }

    navigate(location.pathname, { replace: true, state: null });
  }, [location.state, location.pathname, navigate]);

  const departments = useMemo(() => {
    const set = new Set();
    courses.forEach((c) => {
      if (c.department && c.department.trim()) {
        set.add(c.department.trim());
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [courses]);

  const executeSearch = async (nextQuery) => {
    const trimmed = String(nextQuery || '').trim();
    setSearching(true);
    try {
      const data = await coursesApi.getAll({ search: trimmed });
      setCourses(Array.isArray(data) ? data : []);
      setAppliedSearch(trimmed);
    } catch (error) {
      if (onNotify) onNotify('error', error?.message || 'Failed to search courses.');
    } finally {
      setSearching(false);
    }
  };

  const filteredCourses = useMemo(() => {
    return courses.filter((c) => {
      return (
        departmentFilter === 'all' ||
        normalizeText(c.department) === normalizeText(departmentFilter)
      );
    });
  }, [courses, departmentFilter]);

  const {
    currentPage,
    setCurrentPage,
    paginatedItems: paginatedCourses,
    totalItems: totalCoursesCount,
  } = usePagination(filteredCourses, 10, [departmentFilter, appliedSearch]);

  const courseSessions = useMemo(() => {
    if (!selectedCourse) return [];
    const targetCode = normalizeText(selectedCourse.code);
    return sessions.filter((s) => normalizeText(s.courseCode) === targetCode);
  }, [selectedCourse, sessions]);

  const resetForm = () => {
    setEditingId(null);
    setShowForm(false);
    setCourseForm(EMPTY_COURSE);
  };

  const handleOpenCreate = () => {
    setEditingId(null);
    setCourseForm(EMPTY_COURSE);
    setShowForm(true);
  };

  const handleOpenEdit = (c) => {
    setEditingId(c._id);
    setCourseForm({
      code: c.code || '',
      name: c.name || '',
      department: c.department || '',
      instructorName: c.instructorName || '',
      instructorEmail: c.instructorEmail || '',
      schedule: c.schedule || '',
    });
    setShowForm(true);
  };

  const handleSaveCourse = async (e) => {
    e.preventDefault();
    if (editingId) {
      setPendingUpdate({
        id: editingId,
        label: courseForm.code ? `${courseForm.code} – ${courseForm.name}` : courseForm.name,
        payload: { ...courseForm },
      });
      return;
    }

    setSubmitting(true);
    try {
      const created = await coursesApi.create(courseForm);
      setCourses((prev) => [created, ...prev]);
      onNotify('success', `Created course ${created.code}.`);
      resetForm();
    } catch (error) {
      onNotify('error', error.message || 'Failed to save course.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmUpdate = async () => {
    if (!pendingUpdate || submitting) return;
    setSubmitting(true);
    try {
      const updated = await coursesApi.update(pendingUpdate.id, pendingUpdate.payload);
      setCourses((prev) =>
        prev.map((item) => (item._id === pendingUpdate.id ? updated : item))
      );
      if (selectedCourse && selectedCourse._id === pendingUpdate.id) {
        setSelectedCourse(updated);
      }
      onNotify('success', `Updated course ${updated.code}.`);
      setPendingUpdate(null);
      resetForm();
    } catch (error) {
      setPendingUpdate(null);
      onNotify('error', error.message || 'Failed to update course.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      await coursesApi.remove(pendingDelete.id);
      setCourses((prev) => prev.filter((item) => item._id !== pendingDelete.id));
      if (selectedCourse && selectedCourse._id === pendingDelete.id) {
        setSelectedCourse(null);
      }
      await refreshCart();
      onNotify('success', `Deleted course ${pendingDelete.label}.`);
      setPendingDelete(null);
    } catch (error) {
      onNotify('error', error.message || 'Failed to delete course.');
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
              <BookOpen size={18} aria-hidden="true" />
            </div>
            <div>
              <h2 className="admin-card-title">System Management &bull; Courses</h2>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Link
              to="/reports-builder"
              className="btn btn-secondary btn-sm"
              style={{ textDecoration: 'none' }}
            >
              <ShoppingCart size={15} aria-hidden="true" />
              <span>Report Cart ({cartCount})</span>
            </Link>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleOpenCreate}
            >
              <Plus size={15} aria-hidden="true" />
              <span>Add Course</span>
            </button>
          </div>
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
                placeholder="Search code, course name, department, or instructor..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search courses"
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
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              aria-label="Filter courses by department"
            >
              <option value="all">All Departments</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>

            {(appliedSearch || departmentFilter !== 'all') && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setSearchQuery('');
                  setDepartmentFilter('all');
                  if (appliedSearch) executeSearch('');
                }}
              >
                Clear Filters
              </button>
            )}
          </div>
        </div>

        {showForm && (
          <form className="admin-inline-form" onSubmit={handleSaveCourse}>
            <div className="admin-form-head">
              <h3>{editingId ? 'Edit Course' : 'Create New Course'}</h3>
              <button
                type="button"
                className="admin-icon-close"
                onClick={resetForm}
                aria-label="Close course form"
              >
                <X size={16} />
              </button>
            </div>
            <div className="admin-form-grid">
              <div className="admin-form-field">
                <label htmlFor="course-code">Course Code *</label>
                <input
                  id="course-code"
                  type="text"
                  placeholder="e.g. CS301"
                  value={courseForm.code}
                  onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })}
                  required
                />
              </div>
              <div className="admin-form-field">
                <label htmlFor="course-name">Course Name *</label>
                <input
                  id="course-name"
                  type="text"
                  placeholder="Course Name"
                  value={courseForm.name}
                  onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })}
                  required
                />
              </div>
              <div className="admin-form-field">
                <label htmlFor="course-department">Department</label>
                <input
                  id="course-department"
                  type="text"
                  placeholder="Department"
                  value={courseForm.department}
                  onChange={(e) => setCourseForm({ ...courseForm, department: e.target.value })}
                />
              </div>
              <div className="admin-form-field">
                <label htmlFor="course-instructorName">Instructor Name</label>
                <input
                  id="course-instructorName"
                  type="text"
                  placeholder="Instructor Name"
                  value={courseForm.instructorName}
                  onChange={(e) =>
                    setCourseForm({ ...courseForm, instructorName: e.target.value })
                  }
                />
              </div>
              <div className="admin-form-field">
                <label htmlFor="course-instructorEmail">Instructor Email</label>
                <input
                  id="course-instructorEmail"
                  type="email"
                  placeholder="instructor@science.cu.edu.eg"
                  value={courseForm.instructorEmail}
                  onChange={(e) =>
                    setCourseForm({ ...courseForm, instructorEmail: e.target.value })
                  }
                />
              </div>
              <div className="admin-form-field">
                <label htmlFor="course-schedule">Schedule</label>
                <input
                  id="course-schedule"
                  type="text"
                  placeholder="e.g. Sun · 10:00 AM"
                  value={courseForm.schedule}
                  onChange={(e) => setCourseForm({ ...courseForm, schedule: e.target.value })}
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
                  : 'Create Course'}
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="admin-empty-box">
            <p>Loading course records...</p>
          </div>
        ) : filteredCourses.length === 0 ? (
          <div className="admin-empty-box">
            <BookOpen size={24} aria-hidden="true" />
            <p>
              {appliedSearch || departmentFilter !== 'all'
                ? 'No courses match your search or department filter.'
                : 'No courses available.'}
            </p>
            {(appliedSearch || departmentFilter !== 'all') && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setSearchQuery('');
                  setDepartmentFilter('all');
                  if (appliedSearch) executeSearch('');
                }}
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
                  <th>Department</th>
                  <th>Instructor</th>
                  <th>Schedule</th>
                  <th className="admin-actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedCourses.map((c) => (
                  <tr key={c._id}>
                    <td>
                      <span className="admin-code-pill">{c.code}</span>
                    </td>
                    <td>
                      <span className="admin-cell-truncate" title={c.name}>
                        <strong>{c.name}</strong>
                      </span>
                    </td>
                    <td>
                      <span className="admin-cell-truncate" title={c.department || '-'}>
                        {c.department || '-'}
                      </span>
                    </td>
                    <td>
                      <div className="admin-cell-stack">
                        <span className="admin-cell-truncate" title={c.instructorName || '-'}>
                          {c.instructorName || '-'}
                        </span>
                        {c.instructorEmail && (
                          <small className="admin-cell-sub admin-cell-truncate" title={c.instructorEmail}>
                            {c.instructorEmail}
                          </small>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className="admin-cell-truncate" title={c.schedule || '-'}>
                        {c.schedule || '-'}
                      </span>
                    </td>
                    <td className="admin-actions-cell">
                      <div className="admin-row-actions">
                        <button
                          type="button"
                          className={`btn ${isInCart(c.code) ? 'btn-primary' : 'btn-secondary'} btn-sm admin-action-btn`}
                          disabled={cartBusyCode === normalizeCartCode(c.code)}
                          onClick={async () => {
                            const added = await toggleCartCourse(c);
                            onNotify(
                              'success',
                              added
                                ? `Added ${c.code} to report cart.`
                                : `Removed ${c.code} from report cart.`
                            );
                          }}
                          aria-label={
                            isInCart(c.code)
                              ? `Remove ${c.code} from report cart`
                              : `Add ${c.code} to report cart`
                          }
                        >
                          {isInCart(c.code) ? (
                            <Check size={14} aria-hidden="true" />
                          ) : (
                            <ShoppingCart size={14} aria-hidden="true" />
                          )}
                          <span>{isInCart(c.code) ? 'In Cart' : 'Cart'}</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm admin-action-btn"
                          onClick={() => setSelectedCourse(c)}
                          aria-label={`View details for ${c.code}`}
                        >
                          <Eye size={14} aria-hidden="true" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm admin-action-btn"
                          onClick={() => handleOpenEdit(c)}
                          aria-label={`Edit ${c.code}`}
                        >
                          <Edit3 size={14} aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm admin-action-btn"
                          onClick={() =>
                            setPendingDelete({
                              id: c._id,
                              label: c.code ? `${c.code} (${c.name})` : c.name,
                            })
                          }
                          aria-label={`Delete ${c.code}`}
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
          totalItems={totalCoursesCount}
          itemsPerPage={10}
          onPageChange={setCurrentPage}
          itemLabel="courses"
        />
      </section>

      {selectedCourse && (
        <div
          className="admin-modal-backdrop"
          onMouseDown={() => setSelectedCourse(null)}
        >
          <section
            className="admin-modal-panel admin-modal-wide"
            role="dialog"
            aria-modal="true"
            aria-label={`Course details for ${selectedCourse.code}`}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <header className="admin-modal-header">
              <div>
                <h2>
                  {selectedCourse.code} &ndash; {selectedCourse.name}
                </h2>
                <p>{selectedCourse.department || 'Department not specified'}</p>
              </div>
              <button
                type="button"
                className="admin-icon-close"
                onClick={() => setSelectedCourse(null)}
                aria-label="Close course details"
              >
                <X size={18} />
              </button>
            </header>

            <div className="admin-modal-body">
              <div className="admin-detail-grid">
                <div className="admin-detail-box">
                  <span>Course Code</span>
                  <strong>{selectedCourse.code}</strong>
                </div>
                <div className="admin-detail-box">
                  <span>Course Name</span>
                  <strong>{selectedCourse.name}</strong>
                </div>
                <div className="admin-detail-box">
                  <span>Department</span>
                  <strong>{selectedCourse.department || 'Not specified'}</strong>
                </div>
                <div className="admin-detail-box">
                  <span>Schedule</span>
                  <strong>{selectedCourse.schedule || 'Not scheduled'}</strong>
                </div>
                <div className="admin-detail-box">
                  <span>Instructor Name</span>
                  <strong>{selectedCourse.instructorName || 'Unassigned'}</strong>
                </div>
                <div className="admin-detail-box">
                  <span>Instructor Email</span>
                  <strong>{selectedCourse.instructorEmail || 'Not available'}</strong>
                </div>
                <div className="admin-detail-box">
                  <span>Reported Enrolled Count</span>
                  <strong>{selectedCourse.enrolledCount ?? 0}</strong>
                </div>
                <div className="admin-detail-box">
                  <span>Created On</span>
                  <strong>{formatDate(selectedCourse.createdAt)}</strong>
                </div>
              </div>

              <div className="admin-detail-section">
                <h4>Related Sessions ({courseSessions.length})</h4>
                {courseSessions.length === 0 ? (
                  <div className="admin-detail-notice" role="note">
                    <CalendarClock size={16} aria-hidden="true" />
                    <span>No attendance sessions recorded for {selectedCourse.code}.</span>
                  </div>
                ) : (
                  <ul className="admin-sublist">
                    {courseSessions.map((session) => (
                      <li key={session._id} className="admin-sublist-item">
                        <div>
                          <strong>
                            {session.date} &bull; {session.startTime}
                          </strong>
                          <small>
                            {session.instructorName ? `Instructor: ${session.instructorName}` : 'Session'}
                            {session.qrToken ? ` · Token: ${session.qrToken}` : ''}
                          </small>
                        </div>
                        <span
                          className={`admin-badge status-${normalizeText(session.status || 'live')}`}
                        >
                          {session.status || 'Live'}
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
                disabled={cartBusyCode === normalizeCartCode(selectedCourse.code)}
                onClick={() => toggleCartCourse(selectedCourse)}
              >
                {isInCart(selectedCourse.code) ? '✓ In Report Cart' : '+ Add to Report Cart'}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  const target = selectedCourse;
                  setSelectedCourse(null);
                  handleOpenEdit(target);
                }}
              >
                Edit Course
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setSelectedCourse(null)}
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
