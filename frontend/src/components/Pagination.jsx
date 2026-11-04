import React from 'react';
import { IoChevronBack, IoChevronForward } from 'react-icons/io5';

export const Pagination = ({
  currentPage = 1,
  totalPages = 1,
  totalItems = 0,
  pageSize = 10,
  onPageChange,
  className = '',
}) => {
  if (totalPages <= 1 && totalItems <= pageSize) {
    if (totalItems > 0) {
      return (
        <div className={`flex items-center justify-between px-4 py-3 text-sm text-slate-500 border-t border-slate-100 ${className}`}>
          <span>แสดงทั้งหมด {totalItems} รายการ</span>
        </div>
      );
    }
    return null;
  }

  const from = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const to = Math.min(currentPage * pageSize, totalItems);

  // Generate page numbers with ellipsis
  const getPageNumbers = () => {
    const pages = [];
    const maxButtons = 5;

    if (totalPages <= maxButtons) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      let start = Math.max(1, currentPage - 2);
      let end = Math.min(totalPages, currentPage + 2);

      if (currentPage <= 3) {
        end = 5;
      } else if (currentPage >= totalPages - 2) {
        start = totalPages - 4;
      }

      for (let i = start; i <= end; i++) {
        pages.push(i);
      }
    }
    return pages;
  };

  const pages = getPageNumbers();

  return (
    <div
      className={`flex flex-col sm:flex-row items-center justify-between gap-4 px-4 py-3 border-t border-slate-100 ${className}`}
    >
      <div className="text-sm text-slate-500">
        แสดง <span className="font-medium text-slate-700">{from}</span> ถึง{' '}
        <span className="font-medium text-slate-700">{to}</span> จากทั้งหมด{' '}
        <span className="font-medium text-slate-700">{totalItems}</span> รายการ
      </div>

      <div className="flex items-center space-x-1">
        {/* Previous Button */}
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:pointer-events-none transition-colors"
          aria-label="หน้าก่อนหน้า"
        >
          <IoChevronBack className="w-4 h-4" />
        </button>

        {/* First page if not in range */}
        {pages[0] > 1 && (
          <>
            <button
              type="button"
              onClick={() => onPageChange(1)}
              className="w-8 h-8 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
            >
              1
            </button>
            {pages[0] > 2 && <span className="px-1 text-slate-400">...</span>}
          </>
        )}

        {/* Page Buttons */}
        {pages.map((p) => {
          const isActive = p === currentPage;
          return (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              className={`w-8 h-8 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              {p}
            </button>
          );
        })}

        {/* Last page if not in range */}
        {pages[pages.length - 1] < totalPages && (
          <>
            {pages[pages.length - 1] < totalPages - 1 && (
              <span className="px-1 text-slate-400">...</span>
            )}
            <button
              type="button"
              onClick={() => onPageChange(totalPages)}
              className="w-8 h-8 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
            >
              {totalPages}
            </button>
          </>
        )}

        {/* Next Button */}
        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:pointer-events-none transition-colors"
          aria-label="หน้าถัดไป"
        >
          <IoChevronForward className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default Pagination;

