import React, { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  IoCloudUploadOutline,
  IoCheckmarkCircleOutline,
  IoAlertCircleOutline,
  IoEyeOutline,
  IoArrowForwardOutline,
  IoDocumentTextOutline,
} from 'react-icons/io5';
import { importApi } from '../../api/importApi';
import useAuth from '../../hooks/useAuth';

const THAI_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

const formatThaiDate = (iso) => {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return `${d.getUTCDate()} ${THAI_MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear() + 543}`;
};

/** เดาส่วนของเล่มจากชื่อไฟล์: "03"/"04"/"05"/"ตัดโอน" (ผู้ใช้แก้ได้) */
const detectPart = (filename) => {
  const name = String(filename || '');
  if (/ตัดโอน|ส่วนที่\s*3|(^|\D)05(\D|$)/.test(name)) return 3;
  if (/ส่วนที่\s*2/.test(name)) return 2;
  if (/ส่วนที่\s*1/.test(name)) return 1;
  if (/(^|\D)04(\D|$)/.test(name)) return 2;
  if (/(^|\D)03(\D|$)/.test(name)) return 1;
  return 1;
};

const STATUS_META = {
  ACTIVE: { label: 'ใช้งานปกติ', className: 'bg-emerald-100 text-emerald-700' },
  REPAIRING: { label: 'ส่งซ่อม', className: 'bg-amber-100 text-amber-700' },
  DISPOSED: { label: 'จำหน่าย/ชำรุด', className: 'bg-rose-100 text-rose-700' },
};

const ACTION_META = {
  create: { label: 'สร้างใหม่', className: 'bg-emerald-100 text-emerald-700' },
  replace: { label: 'แทนที่', className: 'bg-amber-100 text-amber-800' },
  keep: { label: 'คงโครงเล่มเดิม', className: 'bg-slate-100 text-slate-600' },
};

