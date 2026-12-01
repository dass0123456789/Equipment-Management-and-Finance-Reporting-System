import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

// Layouts
import MainLayout from './layouts/MainLayout';
import AuthLayout from './layouts/AuthLayout';

// Components
import ProtectedRoute from './components/ProtectedRoute';

// Pages
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import AssetListPage from './pages/assets/AssetListPage';
import CategoryListPage from './pages/categories/CategoryListPage';
import EquipmentTypeListPage from './pages/equipmentTypes/EquipmentTypeListPage';
import LocationListPage from './pages/locations/LocationListPage';
import UserListPage from './pages/users/UserListPage';
import QRCodePage from './pages/qrcode/QRCodePage';
import ReportExportPage from './pages/reports/ReportExportPage';
import BookLayoutPage from './pages/reports/BookLayoutPage';
import ImportExcelPage from './pages/imports/ImportExcelPage';

// 404 Not Found Page Component
const NotFoundPage = () => (
  <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-50 text-center">
    <div className="w-20 h-20 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center text-3xl font-extrabold mb-4 shadow-sm">
      404
    </div>
    <h2 className="text-2xl font-bold text-slate-800">ไม่พบหน้าที่คุณต้องการ</h2>
    <p className="text-sm text-slate-500 mt-2 max-w-sm">
      หน้าที่คุณพยายามเข้าถึงอาจถูกย้าย ลบ หรือไม่มีอยู่ในระบบ กรุณาตรวจสอบ URL อีกครั้ง
    </p>
    <a
      href="/dashboard"
      className="mt-6 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-md shadow-blue-600/20 transition-all"
    >
      กลับสู่หน้าหลัก
    </a>
  </div>
);

export const App = () => {
  return (
    <>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3500,
          style: {
            fontFamily: 'Sarabun, Prompt, sans-serif',
            fontSize: '14px',
            borderRadius: '12px',
            padding: '12px 16px',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
          },
          success: {
            iconTheme: {
              primary: '#10b981',
              secondary: '#ffffff',
            },
          },
          error: {
            iconTheme: {
              primary: '#ef4444',
              secondary: '#ffffff',
            },
          },
        }}
      />

      <Routes>
        {/* Public Auth Routes */}
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
        </Route>

        {/* Authenticated Application Routes */}
        <Route
          element={
            <ProtectedRoute>
              <MainLayout />
            </ProtectedRoute>
          }
        >
          {/* Default redirect to /dashboard */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/assets" element={<AssetListPage />} />
          <Route path="/categories" element={<CategoryListPage />} />
          <Route path="/equipment-types" element={<EquipmentTypeListPage />} />
          <Route path="/locations" element={<LocationListPage />} />
          <Route
            path="/users"
            element={
              <ProtectedRoute adminOnly>
                <UserListPage />
              </ProtectedRoute>
            }
          />
          <Route path="/qrcode" element={<QRCodePage />} />
          <Route path="/reports" element={<ReportExportPage />} />
          <Route
            path="/reports/layout"
            element={
              <ProtectedRoute roles={['ADMIN', 'ASSET_MANAGER']}>
                <BookLayoutPage />
              </ProtectedRoute>
            }
          />
          <Route path="/imports" element={<ImportExcelPage />} />
        </Route>

        {/* Catch-all 404 Route */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
};

export default App;

