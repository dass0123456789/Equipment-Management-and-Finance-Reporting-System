import React from 'react';
import { Outlet } from 'react-router-dom';

export const AuthLayout = () => {
  return (
    <div className="min-h-screen flex flex-col justify-center items-center p-4 sm:p-6 bg-gradient-to-br from-slate-100 via-blue-50/50 to-indigo-50/40">
      <div className="w-full max-w-md">
        <Outlet />
      </div>

      <footer className="mt-8 text-center text-xs text-slate-400">
        <p>© {new Date().getFullYear() + 543} กรมประชาสัมพันธ์. สงวนลิขสิทธิ์ทุกประการ.</p>
        <p className="mt-1">Equipment Management and Finance Reporting System (EMFRS)</p>
      </footer>
    </div>
  );
};

export default AuthLayout;

