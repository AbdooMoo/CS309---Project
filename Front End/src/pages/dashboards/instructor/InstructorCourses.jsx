import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import Pagination, { usePagination } from '../../../components/Pagination';
import { useCart, normalizeCartCode } from '../../../context/CartContext';

export default function InstructorCourses({ courses, onSearch, onAddCourse, onStartSession, onViewStudents }) {
  const { cartCount, isInCart, toggleCartCourse, cartBusyCode } = useCart();
  const [query, setQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  const displayedCourses = searchResults !== null ? searchResults : courses;
  const {
    currentPage,
    setCurrentPage,
    paginatedItems: paginatedCourses,
    totalItems,
  } = usePagination(displayedCourses, 6, [appliedQuery]);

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
      setSearchError(error?.message || 'Failed to search courses.');
    } finally {
      setSearching(false);
    }
  };

  return (
    <section className="view-section">
      <div className="view-toolbar">
        <p>{displayedCourses.length} courses this semester</p>
        <div className="toolbar-actions">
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
                aria-label="Search courses"
                placeholder="Search courses..."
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
      {searchError && <p className="profile-upload-status profile-upload-error" role="alert">{searchError}</p>}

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
        {displayedCourses.length === 0 && <p className="empty-state">No courses match that search.</p>}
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
