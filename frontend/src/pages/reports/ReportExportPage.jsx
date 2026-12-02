import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import reportApi from '../../api/reportApi';
import categoryApi from '../../api/categoryApi';
import equipmentTypeApi from '../../api/equipmentTypeApi';
import locationApi from '../../api/locationApi';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getCurrentFiscalYear, formatThaiDate, formatCurrency } from '../../utils/thaiDate';
import toast from 'react-hot-toast';
import {
  IoDocumentTextOutline,
  IoDownloadOutline,
  IoFilterOutline,
  IoEyeOutline,
  IoStatsChartOutline,
  IoInformationCircleOutline,
  IoAlertCircleOutline,
} from 'react-icons/io5';

export const ReportExportPage = () => {
  // ปีงบประมาณดึงจากข้อมูลจริงในระบบ (พร้อมปีงบปัจจุบัน)
  const [fiscalYearOptions, setFiscalYearOptions] = useState([]);

  // ส่วนของเล่มที่ต้องการส่งออก (ค่าเริ่มต้น = ส่วนที่ 1)
  const [part, setPart] = useState(1);

  // Filters (export requires fiscalYear + categoryId + locationId)
  const [fiscalYear, setFiscalYear] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [equipmentTypeId, setEquipmentTypeId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [status, setStatus] = useState('');

  // Dropdown data
  const [categories, setCategories] = useState([]);
  const [equipmentTypes, setEquipmentTypes] = useState([]);
  const [locations, setLocations] = useState([]);

  // Preview data
  const [previewData, setPreviewData] = useState([]);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Load dropdown options + available fiscal years (ค่าเริ่มต้น = ปีงบปัจจุบัน)
  useEffect(() => {
    const fetchOptions = async () => {
      try {
        const [catRes, typeRes, locRes, fyRes] = await Promise.allSettled([
          categoryApi.getCategories({ limit: 100 }),
          equipmentTypeApi.getEquipmentTypes({ limit: 100 }),
          locationApi.getLocations({ limit: 100 }),
          reportApi.getFiscalYears(),
        ]);

        if (catRes.status === 'fulfilled' && catRes.value) {
          const catList = Array.isArray(catRes.value)
            ? catRes.value
            : catRes.value.data || catRes.value.items || [];
          setCategories(catList);
        }

        if (typeRes.status === 'fulfilled' && typeRes.value) {
          const typeList = Array.isArray(typeRes.value)
            ? typeRes.value
            : typeRes.value.data || typeRes.value.items || [];
          setEquipmentTypes(typeList);
        }

        if (locRes.status === 'fulfilled' && locRes.value) {
          const locList = Array.isArray(locRes.value)
            ? locRes.value
            : locRes.value.data || locRes.value.items || [];
          setLocations(locList);
        }

        if (fyRes.status === 'fulfilled' && fyRes.value) {
          const list = fyRes.value.data || fyRes.value || [];
          const years = Array.isArray(list) ? list : [];
          if (years.length > 0) {
            const currentFY = getCurrentFiscalYear();
            const options = years.includes(currentFY) ? years : [currentFY, ...years].sort((a, b) => b - a);
            setFiscalYearOptions(options);
            setFiscalYear(years[0]);
          }
        }
      } catch (err) {
        console.error('Failed to load report filter options:', err);
      }
    };

    fetchOptions();
  }, []);

  // Fetch preview data (มีตัวนับกัน race: request เก่าที่ตอบช้าจะไม่เขียนทับผลล่าสุด)
  const previewRequestId = useRef(0);
  const handleLoadPreview = useCallback(async () => {
    const requestId = ++previewRequestId.current;
    setLoadingPreview(true);
    try {
      const params = {
        part,
        fiscalYear: fiscalYear || undefined,
        categoryId: categoryId || undefined,
        equipmentTypeId: equipmentTypeId || undefined,
        locationId: locationId || undefined,
        status: status || undefined,
      };

      const res = await reportApi.getReportPreview(params);
      if (requestId !== previewRequestId.current) return; // ผลเก่า — ตัดทิ้ง
      const items = Array.isArray(res) ? res : res.data || res.items || [];
      setPreviewData(items);
    } catch (err) {
      if (requestId !== previewRequestId.current) return;
      console.error('Failed to load report preview:', err);
      setPreviewData([]);
      toast.error('ไม่สามารถโหลดตัวอย่างรายงานได้');
    } finally {
      if (requestId === previewRequestId.current) setLoadingPreview(false);
    }
  }, [part, fiscalYear, categoryId, equipmentTypeId, locationId, status]);

  useEffect(() => {
    handleLoadPreview();
  }, [handleLoadPreview]);

  const missingRequiredFilters = !fiscalYear;
  const canExport = !missingRequiredFilters;

  // Handle Export Excel (.xlsx only) — ส่งออก "เล่มเต็ม" ตามโครงใน DB
  const handleExport = async () => {
    if (missingRequiredFilters) {
      toast.error('กรุณาระบุปีงบประมาณก่อนส่งออก');
      return;
    }

    setExporting(true);
    try {
      const res = await reportApi.exportBook({ part, fiscalYear });
      const blob = res.data || res;
      const disposition = res.headers?.['content-disposition'] || '';
      const filenameMatch = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
      const fileName = filenameMatch
        ? decodeURIComponent(filenameMatch[1])
        : part === 3
          ? `05 ${fiscalYear} สบพ. ตัดโอน.xlsx`
          : `${part === 1 ? '03' : '04'} ${fiscalYear} สบร. (บำรุงรักษา) ส่วนที่ ${part}.xlsx`;
      reportApi.downloadBlob(blob, fileName);
      toast.success('ส่งออกไฟล์ Excel สำเร็จ');
    } catch (err) {
      console.error('Export failed:', err);
      const message = err?.response?.data?.message;
      toast.error(message || 'ไม่สามารถส่งออกไฟล์ Excel ได้ กรุณาตรวจสอบเงื่อนไขแล้วลองใหม่');
    } finally {
      setExporting(false);
    }
  };

  // Compute summary stats from previewData
  const totalPrice = previewData.reduce((sum, item) => sum + Number(item.price || 0), 0);
  const activeCount = previewData.filter((i) => i.status === 'ACTIVE' || !i.status).length;
  const repairingCount = previewData.filter((i) => i.status === 'REPAIRING').length;
  const disposedCount = previewData.filter((i) => i.status === 'DISPOSED').length;

  // Column 12: หมายเหตุ / ผู้ใช้ครุภัณฑ์ (แสดงเหมือนไฟล์ export)
  const getRemarksText = (item) => {
    const parts = [];
    if (item.remarks) parts.push(item.remarks);
    if (item.custodian) parts.push(`(ผู้ใช้: ${item.custodian})`);
    return parts.join(' ') || '-';
  };

  const formatPrice = (price) => {
    const value = Number(price);
    return value > 0 ? formatCurrency(price, false) : '-';
  };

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
              รายงานแบบทะเบียนครุภัณฑ์ กรมประชาสัมพันธ์ (12 คอลัมน์ตามฟอร์มราชการ)
            </p>
            <Link
              to="/reports/layout"
              className="inline-block text-xs font-semibold text-blue-600 hover:text-blue-700 mt-1"
            >
              → จัดโครงเล่มทะเบียน (กลุ่มหน้า/แผ่นที่/บรรทัด)
            </Link>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={exporting || !canExport}
          title={
            missingRequiredFilters
              ? 'กรุณาระบุปีงบประมาณก่อนส่งออก'
              : 'ส่งออกเล่มทะเบียนไฟล์ Excel (.xlsx)'
          }
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl text-sm font-semibold shadow-md shadow-emerald-600/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {exporting ? (
            <LoadingSpinner size="sm" message="" />
          ) : (
            <>
              <IoDownloadOutline className="w-5 h-5" />
              <span>ส่งออกเล่ม (.xlsx)</span>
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          {/* Part of the register book */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              ส่วนของเล่ม <span className="text-rose-500">*</span>
            </label>
            <select
              value={part}
              onChange={(e) => setPart(Number(e.target.value))}
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value={1}>ส่วนที่ 1 (ไฟล์ 03)</option>
              <option value={2}>ส่วนที่ 2 (ไฟล์ 04)</option>
              <option value={3}>ส่วนที่ 3 (ตัดโอน — ไฟล์ 05)</option>
            </select>
          </div>

          {/* Fiscal Year */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              ปีงบประมาณ (พ.ศ.) <span className="text-rose-500">*</span>
            </label>
            <select
              value={fiscalYear}
              onChange={(e) => setFiscalYear(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">-- ทุกปี (ดูตัวอย่าง) --</option>
              {fiscalYearOptions.map((yr) => (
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
                  {c.code ? `[${c.code}] ` : ''}{c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Equipment Type */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              ชนิดครุภัณฑ์
            </label>
            <select
              value={equipmentTypeId}
              onChange={(e) => setEquipmentTypeId(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">-- ทุกชนิด --</option>
              {equipmentTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          {/* Location */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              หน่วยงาน / ใช้ประจำที่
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

        {missingRequiredFilters && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
            <IoAlertCircleOutline className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>
              ต้องเลือก <b>ปีงบประมาณ</b> ก่อนจึงจะส่งออกไฟล์ .xlsx ได้ (ประเภท/หน่วยงานเป็นตัวคัดกรอง
              ไม่บังคับ — ตารางด้านล่างยังใช้ดูตัวอย่างข้อมูลได้ทุกเงื่อนไข)
            </span>
          </div>
        )}
      </div>

      {/* Report Info & Financial Summary Card */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Description info */}
        <div className="md:col-span-7 bg-blue-50/70 border border-blue-100 rounded-2xl p-5 flex items-start gap-3">
          <IoInformationCircleOutline className="w-6 h-6 text-blue-600 flex-shrink-0 mt-0.5" />
          <div className="text-xs text-blue-900 leading-relaxed">
            <span className="font-bold block text-sm mb-1">
              คำอธิบายรายงานแบบทะเบียนครุภัณฑ์ (EMFRS Report)
            </span>
            รายงานนี้สร้างไฟล์ .xlsx เป็น “เล่มเต็ม” ตามแบบทะเบียนครุภัณฑ์ กรมประชาสัมพันธ์
            จำนวน 12 คอลัมน์ โดยดึงโครงกลุ่มหน้า/แผ่นที่/บรรทัดจากหน้า “จัดโครงเล่มทะเบียน”
            ส่วนตัวกรองด้านบนใช้สำหรับดูตัวอย่างข้อมูลบนเว็บเท่านั้น (ไม่กรองเล่มที่ส่งออก)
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
            <div className="text-xs text-slate-500 mt-1 flex flex-wrap gap-2">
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

      {/* Preview Table (12 columns matching exported form) */}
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
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-50"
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
              ลองเปลี่ยนปีงบประมาณ หรือปรับเปลี่ยนตัวกรองประเภท ชนิด และสถานที่
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[32rem]">
            <table className="w-full min-w-[1280px] text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase tracking-wider border-b border-slate-200 sticky top-0 z-10">
                <tr>
                  <th className="px-3 py-3 font-semibold min-w-[110px]">วัน เดือน ปี ที่ได้มา</th>
                  <th className="px-3 py-3 font-semibold min-w-[140px]">เลขที่หรือรหัส</th>
                  <th className="px-3 py-3 font-semibold min-w-[220px]">ยี่ห้อ ชนิด แบบ ขนาดและลักษณะ</th>
                  <th className="px-3 py-3 font-semibold min-w-[130px]">หมายเลขและทะเบียน</th>
                  <th className="px-3 py-3 font-semibold text-right min-w-[110px]">ราคาต่อหน่วย (บาท)</th>
                  <th className="px-3 py-3 font-semibold min-w-[110px]">วิธีการได้มา</th>
                  <th className="px-3 py-3 font-semibold min-w-[150px]">เลขที่เอกสาร</th>
                  <th className="px-3 py-3 font-semibold min-w-[130px]">ใช้ประจำที่</th>
                  <th className="px-3 py-3 font-semibold min-w-[130px]">หลักฐานการจ่าย</th>
                  <th className="px-3 py-3 font-semibold min-w-[130px]">รายการเปลี่ยนแปลง</th>
                  <th className="px-3 py-3 font-semibold min-w-[140px]">เลขที่เอกสาร (เปลี่ยนแปลง)</th>
                  <th className="px-3 py-3 font-semibold min-w-[180px]">หมายเหตุ / ผู้ใช้ครุภัณฑ์</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previewData.map((item, idx) => {
                  const remarksText = getRemarksText(item);
                  const remarksDamaged = remarksText.includes('ชำรุด');
                  return (
                  <tr key={item.id || idx} className="hover:bg-slate-50/80 transition-colors align-top">
                    <td className="px-3 py-3 text-slate-500 whitespace-nowrap">
                      {formatThaiDate(item.acquisitionDate)}
                    </td>
                    <td className="px-3 py-3 font-mono font-medium text-blue-600 whitespace-nowrap">
                      {item.isPlaceholder ? '' : item.assetNumber || '-'}
                    </td>
                    <td className="px-3 py-3 font-medium text-slate-800">
                      {item.name || '-'}
                    </td>
                    <td className="px-3 py-3 text-slate-600 font-mono whitespace-nowrap">
                      {item.serialNumber || '-'}
                    </td>
                    <td className="px-3 py-3 text-slate-700 font-semibold text-right whitespace-nowrap">
                      {formatPrice(item.price)}
                    </td>
                    <td className="px-3 py-3 text-slate-600 whitespace-nowrap">
                      {item.acquisitionMethod || '-'}
                    </td>
                    <td className="px-3 py-3 text-slate-600">
                      {item.documentRef || '-'}
                    </td>
                    <td className="px-3 py-3 text-slate-600">
                      {item.location?.name || '-'}
                    </td>
                    <td className="px-3 py-3 text-slate-600">
                      {item.disbursementProof || '-'}
                    </td>
                    <td className="px-3 py-3 text-slate-600">
                      {item.changeDetails || '-'}
                    </td>
                    <td className="px-3 py-3 text-slate-600">
                      {item.changeDocumentRef || '-'}
                    </td>
                    <td
                      className={remarksDamaged ? 'px-3 py-3 text-black font-semibold' : 'px-3 py-3 text-slate-600'}
                      style={remarksDamaged ? { backgroundColor: '#ff0000' } : undefined}
                    >
                      {remarksText}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default ReportExportPage;
