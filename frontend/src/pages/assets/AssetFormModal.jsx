import React, { useState, useEffect, useRef } from 'react';
import Modal from '../../components/Modal';
import categoryApi from '../../api/categoryApi';
import equipmentTypeApi from '../../api/equipmentTypeApi';
import locationApi from '../../api/locationApi';
import registerApi from '../../api/registerApi';
import toast from 'react-hot-toast';

export const AssetFormModal = ({
  isOpen,
  onClose,
  onSubmit,
  initialData = null,
  isLoading = false,
}) => {
  const isEdit = Boolean(initialData?.id);

  const [formData, setFormData] = useState({
    assetNumber: '',
    name: '',
    serialNumber: '',
    price: '',
    acquisitionDate: new Date().toISOString().split('T')[0],
    acquisitionMethod: '',
    documentRef: '',
    disbursementProof: '',
    changeDetails: '',
    changeDocumentRef: '',
    custodian: '',
    categoryId: '',
    equipmentTypeId: '',
    locationId: '',
    status: 'ACTIVE',
    remarks: '',
  });

  const [categories, setCategories] = useState([]);
  const [equipmentTypes, setEquipmentTypes] = useState([]);
  const [locations, setLocations] = useState([]);
  const [loadingDropdowns, setLoadingDropdowns] = useState(false);

  // ตำแหน่งในเล่มทะเบียน (บังคับเลือกกลุ่มตอนสร้าง)
  const [part, setPart] = useState(1);
  const [groupId, setGroupId] = useState('');
  const [groups, setGroups] = useState([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newTransferTo, setNewTransferTo] = useState('');
  const [creatingGroup, setCreatingGroup] = useState(false);

  // แผ่นที่ต้องการลงข้อมูล ('' = ยังไม่เลือก, 'new' = สร้างแผ่นใหม่)
  const [page, setPage] = useState('');
  const [pageSlots, setPageSlots] = useState([]);
  const [newPageInfo, setNewPageInfo] = useState(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const pageGroupRef = useRef(null);

  const placements = Array.isArray(initialData?.placements) ? initialData.placements : [];
  const isMultiPlacement = isEdit && placements.length > 1;

  // Load dropdown data when modal opens
  useEffect(() => {
    if (!isOpen) return;

    const fetchDropdowns = async () => {
      setLoadingDropdowns(true);
      try {
        const [catRes, eqRes, locRes] = await Promise.allSettled([
          categoryApi.getCategories({ limit: 100 }),
          equipmentTypeApi.getEquipmentTypes({ limit: 100 }),
          locationApi.getLocations({ limit: 100 }),
        ]);

        if (catRes.status === 'fulfilled' && catRes.value) {
          const list = Array.isArray(catRes.value)
            ? catRes.value
            : catRes.value.data || catRes.value.items || [];
          setCategories(list);
        }

        if (eqRes.status === 'fulfilled' && eqRes.value) {
          const list = Array.isArray(eqRes.value)
            ? eqRes.value
            : eqRes.value.data || eqRes.value.items || [];
          setEquipmentTypes(list);
        }

        if (locRes.status === 'fulfilled' && locRes.value) {
          const list = Array.isArray(locRes.value)
            ? locRes.value
            : locRes.value.data || locRes.value.items || [];
          setLocations(list);
        }
      } catch (err) {
        console.error('Error fetching dropdown options:', err);
      } finally {
        setLoadingDropdowns(false);
      }
    };

    fetchDropdowns();
  }, [isOpen]);

  // โหลดกลุ่มหน้าของส่วนที่เลือก
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const fetchGroups = async () => {
      setLoadingGroups(true);
      try {
        const res = await registerApi.getGroups(part);
        const list = Array.isArray(res) ? res : res?.data || [];
        if (!cancelled) setGroups(list);
      } catch (err) {
        console.error('Error fetching register groups:', err);
        if (!cancelled) setGroups([]);
      } finally {
        if (!cancelled) setLoadingGroups(false);
      }
    };
    fetchGroups();
    return () => {
      cancelled = true;
    };
  }, [isOpen, part]);

  // โหลดแผ่นของกลุ่มที่เลือก + ตั้งค่าเริ่มต้น (ต่อท้ายแผ่นสุดท้ายที่มีข้อมูล / แผ่นปัจจุบันตอนแก้ไข)
  useEffect(() => {
    if (!isOpen || !groupId) {
      setPageSlots([]);
      setNewPageInfo(null);
      return;
    }
    let cancelled = false;
    const fetchSlots = async () => {
      setLoadingSlots(true);
      try {
        const res = await registerApi.getGroupSlots(groupId);
        const data = res?.data || res;
        if (cancelled) return;
        const slots = data.slots || [];
        setPageSlots(slots);
        setNewPageInfo(data.newPage || null);
        if (pageGroupRef.current !== groupId) {
          const last = data.lastPageWithItems ?? data.pageStart;
          const lastSlot = slots.find((slot) => slot.page === last);
          const initial = lastSlot?.isFull && data.newPage?.canCreate ? 'new' : String(last);
          setPage(initial);
          pageGroupRef.current = groupId;
        }
      } catch (err) {
        console.error('Error fetching register group slots:', err);
        if (!cancelled) {
          setPageSlots([]);
          setNewPageInfo(null);
          toast.error(
            err?.response?.data?.message || 'ไม่สามารถโหลดรายการแผ่นของกลุ่มได้ กรุณารีเฟรชหน้า'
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
  }, [isOpen, groupId]);

  // Sync initialData into formData
  useEffect(() => {
    if (initialData) {
      const firstPlacement = Array.isArray(initialData.placements) ? initialData.placements[0] : null;
      if (firstPlacement?.group) {
        setPart(firstPlacement.group.part);
        setGroupId(firstPlacement.group.id);
        setPage(String(firstPlacement.page));
        pageGroupRef.current = firstPlacement.group.id;
      } else {
        setPart(1);
        setGroupId('');
        setPage('');
        pageGroupRef.current = null;
      }
      setFormData({
        assetNumber: initialData.assetNumber || '',
        name: initialData.name || '',
        serialNumber: initialData.serialNumber || '',
        price: initialData.price !== undefined && initialData.price !== null ? initialData.price : '',
        acquisitionDate: initialData.acquisitionDate
          ? new Date(initialData.acquisitionDate).toISOString().split('T')[0]
          : new Date().toISOString().split('T')[0],
        acquisitionMethod: initialData.acquisitionMethod || '',
        documentRef: initialData.documentRef || '',
        disbursementProof: initialData.disbursementProof || '',
        changeDetails: initialData.changeDetails || '',
        changeDocumentRef: initialData.changeDocumentRef || '',
        custodian: initialData.custodian || '',
        categoryId: initialData.categoryId || initialData.category?.id || '',
        equipmentTypeId: initialData.equipmentTypeId || initialData.equipmentType?.id || '',
        locationId: initialData.locationId || initialData.location?.id || '',
        status: initialData.status || 'ACTIVE',
        remarks: initialData.remarks || '',
      });
    } else {
      setPart(1);
      setGroupId('');
      setPage('');
      pageGroupRef.current = null;
      setShowNewGroup(false);
      setNewGroupName('');
      setNewTransferTo('');
      setFormData({
        assetNumber: '',
        name: '',
        serialNumber: '',
        price: '',
        acquisitionDate: new Date().toISOString().split('T')[0],
        acquisitionMethod: '',
        documentRef: '',
        disbursementProof: '',
        changeDetails: '',
        changeDocumentRef: '',
        custodian: '',
        categoryId: '',
        equipmentTypeId: '',
        locationId: '',
        status: 'ACTIVE',
        remarks: '',
      });
    }
  }, [initialData, isOpen]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleCreateGroup = async () => {
    if (!newGroupName.trim()) {
      toast.error('กรุณาระบุชื่อกลุ่มใหม่');
      return;
    }
    setCreatingGroup(true);
    try {
      const res = await registerApi.createGroup({
        part,
        label: newGroupName.trim(),
        ...(part === 3 ? { transferTo: newTransferTo.trim() } : {}),
      });
      const created = res?.data || res;
      const listRes = await registerApi.getGroups(part);
      const list = Array.isArray(listRes) ? listRes : listRes?.data || [];
      setGroups(list);
      setGroupId(created.id);
      pageGroupRef.current = null;
      setPage('');
      setNewGroupName('');
      setNewTransferTo('');
      setShowNewGroup(false);
      toast.success('สร้างกลุ่มใหม่แล้ว');
    } catch (error) {
      toast.error(error.response?.data?.message || 'สร้างกลุ่มใหม่ไม่สำเร็จ');
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!formData.assetNumber.trim()) {
      toast.error('กรุณาระบุเลขครุภัณฑ์');
      return;
    }
    if (!formData.name.trim()) {
      toast.error('กรุณาระบุชื่อ/รายการครุภัณฑ์');
      return;
    }
    if (!formData.categoryId) {
      toast.error('กรุณาเลือกประเภทครุภัณฑ์');
      return;
    }
    if (!formData.equipmentTypeId) {
      toast.error('กรุณาเลือกชนิดครุภัณฑ์');
      return;
    }
    if (!formData.locationId) {
      toast.error('กรุณาเลือกสถานที่/หน่วยงาน');
      return;
    }
    if (!isMultiPlacement && !groupId) {
      toast.error('กรุณาเลือกกลุ่มหน้าในเล่มที่ต้องการจัดครุภัณฑ์');
      return;
    }

    const payload = {
      ...formData,
      price: formData.price === '' ? null : Number(formData.price),
      categoryId: formData.categoryId,
      equipmentTypeId: formData.equipmentTypeId,
      locationId: formData.locationId,
      ...(isMultiPlacement
        ? {}
        : {
            groupId,
            ...(page === 'new'
              ? { newPage: true }
              : page !== ''
                ? { page: Number(page) }
                : {}),
          }),
    };

    onSubmit(payload);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'แก้ไขข้อมูลครุภัณฑ์' : 'เพิ่มครุภัณฑ์ใหม่'}
      subtitle={isEdit ? `เลขครุภัณฑ์: ${initialData?.assetNumber}` : 'กรอกข้อมูลรายละเอียดตามแบบทะเบียนครุภัณฑ์ กรมประชาสัมพันธ์'}
      maxWidth="max-w-4xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Asset Number */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              เลขที่หรือรหัสครุภัณฑ์ (4) <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              name="assetNumber"
              required
              value={formData.assetNumber}
              onChange={handleChange}
              placeholder="เช่น 7440-001-0001/67 หรือ 12060300 100000027354"
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono"
            />
          </div>

          {/* Name / Spec */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              ชื่อ/รายการ (ยี่ห้อ ชนิด แบบ ขนาดและลักษณะ) (4) <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              name="name"
              required
              value={formData.name}
              onChange={handleChange}
              placeholder="เช่น เครื่องส่งวิทยุกระจายเสียงระบบ เอฟ.เอ็ม. ยี่ห้อ Nautel รุ่น NV10LT"
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Serial Number */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              หมายเลขและทะเบียน (S/N) (4)
            </label>
            <input
              type="text"
              name="serialNumber"
              value={formData.serialNumber}
              onChange={handleChange}
              placeholder="เช่น S/N : H0286 หรือ 3-712397"
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono"
            />
          </div>

          {/* Price */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              ราคาต่อหน่วย (บาท) (4)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              name="price"
              value={formData.price}
              onChange={handleChange}
              placeholder="0.00"
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Acquisition Date */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              วัน เดือน ปี ที่ได้มา (4) <span className="text-rose-500">*</span>
            </label>
            <input
              type="date"
              name="acquisitionDate"
              required
              value={formData.acquisitionDate}
              onChange={handleChange}
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Acquisition Method */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              วิธีการได้มา (4)
            </label>
            <input
              type="text"
              name="acquisitionMethod"
              value={formData.acquisitionMethod}
              onChange={handleChange}
              placeholder="เช่น ตกลงราคา, ประกวดราคา, วิธีพิเศษ, ได้รับบริจาค"
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Document Reference */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              เลขที่เอกสาร (ที่ได้มา / สัญญาซื้อขาย) (4)
            </label>
            <input
              type="text"
              name="documentRef"
              value={formData.documentRef}
              onChange={handleChange}
              placeholder="เช่น สัญญาซื้อขาย 636/58/2558 ลว.29 ก.ค.2558"
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Disbursement Proof */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              หลักฐานการจ่าย (เช็ค / ใบสำคัญจ่าย) (6)
            </label>
            <input
              type="text"
              name="disbursementProof"
              value={formData.disbursementProof}
              onChange={handleChange}
              placeholder="เช่น ใบสั่งซื้อที่ ชท. 50/2536 หรือ -"
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Change Details */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              รายการเปลี่ยนแปลง (โอน / ส่งซ่อม / ชำรุด) (7)
            </label>
            <input
              type="text"
              name="changeDetails"
              value={formData.changeDetails}
              onChange={handleChange}
              placeholder="เช่น ชำรุด, โอนไปสถานีฯ, หรือ -"
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Change Document Ref */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              เลขที่เอกสาร (การเปลี่ยนแปลง) (8)
            </label>
            <input
              type="text"
              name="changeDocumentRef"
              value={formData.changeDocumentRef}
              onChange={handleChange}
              placeholder="เช่น คำสั่งเลขที่... หรือ -"
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Custodian */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              ผู้ใช้ครุภัณฑ์ / ผู้รับผิดชอบ (10)
            </label>
            <input
              type="text"
              name="custodian"
              value={formData.custodian}
              onChange={handleChange}
              placeholder="เช่น นายช่างเทคนิคประจำห้องส่ง"
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Status */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              สถานะครุภัณฑ์ <span className="text-rose-500">*</span>
            </label>
            <select
              name="status"
              required
              value={formData.status}
              onChange={handleChange}
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="ACTIVE">ใช้งานปกติ (Active)</option>
              <option value="REPAIRING">ส่งซ่อม (Repairing)</option>
              <option value="DISPOSED">จำหน่าย/ชำรุด (Disposed)</option>
            </select>
          </div>

          {/* Category */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              ประเภท (2) <span className="text-rose-500">*</span>
            </label>
            <select
              name="categoryId"
              required
              value={formData.categoryId}
              onChange={handleChange}
              disabled={loadingDropdowns}
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-50"
            >
              <option value="">-- เลือกประเภทครุภัณฑ์ --</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.code ? `[${cat.code}] ` : ''}{cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* Equipment Type */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              ชื่อหรือชนิดครุภัณฑ์ (3) <span className="text-rose-500">*</span>
            </label>
            <select
              name="equipmentTypeId"
              required
              value={formData.equipmentTypeId}
              onChange={handleChange}
              disabled={loadingDropdowns}
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-50"
            >
              <option value="">-- เลือกชนิดครุภัณฑ์ --</option>
              {equipmentTypes.map((eq) => (
                <option key={eq.id} value={eq.id}>
                  {eq.name}
                </option>
              ))}
            </select>
          </div>

          {/* Location */}
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              หน่วยงาน (1) / ใช้ประจำที่ (5) <span className="text-rose-500">*</span>
            </label>
            <select
              name="locationId"
              required
              value={formData.locationId}
              onChange={handleChange}
              disabled={loadingDropdowns}
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-50"
            >
              <option value="">-- เลือกสถานที่/หน่วยงาน --</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name} {loc.agency ? `(${loc.agency})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Remarks */}
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              หมายเหตุ (9)
            </label>
            <textarea
              name="remarks"
              rows={2}
              value={formData.remarks}
              onChange={handleChange}
              placeholder="ระบุหมายเหตุเพิ่มเติม เช่น สภาพการใช้งาน, ประวัติชำรุด ฯลฯ"
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
            />
          </div>

          {/* ตำแหน่งในเล่มทะเบียน */}
          <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="mb-3">
              <p className="text-xs font-bold text-slate-700">ตำแหน่งในเล่มทะเบียน</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                เลือกกลุ่มและแผ่นที่จะลงข้อมูล — ค่าเริ่มต้นคือต่อท้ายแผ่นสุดท้ายที่มีข้อมูล
              </p>
            </div>

            {isMultiPlacement ? (
              <div className="text-xs text-slate-600 space-y-1.5">
                <p className="font-semibold text-slate-700">รายการนี้อยู่หลายกลุ่มในเล่ม:</p>
                <ul className="list-disc list-inside space-y-0.5">
                  {placements.map((placement) => (
                    <li key={placement.id}>
                      ส่วนที่ {placement.group?.part} · {placement.group?.label} · แผ่นที่ {placement.page}
                    </li>
                  ))}
                </ul>
                <p className="text-amber-700">
                  การย้าย/แก้ไขหลายตำแหน่ง ให้ทำที่หน้า “จัดโครงเล่มทะเบียน”
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      ส่วนของเล่ม
                    </label>
                    <select
                      value={part}
                      onChange={(e) => {
                        setPart(Number(e.target.value));
                        setGroupId('');
                        setPage('');
                        pageGroupRef.current = null;
                      }}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value={1}>ส่วนที่ 1 (ไฟล์ 03)</option>
                      <option value={2}>ส่วนที่ 2 (ไฟล์ 04)</option>
                      <option value={3}>ส่วนที่ 3 (ตัดโอน — ไฟล์ 05)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      กลุ่มหน้า / ตาราง <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={groupId}
                      onChange={(e) => {
                        setGroupId(e.target.value);
                        setPage('');
                        pageGroupRef.current = null;
                      }}
                      disabled={loadingGroups}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
                    >
                      <option value="">
                        {loadingGroups ? 'กำลังโหลดกลุ่มหน้า...' : '-- เลือกกลุ่มหน้า --'}
                      </option>
                      {groups.map((group) => (
                        <option key={group.id} value={group.id}>
                          {group.label} (แผ่น {group.pageStart}-{group.pageEnd})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {groupId && (
                  <div className="mt-3">
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      แผ่นที่ต้องการลงข้อมูล
                    </label>
                    <select
                      value={page}
                      onChange={(e) => setPage(e.target.value)}
                      disabled={loadingSlots}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
                    >
                      <option value="">
                        {loadingSlots ? 'กำลังโหลดแผ่น...' : '-- ต่อท้ายแผ่นสุดท้ายอัตโนมัติ --'}
                      </option>
                      {pageSlots.map((slot) => (
                        <option key={slot.page} value={String(slot.page)}>
                          แผ่นที่ {slot.page} — ใช้ไป {slot.usedLines}/{slot.capacity} แถว
                          {slot.isFull ? ' (เต็ม)' : ''}
                        </option>
                      ))}
                      {newPageInfo && (
                        <option value="new" disabled={!newPageInfo.canCreate}>
                          {newPageInfo.canCreate
                            ? `➕ สร้างแผ่นใหม่ (แผ่นที่ ${newPageInfo.page})`
                            : `สร้างแผ่นใหม่ไม่ได้ (แผ่นที่ ${newPageInfo.page} ชนกลุ่มอื่น)`}
                        </option>
                      )}
                    </select>

                    {page === 'new' && newPageInfo?.canCreate && (
                      <p className="text-[11px] text-blue-700 mt-1.5">
                        ระบบจะสร้างแผ่นที่ {newPageInfo.page} และขยายช่วงแผ่นของกลุ่มให้
                      </p>
                    )}
                    {newPageInfo && !newPageInfo.canCreate && (
                      <p className="text-[11px] text-amber-700 mt-1.5">{newPageInfo.reason}</p>
                    )}
                    {!newPageInfo?.canCreate && groups.length > 0 && !loadingSlots && (
                      <p className="text-[11px] text-slate-500 mt-1">
                        ต้องการแทรกแผ่นกลาง? ใช้หน้า “จัดโครงเล่มทะเบียน”
                      </p>
                    )}
                  </div>
                )}

                {groups.length === 0 && !loadingGroups && (
                  <p className="text-[11px] text-amber-700 mt-2">
                    ส่วนนี้ยังไม่มีกลุ่มหน้า — กด “สร้างกลุ่มใหม่” ด้านล่างก่อนบันทึก
                  </p>
                )}

                <div className="mt-3">
                  {showNewGroup ? (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={newGroupName}
                        onChange={(e) => setNewGroupName(e.target.value)}
                        placeholder="ชื่อกลุ่มใหม่ เช่น คอมฯ"
                        className="flex-1 px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      {part === 3 && (
                        <input
                          type="text"
                          list="asset-transfer-to-suggestions"
                          value={newTransferTo}
                          onChange={(e) => setNewTransferTo(e.target.value)}
                          placeholder="ผู้รับโอน เช่น สวก."
                          className="flex-1 px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      )}
                      {part === 3 && (
                        <datalist id="asset-transfer-to-suggestions">
                          <option value="สวก." />
                          <option value="สสว." />
                        </datalist>
                      )}
                      <button
                        type="button"
                        onClick={handleCreateGroup}
                        disabled={creatingGroup}
                        className="px-3 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-50"
                      >
                        {creatingGroup ? 'กำลังสร้าง...' : 'สร้างกลุ่ม'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowNewGroup(false);
                          setNewGroupName('');
                          setNewTransferTo('');
                        }}
                        className="px-3 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50"
                      >
                        ยกเลิก
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowNewGroup(true)}
                      className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                    >
                      + สร้างกลุ่มใหม่ในส่วนนี้
                    </button>
                  )}
                </div>

                {isEdit && placements.length === 1 && (
                  <p className="text-[11px] text-slate-500 mt-2">
                    ตำแหน่งปัจจุบัน: ส่วนที่ {placements[0].group?.part} · {placements[0].group?.label} ·
                    แผ่นที่ {placements[0].page}
                  </p>
                )}
              </>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-medium transition-colors"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            disabled={isLoading}
            className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium shadow-sm transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            {isLoading && (
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            )}
            <span>{isEdit ? 'บันทึกการแก้ไข' : 'บันทึกข้อมูลครุภัณฑ์'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default AssetFormModal;
