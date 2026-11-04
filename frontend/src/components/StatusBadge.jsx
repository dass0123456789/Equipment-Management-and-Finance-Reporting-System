import React from 'react';

export const StatusBadge = ({ status, className = '' }) => {
  const normalized = (status || '').toUpperCase();

  let label = 'ไม่ระบุ';
  let colorClasses = 'bg-slate-100 text-slate-700 border-slate-200';
  let dotColor = 'bg-slate-400';

  if (normalized === 'ACTIVE' || normalized === 'ปกติ') {
    label = 'ใช้งานปกติ';
    colorClasses = 'bg-emerald-50 text-emerald-700 border-emerald-200';
    dotColor = 'bg-emerald-500';
  } else if (normalized === 'REPAIRING' || normalized === 'ซ่อม') {
    label = 'ส่งซ่อม';
    colorClasses = 'bg-amber-50 text-amber-700 border-amber-200';
    dotColor = 'bg-amber-500';
  } else if (normalized === 'DISPOSED' || normalized === 'ชำรุด' || normalized === 'จำหน่าย') {
    label = 'จำหน่าย/ชำรุด';
    colorClasses = 'bg-rose-50 text-rose-700 border-rose-200';
    dotColor = 'bg-rose-500';
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full border ${colorClasses} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
      {label}
    </span>
  );
};

export default StatusBadge;

