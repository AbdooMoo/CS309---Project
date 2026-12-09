import React, { useState } from 'react';
import { Search, X } from 'lucide-react';
import Pagination, { usePagination } from '../../../components/Pagination';

const statuses = ['Present', 'Late', 'Excused', 'Absent'];

export default function InstructorRecords({ records, courses, onSearch, onUpdateRecordStatus, onSelectStudentByCode }) {
  const [courseFilter, setCourseFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  const sourceRecords = searchResults !== null ? searchResults : records;
  const visibleRecords = sourceRecords.filter((record) => {
    const matchesCourse = courseFilter === 'All' || record.courseCode === courseFilter;
    const matchesStatus = statusFilter === 'All' || record.status === statusFilter;
    return matchesCourse && matchesStatus;
  });
  const {
    currentPage,
    setCurrentPage,
    paginatedItems: paginatedRecords,
    totalItems,
  } = usePagination(visibleRecords, 10, [courseFilter, statusFilter, appliedQuery]);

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
      setSearchError(error?.message || 'Failed to search records.');
    } finally {
      setSearching(false);
    }
  };

  return (
    <section className="view-section">
      <div className="view-toolbar">
        <p>Attendance entries by student and session</p>
        <div className="toolbar-actions">
          <select
            className="search-input"
            aria-label="Filter records by course"
            value={courseFilter}
            onChange={(event) => setCourseFilter(event.target.value)}
          >
            <option value="All">All courses</option>
            {courses.map((course) => <option key={course.id} value={course.code}>{course.code}</option>)}
          </select>
          <select
            className="search-input"
            aria-label="Filter records by status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="All">All statuses</option>
            {statuses.map((status) => <option key={status}>{status}</option>)}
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
                aria-label="Search attendance records"
                placeholder="Student name or ID"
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

      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>Student</th>
              <th>Course / session</th>
              <th>Date</th>
              <th>Check-in</th>
              <th>Status</th>
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            {paginatedRecords.map((record) => (
              <tr key={record.id}>
                <td>
                  <button
                    type="button"
                    className="student-link-btn"
                    onClick={() => onSelectStudentByCode?.(record.academicId, record.studentName, record.studentEmail)}
                  >
                    <strong>{record.studentName}</strong>
                    <small className="table-subtext">{record.academicId}</small>
                  </button>
                </td>
                <td>{record.courseCode} <small className="table-subtext">{record.sessionType}</small></td>
                <td>{record.date}</td>
                <td>{record.time}</td>
                <td>
                  <select
                    className="status-select"
                    aria-label={`Attendance status for ${record.studentName}`}
                    value={record.status}
                    onChange={(event) => onUpdateRecordStatus(record.id, event.target.value)}
                  >
                    {statuses.map((status) => <option key={status}>{status}</option>)}
                  </select>
                </td>
                <td>{record.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {visibleRecords.length === 0 && <p className="empty-state">No records match those filters.</p>}
      </div>
      <Pagination
        currentPage={currentPage}
        totalItems={totalItems}
        itemsPerPage={10}
        onPageChange={setCurrentPage}
        itemLabel="records"
      />
    </section>
  );
}
