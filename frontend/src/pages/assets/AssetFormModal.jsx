import React, { useState, useEffect } from 'react';
import Modal from '../../components/Modal';
import categoryApi from '../../api/categoryApi';
import equipmentTypeApi from '../../api/equipmentTypeApi';
import locationApi from '../../api/locationApi';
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

  // Sync initialData into formData
  useEffect(() => {
    if (initialData) {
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

    const payload = {
      ...formData,
      price: formData.price === '' ? null : Number(formData.price),
      categoryId: formData.categoryId,
      equipmentTypeId: formData.equipmentTypeId,
      locationId: formData.locationId,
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
