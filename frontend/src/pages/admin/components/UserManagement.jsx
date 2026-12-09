import React, { useState, useMemo, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Users,
  Search,
  X,
  Plus,
  Eye,
  Edit3,
  Trash2,
  BookOpen,
} from 'lucide-react';
import { usersApi } from '../../../services/api';
import ConfirmationModal from './ConfirmationModal';
import Pagination, { usePagination } from '../../../components/Pagination';
import {
  getInitials,
  formatRoleLabel,
  formatDate,
  matchesSearch,
  normalizeText,
} from '../utils/adminHelpers';

const EMPTY_USER = {
  fullName: '',
  email: '',
  password: '',
  role: 'student',
  universityId: '',
  department: 'Computer Science',
  academicYear: '3rd Year (Junior)',
  phone: '',
  jobTitle: '',
  status: 'Active',
};

const ROLE_TABS = [
  { key: 'all', label: 'All Users' },
  { key: 'student', label: 'Students' },
  { key: 'instructor', label: 'Instructors' },
  { key: 'pending_instructors', label: 'Pending Instructors' },
  { key: 'admin', label: 'Admins' },
];

export default function UserManagement({
  users,
  setUsers,
  courses,
  loading,
  onNotify,
}) {
  const location = useLocation();
  const navigate = useNavigate();

  const [roleFilter, setRoleFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [searching, setSearching] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [userForm, setUserForm] = useState(EMPTY_USER);
  const [submitting, setSubmitting] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [pendingUpdate, setPendingUpdate] = useState(null);
  const [selectedEnrollCode, setSelectedEnrollCode] = useState('');
  const [enrollmentBusy, setEnrollmentBusy] = useState(false);

  useEffect(() => {
    const state = location.state;
    if (!state) return;

    if (state.defaultFilterRole) {
      setRoleFilter(state.defaultFilterRole);
    }

    if (state.openCreate) {
      setEditingId(null);
      setUserForm({
        ...EMPTY_USER,
        role: state.defaultRole || 'student',
      });
      setShowForm(true);
    }

    navigate(location.pathname, { replace: true, state: null });
  }, [location.state, location.pathname, navigate]);

  const roleCounts = useMemo(() => {
    const counts = { all: users.length, student: 0, instructor: 0, admin: 0 };
    users.forEach((u) => {
      const r = normalizeText(u.role);
      if (r === 'student') counts.student += 1;
      else if (r === 'instructor') counts.instructor += 1;
      else if (r === 'admin') counts.admin += 1;
    });
    return counts;
  }, [users]);

  const executeSearch = async (nextQuery) => {
    const trimmed = String(nextQuery || '').trim();
    setSearching(true);
    try {
      const data = await usersApi.getAll({ search: trimmed });
      setUsers(Array.isArray(data) ? data : []);
      setAppliedSearch(trimmed);
    } catch (error) {
      if (onNotify) onNotify('error', error?.message || 'Failed to search users.');
    } finally {
      setSearching(false);
    }
  };

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter === 'pending_instructors') {
        return normalizeText(u.role) === 'instructor' && u.approvalStatus === 'Pending';
      }
      return roleFilter === 'all' || normalizeText(u.role) === roleFilter;
    });
  }, [users, roleFilter]);

  const {
    currentPage,
    setCurrentPage,
    paginatedItems: paginatedUsers,
    totalItems: totalUsersCount,
  } = usePagination(filteredUsers, 10, [roleFilter, appliedSearch]);

  const instructorCourses = useMemo(() => {
    if (!selectedUser || normalizeText(selectedUser.role) !== 'instructor') {
      return [];
    }
    const targetEmail = normalizeText(selectedUser.email);
    const targetName = normalizeText(selectedUser.fullName);

    return courses.filter((c) => {
      const courseEmail = normalizeText(c.instructorEmail);
      const courseName = normalizeText(c.instructorName);
      if (targetEmail && courseEmail && courseEmail === targetEmail) return true;
      if (targetName && courseName && courseName === targetName) return true;
      return false;
    });
  }, [selectedUser, courses]);

  const studentEnrolledCourses = useMemo(() => {
    if (!selectedUser || normalizeText(selectedUser.role) !== 'student') {
      return [];
    }
    const codes = Array.isArray(selectedUser.enrolledCourses)
      ? selectedUser.enrolledCourses
      : [];
    return codes.map((rawCode) => {
      const code = String(rawCode || '').trim().toUpperCase();
      const matched = courses.find(
        (c) => String(c.code || '').trim().toUpperCase() === code
      );
      return {
        code,
        course: matched || null,
      };
    });
  }, [selectedUser, courses]);

  const studentAvailableCourses = useMemo(() => {
    if (!selectedUser || normalizeText(selectedUser.role) !== 'student') {
      return [];
    }
    const enrolledSet = new Set(
      (Array.isArray(selectedUser.enrolledCourses)
        ? selectedUser.enrolledCourses
        : []
      ).map((c) => String(c || '').trim().toUpperCase())
    );
    return courses.filter(
      (c) => !enrolledSet.has(String(c.code || '').trim().toUpperCase())
    );
  }, [selectedUser, courses]);

  const handleEnrollStudentCourse = async () => {
    if (!selectedUser || !selectedEnrollCode || enrollmentBusy) return;
    setEnrollmentBusy(true);
    try {
      const updated = await usersApi.enrollCourse(
        selectedUser._id,
        selectedEnrollCode
      );
      setUsers((prev) =>
        prev.map((item) => (item._id === updated._id ? updated : item))
      );
      setSelectedUser(updated);
      onNotify(
        'success',
        `Enrolled ${updated.fullName} in ${selectedEnrollCode}.`
      );
      setSelectedEnrollCode('');
    } catch (error) {
      onNotify('error', error.message || 'Failed to enroll student in course.');
    } finally {
      setEnrollmentBusy(false);
    }
  };

  const handleUnenrollStudentCourse = async (courseCode) => {
    if (!selectedUser || !courseCode || enrollmentBusy) return;
    setEnrollmentBusy(true);
    try {
      const updated = await usersApi.unenrollCourse(
        selectedUser._id,
        courseCode
      );
      setUsers((prev) =>
        prev.map((item) => (item._id === updated._id ? updated : item))
      );
      setSelectedUser(updated);
      onNotify(
        'success',
        `Removed ${courseCode} from ${updated.fullName}'s enrolled courses.`
      );
    } catch (error) {
      onNotify(
        'error',
        error.message || 'Failed to remove course from student.'
      );
    } finally {
      setEnrollmentBusy(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setShowForm(false);
    setUserForm(EMPTY_USER);
  };

  const handleOpenCreate = () => {
    setEditingId(null);
    setUserForm({
      ...EMPTY_USER,
      role: roleFilter !== 'all' ? roleFilter : 'student',
    });
    setShowForm(true);
  };

  const handleOpenEdit = (u) => {
    setEditingId(u._id);
    setUserForm({
      fullName: u.fullName || '',
      email: u.email || '',
      password: '',
      role: u.role || 'student',
      universityId: u.universityId || '',
      department: u.department || '',
      academicYear: u.academicYear || '',
      phone: u.phone || '',
      jobTitle: u.jobTitle || '',
      status: u.status || 'Active',
    });
    setShowForm(true);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    if (editingId) {
      setPendingUpdate({
        id: editingId,
        label: userForm.fullName || userForm.email || 'this user',
        payload: { ...userForm },
      });
      return;
    }

    setSubmitting(true);
    try {
      const created = await usersApi.createByAdmin({ ...userForm });
      setUsers((prev) => [created, ...prev]);
      onNotify('success', `Created user ${created.fullName}.`);
      resetForm();
    } catch (error) {
      onNotify('error', error.message || 'Failed to save user record.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproval = async (userItem, approvalStatus) => {
    try {
      const updated = await usersApi.updateApproval(userItem._id, approvalStatus);
      setUsers((prev) =>
        prev.map((item) => (item._id === userItem._id ? updated : item))
      );
      if (selectedUser && selectedUser._id === userItem._id) {
        setSelectedUser(updated);
      }
      onNotify('success', `${userItem.fullName} marked as ${approvalStatus}.`);
    } catch (error) {
      onNotify('error', error.message || 'Failed to update instructor approval status.');
    }
  };

  const handleConfirmUpdate = async () => {
    if (!pendingUpdate || submitting) return;
    setSubmitting(true);
    try {
      const updated = await usersApi.update(pendingUpdate.id, pendingUpdate.payload);
      setUsers((prev) =>
        prev.map((item) => (item._id === pendingUpdate.id ? updated : item))
      );
      if (selectedUser && selectedUser._id === pendingUpdate.id) {
        setSelectedUser(updated);
      }
      onNotify('success', `Updated user ${updated.fullName}.`);
      setPendingUpdate(null);
      resetForm();
    } catch (error) {
      setPendingUpdate(null);
      onNotify('error', error.message || 'Failed to update user record.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      await usersApi.remove(pendingDelete.id);
      setUsers((prev) => prev.filter((item) => item._id !== pendingDelete.id));
      if (selectedUser && selectedUser._id === pendingDelete.id) {
        setSelectedUser(null);
      }
      onNotify('success', `Deleted user ${pendingDelete.label}.`);
      setPendingDelete(null);
    } catch (error) {
      onNotify('error', error.message || 'Failed to delete user.');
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
              <Users size={18} aria-hidden="true" />
            </div>
            <div>
              <h2 className="admin-card-title">System Management &bull; Users</h2>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleOpenCreate}
          >
            <Plus size={15} aria-hidden="true" />
            <span>Add User</span>
          </button>
        </div>

        <div className="admin-controls-bar">
          <div className="admin-filter-tabs" role="tablist" aria-label="Filter users by role">
            {ROLE_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={roleFilter === tab.key}
                className={`admin-filter-tab${roleFilter === tab.key ? ' is-active' : ''}`}
                onClick={() => setRoleFilter(tab.key)}
              >
                <span>{tab.label}</span>
                <span className="admin-tab-count">{roleCounts[tab.key]}</span>
              </button>
            ))}
          </div>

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
                placeholder="Search name, ID, email, department, or role..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search users"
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
        </div>

        {showForm && (
          <form className="admin-inline-form" onSubmit={handleSaveUser}>
            <div className="admin-form-head">
              <h3>{editingId ? 'Edit User Account' : 'Create New User Account'}</h3>
              <button
                type="button"
                className="admin-icon-close"
                onClick={resetForm}
                aria-label="Close user form"
              >
                <X size={16} />
              </button>
            </div>
            <div className="admin-form-grid">
              <div className="admin-form-field">
                <label htmlFor="user-fullName">Full Name *</label>
                <input
                  id="user-fullName"
                  type="text"
                  placeholder="Full Name"
                  value={userForm.fullName}
                  onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })}
                  required
                />
              </div>
              <div className="admin-form-field">
                <label htmlFor="user-email">University Email *</label>
                <input
                  id="user-email"
                  type="email"
                  placeholder="University Email"
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  required
                />
              </div>
              <div className="admin-form-field">
                <label htmlFor="user-password">
                  {editingId ? 'New Password (optional)' : 'Password *'}
                </label>
                <input
                  id="user-password"
                  type="password"
                  placeholder={editingId ? 'Leave blank to keep existing' : 'Password'}
                  value={userForm.password}
                  onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                  required={!editingId}
                />
              </div>
              <div className="admin-form-field">
                <label htmlFor="user-role">Role</label>
                <select
                  id="user-role"
                  value={userForm.role}
                  onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                >
                  <option value="student">Student</option>
                  <option value="instructor">Instructor</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="admin-form-field">
                <label htmlFor="user-universityId">University ID</label>
                <input
                  id="user-universityId"
                  type="text"
                  placeholder="University ID"
                  value={userForm.universityId}
                  onChange={(e) => setUserForm({ ...userForm, universityId: e.target.value })}
                />
              </div>
              <div className="admin-form-field">
                <label htmlFor="user-department">Department</label>
                <input
                  id="user-department"
                  type="text"
                  placeholder="Department"
                  value={userForm.department}
                  onChange={(e) => setUserForm({ ...userForm, department: e.target.value })}
                />
              </div>
              {userForm.role === 'student' ? (
                <div className="admin-form-field">
                  <label htmlFor="user-academicYear">Academic Year</label>
                  <input
                    id="user-academicYear"
                    type="text"
                    placeholder="e.g. 3rd Year (Junior)"
                    value={userForm.academicYear}
                    onChange={(e) => setUserForm({ ...userForm, academicYear: e.target.value })}
                  />
                </div>
              ) : (
                <div className="admin-form-field">
                  <label htmlFor="user-jobTitle">Job Title</label>
                  <input
                    id="user-jobTitle"
                    type="text"
                    placeholder="e.g. Associate Professor"
                    value={userForm.jobTitle}
                    onChange={(e) => setUserForm({ ...userForm, jobTitle: e.target.value })}
                  />
                </div>
              )}
              <div className="admin-form-field">
                <label htmlFor="user-phone">Phone Number</label>
                <input
                  id="user-phone"
                  type="text"
                  placeholder="+20 100 000 0000"
                  value={userForm.phone}
                  onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                />
              </div>
              <div className="admin-form-field">
                <label htmlFor="user-status">Status</label>
                <select
                  id="user-status"
                  value={userForm.status}
                  onChange={(e) => setUserForm({ ...userForm, status: e.target.value })}
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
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
                  : 'Create User'}
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="admin-empty-box">
            <p>Loading user accounts...</p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="admin-empty-box">
            <Users size={24} aria-hidden="true" />
            <p>
              {appliedSearch || roleFilter !== 'all'
                ? 'No users match the selected filter or search query.'
                : 'No users found in the system.'}
            </p>
            {(appliedSearch || roleFilter !== 'all') && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setSearchQuery('');
                  setRoleFilter('all');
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
                  <th>Full Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>University ID</th>
                  <th>Department</th>
                  <th>Status</th>
                  <th className="admin-actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedUsers.map((u) => (
                  <tr key={u._id}>
                    <td>
                      <div className="admin-user-cell">
                        <span className="admin-mini-avatar">
                          {u.profilePicture ? (
                            <img src={u.profilePicture} alt={u.fullName} />
                          ) : (
                            <span>{getInitials(u.fullName)}</span>
                          )}
                        </span>
                        <span className="admin-cell-truncate" title={u.fullName}>
                          <strong>{u.fullName}</strong>
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="admin-cell-truncate" title={u.email}>
                        {u.email}
                      </span>
                    </td>
                    <td>
                      <span className={`admin-badge role-${normalizeText(u.role)}`}>
                        {formatRoleLabel(u.role)}
                      </span>
                    </td>
                    <td>
                      <span className="admin-code-pill">{u.universityId || '-'}</span>
                    </td>
                    <td>
                      <span className="admin-cell-truncate" title={u.department || '-'}>
                        {u.department || '-'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center' }}>
                        <span
                          className={`admin-badge ${
                            u.status === 'Inactive' ? 'status-inactive' : 'status-active'
                          }`}
                        >
                          {u.status || 'Active'}
                        </span>
                        {normalizeText(u.role) === 'instructor' && u.approvalStatus && u.approvalStatus !== 'Approved' && (
                          <span
                            className={`admin-badge ${
                              u.approvalStatus === 'Rejected' ? 'status-inactive' : 'status-warning'
                            }`}
                          >
                            {u.approvalStatus}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="admin-actions-cell">
                      <div className="admin-row-actions">
                        {normalizeText(u.role) === 'instructor' && u.approvalStatus === 'Pending' && (
                          <>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm admin-action-btn"
                              onClick={() => handleApproval(u, 'Approved')}
                              aria-label={`Approve ${u.fullName}`}
                            >
                              <span>Approve</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm admin-action-btn"
                              onClick={() => handleApproval(u, 'Rejected')}
                              aria-label={`Reject ${u.fullName}`}
                            >
                              <span>Reject</span>
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm admin-action-btn"
                          onClick={() => setSelectedUser(u)}
                          aria-label={`View details for ${u.fullName}`}
                        >
                          <Eye size={14} aria-hidden="true" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm admin-action-btn"
                          onClick={() => handleOpenEdit(u)}
                          aria-label={`Edit ${u.fullName}`}
                        >
                          <Edit3 size={14} aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm admin-action-btn"
                          onClick={() =>
                            setPendingDelete({
                              id: u._id,
                              label: u.fullName || u.email,
                            })
                          }
                          aria-label={`Delete ${u.fullName}`}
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
          totalItems={totalUsersCount}
          itemsPerPage={10}
          onPageChange={setCurrentPage}
          itemLabel="users"
        />
      </section>

      {selectedUser && (
        <div
          className="admin-modal-backdrop"
          onMouseDown={() => setSelectedUser(null)}
        >
          <section
            className="admin-modal-panel admin-modal-wide"
            role="dialog"
            aria-modal="true"
            aria-label={`User details for ${selectedUser.fullName}`}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <header className="admin-modal-header">
              <div className="admin-detail-head">
                <div className="admin-detail-avatar">
                  {selectedUser.profilePicture ? (
                    <img src={selectedUser.profilePicture} alt={selectedUser.fullName} />
                  ) : (
                    <span>{getInitials(selectedUser.fullName)}</span>
                  )}
                </div>
                <div>
                  <h2>{selectedUser.fullName}</h2>
                  <p>
                    {formatRoleLabel(selectedUser.role)} &bull; {selectedUser.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="admin-icon-close"
                onClick={() => setSelectedUser(null)}
                aria-label="Close user details"
              >
                <X size={18} />
              </button>
            </header>

            <div className="admin-modal-body">
              <div className="admin-detail-grid">
                <div className="admin-detail-box">
                  <span>Full Name</span>
                  <strong>{selectedUser.fullName || 'Not provided'}</strong>
                </div>
                <div className="admin-detail-box">
                  <span>Email Address</span>
                  <strong>{selectedUser.email || 'Not provided'}</strong>
                </div>
                <div className="admin-detail-box">
                  <span>University ID</span>
                  <strong>{selectedUser.universityId || 'Not assigned'}</strong>
                </div>
                <div className="admin-detail-box">
                  <span>Department</span>
                  <strong>{selectedUser.department || 'Not specified'}</strong>
                </div>

                {normalizeText(selectedUser.role) === 'student' && (
                  <div className="admin-detail-box">
                    <span>Academic Year</span>
                    <strong>{selectedUser.academicYear || 'Not specified'}</strong>
                  </div>
                )}

                {normalizeText(selectedUser.role) !== 'student' && (
                  <div className="admin-detail-box">
                    <span>Job Title</span>
                    <strong>{selectedUser.jobTitle || 'Not specified'}</strong>
                  </div>
                )}

                <div className="admin-detail-box">
                  <span>Account Status</span>
                  <strong>{selectedUser.status || 'Active'}</strong>
                </div>

                {selectedUser.createdAt && (
                  <div className="admin-detail-box">
                    <span>Registered On</span>
                    <strong>{formatDate(selectedUser.createdAt)}</strong>
                  </div>
                )}
              </div>

              {normalizeText(selectedUser.role) === 'student' && (
                <div className="admin-detail-section">
                  <h4>Enrolled Courses ({studentEnrolledCourses.length})</h4>
                  {studentAvailableCourses.length > 0 && (
                    <div className="admin-enroll-bar">
                      <select
                        value={selectedEnrollCode}
                        onChange={(e) => setSelectedEnrollCode(e.target.value)}
                        aria-label="Select course to enroll student"
                      >
                        <option value="">Select a course to add...</option>
                        {studentAvailableCourses.map((c) => (
                          <option key={c._id || c.code} value={c.code}>
                            {c.code} &ndash; {c.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={!selectedEnrollCode || enrollmentBusy}
                        onClick={handleEnrollStudentCourse}
                      >
                        <Plus size={14} aria-hidden="true" />
                        <span>Enroll</span>
                      </button>
                    </div>
                  )}
                  {studentEnrolledCourses.length === 0 ? (
                    <div className="admin-detail-notice" role="note">
                      <BookOpen size={16} aria-hidden="true" />
                      <span>This student has not registered for any courses yet.</span>
                    </div>
                  ) : (
                    <ul className="admin-sublist">
                      {studentEnrolledCourses.map(({ code, course }) => (
                        <li key={code} className="admin-sublist-item">
                          <div>
                            <strong>
                              {course ? `${course.code} \u2013 ${course.name}` : code}
                            </strong>
                            <small>
                              {course
                                ? `${course.department || 'Department'}${
                                    course.schedule ? ` · ${course.schedule}` : ''
                                  }`
                                : 'Course record not found in catalog'}
                            </small>
                          </div>
                          <span className="admin-sublist-actions">
                            <span className="admin-code-pill">{code}</span>
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm admin-action-btn"
                              disabled={enrollmentBusy}
                              onClick={() => handleUnenrollStudentCourse(code)}
                              aria-label={`Remove ${code} from ${selectedUser.fullName}`}
                            >
                              <Trash2 size={14} aria-hidden="true" />
                              <span>Remove</span>
                            </button>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {normalizeText(selectedUser.role) === 'instructor' && (
                <div className="admin-detail-section">
                  <h4>Courses Taught ({instructorCourses.length})</h4>
                  {instructorCourses.length === 0 ? (
                    <div className="admin-detail-notice" role="note">
                      <BookOpen size={16} aria-hidden="true" />
                      <span>No courses currently matched to this instructor&apos;s name or email.</span>
                    </div>
                  ) : (
                    <ul className="admin-sublist">
                      {instructorCourses.map((course) => (
                        <li key={course._id} className="admin-sublist-item">
                          <div>
                            <strong>
                              {course.code} &ndash; {course.name}
                            </strong>
                            <small>
                              {course.department || 'Department'}
                              {course.schedule ? ` · ${course.schedule}` : ''}
                            </small>
                          </div>
                          <span className="admin-code-pill">{course.code}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <footer className="admin-modal-footer">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  const target = selectedUser;
                  setSelectedUser(null);
                  handleOpenEdit(target);
                }}
              >
                Edit User
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setSelectedUser(null)}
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
