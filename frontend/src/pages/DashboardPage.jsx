import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import assetApi from '../api/assetApi';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import {
  formatThaiDate,
  formatCurrency,
  getFiscalYearOptions,
  getCurrentFiscalYear,
} from '../utils/thaiDate';
import {
  IoCubeOutline,
  IoCheckmarkCircleOutline,
  IoBuildOutline,
  IoTrashOutline,
  IoArrowForward,
  IoAddOutline,
  IoQrCodeOutline,
  IoDocumentTextOutline,
  IoLayersOutline,
  IoCashOutline,
} from 'react-icons/io5';

export const DashboardPage = () => {
  const fiscalYears = getFiscalYearOptions(5);
  const currentFiscalYear = getCurrentFiscalYear();

  // ค่าเริ่มต้น "ทั้งหมด" ตามข้อกำหนด (ไม่ผูกกับปีปัจจุบัน)
  const [fiscalYear, setFiscalYear] = useState('');
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    repairing: 0,
    disposed: 0,
    totalValue: 0,
  });
  const [recentAssets, setRecentAssets] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const navigate = useNavigate();

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setIsLoading(true);

        const fyParam = fiscalYear || undefined;

        // Fetch stats & recent assets in parallel (กรองตามปีงบประมาณ)
        const [statsRes, recentRes] = await Promise.allSettled([
          assetApi.getAssetStats({ fiscalYear: fyParam }),
          assetApi.getRecentAssets(10, { fiscalYear: fyParam }),
        ]);

        if (statsRes.status === 'fulfilled' && statsRes.value) {
          const s = statsRes.value.data || statsRes.value;
          setStats({
            total: s.total || 0,
            active: s.active || 0,
            repairing: s.repairing || 0,
            disposed: s.disposed || 0,
            totalValue: Number(s.totalValue || 0),
          });
        }

        if (recentRes.status === 'fulfilled' && recentRes.value) {
          const list = Array.isArray(recentRes.value)
            ? recentRes.value
            : recentRes.value.data || recentRes.value.items || [];
          setRecentAssets(list);
        }
      } catch (error) {
        console.error('Failed to load dashboard data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchDashboardData();
  }, [fiscalYear]);

  const statCards = [
    {
      title: 'จำนวนครุภัณฑ์ทั้งหมด',
      value: stats.total,
      unit: 'รายการ',
      icon: IoCubeOutline,
      color: 'blue',
      bgGradient: 'from-blue-500 to-indigo-600',
      lightBg: 'bg-blue-50 text-blue-600',
      border: 'border-blue-100',
    },
    {
      title: 'ใช้งานปกติ',
      value: stats.active,
      unit: 'รายการ',
      icon: IoCheckmarkCircleOutline,
      color: 'emerald',
      bgGradient: 'from-emerald-500 to-teal-600',
      lightBg: 'bg-emerald-50 text-emerald-600',
      border: 'border-emerald-100',
    },
    {
      title: 'ส่งซ่อม',
      value: stats.repairing,
      unit: 'รายการ',
      icon: IoBuildOutline,
      color: 'amber',
      bgGradient: 'from-amber-500 to-orange-600',
      lightBg: 'bg-amber-50 text-amber-600',
      border: 'border-amber-100',
    },
    {
      title: 'จำหน่าย/ชำรุด',
      value: stats.disposed,
      unit: 'รายการ',
      icon: IoTrashOutline,
      color: 'rose',
      bgGradient: 'from-rose-500 to-red-600',
      lightBg: 'bg-rose-50 text-rose-600',
      border: 'border-rose-100',
    },
    {
      title: 'มูลค่ารวมทั้งหมด',
      value: stats.totalValue,
      unit: 'บาท',
      icon: IoCashOutline,
      color: 'indigo',
      bgGradient: 'from-indigo-500 to-violet-600',
      lightBg: 'bg-indigo-50 text-indigo-600',
      border: 'border-indigo-100',
      isCurrency: true,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Welcome / Header Banner */}
      <div className="bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 rounded-2xl p-6 sm:p-8 text-white shadow-lg relative overflow-hidden">
        <div className="relative z-10 max-w-2xl">
          <span className="inline-block px-3 py-1 bg-white/15 backdrop-blur-md text-xs font-semibold rounded-full uppercase tracking-wider mb-3">
            ระบบบริหารจัดการครุภัณฑ์และรายงานทางการเงิน
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            กรมประชาสัมพันธ์
          </h2>
          <p className="text-blue-100 text-sm mt-2 leading-relaxed">
            ระบบติดตาม ตรวจสอบ และบริหารจัดการข้อมูลครุภัณฑ์ภาครัฐ พร้อมการสร้าง QR Code และออกรายงานทางการเงินตามปีงบประมาณ
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              onClick={() => navigate('/assets', { state: { openAddModal: true } })}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white text-blue-700 rounded-xl font-semibold text-xs sm:text-sm hover:bg-blue-50 transition-colors shadow-sm"
            >
              <IoAddOutline className="w-5 h-5" />
              เพิ่มครุภัณฑ์ใหม่
            </button>
            <button
              onClick={() => navigate('/qrcode')}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-500/30 hover:bg-blue-500/40 border border-white/20 text-white rounded-xl font-medium text-xs sm:text-sm transition-colors"
            >
              <IoQrCodeOutline className="w-5 h-5" />
              สร้าง QR Code
            </button>
            <button
              onClick={() => navigate('/reports')}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-500/30 hover:bg-blue-500/40 border border-white/20 text-white rounded-xl font-medium text-xs sm:text-sm transition-colors"
            >
              <IoDocumentTextOutline className="w-5 h-5" />
              ออกรายงาน Excel
            </button>
          </div>

          {/* Fiscal Year Selector (ค่าเริ่มต้น = ทั้งหมด) */}
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <label
              htmlFor="dashboard-fiscal-year"
              className="text-xs font-semibold text-blue-100"
            >
              ปีงบประมาณ (พ.ศ.)
            </label>
            <select
              id="dashboard-fiscal-year"
              value={fiscalYear}
              onChange={(e) => setFiscalYear(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-white/95 text-slate-800 border border-white/40 focus:outline-none focus:ring-2 focus:ring-white/70"
            >
              <option value="">ทั้งหมด</option>
              {fiscalYears.map((yr) => (
                <option key={yr} value={yr}>
                  ปีงบประมาณ {yr}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setFiscalYear(String(currentFiscalYear))}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
                String(currentFiscalYear) === fiscalYear
                  ? 'bg-white text-blue-700 border-white'
                  : 'bg-blue-500/30 text-white border-white/20 hover:bg-blue-500/40'
              }`}
            >
              ปีปัจจุบัน ({currentFiscalYear})
            </button>
            {fiscalYear && (
              <button
                type="button"
                onClick={() => setFiscalYear('')}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-500/30 text-white border border-white/20 hover:bg-blue-500/40 transition-colors"
              >
                ล้างตัวกรอง
              </button>
            )}
          </div>
        </div>

        {/* Decorative circle */}
        <div className="absolute -right-10 -bottom-10 w-64 h-64 rounded-full bg-white/5 pointer-events-none" />
        <div className="absolute right-32 -top-10 w-48 h-48 rounded-full bg-white/5 pointer-events-none" />
      </div>

      {/* Stats Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-6">
        {statCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={idx}
              className={`bg-white rounded-2xl p-5 border ${card.border} shadow-sm hover:shadow-md transition-shadow`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  {card.title}
                </span>
                <div className={`w-10 h-10 rounded-xl ${card.lightBg} flex items-center justify-center`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2 min-w-0">
                <span className="text-xl xl:text-2xl font-extrabold text-slate-900 [overflow-wrap:anywhere]">
                  {isLoading
                    ? '...'
                    : card.isCurrency
                      ? formatCurrency(card.value, false)
                      : card.value.toLocaleString()}
                </span>
                <span className="text-xs font-medium text-slate-400 whitespace-nowrap">{card.unit}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Recent Assets Section */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <IoLayersOutline className="w-5 h-5 text-blue-600" />
            <h3 className="text-base font-bold text-slate-800">
              ครุภัณฑ์ที่เพิ่มล่าสุด (10 รายการ)
            </h3>
          </div>
          <Link
            to="/assets"
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            <span>ดูทั้งหมด</span>
            <IoArrowForward className="w-3.5 h-3.5" />
          </Link>
        </div>

        {isLoading ? (
          <div className="py-12">
            <LoadingSpinner message="กำลังโหลดรายการครุภัณฑ์ล่าสุด..." />
          </div>
        ) : recentAssets.length === 0 ? (
          <div className="text-center py-12 px-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
              <IoCubeOutline className="w-6 h-6" />
            </div>
            <p className="text-sm font-medium text-slate-600">ยังไม่มีข้อมูลครุภัณฑ์ในระบบ</p>
            <p className="text-xs text-slate-400 mt-1">
              เริ่มต้นด้วยการเพิ่มรายการครุภัณฑ์ใหม่เข้าสู่ระบบ
            </p>
            <button
              onClick={() => navigate('/assets', { state: { openAddModal: true } })}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 transition-colors shadow-sm"
            >
              <IoAddOutline className="w-4 h-4" />
              เพิ่มครุภัณฑ์ใหม่
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="px-6 py-3.5 font-semibold">เลขครุภัณฑ์</th>
                  <th className="px-6 py-3.5 font-semibold">ชื่อ/รายการ</th>
                  <th className="px-6 py-3.5 font-semibold">ประเภท / ชนิด</th>
                  <th className="px-6 py-3.5 font-semibold">ใช้ประจำที่</th>
                  <th className="px-6 py-3.5 font-semibold">ราคา</th>
                  <th className="px-6 py-3.5 font-semibold">วันที่ได้มา</th>
                  <th className="px-6 py-3.5 font-semibold">เลขที่เอกสาร</th>
                  <th className="px-6 py-3.5 font-semibold">ผู้ใช้ครุภัณฑ์</th>
                  <th className="px-6 py-3.5 font-semibold text-center">สถานะ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentAssets.map((asset) => (
                  <tr
                    key={asset.id || asset.assetNumber}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="px-6 py-4 font-mono font-medium text-blue-600 text-xs whitespace-nowrap">
                      {asset.assetNumber}
                    </td>
                    <td className="px-6 py-4 font-medium text-slate-800">
                      <div>{asset.name}</div>
                      {asset.serialNumber && (
                        <div className="text-[11px] text-slate-400 font-mono">
                          S/N: {asset.serialNumber}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-slate-600 text-xs">
                      <div className="font-medium text-slate-700">
                        {asset.category?.code
                          ? `[${asset.category.code}] ${asset.category.name}`
                          : asset.category?.name || asset.categoryName || '-'}
                      </div>
                      <div className="text-slate-400">
                        {asset.equipmentType?.name || asset.equipmentTypeName || '-'}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-slate-600 whitespace-nowrap">
                      {asset.location?.name || asset.locationName || '-'}
                    </td>
                    <td className="px-6 py-4 font-medium text-slate-700 whitespace-nowrap">
                      {formatCurrency(asset.price)}
                    </td>
                    <td className="px-6 py-4 text-slate-500 whitespace-nowrap text-xs">
                      {formatThaiDate(asset.acquisitionDate)}
                    </td>
                    <td className="px-6 py-4 text-slate-600 text-xs max-w-[180px]">
                      {asset.documentRef || '-'}
                    </td>
                    <td className="px-6 py-4 text-slate-600 text-xs whitespace-nowrap">
                      {asset.custodian || '-'}
                    </td>
                    <td className="px-6 py-4 text-center whitespace-nowrap">
                      <StatusBadge status={asset.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default DashboardPage;

