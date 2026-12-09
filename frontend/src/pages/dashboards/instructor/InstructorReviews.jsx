import React, { useState, useMemo } from 'react';
import { Search, Star, X } from 'lucide-react';
import Pagination, { usePagination } from '../../../components/Pagination';

export default function InstructorReviews({ reviews = [], courses = [], onSearch, onSelectStudentByCode }) {
  const [courseFilter, setCourseFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  const sourceReviews = searchResults !== null ? searchResults : reviews;
  const filteredReviews = useMemo(() => {
    return sourceReviews.filter((r) => (
      courseFilter === 'All' || String(r.course || '').toUpperCase().includes(courseFilter.toUpperCase())
    ));
  }, [sourceReviews, courseFilter]);

  const {
    currentPage,
    setCurrentPage,
    paginatedItems: paginatedReviews,
    totalItems,
  } = usePagination(filteredReviews, 6, [courseFilter, appliedQuery]);

  const executeSearch = async (nextQuery) => {
    const trimmed = String(nextQuery || '').trim();
    if (!trimmed) {
      setSearchResults(null);
      setAppliedQuery('');
      setSearchError('');
      return;
    }
    if (!onSearch) return;
    setSearching(true);
    setSearchError('');
    try {
      const results = await onSearch(trimmed);
      setSearchResults(results);
      setAppliedQuery(trimmed);
    } catch (error) {
      setSearchError(error?.message || 'Failed to search reviews.');
    } finally {
      setSearching(false);
    }
  };

  const avgRating = useMemo(() => {
    if (filteredReviews.length === 0) return '0.0';
    const sum = filteredReviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
    return (sum / filteredReviews.length).toFixed(1);
  }, [filteredReviews]);

  return (
    <section className="view-section">
      <div className="view-toolbar">
        <p>
          {filteredReviews.length} student reviews &middot; Average rating <strong>{avgRating} / 5</strong>
        </p>
        <div className="toolbar-actions">
          <select
            className="search-input"
            aria-label="Filter reviews by course"
            value={courseFilter}
            onChange={(event) => setCourseFilter(event.target.value)}
          >
            <option value="All">All courses</option>
            {courses.map((course) => (
              <option key={course.id} value={course.code}>{course.code}</option>
            ))}
          </select>
          <form
            className="instructor-search-form"
            onSubmit={(event) => {
              event.preventDefault();
              executeSearch(query);
            }}
          >
            <div className="student-search-box">
              <Search size={15} className="student-search-icon" aria-hidden="true" />
              <input
                className="search-input student-search-input"
                type="text"
                aria-label="Search reviews"
                placeholder="Student name, ID, or comment"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              {query && (
                <button
                  type="button"
                  className="student-search-clear"
                  aria-label="Clear search"
                  onClick={() => {
                    setQuery('');
                    if (appliedQuery) executeSearch('');
                  }}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="button button-primary button-small"
              disabled={searching}
            >
              {searching ? 'Searching...' : 'Search'}
            </button>
          </form>
        </div>
      </div>
      {searchError && <p className="profile-upload-status profile-upload-error" role="alert">{searchError}</p>}

      <div className="session-list">
        {paginatedReviews.map((review, index) => {
          const stu = review.studentDetails || {};
          const stuName = stu.fullName || review.author || 'Student';
          const stuCode = stu.universityId || review.studentId || 'N/A';
          return (
            <article className="session-row instructor-review-row" key={review._id || index}>
              <div className="session-date">
                <span>{review.date || 'Recent'}</span>
                <small>{review.session || 'Session'}</small>
              </div>
              <div className="session-details">
                <div className="session-title-line">
                  <h2>{review.course}</h2>
                  <span className="review-stars-inline" aria-label={`${review.rating} out of 5 stars`}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        size={14}
                        fill={star <= Number(review.rating) ? '#b48c56' : 'none'}
                        stroke="#b48c56"
                      />
                    ))}
                    <strong>{review.rating}/5</strong>
                  </span>
                </div>
                <p className="instructor-review-comment">&ldquo;{review.comment}&rdquo;</p>
                <div className="instructor-review-student">
                  <button
                    type="button"
                    className="student-link-btn"
                    onClick={() => onSelectStudentByCode?.(stuCode, stuName, stu.email || '')}
                  >
                    <strong>{stuName}</strong> ({stuCode})
                  </button>
                  {stu.email && <span> &middot; {stu.email}</span>}
                  {stu.department && <span> &middot; {stu.department}</span>}
                  {stu.academicYear && <span> &middot; {stu.academicYear}</span>}
                </div>
              </div>
            </article>
          );
        })}
        {filteredReviews.length === 0 && (
          <p className="empty-state">No student reviews match those filters yet.</p>
        )}
      </div>
      <Pagination
        currentPage={currentPage}
        totalItems={totalItems}
        itemsPerPage={6}
        onPageChange={setCurrentPage}
        itemLabel="reviews"
      />
    </section>
  );
}
