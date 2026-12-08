import React, { useState, useMemo } from 'react';
import { Star } from 'lucide-react';
import Pagination, { usePagination } from '../../../components/Pagination';

export default function InstructorReviews({ reviews = [], courses = [], onSelectStudentByCode }) {
  const [courseFilter, setCourseFilter] = useState('All');
  const [query, setQuery] = useState('');

  const filteredReviews = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reviews.filter((r) => {
      const matchesCourse =
        courseFilter === 'All' || String(r.course || '').toUpperCase().includes(courseFilter.toUpperCase());
      const stu = r.studentDetails || {};
      const haystack = `${stu.fullName || r.author || ''} ${stu.universityId || r.studentId || ''} ${stu.email || ''} ${stu.department || ''} ${r.course || ''} ${r.comment || ''}`.toLowerCase();
      const matchesQuery = !q || haystack.includes(q);
      return matchesCourse && matchesQuery;
    });
  }, [reviews, courseFilter, query]);

  const {
    currentPage,
    setCurrentPage,
    paginatedItems: paginatedReviews,
    totalItems,
  } = usePagination(filteredReviews, 6, [courseFilter, query]);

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
          <input
            className="search-input"
            type="search"
            aria-label="Search reviews"
            placeholder="Student name, ID, or comment"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      </div>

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
