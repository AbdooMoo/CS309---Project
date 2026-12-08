import React, { useState } from 'react';
import { Search, X } from 'lucide-react';
import Pagination, { usePagination } from '../../../components/Pagination';

export default function InstructorStudents({ students, courses, initialCourseFilter, onSelectStudent }) {
  const [courseFilter, setCourseFilter] = useState(initialCourseFilter);
  const [query, setQuery] = useState('');
  const normalizedQuery = query.trim().toLowerCase();
  const visibleStudents = students.filter((student) => {
    const matchesCourse = courseFilter === 'All' || student.coursesEnrolled.includes(courseFilter);
    if (!normalizedQuery) return matchesCourse;
    const matchesQuery = `${student.name} ${student.academicId} ${student.id} ${student.email}`
      .toLowerCase()
      .includes(normalizedQuery);
    return matchesCourse && matchesQuery;
  });
  const {
    currentPage,
    setCurrentPage,
    paginatedItems: paginatedStudents,
    totalItems,
  } = usePagination(visibleStudents, 8, [courseFilter, query]);

  return (
    <section className="view-section">
      <div className="view-toolbar">
        <p>{visibleStudents.length} students</p>
        <div className="toolbar-actions">
          <select
            className="search-input"
            aria-label="Filter students by course"
            value={courseFilter}
            onChange={(event) => setCourseFilter(event.target.value)}
          >
            <option value="All">All courses</option>
            {courses.map((course) => <option key={course.id} value={course.code}>{course.code}</option>)}
          </select>
          <div className="student-search-box">
            <Search size={15} className="student-search-icon" aria-hidden="true" />
            <input
              className="search-input student-search-input"
              type="text"
              aria-label="Search students"
              placeholder="Search by student name, ID or email..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            {query && (
              <button
                type="button"
                className="student-search-clear"
                aria-label="Clear search"
                onClick={() => setQuery('')}
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>Student</th>
              <th>Academic ID</th>
              <th>Courses</th>
              <th>Attendance</th>
              <th>Sessions attended</th>
              <th><span className="sr-only">Details</span></th>
            </tr>
          </thead>
          <tbody>
            {paginatedStudents.map((student) => (
              <tr key={student.id}>
                <td>
                  <strong>{student.name}</strong>
                  <small className="table-subtext">{student.email}</small>
                </td>
                <td>{student.academicId}</td>
                <td>{student.coursesEnrolled.join(', ')}</td>
                <td>{student.overallAttendance}%</td>
                <td>{student.attendedSessions} / {student.totalSessions}</td>
                <td>
                  <button className="text-button" type="button" onClick={() => onSelectStudent(student)}>
                    View record
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {visibleStudents.length === 0 && <p className="empty-state">No students found</p>}
      </div>
      <Pagination
        currentPage={currentPage}
        totalItems={totalItems}
        itemsPerPage={8}
        onPageChange={setCurrentPage}
        itemLabel="students"
      />
    </section>
  );
}
