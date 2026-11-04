import React from 'react';
import { useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { formatThaiDate } from '../utils/thaiDate';
import { IoMenuOutline, IoCalendarOutline, IoPersonCircleOutline } from 'react-icons/io5';

const pageTitleMap = {
  '/dashboard': 'แดชบอร์ดสรุปภาพรวม',
  '/assets': 'รายการครุภัณฑ์',
  '/categories': 'ประเภทครุภัณฑ์',
  '/equipment-types': 'ชนิดครุภัณฑ์',
  '/locations': 'สถานที่และหน่วยงาน',
  '/users': 'จัดการผู้ใช้งานระบบ',
  '/qrcode': 'สร้างและพิมพ์ QR Code',
  '/reports': 'ออกรายงานและส่งออก Excel',
};

export const Topbar = ({ onToggleSidebar }) => {
  const { user } = useAuth();
  const location = useLocation();

  const currentTitle = pageTitleMap[location.pathname] || 'ระบบบริหารจัดการครุภัณฑ์ (EMFRS)';
  const todayThai = formatThaiDate(new Date(), 'fullWithDay');

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between h-16 px-4 sm:px-6 bg-white/90 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
      <div className="flex items-center space-x-3">
        {/* Toggle button on mobile */}
        <button
          type="button"
          onClick={onToggleSidebar}
          className="p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 lg:hidden focus:outline-none focus:ring-2 focus:ring-blue-500"
          aria-label="เปิดเมนูนำทาง"
        >
          <IoMenuOutline className="w-6 h-6" />
        </button>

        <div>
          <h1 className="text-base sm:text-lg font-bold text-slate-800 tracking-tight">
            {currentTitle}
          </h1>
          <p className="text-[11px] text-slate-400 hidden sm:block">
            ระบบบริหารจัดการครุภัณฑ์และรายงานทางการเงิน • กรมประชาสัมพันธ์
          </p>
        </div>
      </div>

      <div className="flex items-center space-x-4">
        {/* Thai Buddhist Era Date */}
        <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 rounded-lg text-xs font-medium text-slate-600 border border-slate-200">
          <IoCalendarOutline className="w-4 h-4 text-blue-600" />
          <span>{todayThai}</span>
        </div>

        {/* User Pill */}
        <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs">
            {user?.fullName ? user.fullName.charAt(0) : <IoPersonCircleOutline className="w-5 h-5" />}
          </div>
          <div className="hidden sm:block text-left">
            <div className="text-xs font-bold text-slate-800 leading-tight">
              {user?.fullName || user?.username || 'ผู้ใช้งาน'}
            </div>
            <div className="text-[10px] text-slate-500">
              {user?.role === 'ADMIN' ? 'ผู้ดูแลระบบ' : 'เจ้าหน้าที่'}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Topbar;

