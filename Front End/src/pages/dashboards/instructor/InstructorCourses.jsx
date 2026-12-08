import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import Pagination, { usePagination } from '../../../components/Pagination';
import { useCart, normalizeCartCode } from '../../../context/CartContext';

export default function InstructorCourses({ courses, onAddCourse, onStartSession, onViewStudents }) {
  const { cartCount, isInCart, toggleCartCourse, cartBusyCode } = useCart();
  const [query, setQuery] = useState('');
  const filteredCourses = courses.filter((course) => (
    `${course.code} ${course.name}`.toLowerCase().includes(query.toLowerCase())
  ));
  const {
    currentPage,
    setCurrentPage,
    paginatedItems: paginatedCourses,
    totalItems,
  } = usePagination(filteredCourses, 6, [query]);

  return (
    <section className="view-section">
      <div className="view-toolbar">
        <p>{courses.length} courses this semester</p>
        <div className="toolbar-actions">
          <input
            className="search-input"
            type="search"
            aria-label="Search courses"
            placeholder="Search courses"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <Link
            className="button button-secondary"
            to="/reports-builder"
            style={{ textDecoration: 'none' }}
          >
            Report Cart ({cartCount})
          </Link>
          <button className="button button-secondary" type="button" onClick={onAddCourse}>
            Add course
          </button>
        </div>
      </div>

      <div className="course-list">
        {paginatedCourses.map((course) => (
          <article className="course-row" key={course.id}>
            <div className="course-code">{course.code}</div>
            <div className="course-details">
              <h2>{course.name}</h2>
              <p>{course.section} <span>·</span> {course.schedule}</p>
              <p>{course.hall}</p>
            </div>
            <div className="course-enrollment">
              <strong>{course.enrolledCount}</strong>
              <span>students</span>
            </div>
            <div className="row-actions">
              <button
                type="button"
                className="text-button"
                disabled={cartBusyCode === normalizeCartCode(course.code)}
                onClick={() => toggleCartCourse(course)}
              >
                {isInCart(course.code) ? '✓ In Cart' : '+ Add to Cart'}
              </button>
              <button type="button" className="text-button" onClick={() => onViewStudents(course.code)}>
                Roster
              </button>
              <button type="button" className="button button-secondary" onClick={() => onStartSession(course.code)}>
                Take attendance
              </button>
            </div>
          </article>
        ))}
        {filteredCourses.length === 0 && <p className="empty-state">No courses match that search.</p>}
      </div>
      <Pagination
        currentPage={currentPage}
        totalItems={totalItems}
        itemsPerPage={6}
        onPageChange={setCurrentPage}
        itemLabel="courses"
      />
    </section>
  );
}
