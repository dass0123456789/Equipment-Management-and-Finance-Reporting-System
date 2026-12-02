import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import registerApi from '../../api/registerApi';
import reportApi from '../../api/reportApi';
import assetApi from '../../api/assetApi';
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
  IoTrashOutline,
  IoSearchOutline,
} from 'react-icons/io5';

const PART_LABELS = {
  1: 'ส่วนที่ 1 (ไฟล์ 03)',
  2: 'ส่วนที่ 2 (ไฟล์ 04)',
  3: 'ส่วนที่ 3 (ตัดโอน — ไฟล์ 05)',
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

  const saveEdit = async (placement) => {    let parsed;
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

  const handleRemove = async (placement) => {
    const label = placement.asset?.name || placement.asset?.assetNumber || 'รายการนี้';
    if (!window.confirm(`นำ “${label}” ออกจากเล่ม?\n(ลบเฉพาะตำแหน่งในเล่ม ไม่ลบข้อมูลครุภัณฑ์)`)) return;
    try {
      await registerApi.deletePlacement(placement.id);
      toast.success('นำรายการออกจากเล่มแล้ว');
      await loadPages();
      onChanged();
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || 'นำรายการออกจากเล่มไม่สำเร็จ');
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
          <div className="text-sm font-bold text-slate-800 truncate">
            {group.label}
            {group.transferTo && (
              <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[11px] font-semibold align-middle">
                ผู้รับโอน: {group.transferTo}
              </span>
            )}
          </div>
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
                        <div className="flex flex-col items-end gap-1.5">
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
                          <button
                            type="button"
                            onClick={() => handleRemove(placement)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700"
                            title="นำออกจากเล่ม (ไม่ลบครุภัณฑ์)"
                          >
                            <IoTrashOutline className="w-4 h-4" /> นำออกจากเล่ม
                          </button>
                        </div>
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
  const [assignOpen, setAssignOpen] = useState(false);
  const [unplaced, setUnplaced] = useState([]);
  const [loadingUnplaced, setLoadingUnplaced] = useState(false);
  const [assignGroupId, setAssignGroupId] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [assignPage, setAssignPage] = useState('');
  const [assignSlots, setAssignSlots] = useState([]);
  const [assignNewPage, setAssignNewPage] = useState(null);
  const [loadingSlots, setLoadingSlots] = useState(false);

  // Modal: สร้างกลุ่มใหม่
  const [createOpen, setCreateOpen] = useState(false);
  const [createLabel, setCreateLabel] = useState('');
  const [createTransferTo, setCreateTransferTo] = useState('');
  const [creating, setCreating] = useState(false);

  // Modal: เพิ่มครุภัณฑ์ (ที่มีอยู่แล้ว) เข้าเล่ม
  const [addOpen, setAddOpen] = useState(false);
  const [addGroupId, setAddGroupId] = useState('');
  const [addPage, setAddPage] = useState('');
  const [addSlots, setAddSlots] = useState([]);
  const [addNewPage, setAddNewPage] = useState(null);
  const [loadingAddSlots, setLoadingAddSlots] = useState(false);
  const [assetSearch, setAssetSearch] = useState('');
  const [assetResults, setAssetResults] = useState([]);
  const [searchingAssets, setSearchingAssets] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [adding, setAdding] = useState(false);

  // โหลดแผ่นของกลุ่มปลายทาง + ค่าเริ่มต้น "ต่อท้ายแผ่นสุดท้ายที่มีข้อมูล"
  useEffect(() => {
    if (!assignOpen || !assignGroupId) {
      setAssignSlots([]);
      setAssignNewPage(null);
      setAssignPage('');
      return;
    }
    let cancelled = false;
    const fetchSlots = async () => {
      setLoadingSlots(true);
      try {
        const res = await registerApi.getGroupSlots(assignGroupId);
        const data = res?.data || res;
        if (cancelled) return;
        const slots = data.slots || [];
        setAssignSlots(slots);
        setAssignNewPage(data.newPage || null);
        const last = data.lastPageWithItems ?? data.pageStart;
        const lastSlot = slots.find((slot) => slot.page === last);
        setAssignPage(lastSlot?.isFull && data.newPage?.canCreate ? 'new' : String(last));
      } catch (error) {
        console.error(error);
        if (!cancelled) {
          setAssignSlots([]);
          setAssignNewPage(null);
          setAssignPage('');
          toast.error(
            error?.response?.data?.message || 'ไม่สามารถโหลดรายการแผ่นของกลุ่มได้ กรุณารีเฟรชหน้า'
          );
        }
      } finally {
        if (!cancelled) setLoadingSlots(false);
      }
    };
    fetchSlots();
    return () => {
      cancelled = true;
    };
  }, [assignOpen, assignGroupId]);

  // โหลดแผ่นของกลุ่มที่เลือกใน modal "เพิ่มครุภัณฑ์เข้าเล่ม"
  useEffect(() => {
    if (!addOpen || !addGroupId) {
      setAddSlots([]);
      setAddNewPage(null);
      setAddPage('');
      return;
    }
    let cancelled = false;
    const fetchSlots = async () => {
      setLoadingAddSlots(true);
      try {
        const res = await registerApi.getGroupSlots(addGroupId);
        const data = res?.data || res;
        if (cancelled) return;
        const slots = data.slots || [];
        setAddSlots(slots);
        setAddNewPage(data.newPage || null);
        const last = data.lastPageWithItems ?? data.pageStart;
        const lastSlot = slots.find((slot) => slot.page === last);
        setAddPage(lastSlot?.isFull && data.newPage?.canCreate ? 'new' : String(last));
      } catch (error) {
        console.error(error);
        if (!cancelled) {
          setAddSlots([]);
          setAddNewPage(null);
          setAddPage('');
          toast.error(error?.response?.data?.message || 'ไม่สามารถโหลดรายการแผ่นของกลุ่มได้');
        }
      } finally {
        if (!cancelled) setLoadingAddSlots(false);
      }
    };
    fetchSlots();
    return () => {
      cancelled = true;
    };
  }, [addOpen, addGroupId]);

  // ค้นหาครุภัณฑ์ทั้งหมด (ไม่จำกัดว่าเคยอยู่ในเล่มหรือไม่)
  useEffect(() => {
    if (!addOpen) return undefined;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearchingAssets(true);
      try {
        const res = await assetApi.getAssets({ search: assetSearch.trim(), page: 1, limit: 20 });
        const list = res?.data?.assets || res?.assets || [];
        if (!cancelled) setAssetResults(Array.isArray(list) ? list : []);
      } catch (error) {
        console.error(error);
        if (!cancelled) {
          setAssetResults([]);
          toast.error('ไม่สามารถค้นหาครุภัณฑ์ได้');
        }
      } finally {
        if (!cancelled) setSearchingAssets(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [addOpen, assetSearch]);

  const openCreate = () => {
    setCreateLabel('');
    setCreateTransferTo('');
    setCreateOpen(true);
  };

  const handleCreateGroup = async () => {
    if (!createLabel.trim()) {
      toast.error('กรุณาระบุชื่อกลุ่มหน้า');
      return;
    }
    setCreating(true);
    try {
      const created = await registerApi.createGroup({
        part,
        label: createLabel.trim(),
        ...(part === 3 ? { transferTo: createTransferTo.trim() } : {}),
      });
      const data = created?.data || created;
      toast.success(`สร้างกลุ่ม “${data?.label || createLabel.trim()}” แล้ว (เริ่มแผ่นที่ ${data?.pageStart ?? '-'})`);
      setCreateOpen(false);
      await loadGroups();
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || 'สร้างกลุ่มไม่สำเร็จ');
    } finally {
      setCreating(false);
    }
  };

  const openAdd = () => {
    setAddOpen(true);
    setAddGroupId('');
    setAddPage('');
    setAddSlots([]);
    setAddNewPage(null);
    setAssetSearch('');
    setAssetResults([]);
    setSelectedAsset(null);
  };

  const handleAddAsset = async () => {
    if (!addGroupId) {
      toast.error('กรุณาเลือกกลุ่มหน้าปลายทาง');
      return;
    }
    if (!selectedAsset) {
      toast.error('กรุณาเลือกครุภัณฑ์ที่ต้องการเพิ่มเข้าเล่ม');
      return;
    }
    setAdding(true);
    try {
      const result = await registerApi.createPlacement({
        part,
        groupId: addGroupId,
        assetId: selectedAsset.id,
        ...(addPage === 'new'
          ? { newPage: true }
          : addPage !== ''
            ? { page: Number(addPage) }
            : {}),
      });
      toast.success(
        `เพิ่ม “${selectedAsset.assetNumber || selectedAsset.name}” ที่แผ่นที่ ${result.page} แล้ว`
      );
      setAddOpen(false);
      await loadGroups();
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || 'เพิ่มครุภัณฑ์เข้าเล่มไม่สำเร็จ');
    } finally {
      setAdding(false);
    }
  };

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
        : part === 3
          ? `05 ${fiscalYear} สบพ. ตัดโอน.xlsx`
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

  const openAssign = async () => {
    setAssignOpen(true);
    setAssignGroupId('');
    setAssignPage('');
    setAssignSlots([]);
    setAssignNewPage(null);
    setLoadingUnplaced(true);
    try {
      const res = await registerApi.getUnplaced();
      const list = Array.isArray(res) ? res : res?.data || [];
      setUnplaced(list);
    } catch (error) {
      console.error(error);
      toast.error('ไม่สามารถโหลดรายการที่ยังไม่ถูกจัดเข้าเล่มได้');
      setUnplaced([]);
    } finally {
      setLoadingUnplaced(false);
    }
  };

  const handleAssignUnplaced = async () => {
    if (!assignGroupId) {
      toast.error('กรุณาเลือกกลุ่มปลายทาง 1 กลุ่ม');
      return;
    }
    if (unplaced.length === 0) {
      toast.error('ไม่มีรายการที่ยังไม่ถูกจัดเข้าเล่ม');
      return;
    }
    setAssigning(true);
    try {
      const result = await registerApi.assignUnplaced({
        part,
        groupId: assignGroupId,
        assetIds: unplaced.map((asset) => asset.id),
        ...(assignPage === 'new'
          ? { newPage: true }
          : assignPage !== ''
            ? { page: Number(assignPage) }
            : {}),
      });
      toast.success(
        `เพิ่ม ${result.assigned} รายการ เริ่มที่แผ่นที่ ${result.page}` +
          (result.pages?.length > 1 ? ` (ไล่ถึงแผ่นที่ ${result.pages[result.pages.length - 1]})` : '')
      );
      setAssignOpen(false);
      await loadGroups();
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || 'จัดรายการเข้าเล่มไม่สำเร็จ');
    } finally {
      setAssigning(false);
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
              <option value={3}>{PART_LABELS[3]}</option>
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
            onClick={openAssign}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-700 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg"
          >
            <IoCloudUploadOutline className="w-4 h-4" />
            นำรายการที่ยังไม่ถูกจัดเข้าเล่ม
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg"
          >
            <IoSearchOutline className="w-4 h-4" />
            เพิ่มครุภัณฑ์เข้าเล่ม
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold rounded-lg"
          >
            <IoAddCircleOutline className="w-4 h-4" />
            สร้างกลุ่มใหม่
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

      {/* Modal: นำรายการที่ยังไม่ถูกจัดเข้าเล่ม → เลือกกลุ่มปลายทาง */}
      {assignOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-800">
                  นำรายการที่ยังไม่ถูกจัดเข้าเล่ม
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  ต่อท้ายกลุ่มปลายทางที่เลือกตามลำดับการเพิ่มข้อมูล (สร้างแผ่นใหม่ให้ถ้าเต็ม)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                title="ปิด"
              >
                <IoCloseOutline className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 py-4 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  กลุ่มปลายทาง (ส่วนที่ {part}) <span className="text-rose-500">*</span>
                </label>
                <select
                  value={assignGroupId}
                  onChange={(e) => setAssignGroupId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">-- เลือกกลุ่มหน้า --</option>
                  {groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.label} (แผ่น {group.pageStart}-{group.pageEnd})
                    </option>
                  ))}
                </select>
                {groups.length === 0 && (
                  <p className="text-[11px] text-amber-700 mt-1.5">
                    ส่วนนี้ยังไม่มีกลุ่มหน้า — สร้างกลุ่มที่หน้าฟอร์มครุภัณฑ์ก่อน
                  </p>
                )}
              </div>

              {assignGroupId && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    เริ่มลงข้อมูลที่แผ่น
                  </label>
                  <select
                    value={assignPage}
                    onChange={(e) => setAssignPage(e.target.value)}
                    disabled={loadingSlots}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
                  >
                    <option value="">
                      {loadingSlots ? 'กำลังโหลดแผ่น...' : '-- ต่อท้ายแผ่นสุดท้ายอัตโนมัติ --'}
                    </option>
                    {assignSlots.map((slot) => (
                      <option key={slot.page} value={String(slot.page)}>
                        แผ่นที่ {slot.page} — ใช้ไป {slot.usedLines}/{slot.capacity} แถว
                        {slot.isFull ? ' (เต็ม)' : ''}
                      </option>
                    ))}
                    {assignNewPage && (
                      <option value="new" disabled={!assignNewPage.canCreate}>
                        {assignNewPage.canCreate
                          ? `➕ สร้างแผ่นใหม่ (แผ่นที่ ${assignNewPage.page})`
                          : `สร้างแผ่นใหม่ไม่ได้ (แผ่นที่ ${assignNewPage.page} ชนกลุ่มอื่น)`}
                      </option>
                    )}
                  </select>
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    รายการจะถูกเติมให้เต็มแผ่นที่เลือก แล้วไล่ต่อแผ่นถัดไปในกลุ่ม (สร้างแผ่นใหม่ให้ถ้าจำเป็น)
                  </p>
                  {assignNewPage && !assignNewPage.canCreate && (
                    <p className="text-[11px] text-amber-700 mt-1">{assignNewPage.reason}</p>
                  )}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold text-slate-700">
                    รายการที่ยังไม่ถูกจัดเข้าเล่ม
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">
                    {loadingUnplaced ? 'กำลังโหลด...' : `${unplaced.length} รายการ`}
                  </span>
                </div>
                <div className="border border-slate-200 rounded-xl max-h-64 overflow-y-auto divide-y divide-slate-100">
                  {loadingUnplaced ? (
                    <div className="py-8">
                      <LoadingSpinner message="กำลังโหลดรายการ..." />
                    </div>
                  ) : unplaced.length === 0 ? (
                    <p className="text-sm text-slate-500 text-center py-8">
                      ไม่มีรายการที่ยังไม่ถูกจัดเข้าเล่ม
                    </p>
                  ) : (
                    unplaced.map((asset) => (
                      <div key={asset.id} className="px-3 py-2">
                        <div className="text-xs font-mono font-semibold text-blue-600">
                          {isPlaceholderAssetNumber(asset.assetNumber) ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded bg-sky-100 text-sky-700 text-[10px] font-sans font-semibold">
                              ไม่มีเลข
                            </span>
                          ) : (
                            asset.assetNumber
                          )}
                        </div>
                        <div className="text-xs text-slate-600 line-clamp-1">{asset.name}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 px-5 py-4 border-t border-slate-200 bg-slate-50">
              <button
                type="button"
                onClick={() => setAssignOpen(false)}
                className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleAssignUnplaced}
                disabled={assigning || loadingUnplaced || unplaced.length === 0 || !assignGroupId}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-50"
              >
                {assigning ? 'กำลังจัดเข้าเล่ม...' : 'ยืนยันจัดเข้าเล่ม'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: สร้างกลุ่มใหม่ */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-800">สร้างกลุ่มหน้าใหม่</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {PART_LABELS[part]} — ระบบจะตั้งแผ่นเริ่มต้นต่อท้ายส่วนนี้ให้อัตโนมัติ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                title="ปิด"
              >
                <IoCloseOutline className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 py-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ชื่อกลุ่มหน้า <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={createLabel}
                  onChange={(e) => setCreateLabel(e.target.value)}
                  placeholder={part === 3 ? 'เช่น ตัดโอน' : 'เช่น วิทยุ เครื่องมือ'}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {part === 3 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    หน่วยงานผู้รับโอน
                  </label>
                  <input
                    type="text"
                    list="transfer-to-suggestions"
                    value={createTransferTo}
                    onChange={(e) => setCreateTransferTo(e.target.value)}
                    placeholder="เช่น สวก. / สสว."
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <datalist id="transfer-to-suggestions">
                    <option value="สวก." />
                    <option value="สสว." />
                  </datalist>
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    ใช้ในหัวเรื่อง “แบบทะเบียนครุภัณฑ์ สบพ. ตัดโอนให้ …” และชื่อไฟล์ 05
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 px-5 py-4 border-t border-slate-200 bg-slate-50">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleCreateGroup}
                disabled={creating || !createLabel.trim()}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-50"
              >
                {creating ? 'กำลังสร้าง...' : 'สร้างกลุ่ม'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: เพิ่มครุภัณฑ์ (ที่มีอยู่แล้ว) เข้าเล่ม */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-800">เพิ่มครุภัณฑ์เข้าเล่ม</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {PART_LABELS[part]} — ค้นหาครุภัณฑ์ใดก็ได้ (รวมรายการที่อยู่ในเล่มอื่นแล้ว)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                title="ปิด"
              >
                <IoCloseOutline className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 py-4 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  กลุ่มปลายทาง <span className="text-rose-500">*</span>
                </label>
                <select
                  value={addGroupId}
                  onChange={(e) => setAddGroupId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">-- เลือกกลุ่มหน้า --</option>
                  {groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.label} (แผ่น {group.pageStart}-{group.pageEnd})
                    </option>
                  ))}
                </select>
                {groups.length === 0 && (
                  <p className="text-[11px] text-amber-700 mt-1.5">
                    ส่วนนี้ยังไม่มีกลุ่มหน้า — กด “สร้างกลุ่มใหม่” ก่อน
                  </p>
                )}
              </div>

              {addGroupId && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    ลงข้อมูลที่แผ่น
                  </label>
                  <select
                    value={addPage}
                    onChange={(e) => setAddPage(e.target.value)}
                    disabled={loadingAddSlots}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
                  >
                    <option value="">
                      {loadingAddSlots ? 'กำลังโหลดแผ่น...' : '-- ต่อท้ายแผ่นสุดท้ายอัตโนมัติ --'}
                    </option>
                    {addSlots.map((slot) => (
                      <option key={slot.page} value={String(slot.page)}>
                        แผ่นที่ {slot.page} — ใช้ไป {slot.usedLines}/{slot.capacity} แถว
                        {slot.isFull ? ' (เต็ม)' : ''}
                      </option>
                    ))}
                    {addNewPage && (
                      <option value="new" disabled={!addNewPage.canCreate}>
                        {addNewPage.canCreate
                          ? `➕ สร้างแผ่นใหม่ (แผ่นที่ ${addNewPage.page})`
                          : `สร้างแผ่นใหม่ไม่ได้ (แผ่นที่ ${addNewPage.page} ชนกลุ่มอื่น)`}
                      </option>
                    )}
                  </select>
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    รายการเดียว — ถ้าแผ่นที่เลือกไม่พอ ระบบจะแจ้งเตือน (ไม่ย้ายเงียบ ๆ)
                  </p>
                  {addNewPage && !addNewPage.canCreate && (
                    <p className="text-[11px] text-amber-700 mt-1">{addNewPage.reason}</p>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ค้นหาครุภัณฑ์ (เลขครุภัณฑ์ / ชื่อ / S/N)
                </label>
                <div className="relative">
                  <IoSearchOutline className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={assetSearch}
                    onChange={(e) => setAssetSearch(e.target.value)}
                    placeholder="พิมพ์เพื่อค้นหา..."
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="mt-2 border border-slate-200 rounded-xl max-h-56 overflow-y-auto divide-y divide-slate-100">
                  {searchingAssets ? (
                    <div className="py-6">
                      <LoadingSpinner message="กำลังค้นหา..." />
                    </div>
                  ) : assetResults.length === 0 ? (
                    <p className="text-sm text-slate-500 text-center py-6">ไม่พบครุภัณฑ์</p>
                  ) : (
                    assetResults.map((asset) => {
                      const active = selectedAsset?.id === asset.id;
                      return (
                        <button
                          key={asset.id}
                          type="button"
                          onClick={() => setSelectedAsset(asset)}
                          className={`w-full text-left px-3 py-2 transition-colors ${
                            active ? 'bg-indigo-50' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono font-semibold text-blue-600">
                              {isPlaceholderAssetNumber(asset.assetNumber) ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded bg-sky-100 text-sky-700 text-[10px] font-sans font-semibold">
                                  ไม่มีเลข
                                </span>
                              ) : (
                                asset.assetNumber
                              )}
                            </span>
                            {asset.placements?.length > 0 && (
                              <span className="text-[10px] font-semibold text-slate-500">
                                อยู่ในเล่มแล้ว {asset.placements.length} ที่
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-600 line-clamp-1">{asset.name}</div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-slate-200 bg-slate-50">
              <div className="text-xs text-slate-600 truncate">
                {selectedAsset ? (
                  <>
                    เลือก: <span className="font-semibold">{selectedAsset.assetNumber || selectedAsset.name}</span>
                  </>
                ) : (
                  'ยังไม่ได้เลือกครุภัณฑ์'
                )}
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={handleAddAsset}
                  disabled={adding || !addGroupId || !selectedAsset}
                  className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg disabled:opacity-50"
                >
                  {adding ? 'กำลังเพิ่ม...' : 'เพิ่มเข้าเล่ม'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BookLayoutPage;
