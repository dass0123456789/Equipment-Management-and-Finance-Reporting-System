import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import registerApi from '../../api/registerApi';
import reportApi from '../../api/reportApi';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getCurrentFiscalYear } from '../../utils/thaiDate';
import {
  IoAlbumsOutline,
  IoChevronDownOutline,
  IoChevronForwardOutline,
  IoDownloadOutline,
  IoAddCircleOutline,
  IoPencilOutline,
  IoCloseOutline,
  IoAlertCircleOutline,
  IoCloudUploadOutline,
} from 'react-icons/io5';

const PART_LABELS = {
  1: 'ส่วนที่ 1 (ไฟล์ 03)',
  2: 'ส่วนที่ 2 (ไฟล์ 04)',
};

/** รายการที่ต้นฉบับไม่มีเลขครุภัณฑ์ (เลขตัวแทน BOOK-part-page-seq) */
const isPlaceholderAssetNumber = (value) => /^BOOK-\d+-\d+-\d+$/.test(String(value ?? '').trim());

/** การ์ดกลุ่มหน้าในเล่ม */
const GroupCard = ({ group, expanded, onToggle, onChanged }) => {
  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingText, setEditingText] = useState('');
  const [moveTarget, setMoveTarget] = useState('');

  const loadPages = useCallback(async () => {
    setLoading(true);
    try {
      const data = await registerApi.getGroupPages(group.id);
      setPages(data.pages || []);
    } catch (error) {
      console.error(error);
      toast.error('ไม่สามารถโหลดรายการในกลุ่มนี้ได้');
    } finally {
      setLoading(false);
    }
  }, [group.id]);

  useEffect(() => {
    if (expanded) loadPages();
  }, [expanded, loadPages]);

  const handleInsertPage = async (beforePage) => {
    if (!window.confirm(`แทรกแผ่นที่ใหม่ก่อนแผ่นที่ ${beforePage}? เลขแผ่นที่ถัดไปจะถูกเลื่อนขึ้น 1`)) return;
    try {
      const result = await registerApi.insertPage(group.id, beforePage);
      toast.success(`แทรกแผ่นที่ ${result.page} แล้ว (เลื่อน ${result.shiftedPlacements} รายการ)`);
      await loadPages();
      onChanged();
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || 'แทรกแผ่นที่ไม่สำเร็จ');
    }
  };

  const startEdit = (placement) => {
    setEditingId(placement.id);
    setEditingText(JSON.stringify(placement.layoutLines || {}, null, 2));
    setMoveTarget(String(placement.page));
  };

  const saveEdit = async (placement) => {
    let parsed;
    try {
      parsed = editingText.trim() ? JSON.parse(editingText) : null;
    } catch {
      toast.error('รูปแบบ JSON ของบรรทัดไม่ถูกต้อง');
      return;
    }
    try {
      await registerApi.updatePlacement(placement.id, {
        layoutLines: parsed,
        page: Number(moveTarget) || placement.page,
      });
      toast.success('บันทึกตำแหน่งและบรรทัดแล้ว');
      setEditingId(null);
      await loadPages();
      onChanged();
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || 'บันทึกไม่สำเร็จ');
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center gap-3 px-5 py-4 text-left hover:bg-slate-50/70 transition-colors"
      >
        {expanded ? (
          <IoChevronDownOutline className="w-5 h-5 text-blue-600 flex-shrink-0" />
        ) : (
          <IoChevronForwardOutline className="w-5 h-5 text-slate-400 flex-shrink-0" />
        )}
        <div className="flex-1 min-w-0">
          <div className="text-sm font-bold text-slate-800 truncate">{group.label}</div>
          <div className="text-xs text-slate-500 mt-0.5">
            แผ่นที่ {group.pageStart}–{group.pageEnd} • {group.itemCount} รายการ •{' '}
            {group.pageCount} หน้าที่มีข้อมูล
          </div>
        </div>
        {group.emptyPages.length > 0 && (
          <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-1 rounded-lg">
            แผ่นว่าง: {group.emptyPages.join(', ')}
          </span>
        )}
      </button>

      {expanded && (
        <div className="border-t border-slate-100 bg-slate-50/40 px-5 py-4 space-y-4">
          {loading ? (
            <div className="py-8">
              <LoadingSpinner message="กำลังโหลดรายการ..." />
            </div>
          ) : pages.length === 0 ? (
            <div className="text-sm text-slate-500 py-6 text-center">
              ยังไม่มีรายการในกลุ่มนี้ — ใช้ปุ่ม “นำรายการที่ยังไม่ถูกจัดเข้าเล่ม” ด้านบน
            </div>
          ) : (
            pages.map((page) => (
              <div key={page.page} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 border-b border-slate-200">
                  <div className="text-sm font-bold text-slate-700">
                    แผ่นที่ {page.page}
                    <span className="ml-2 text-xs font-normal text-slate-500">
                      {page.placements.length} รายการ
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleInsertPage(page.page)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                  >
                    <IoAddCircleOutline className="w-4 h-4" />
                    แทรกแผ่นก่อนหน้านี้
                  </button>
                </div>
                <div className="divide-y divide-slate-100">
                  {page.placements.map((placement) => (
                    <div key={placement.id} className="px-4 py-3">
                      <div className="flex items-start gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold text-slate-800 font-mono">
                            {isPlaceholderAssetNumber(placement.asset?.assetNumber) ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded bg-sky-100 text-sky-700 text-[11px] font-sans font-semibold">
                                ไม่มีเลข
                              </span>
                            ) : (
                              placement.asset?.assetNumber || '-'
                            )}
                          </div>
                          <div className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                            {placement.asset?.name || '-'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            editingId === placement.id ? setEditingId(null) : startEdit(placement)
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-blue-700"
                        >
                          {editingId === placement.id ? (
                            <>
                              <IoCloseOutline className="w-4 h-4" /> ยกเลิก
                            </>
                          ) : (
                            <>
                              <IoPencilOutline className="w-4 h-4" /> แก้บรรทัด
                            </>
                          )}
                        </button>
                      </div>

                      {editingId === placement.id && (
                        <div className="mt-3 space-y-2">
                          <div className="flex items-center gap-2 text-xs">
                            <label className="font-semibold text-slate-600">ย้ายไปแผ่นที่</label>
                            <input
                              type="number"
                              min="1"
                              value={moveTarget}
                              onChange={(e) => setMoveTarget(e.target.value)}
                              className="w-24 px-2.5 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                          <textarea
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            rows={8}
                            spellCheck={false}
                            className="w-full font-mono text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => saveEdit(placement)}
                              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
                            >
                              บันทึก
                            </button>
                            <span className="text-[11px] text-slate-500">
                              JSON ของบรรทัดเดิม (คีย์ = เลขคอลัมน์ 2–12 เป็น array ของบรรทัด)
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export const BookLayoutPage = () => {
  const [part, setPart] = useState(1);
  const [fiscalYear, setFiscalYear] = useState(String(getCurrentFiscalYear()));
  const [fiscalYearOptions, setFiscalYearOptions] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [expandedId, setExpandedId] = useState(null);

  const loadGroups = useCallback(async () => {
    setLoading(true);
    try {
      const data = await registerApi.getGroups(part);
      setGroups(Array.isArray(data) ? data : data?.data || []);
    } catch (error) {
      console.error(error);
      toast.error('ไม่สามารถโหลดโครงเล่มได้');
      setGroups([]);
    } finally {
      setLoading(false);
    }
  }, [part]);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  useEffect(() => {
    const fetchYears = async () => {
      try {
        const res = await reportApi.getFiscalYears();
        const list = res.data || res || [];
        if (Array.isArray(list) && list.length > 0) {
          setFiscalYearOptions(list);
          setFiscalYear(String(list[0]));
        }
      } catch (error) {
        console.error('Failed to load fiscal years:', error);
      }
    };
    fetchYears();
  }, []);

  const handleExport = async () => {
    if (!fiscalYear) {
      toast.error('กรุณาระบุปีงบประมาณก่อนส่งออก');
      return;
    }
    setExporting(true);
    try {
      const res = await reportApi.exportBook({ part, fiscalYear });
      const blob = res.data || res;
      const disposition = res.headers?.['content-disposition'] || '';
      const match = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
      const fileName = match
        ? decodeURIComponent(match[1])
        : `${part === 1 ? '03' : '04'} ${fiscalYear} สบร. (บำรุงรักษา) ส่วนที่ ${part}.xlsx`;
      reportApi.downloadBlob(blob, fileName);
      toast.success('ส่งออกเล่มทะเบียนสำเร็จ');
    } catch (error) {
      console.error(error);
      const message = error?.response?.data?.message;
      toast.error(message || 'ไม่สามารถส่งออกเล่มทะเบียนได้');
    } finally {
      setExporting(false);
    }
  };

  const handleAssignUnplaced = async () => {
    if (!window.confirm('นำรายการที่ยังไม่ถูกจัดเข้าเล่ม ต่อท้ายกลุ่มสุดท้ายของเล่มนี้?')) return;
    try {
      const result = await registerApi.assignUnplaced(part);
      toast.success(`เพิ่ม ${result.assigned} รายการ ต่อท้ายแผ่นที่ ${result.page}`);
      await loadGroups();
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || 'จัดรายการเข้าเล่มไม่สำเร็จ');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <IoAlbumsOutline className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-800 tracking-tight">จัดโครงเล่มทะเบียน</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              กำหนดกลุ่มหน้า/แผ่นที่/บรรทัด ก่อนส่งออกไฟล์ Excel ให้ตรงกับเล่มจริง
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">ส่วนของเล่ม</label>
            <select
              value={part}
              onChange={(e) => {
                setPart(Number(e.target.value));
                setExpandedId(null);
              }}
              className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value={1}>{PART_LABELS[1]}</option>
              <option value={2}>{PART_LABELS[2]}</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">ปีงบประมาณ (พ.ศ.)</label>
            <select
              value={fiscalYear}
              onChange={(e) => setFiscalYear(e.target.value)}
              className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {(fiscalYearOptions.length ? fiscalYearOptions : [fiscalYear]).map((year) => (
                <option key={year} value={year}>
                  ปีงบประมาณ {year}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={handleAssignUnplaced}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-700 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg"
          >
            <IoCloudUploadOutline className="w-4 h-4" />
            นำรายการที่ยังไม่ถูกจัดเข้าเล่ม
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg disabled:opacity-50"
          >
            <IoDownloadOutline className="w-4 h-4" />
            {exporting ? 'กำลังสร้างไฟล์...' : 'ส่งออกเล่ม (.xlsx)'}
          </button>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-xs text-blue-900">
        <IoAlertCircleOutline className="w-4 h-4 flex-shrink-0 mt-0.5" />
        <span>
          เลขแผ่นที่เป็นข้อมูลถาวร ระบบจะไม่เรียงเลขใหม่เอง การแทรกแผ่นกลางจะเลื่อนแผ่นที่ถัดไปขึ้น 1
          และการแก้ “บรรทัด” จะใช้ข้อความเดิมที่พิมพ์ในเล่ม (คีย์ = เลขคอลัมน์ 2–12)
        </span>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 py-16">
          <LoadingSpinner message="กำลังโหลดโครงเล่ม..." />
        </div>
      ) : groups.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 py-16 text-center">
          <p className="text-sm font-semibold text-slate-700">ยังไม่มีกลุ่มหน้าในเล่มนี้</p>
          <p className="text-xs text-slate-400 mt-1">รัน `npm run register:seed -- --force --create-missing` เพื่อสร้างจากไฟล์ต้นฉบับ</p>
        </div>
      ) : (
        <div className="space-y-3">
          {groups.map((group) => (
            <GroupCard
              key={group.id}
              group={group}
              expanded={expandedId === group.id}
              onToggle={() => setExpandedId(expandedId === group.id ? null : group.id)}
              onChanged={loadGroups}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default BookLayoutPage;
