import React from 'react';
import { NavLink } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import {
  IoGridOutline,
  IoCubeOutline,
  IoLayersOutline,
  IoListOutline,
  IoLocationOutline,
  IoPeopleOutline,
  IoQrCodeOutline,
  IoDocumentTextOutline,
  IoCloudUploadOutline,
  IoAlbumsOutline,
  IoLogOutOutline,
  IoShieldCheckmarkOutline,
  IoPersonOutline,
  IoCloseOutline,
} from 'react-icons/io5';

export const Sidebar = ({ isOpen, onClose }) => {
  const { user, isAdmin, logout } = useAuth();

  const navItems = [
    {
      to: '/dashboard',
      label: 'แดชบอร์ด',
      icon: IoGridOutline,
    },
    {
      to: '/assets',
      label: 'ครุภัณฑ์',
      icon: IoCubeOutline,
    },
    {
      to: '/categories',
      label: 'ประเภทครุภัณฑ์',
      icon: IoLayersOutline,
    },
    {
      to: '/equipment-types',
      label: 'ชนิดครุภัณฑ์',
      icon: IoListOutline,
    },
    {
      to: '/locations',
      label: 'สถานที่',
      icon: IoLocationOutline,
    },
    ...(isAdmin
      ? [
          {
            to: '/users',
            label: 'ผู้ใช้งาน',
            icon: IoPeopleOutline,
            adminOnly: true,
          },
        ]
      : []),
    {
      to: '/qrcode',
      label: 'สร้าง QR Code',
      icon: IoQrCodeOutline,
    },
    {
      to: '/reports',
      label: 'รายงาน',
      icon: IoDocumentTextOutline,
    },
    ...(user?.role !== 'TECHNICIAN'
      ? [
          {
            to: '/reports/layout',
            label: 'จัดโครงเล่มทะเบียน',
            icon: IoAlbumsOutline,
          },
          {
            to: '/imports',
            label: 'นำเข้าไฟล์ Excel',
            icon: IoCloudUploadOutline,
          },
        ]
      : []),
  ];

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-sm lg:hidden transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Sidebar container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 flex flex-col w-64 bg-gray-900 text-slate-200 transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:z-auto ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-800">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white font-bold text-xl shadow-md">
              E
            </div>
            <div>
              <div className="text-xl font-bold tracking-tight text-white flex items-center gap-1.5">
                EMFRS
                <span className="text-[10px] font-medium bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded border border-blue-500/30">
                  v1.0
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-normal leading-tight">
                กรมประชาสัมพันธ์
              </p>
            </div>
          </div>
          {/* Close button on mobile */}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-gray-800 lg:hidden"
            aria-label="ปิดเมนู"
          >
            <IoCloseOutline className="w-6 h-6" />
          </button>
        </div>

        {/* Navigation Section */}
        <div className="flex-1 px-4 py-4 space-y-1.5 overflow-y-auto">
          <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            เมนูหลัก
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => {
                  if (window.innerWidth < 1024) onClose();
                }}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30 font-semibold'
                      : 'text-slate-300 hover:bg-gray-800 hover:text-white'
                  }`
                }
              >
                <Icon className="w-5 h-5 flex-shrink-0" />
                <span className="truncate">{item.label}</span>
                {item.adminOnly && (
                  <span className="ml-auto text-[10px] bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded border border-amber-500/30">
                    Admin
                  </span>
                )}
              </NavLink>
            );
          })}
        </div>

        {/* User Card & Logout Footer */}
        <div className="p-4 border-t border-gray-800 bg-gray-900/60">
          <div className="flex items-center gap-3 p-2.5 rounded-xl bg-gray-800/60 border border-gray-700/50 mb-3">
            <div className="w-9 h-9 rounded-lg bg-blue-600/20 text-blue-400 border border-blue-500/30 flex items-center justify-center font-bold text-sm">
              {isAdmin ? (
                <IoShieldCheckmarkOutline className="w-5 h-5" />
              ) : (
                <IoPersonOutline className="w-5 h-5" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-white truncate">
                {user?.fullName || user?.username || 'ผู้ใช้งาน'}
              </p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span
                  className={`inline-block w-1.5 h-1.5 rounded-full ${
                    isAdmin ? 'bg-amber-400' : 'bg-emerald-400'
                  }`}
                />
                <span className="text-[11px] text-slate-400 truncate">
                  {user?.role === 'ADMIN' ? 'ผู้ดูแลระบบ (Admin)' : 'เจ้าหน้าที่ (User)'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 rounded-lg transition-colors"
          >
            <IoLogOutOutline className="w-4 h-4" />
            <span>ออกจากระบบ</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;

