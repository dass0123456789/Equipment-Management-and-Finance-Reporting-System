import React from 'react';
import { IoSearch, IoCloseCircle } from 'react-icons/io5';

export const SearchInput = ({
  value,
  onChange,
  placeholder = 'ค้นหา...',
  className = '',
  onClear,
}) => {
  return (
    <div className={`relative flex items-center ${className}`}>
      <IoSearch className="absolute left-3 w-4 h-4 text-slate-400 pointer-events-none" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full pl-9 pr-9 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all shadow-sm"
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            if (onClear) onClear();
            else onChange('');
          }}
          className="absolute right-2.5 p-0.5 text-slate-400 hover:text-slate-600 transition-colors"
          aria-label="ล้างคำค้นหา"
        >
          <IoCloseCircle className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};

export default SearchInput;