const ImportExcelPage = () => {
  const { user } = useAuth();
  const fileInputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [part, setPart] = useState(1);
  const [replaceGroups, setReplaceGroups] = useState(false);
  const [preview, setPreview] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [result, setResult] = useState(null);
  const [expanded, setExpanded] = useState(false);

  const canUse = user?.role === 'ADMIN' || user?.role === 'ASSET_MANAGER';
  const busy = parsing || committing;

  const runPreview = async (targetFile, options) => {
    setParsing(true);
    setPreview(null);
    setResult(null);
    try {
      const res = await importApi.preview(targetFile, options);
      const data = res.data || res;
      setPreview(data);
      toast.success(`แกะไฟล์สำเร็จ พบรายการ ${data.records.length} รายการ`);
    } catch (err) {
      const msg = err.response?.data?.message || 'ไม่สามารถแกะไฟล์ได้ กรุณาตรวจสอบไฟล์แล้วลองใหม่';
      toast.error(msg);
      setPreview(null);
    } finally {
      setParsing(false);
    }
  };

  const handleSelectFile = async (selected) => {
    if (!selected) return;
    if (!/\.xlsx$/i.test(selected.name)) {
      toast.error('รองรับเฉพาะไฟล์ .xlsx เท่านั้น');
      return;
    }
    const detectedPart = detectPart(selected.name);
    setFile(selected);
    setPart(detectedPart);
    setResult(null);
    setExpanded(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
    await runPreview(selected, { part: detectedPart, replaceGroups });
  };

  const handlePartChange = async (value) => {
    const nextPart = [1, 2, 3].includes(Number(value)) ? Number(value) : 1;
    setPart(nextPart);
    if (file) await runPreview(file, { part: nextPart, replaceGroups });
  };

  const handleReplaceChange = async (checked) => {
    setReplaceGroups(checked);
    if (file) await runPreview(file, { part, replaceGroups: checked });
  };

  const handleConfirm = async () => {
    if (!file) return;
    setCommitting(true);
    try {
      const res = await importApi.commit(file, { part, replaceGroups });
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
  const book = preview?.book;
  const placeholders = preview?.placeholders || [];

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
              อัปโหลดไฟล์ Excel (.xlsx) แบบทะเบียนครุภัณฑ์ กรมประชาสัมพันธ์ แล้วแกะข้อมูลลงระบบทั้งครุภัณฑ์และโครงเล่ม
            </p>
          </div>
        </div>
      </div>

      {/* Upload Card */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="import-part" className="block text-xs font-semibold text-slate-600 mb-1.5">
              ส่วนของเล่ม (ไฟล์ 03 = ส่วนที่ 1, ไฟล์ 04 = ส่วนที่ 2, ตัดโอน = ส่วนที่ 3)
            </label>
            <select
              id="import-part"
              value={part}
              disabled={busy}
              onChange={(e) => handlePartChange(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-50"
            >
              <option value={1}>ส่วนที่ 1 (ไฟล์ 03)</option>
              <option value={2}>ส่วนที่ 2 (ไฟล์ 04)</option>
              <option value={3}>ส่วนที่ 3 (ตัดโอน — ชีต “ตัดโอน” ในไฟล์ 03)</option>
            </select>
            <p className="text-[11px] text-slate-400 mt-1">ระบบเดาจากชื่อไฟล์ให้ — แก้ได้ก่อนยืนยัน</p>
          </div>
          <div className="flex items-start sm:items-end">
            <label className="flex items-start gap-2 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={replaceGroups}
                disabled={busy}
                onChange={(e) => handleReplaceChange(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>
                <b>แทนที่โครงเล่มของกลุ่มที่มีอยู่</b>
                <span className="block text-slate-400 mt-0.5">
                  ค่าเริ่มต้น: ไม่แตะตำแหน่ง/แผ่นที่เดิม — อัปเดตเฉพาะข้อมูลครุภัณฑ์
                </span>
              </span>
            </label>
          </div>
        </div>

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
            <p className="text-xs text-blue-600 font-medium mt-1">ไฟล์ที่เลือก: {file.name}</p>
          )}
        </label>
        <input
          id="import-file"
          ref={fileInputRef}
          type="file"
          accept=".xlsx"
          className="hidden"
          disabled={busy}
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
              disabled={busy}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold shadow-md shadow-emerald-600/20 transition-all disabled:opacity-50"
            >
              <IoArrowForwardOutline className="w-4 h-4" />
              {committing ? 'กำลังนำเข้า...' : 'ยืนยันนำเข้าข้อมูล'}
            </button>
          </div>

          {/* Summary chips */}
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
              ส่วนที่ {book?.part || part}
            </span>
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
            {placeholders.length > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-sky-100 text-sky-800">
                รายการไม่มีเลขครุภัณฑ์ {placeholders.length} รายการ (ใช้เลข BOOK-…)
              </span>
            )}
            {preview.warnings?.length > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800">
                คำเตือน {preview.warnings.length} รายการ
              </span>
            )}
          </div>

          {/* Book summary */}
          {book && (
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700">
                สรุปโครงเล่ม
                <span className="ml-2 font-normal text-slate-500">
                  {book.summary.groups} กลุ่ม · {book.summary.pages} แผ่น · {book.summary.placements} ตำแหน่ง
                  · สร้างครุภัณฑ์ใหม่ {book.summary.assetsToCreate} · อัปเดต {book.summary.assetsToUpdate}
                  {book.summary.assetsToKeep > 0 ? ` · ใช้ข้อมูลเดิม ${book.summary.assetsToKeep}` : ''}
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {book.groups.map((group) => {
                  const meta = ACTION_META[group.action] || ACTION_META.keep;
                  return (
                    <div key={group.label} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-full font-semibold ${meta.className}`}>{meta.label}</span>
                        <span className="font-medium text-slate-700">{group.label}</span>
                        {group.transferTo && (
                          <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold">
                            ผู้รับโอน: {group.transferTo}
                          </span>
                        )}
                        <span className="text-slate-500">
                          แผ่น {group.pageStart}-{group.pageEnd} · {group.pages.length} แผ่น · {group.placements} รายการ
                          {group.placeholders > 0 ? ` · ไม่มีเลข ${group.placeholders}` : ''}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Records table */}
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">เลขครุภัณฑ์</th>
                  <th className="px-3 py-2 font-semibold">ชื่อ/รายการ</th>
                  <th className="px-3 py-2 font-semibold">กลุ่ม / แผ่นที่</th>
                  <th className="px-3 py-2 font-semibold">วันที่ได้มา</th>
                  <th className="px-3 py-2 font-semibold">ราคา</th>
                  <th className="px-3 py-2 font-semibold">สถานะ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleRecords.map((r) => {
                  const statusMeta = STATUS_META[r.status] || STATUS_META.ACTIVE;
                  return (
                    <tr key={`${r.groupLabel}-${r.page}-${r.orderInPage}`} className="hover:bg-slate-50">
                      <td className="px-3 py-2 font-mono text-slate-800">
                        {r.assetNumber}
                        {r.placeholder && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-sky-100 text-sky-700 text-[10px] font-sans">
                            ไม่มีเลข
                          </span>
                        )}
                        {r.duplicate && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 text-[10px] font-sans">
                            ซ้ำ
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-slate-700 max-w-md truncate" title={r.name}>{r.name}</td>
                      <td className="px-3 py-2 text-slate-500 whitespace-nowrap">
                        {r.groupLabel} · {r.page}
                      </td>
                      <td className="px-3 py-2 text-slate-600 whitespace-nowrap">{formatThaiDate(r.acquisitionDate)}</td>
                      <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                        {r.price != null ? Number(r.price).toLocaleString('th-TH') : '-'}
                      </td>
                      <td className="px-3 py-2">
                        <span className={`px-2 py-0.5 rounded-full whitespace-nowrap ${statusMeta.className}`}>
                          {statusMeta.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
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

          {placeholders.length > 0 && (
            <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 text-xs text-sky-800 space-y-1">
              <p className="font-semibold">รายการที่ต้นฉบับไม่มีเลขครุภัณฑ์ (จะสร้างเป็น BOOK-…)</p>
              {placeholders.map((item) => (
                <p key={`${item.groupLabel}-${item.page}-${item.assetNumber}`}>
                  {item.assetNumber} — {item.name || '-'} (กลุ่ม {item.groupLabel} แผ่น {item.page})
                </p>
              ))}
            </div>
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
              <p className="text-xs text-emerald-600 mt-1">ครุภัณฑ์ใหม่</p>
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
              <p className="text-2xl font-bold text-slate-700">{result.book?.placementsCreated ?? 0}</p>
              <p className="text-xs text-slate-500 mt-1">ตำแหน่งในเล่ม</p>
            </div>
          </div>

          {result.book && (
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700">
                สร้างกลุ่มใหม่ {result.book.groupsCreated}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">
                แทนที่กลุ่มเดิม {result.book.groupsReplaced}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
                คงโครงเล่มเดิม {result.book.groupsKept}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-sky-100 text-sky-800">
                รายการ BOOK-… {result.book.placeholders}
              </span>
            </div>
          )}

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
          <li>นำเข้าแล้วได้ทั้งข้อมูลครุภัณฑ์และโครงเล่ม (กลุ่ม → แผ่นที่ → ตำแหน่ง) เพื่อให้ export ได้เหมือนต้นฉบับ</li>
          <li>กลุ่มที่ชื่อเดียวกันมีอยู่แล้วจะไม่ถูกแตะโครงเล่ม เว้นแต่ติ๊ก “แทนที่โครงเล่มของกลุ่มที่มีอยู่”</li>
          <li>รายการที่แบ่งหลายแถว (ชื่อ/เลขที่เอกสารต่อเนื่อง) ระบบรวมเป็น 1 รายการให้อัตโนมัติ</li>
          <li>เลขครุภัณฑ์ที่มีอยู่แล้วในระบบ → อัปเดตข้อมูลเดิม (ข้อมูลในไฟล์ชนะ)</li>
          <li>เลขครุภัณฑ์ซ้ำภายในไฟล์เดียวกัน → รายการถัดไปจะเพิ่มเลขกำกับท้ายอัตโนมัติ</li>
          <li>รายการที่ต้นฉบับไม่มีเลขครุภัณฑ์ → สร้างเป็น <code>BOOK-…</code> เพื่อให้เล่มครบทุกแถว</li>
          <li>ประเภท / ชนิด / สถานที่ ที่ยังไม่มีในระบบ → สร้างให้ใหม่อัตโนมัติ (ประเภทที่รู้จักจะได้รหัส 7440/7450/7460/7470)</li>
          <li>ถ้าแผ่นใดมีข้อความเกิน 22 แถว ระบบจะไม่ยอมนำเข้าและบอกเลขแผ่นให้แก้ไฟล์ก่อน</li>
        </ul>
      </div>
    </div>
  );
};

export default ImportExcelPage;
