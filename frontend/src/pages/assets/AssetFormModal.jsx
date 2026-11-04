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
    documentReference: '',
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
        documentReference: initialData.documentReference || '',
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
        documentReference: '',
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

    const payload = {
      ...formData,
      price: formData.price === '' ? 0 : Number(formData.price),
      categoryId: formData.categoryId ? Number(formData.categoryId) : null,
      equipmentTypeId: formData.equipmentTypeId ? Number(formData.equipmentTypeId) : null,
      locationId: formData.locationId ? Number(formData.locationId) : null,
    };

    onSubmit(payload);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'แก้ไขข้อมูลครุภัณฑ์' : 'เพิ่มครุภัณฑ์ใหม่'}
      subtitle={isEdit ? `เลขครุภัณฑ์: ${initialData?.assetNumber}` : 'กรอกข้อมูลรายละเอียดครุภัณฑ์ให้ครบถ้วน'}
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Asset Number */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              เลขครุภัณฑ์ <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              name="assetNumber"
              required
              value={formData.assetNumber}
              onChange={handleChange}
              placeholder="เช่น 7440-001-0001/67"
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono"
            />
          </div>

          {/* Name */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              ชื่อ / รายการครุภัณฑ์ <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              name="name"
              required
              value={formData.name}
              onChange={handleChange}
              placeholder="เช่น เครื่องคอมพิวเตอร์ประมวลผลระดับสูง"
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Serial Number */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              หมายเลขประจำเครื่อง (Serial Number)
            </label>
            <input
              type="text"
              name="serialNumber"
              value={formData.serialNumber}
              onChange={handleChange}
              placeholder="เช่น SN-84920492"
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono"
            />
          </div>

          {/* Price */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              ราคา (บาท)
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
              วันที่ได้มา <span className="text-rose-500">*</span>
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
              วิธีการได้มา
            </label>
            <input
              type="text"
              name="acquisitionMethod"
              value={formData.acquisitionMethod}
              onChange={handleChange}
              placeholder="เช่น ตกลงราคา, ประกวดราคา, ได้รับบริจาค"
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Document Reference */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              หลักฐานเอกสาร (สัญญา / ใบตรวจรับ)
            </label>
            <input
              type="text"
              name="documentReference"
              value={formData.documentReference}
              onChange={handleChange}
              placeholder="เช่น สัญญาซื้อขายเลขที่ 12/2567"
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
              ประเภทครุภัณฑ์
            </label>
            <select
              name="categoryId"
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
              ชนิดครุภัณฑ์
            </label>
            <select
              name="equipmentTypeId"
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
              สถานที่จัดเก็บ / หน่วยงานที่รับผิดชอบ
            </label>
            <select
              name="locationId"
              value={formData.locationId}
              onChange={handleChange}
              disabled={loadingDropdowns}
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-50"
            >
              <option value="">-- เลือกสถานที่/หน่วยงาน --</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name} {loc.building ? `(${loc.building})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Remarks */}
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              หมายเหตุเพิ่มเติม
            </label>
            <textarea
              name="remarks"
              rows={3}
              value={formData.remarks}
              onChange={handleChange}
              placeholder="ระบุรายละเอียดเพิ่มเติม หรือหมายเหตุสภาพครุภัณฑ์..."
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

