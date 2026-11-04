import React, { useState, useEffect, useCallback } from 'react';
import reportApi from '../../api/reportApi';
import categoryApi from '../../api/categoryApi';
import locationApi from '../../api/locationApi';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import {
  getFiscalYearOptions,
  getCurrentFiscalYear,
  formatThaiDate,
  formatCurrency,
} from '../../utils/thaiDate';
import toast from 'react-hot-toast';
import {
  IoDocumentTextOutline,
  IoDownloadOutline,
  IoFilterOutline,
  IoEyeOutline,
  IoStatsChartOutline,
  IoInformationCircleOutline,
} from 'react-icons/io5';

export const ReportExportPage = () => {
  const fiscalYears = getFiscalYearOptions(5);
  const currentFY = getCurrentFiscalYear();

  // Filters
  const [fiscalYear, setFiscalYear] = useState(currentFY);
  const [categoryId, setCategoryId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [status, setStatus] = useState('');

  // Dropdown data
  const [categories, setCategories] = useState([]);
  const [locations, setLocations] = useState([]);

  // Preview data
  const [previewData, setPreviewData] = useState([]);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Load dropdown options
  useEffect(() => {
    const fetchOptions = async () => {
      try {
        const [catRes, locRes] = await Promise.allSettled([
          categoryApi.getCategories({ limit: 100 }),
          locationApi.getLocations({ limit: 100 }),
        ]);

        if (catRes.status === 'fulfilled' && catRes.value) {
          const catList = Array.isArray(catRes.value)
            ? catRes.value
            : catRes.value.data || catRes.value.items || [];
          setCategories(catList);
        }

        if (locRes.status === 'fulfilled' && locRes.value) {
          const locList = Array.isArray(locRes.value)
            ? locRes.value
            : locRes.value.data || locRes.value.items || [];
          setLocations(locList);
        }
      } catch (err) {
        console.error('Failed to load report filter options:', err);
      }
    };

    fetchOptions();
  }, []);

  // Fetch preview data
  const handleLoadPreview = useCallback(async () => {
    setLoadingPreview(true);
    try {
      const params = {
        fiscalYear,
        categoryId: categoryId || undefined,
        locationId: locationId || undefined,
        status: status || undefined,
      };

      const res = await reportApi.getReportPreview(params);
      const items = Array.isArray(res) ? res : res.data || res.items || [];
      setPreviewData(items);
    } catch (err) {
      console.error('Failed to load report preview:', err);
      toast.error('ไม่สามารถโหลดตัวอย่างรายงานได้');
    } finally {
      setLoadingPreview(false);
    }
  }, [fiscalYear, categoryId, locationId, status]);

  useEffect(() => {
    handleLoadPreview();
  }, [handleLoadPreview]);

  // Handle Export Excel
  const handleExport = async () => {
    setExporting(true);
    try {
      const params = {
        fiscalYear,
        categoryId: categoryId || undefined,
        locationId: locationId || undefined,
        status: status || undefined,
      };

      const res = await reportApi.exportReport(params);
      const blob = res.data || res;
      const fileName = `รายงานทะเบียนคุมครุภัณฑ์_ปีงบประมาณ_${fiscalYear}.xlsx`;
      reportApi.downloadBlob(blob, fileName);
      toast.success('ส่งออกไฟล์ Excel สำเร็จ');
    } catch (err) {
      console.error('Export failed:', err);
      // Fallback: If backend excel export endpoint is not ready, generate client-side CSV
      try {
        generateClientCsv();
        toast.success('ส่งออกรายงานในรูปแบบ CSV สำเร็จ');
      } catch {
        toast.error('เกิดข้อผิดพลาดในการส่งออกรายงาน');
      }
    } finally {
      setExporting(false);
    }
  };

  // Client-side CSV fallback generator
  const generateClientCsv = () => {
    const headers = [
      'ลำดับ',
      'เลขครุภัณฑ์',
      'ชื่อรายการครุภัณฑ์',
      'หมายเลขเครื่อง(S/N)',
      'ประเภท',
      'ชนิด',
      'สถานที่',
      'ราคา(บาท)',
      'วันที่ได้มา',
      'วิธีการได้มา',
      'เอกสารอ้างอิง',
      'สถานะ',
    ];

    const rows = previewData.map((item, idx) => [
      idx + 1,
      `"${item.assetNumber || ''}"`,
      `"${item.name || ''}"`,
      `"${item.serialNumber || ''}"`,
      `"${item.category?.name || item.categoryName || ''}"`,
      `"${item.equipmentType?.name || item.equipmentTypeName || ''}"`,
      `"${item.location?.name || item.locationName || ''}"`,
      item.price || 0,
      `"${formatThaiDate(item.acquisitionDate, 'short')}"`,
      `"${item.acquisitionMethod || ''}"`,
      `"${item.documentReference || ''}"`,
      `"${item.status || 'ACTIVE'}"`,
    ]);

    const csvContent =
      '\uFEFF' + // UTF-8 BOM for Thai Excel compatibility
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const fileName = `รายงานทะเบียนคุมครุภัณฑ์_ปีงบประมาณ_${fiscalYear}.csv`;
    reportApi.downloadBlob(blob, fileName);
  };

  // Compute summary stats from previewData
  const totalPrice = previewData.reduce((sum, item) => sum + Number(item.price || 0), 0);
  const activeCount = previewData.filter((i) => i.status === 'ACTIVE' || !i.status).length;
  const repairingCount = previewData.filter((i) => i.status === 'REPAIRING').length;
  const disposedCount = previewData.filter((i) => i.status === 'DISPOSED').length;

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <IoDocumentTextOutline className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-800 tracking-tight">
              ออกรายงานและส่งออกข้อมูลทางการเงิน
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              รายงานทะเบียนคุมครุภัณฑ์ภาครัฐ ตามระเบียบกระทรวงการคลัง กรมประชาสัมพันธ์
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={exporting || previewData.length === 0}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl text-sm font-semibold shadow-md shadow-emerald-600/20 transition-all disabled:opacity-50"
        >
          {exporting ? (
            <LoadingSpinner size="sm" message="" />
          ) : (
            <>
              <IoDownloadOutline className="w-5 h-5" />
              <span>ส่งออกไฟล์ Excel (.xlsx)</span>
            </>
          )}
        </button>
      </div>

      {/* Filter Options Card */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
          <IoFilterOutline className="w-4 h-4 text-blue-600" />
          <span>เงื่อนไขการออกรายงาน</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Fiscal Year */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              ปีงบประมาณ (พ.ศ.)
            </label>
            <select
              value={fiscalYear}
              onChange={(e) => setFiscalYear(Number(e.target.value))}
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {fiscalYears.map((yr) => (
                <option key={yr} value={yr}>
                  ปีงบประมาณ {yr}
                </option>
              ))}
            </select>
          </div>

          {/* Category */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              ประเภทครุภัณฑ์
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">-- ทุกประเภท --</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Location */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              สถานที่ / หน่วยงาน
            </label>
            <select
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">-- ทุกสถานที่ --</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name}
                </option>
              ))}
            </select>
          </div>

          {/* Status */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              สถานะครุภัณฑ์
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">-- ทุกสถานะ --</option>
              <option value="ACTIVE">ใช้งานปกติ</option>
              <option value="REPAIRING">ส่งซ่อม</option>
              <option value="DISPOSED">จำหน่าย/ชำรุด</option>
            </select>
          </div>
        </div>
      </div>

      {/* Report Info & Financial Summary Card */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Description info */}
        <div className="md:col-span-7 bg-blue-50/70 border border-blue-100 rounded-2xl p-5 flex items-start gap-3">
          <IoInformationCircleOutline className="w-6 h-6 text-blue-600 flex-shrink-0 mt-0.5" />
          <div className="text-xs text-blue-900 leading-relaxed">
            <span className="font-bold block text-sm mb-1">
              คำอธิบายรายงานทะเบียนคุมครุภัณฑ์ (EMFRS Report)
            </span>
            รายงานนี้สรุปบัญชีรายการครุภัณฑ์ทั้งหมดตามเงื่อนไขที่เลือก โดยแสดงเลขครุภัณฑ์, รายละเอียดเครื่อง,
            ราคาทุน, วันที่ได้มา, สถานที่จัดเก็บ, และสถานะการใช้งานจริง สามารถนำไฟล์ Excel
            ไปใช้ประกอบรายงานทางการเงินและการตรวจนับพัสดุประจำปีงบประมาณ {fiscalYear} ได้ทันที
          </div>
        </div>

        {/* Financial Stat Pill */}
        <div className="md:col-span-5 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              มูลค่ารวมตามเงื่อนไข
            </span>
            <IoStatsChartOutline className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="mt-2">
            <div className="text-2xl font-extrabold text-slate-900">
              {formatCurrency(totalPrice)}
            </div>
            <div className="text-xs text-slate-500 mt-1 flex gap-2">
              <span>ทั้งหมด {previewData.length} รายการ</span>
              <span>•</span>
              <span className="text-emerald-600 font-medium">ปกติ {activeCount}</span>
              <span>•</span>
              <span className="text-amber-600 font-medium">ส่งซ่อม {repairingCount}</span>
              <span>•</span>
              <span className="text-rose-600 font-medium">ชำรุด {disposedCount}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Preview Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2">
            <IoEyeOutline className="w-5 h-5 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-800">
              ตัวอย่างข้อมูลในรายงาน (แสดง {previewData.length} รายการ)
            </h3>
          </div>

          <button
            type="button"
            onClick={handleLoadPreview}
            disabled={loadingPreview}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            รีเฟรชข้อมูล
          </button>
        </div>

        {loadingPreview ? (
          <div className="py-16">
            <LoadingSpinner message="กำลังประมวลผลข้อมูลรายงาน..." />
          </div>
        ) : previewData.length === 0 ? (
          <div className="text-center py-16 px-4">
            <p className="text-sm font-semibold text-slate-700">ไม่พบข้อมูลตามเงื่อนไขที่เลือก</p>
            <p className="text-xs text-slate-400 mt-1">
              ลองเปลี่ยนปีงบประมาณ หรือปรับเปลี่ยนตัวกรองประเภทและสถานที่
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider border-b border-slate-200 sticky top-0">
                <tr>
                  <th className="px-4 py-3 font-semibold text-center w-12">ลำดับ</th>
                  <th className="px-5 py-3 font-semibold">เลขครุภัณฑ์</th>
                  <th className="px-5 py-3 font-semibold">ชื่อ / รายการ</th>
                  <th className="px-4 py-3 font-semibold">ประเภท</th>
                  <th className="px-4 py-3 font-semibold">สถานที่</th>
                  <th className="px-4 py-3 font-semibold text-right">ราคาจัดซื้อ</th>
                  <th className="px-4 py-3 font-semibold">วันที่ได้มา</th>
                  <th className="px-4 py-3 font-semibold text-center">สถานะ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previewData.map((item, idx) => (
                  <tr key={item.id || idx} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3 text-center text-xs text-slate-400 font-mono">
                      {idx + 1}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs font-medium text-blue-600 whitespace-nowrap">
                      {item.assetNumber}
                    </td>
                    <td className="px-5 py-3 font-medium text-slate-800">
                      {item.name}
                    </td>
                    <td className="px-4 py-3 text-slate-600 text-xs whitespace-nowrap">
                      {item.category?.name || item.categoryName || '-'}
                    </td>
                    <td className="px-4 py-3 text-slate-600 text-xs whitespace-nowrap">
                      {item.location?.name || item.locationName || '-'}
                    </td>
                    <td className="px-4 py-3 text-slate-700 text-xs font-semibold text-right whitespace-nowrap">
                      {formatCurrency(item.price)}
                    </td>
                    <td className="px-4 py-3 text-slate-500 text-xs whitespace-nowrap">
                      {formatThaiDate(item.acquisitionDate)}
                    </td>
                    <td className="px-4 py-3 text-center whitespace-nowrap">
                      <StatusBadge status={item.status} />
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

export default ReportExportPage;

