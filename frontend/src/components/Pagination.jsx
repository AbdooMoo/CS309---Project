import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import './Pagination.css';

export function usePagination(items, itemsPerPage = 10, resetDeps = []) {
  const [currentPage, setCurrentPage] = useState(1);
  const safeList = Array.isArray(items) ? items : [];
  const totalPages = Math.max(1, Math.ceil(safeList.length / itemsPerPage));

  useEffect(() => {
    setCurrentPage(1);
  }, resetDeps);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const safePage = Math.min(currentPage, totalPages);

  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * itemsPerPage;
    return safeList.slice(start, start + itemsPerPage);
  }, [safeList, safePage, itemsPerPage]);

  return {
    currentPage: safePage,
    setCurrentPage,
    paginatedItems,
    totalItems: safeList.length,
    totalPages,
  };
}

function buildPageNumbers(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }

  const pages = [1];
  const left = Math.max(2, currentPage - 1);
  const right = Math.min(totalPages - 1, currentPage + 1);

  if (left > 2) {
    pages.push('ellipsis-left');
  }
  for (let p = left; p <= right; p += 1) {
    pages.push(p);
  }
  if (right < totalPages - 1) {
    pages.push('ellipsis-right');
  }
  pages.push(totalPages);
  return pages;
}

export default function Pagination({
  currentPage,
  totalItems,
  itemsPerPage = 10,
  onPageChange,
  itemLabel = 'items',
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  if (!totalItems || totalPages <= 1) return null;

  const startItem = (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(totalItems, currentPage * itemsPerPage);
  const pages = buildPageNumbers(currentPage, totalPages);

  return (
    <nav className="unitrack-pagination" aria-label="Pagination">
      <span className="unitrack-pagination-info">
        Showing <strong>{startItem}&ndash;{endItem}</strong> of <strong>{totalItems}</strong> {itemLabel}
      </span>

      <div className="unitrack-pagination-controls">
        <button
          type="button"
          className="unitrack-page-btn unitrack-page-nav"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft size={15} aria-hidden="true" />
          <span>Previous</span>
        </button>

        <div className="unitrack-page-numbers">
          {pages.map((entry) =>
            typeof entry === 'string' ? (
              <span key={entry} className="unitrack-page-ellipsis" aria-hidden="true">
                &hellip;
              </span>
            ) : (
              <button
                key={entry}
                type="button"
                className={`unitrack-page-btn${entry === currentPage ? ' is-active' : ''}`}
                onClick={() => onPageChange(entry)}
                aria-label={`Page ${entry}`}
                aria-current={entry === currentPage ? 'page' : undefined}
              >
                {entry}
              </button>
            )
          )}
        </div>

        <button
          type="button"
          className="unitrack-page-btn unitrack-page-nav"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          aria-label="Next page"
        >
          <span>Next</span>
          <ChevronRight size={15} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
