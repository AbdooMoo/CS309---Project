import React, { useState, useMemo } from 'react';
import { Check, MessageSquare, Search, Star, Trash2, X, XCircle } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { reviewsApi } from '../../../services/api';
import ConfirmationModal from './ConfirmationModal';
import Pagination, { usePagination } from '../../../components/Pagination';
import { matchesSearch, normalizeText } from '../utils/adminHelpers';

export default function ReviewsManagement({
  reviews = [],
  setReviews,
  courses = [],
  loading,
  onNotify,
}) {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [searching, setSearching] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [courseFilter, setCourseFilter] = useState('all');
  const [ratingFilter, setRatingFilter] = useState('all');
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const statusCounts = useMemo(() => {
    const counts = { all: reviews.length, pending: 0, approved: 0, rejected: 0 };
    reviews.forEach((r) => {
      const st = r.status || 'Pending Approval';
      if (st === 'Approved') counts.approved += 1;
      else if (st === 'Rejected') counts.rejected += 1;
      else counts.pending += 1;
    });
    return counts;
  }, [reviews]);

  const courseOptions = useMemo(() => {
    const set = new Set();
    courses.forEach((c) => {
      if (c.code) set.add(c.code.toUpperCase());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [courses]);

  const executeSearch = async (nextQuery) => {
    const trimmed = String(nextQuery || '').trim();
    setSearching(true);
    try {
      const data = await reviewsApi.getAll({ includeAll: true, search: trimmed });
      setReviews(Array.isArray(data) ? data : []);
      setAppliedSearch(trimmed);
    } catch (error) {
      if (onNotify) onNotify('error', error?.message || 'Failed to search reviews.');
    } finally {
      setSearching(false);
    }
  };

  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      const reviewStatus = r.status || 'Pending Approval';
      if (statusFilter !== 'all' && reviewStatus !== statusFilter) {
        return false;
      }
      if (
        courseFilter !== 'all' &&
        !normalizeText(r.course).includes(normalizeText(courseFilter))
      ) {
        return false;
      }
      if (ratingFilter !== 'all' && Number(r.rating) !== Number(ratingFilter)) {
        return false;
      }
      return true;
    });
  }, [reviews, statusFilter, courseFilter, ratingFilter]);

  const {
    currentPage,
    setCurrentPage,
    paginatedItems: paginatedReviews,
    totalItems: totalReviewsCount,
  } = usePagination(filteredReviews, 8, [statusFilter, courseFilter, ratingFilter, appliedSearch]);

  const hasActiveFilters =
    Boolean(appliedSearch) || statusFilter !== 'all' || courseFilter !== 'all' || ratingFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setCourseFilter('all');
    setRatingFilter('all');
    if (appliedSearch) executeSearch('');
  };

  const handleUpdateStatus = async (review, nextStatus) => {
    if (!review?._id || updatingId) return;
    setUpdatingId(review._id);
    try {
      const updated = await reviewsApi.updateStatus(review._id, {
        status: nextStatus,
        adminId: user?._id,
      });
      setReviews((prev) =>
        prev.map((item) => (item._id === review._id ? updated : item))
      );
      const stuName = review.studentDetails?.fullName || review.author || 'Student';
      if (onNotify) {
        onNotify(
          'success',
          `Review from ${stuName} ${nextStatus === 'Approved' ? 'approved and published' : 'rejected'}.`
        );
      }
    } catch (error) {
      if (onNotify) onNotify('error', error.message || 'Failed to update review status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      await reviewsApi.remove(pendingDelete.id);
      setReviews((prev) => prev.filter((item) => item._id !== pendingDelete.id));
      if (onNotify) onNotify('info', `Deleted review from ${pendingDelete.label}.`);
      setPendingDelete(null);
    } catch (error) {
      if (onNotify) onNotify('error', error.message || 'Failed to delete review.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="admin-module">
      <section className="admin-panel">
        <div className="admin-panel-header">
          <div>
            <h2>Student Reviews ({filteredReviews.length})</h2>
            <p>Review pending feedback and approve or reject reviews before public display</p>
          </div>
        </div>

        <div className="admin-filter-tabs" role="tablist" aria-label="Filter reviews by approval status">
          {[
            { id: 'all', label: 'All Reviews', count: statusCounts.all },
            { id: 'Pending Approval', label: 'Pending Approval', count: statusCounts.pending },
            { id: 'Approved', label: 'Approved', count: statusCounts.approved },
            { id: 'Rejected', label: 'Rejected', count: statusCounts.rejected },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab.id}
              className={`admin-filter-tab${statusFilter === tab.id ? ' is-active' : ''}`}
              onClick={() => setStatusFilter(tab.id)}
            >
              <span>{tab.label}</span>
              <span className="admin-tab-count">{tab.count}</span>
            </button>
          ))}
        </div>

        <div className="admin-toolbar">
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
                placeholder="Search by student name, ID, email, course, or comment..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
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
                  <X size={14} />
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
          <div className="admin-filter-group">
            <select
              className="admin-filter-select"
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              aria-label="Filter by course"
            >
              <option value="all">All Courses</option>
              {courseOptions.map((code) => (
                <option key={code} value={code}>{code}</option>
              ))}
            </select>
            <select
              className="admin-filter-select"
              value={ratingFilter}
              onChange={(e) => setRatingFilter(e.target.value)}
              aria-label="Filter by rating"
            >
              <option value="all">All Ratings</option>
              <option value="5">5 Stars</option>
              <option value="4">4 Stars</option>
              <option value="3">3 Stars</option>
              <option value="2">2 Stars</option>
              <option value="1">1 Star</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="admin-empty-box">
            <p>Loading student reviews...</p>
          </div>
        ) : filteredReviews.length === 0 ? (
          <div className="admin-empty-box">
            <MessageSquare size={24} aria-hidden="true" />
            <p>
              {hasActiveFilters
                ? 'No student reviews match the selected filters.'
                : 'No student reviews submitted yet.'}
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
                  <th>Student</th>
                  <th>Student ID</th>
                  <th>Department &amp; Level</th>
                  <th>Course</th>
                  <th>Rating</th>
                  <th>Comment</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th className="admin-actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedReviews.map((r) => {
                  const stu = r.studentDetails || {};
                  const stuName = stu.fullName || r.author || 'Student';
                  const stuId = stu.universityId || r.studentId || '-';
                  const reviewStatus = r.status || 'Pending Approval';
                  const statusTone =
                    reviewStatus === 'Approved'
                      ? 'status-active'
                      : reviewStatus === 'Rejected'
                      ? 'status-inactive'
                      : 'status-upcoming';
                  const isBusy = updatingId === r._id;
                  return (
                    <tr key={r._id}>
                      <td>
                        <strong>{stuName}</strong>
                        {stu.email && (
                          <div style={{ fontSize: '0.76rem', color: '#6b7280' }}>{stu.email}</div>
                        )}
                      </td>
                      <td>
                        <span className="admin-code-pill">{stuId}</span>
                      </td>
                      <td>
                        <div>{stu.department || 'Computer Science'}</div>
                        <div style={{ fontSize: '0.76rem', color: '#6b7280' }}>
                          {stu.academicYear || 'Student'}
                        </div>
                      </td>
                      <td>
                        <strong>{r.course}</strong>
                        <div style={{ fontSize: '0.76rem', color: '#6b7280' }}>{r.session || 'Latest'}</div>
                      </td>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700 }}>
                          <Star size={14} fill="#C49A52" stroke="#C49A52" />
                          {r.rating} / 5
                        </span>
                      </td>
                      <td style={{ maxWidth: '280px' }}>{r.comment}</td>
                      <td>
                        <span className={`admin-badge ${statusTone}`}>
                          {reviewStatus}
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{r.date || '-'}</td>
                      <td className="admin-actions-cell">
                        <div className="admin-row-actions">
                          {reviewStatus !== 'Approved' && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm admin-action-btn"
                              disabled={isBusy}
                              onClick={() => handleUpdateStatus(r, 'Approved')}
                              aria-label={`Approve review by ${stuName}`}
                            >
                              <Check size={14} aria-hidden="true" />
                              <span>{isBusy ? 'Saving...' : 'Approve'}</span>
                            </button>
                          )}
                          {reviewStatus !== 'Rejected' && (
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm admin-action-btn"
                              disabled={isBusy}
                              onClick={() => handleUpdateStatus(r, 'Rejected')}
                              aria-label={`Reject review by ${stuName}`}
                            >
                              <XCircle size={14} aria-hidden="true" />
                              <span>{isBusy ? 'Saving...' : 'Reject'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm admin-action-btn"
                            disabled={isBusy}
                            onClick={() =>
                              setPendingDelete({
                                id: r._id,
                                label: `${stuName} (${r.course})`,
                              })
                            }
                            aria-label={`Delete review by ${stuName}`}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination
          currentPage={currentPage}
          totalItems={totalReviewsCount}
          itemsPerPage={8}
          onPageChange={setCurrentPage}
          itemLabel="reviews"
        />
      </section>

      <ConfirmationModal
        open={Boolean(pendingDelete)}
        title="Are you sure you want to delete this review?"
        description={
          pendingDelete
            ? `You are about to permanently delete the review by ${pendingDelete.label}.`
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
    </div>
  );
}
