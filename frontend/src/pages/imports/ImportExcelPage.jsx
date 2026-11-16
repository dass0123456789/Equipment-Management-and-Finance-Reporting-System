import React, { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  IoCloudUploadOutline,
  IoCheckmarkCircleOutline,
  IoSyncCircleOutline,
  IoAlertCircleOutline,
  IoEyeOutline,
  IoArrowForwardOutline,
  IoDocumentTextOutline,
} from 'react-icons/io5';
import { importApi } from '../../api/importApi';
import useAuth from '../../hooks/useAuth';

const formatThaiDate = (iso) => {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  return `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear() + 543}`;
};

const ImportExcelPage = () => {
  const { user } = useAuth();
  const fileInputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [result, setResult] = useState(null);
  const [expanded, setExpanded] = useState(false);

  const canUse = user?.role === 'ADMIN' || user?.role === 'ASSET_MANAGER';

  const handleSelectFile = async (selected) => {
    if (!selected) return;
    if (!/\.xlsx$/i.test(selected.name)) {
      toast.error('รองรับเฉพาะไฟล์ .xlsx เท่านั้น');
      return;
    }
    setFile(selected);
    setPreview(null);
    setResult(null);
    setParsing(true);
    try {
      const res = await importApi.preview(selected);
      setPreview(res.data || res);
      toast.success(`แกะไฟล์สำเร็จ พบรายการ ${(res.data || res).records.length} รายการ`);
    } catch (err) {
      const msg = err.response?.data?.message || 'ไม่สามารถแกะไฟล์ได้ กรุณาตรวจสอบไฟล์แล้วลองใหม่';
      toast.error(msg);
      setFile(null);
    } finally {
      setParsing(false);
    }
  };

  const handleConfirm = async () => {
    if (!file) return;
    setCommitting(true);
    try {
      const res = await importApi.commit(file);
      setResult(res.data || res);
      setPreview(null);
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      toast.success('นำเข้าข้อมูลสำเร็จ');
    } catch (err) {
      const msg = err.response?.data?.message || 'ไม่สามารถนำเข้าข้อมูลได้';
      toast.error(msg);
    } finally {
      setCommitting(false);
    }
  };

  if (!canUse) {
    return (
      <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-xs text-center">
        <IoAlertCircleOutline className="w-12 h-12 mx-auto text-rose-500 mb-3" />
        <h2 className="text-lg font-bold text-slate-800">ไม่มีสิทธิ์นำเข้าข้อมูล</h2>
        <p className="text-sm text-slate-500 mt-1">เฉพาะผู้ดูแลระบบและเจ้าหน้าที่พัสดุเท่านั้น</p>
      </div>
    );
  }

  const records = preview?.records || [];
  const visibleRecords = expanded ? records : records.slice(0, 10);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <IoCloudUploadOutline className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-800 tracking-tight">นำเข้าไฟล์แบบทะเบียนครุภัณฑ์</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              อัปโหลดไฟล์ Excel (.xlsx) แบบทะเบียนครุภัณฑ์ กรมประชาสัมพันธ์ แล้วแกะข้อมูลลงระบบ
            </p>
          </div>
        </div>
      </div>

      {/* Upload Card */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <label
          htmlFor="import-file"
          className="flex flex-col items-center justify-center gap-3 border-2 border-dashed border-slate-300 rounded-2xl p-10 cursor-pointer hover:border-blue-400 hover:bg-blue-50/40 transition-all"
        >
          <IoCloudUploadOutline className="w-12 h-12 text-slate-400" />
          <div className="text-center">
            <p className="text-sm font-semibold text-slate-700">
              {parsing ? 'กำลังแกะไฟล์...' : 'คลิกเลือกไฟล์ หรือลากไฟล์มาวาง'}
            </p>
            <p className="text-xs text-slate-500 mt-1">รองรับเฉพาะ .xlsx (ไม่เกิน 10 MB)</p>
          </div>
          {file && !parsing && (
            <p className="text-xs text-blue-600 font-medium mt-1">
              ไฟล์ที่เลือก: {file.name}
            </p>
          )}
        </label>
        <input
          id="import-file"
          ref={fileInputRef}
          type="file"
          accept=".xlsx"
          className="hidden"
          disabled={parsing || committing}
          onChange={(e) => handleSelectFile(e.target.files?.[0])}
        />
      </div>

      {/* Preview */}
      {preview && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
              <IoEyeOutline className="w-5 h-5 text-blue-600" />
              ตัวอย่างข้อมูลก่อนนำเข้า ({records.length} รายการ)
            </div>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={committing}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold shadow-md shadow-emerald-600/20 transition-all disabled:opacity-50"
            >
              <IoArrowForwardOutline className="w-4 h-4" />
              {committing ? 'กำลังนำเข้า...' : 'ยืนยันนำเข้าข้อมูล'}
            </button>
          </div>

          {/* Summary chips */}
          <div className="flex flex-wrap gap-2 text-xs">
            {preview.sheets?.length > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                แกะ {preview.sheets.length} sheet: {preview.sheets.join(', ')}
              </span>
            )}
            {preview.duplicates?.length > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">
                เลขครุภัณฑ์ซ้ำในไฟล์ {preview.duplicates.length} รายการ (จะเพิ่มตัวเลขกำกับท้ายอัตโนมัติ)
              </span>
            )}
            {preview.warnings?.length > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800">
                ข้าม {preview.warnings.length} รายการ (ไม่ครบข้อมูล)
              </span>
            )}
          </div>

          {/* Records table */}
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">เลขครุภัณฑ์</th>
                  <th className="px-3 py-2 font-semibold">ชื่อ/รายการ</th>
                  <th className="px-3 py-2 font-semibold">วันที่ได้มา</th>
                  <th className="px-3 py-2 font-semibold">ราคา</th>
                  <th className="px-3 py-2 font-semibold">สถานะ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleRecords.map((r) => (
                  <tr key={`${r.assetNumber}-${r.name}`} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono text-slate-800">{r.assetNumber}</td>
                    <td className="px-3 py-2 text-slate-700 max-w-md truncate" title={r.name}>{r.name}</td>
                    <td className="px-3 py-2 text-slate-600">{formatThaiDate(r.acquisitionDate)}</td>
                    <td className="px-3 py-2 text-slate-600">
                      {r.price != null ? Number(r.price).toLocaleString('th-TH') : '-'}
                    </td>
                    <td className="px-3 py-2">
                      <span className={`px-2 py-0.5 rounded-full ${r.status === 'DISPOSED' ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                        {r.status === 'DISPOSED' ? 'จำหน่าย/ชำรุด' : 'ใช้งานปกติ'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {records.length > 10 && (
            <button
              type="button"
              onClick={() => setExpanded(!expanded)}
              className="text-xs text-blue-600 hover:underline font-medium"
            >
              {expanded ? 'ย่อรายการ' : `แสดงทั้งหมด ${records.length} รายการ`}
            </button>
          )}
        </div>
      )}

      {/* Commit Result */}
      {result && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
            <IoCheckmarkCircleOutline className="w-5 h-5 text-emerald-600" />
            ผลการนำเข้าข้อมูล
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
              <p className="text-2xl font-bold text-emerald-700">{result.created}</p>
              <p className="text-xs text-emerald-600 mt-1">เพิ่มใหม่</p>
            </div>
            <div className="p-4 rounded-xl bg-blue-50 border border-blue-200">
              <p className="text-2xl font-bold text-blue-700">{result.updated}</p>
              <p className="text-xs text-blue-600 mt-1">อัปเดตเดิม</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-2xl font-bold text-slate-700">{result.errors?.length || 0}</p>
              <p className="text-xs text-slate-500 mt-1">ผิดพลาด</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-2xl font-bold text-slate-700">{result.warnings?.length || 0}</p>
              <p className="text-xs text-slate-500 mt-1">ข้าม</p>
            </div>
          </div>

          {result.createdReferences && (
            <div className="text-xs text-slate-600 space-y-1">
              {result.createdReferences.categories?.length > 0 && (
                <p><b>ประเภทใหม่:</b> {result.createdReferences.categories.join(', ')}</p>
              )}
              {result.createdReferences.equipmentTypes?.length > 0 && (
                <p><b>ชนิดใหม่:</b> {result.createdReferences.equipmentTypes.join(', ')}</p>
              )}
              {result.createdReferences.locations?.length > 0 && (
                <p><b>สถานที่ใหม่:</b> {result.createdReferences.locations.join(', ')}</p>
              )}
            </div>
          )}

          {result.errors?.length > 0 && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 space-y-1">
              {result.errors.map((e) => <p key={e}>{e}</p>)}
            </div>
          )}
        </div>
      )}

      {/* Help */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
          <IoDocumentTextOutline className="w-4 h-4 text-blue-600" />
          <span>ข้อควรรู้</span>
        </div>
        <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
          <li>รองรับไฟล์แบบทะเบียนครุภัณฑ์ทุก sheet ที่มีตารางข้อมูล 12 คอลัมน์</li>
          <li>รายการที่แบ่งหลายแถว (ชื่อ/เลขที่เอกสารต่อเนื่อง) ระบบรวมเป็น 1 รายการให้อัตโนมัติ</li>
          <li>เลขครุภัณฑ์ที่มีอยู่แล้วในระบบ → อัปเดตข้อมูลเดิม (ข้อมูลในไฟล์ชนะ)</li>
          <li>เลขครุภัณฑ์ซ้ำภายในไฟล์เดียวกัน → รายการถัดไปจะเพิ่มเลขกำกับท้ายอัตโนมัติ</li>
          <li>ประเภท / ชนิด / สถานที่ ที่ยังไม่มีในระบบ → สร้างให้ใหม่อัตโนมัติ</li>
          <li>ไฟล์ที่หัวเรื่องระบุ "ชำรุดรอขายทอดตลาด" → สถานะจะเป็น "จำหน่าย/ชำรุด"</li>
        </ul>
      </div>
    </div>
  );
};

export default ImportExcelPage;
