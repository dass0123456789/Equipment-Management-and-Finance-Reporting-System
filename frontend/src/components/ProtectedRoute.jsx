import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import LoadingSpinner from './LoadingSpinner';
import toast from 'react-hot-toast';

export const ProtectedRoute = ({ children, adminOnly = false, roles = null }) => {
  const { isAuthenticated, isAdmin, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <LoadingSpinner size="lg" message="กำลังตรวจสอบสิทธิ์การใช้งาน..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (adminOnly && !isAdmin) {
    toast.error('คุณไม่มีสิทธิ์เข้าถึงหน้านี้ (สำหรับผู้ดูแลระบบเท่านั้น)');
    return <Navigate to="/dashboard" replace />;
  }

  if (roles && !roles.includes(user?.role)) {
    toast.error('คุณไม่มีสิทธิ์เข้าถึงหน้านี้');
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

export default ProtectedRoute;

