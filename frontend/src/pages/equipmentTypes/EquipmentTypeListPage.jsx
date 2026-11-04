import React, { useState, useEffect, useCallback } from 'react';
import equipmentTypeApi from '../../api/equipmentTypeApi';
import categoryApi from '../../api/categoryApi';
import useAuth from '../../hooks/useAuth';
import Modal from '../../components/Modal';
import ConfirmDialog from '../../components/ConfirmDialog';
import LoadingSpinner from '../../components/LoadingSpinner';
import SearchInput from '../../components/SearchInput';
import toast from 'react-hot-toast';
import {
  IoAddOutline,
  IoPencilOutline,
  IoTrashOutline,
  IoListOutline,
} from 'react-icons/io5';

export const EquipmentTypeListPage = () => {
  const { isAdmin } = useAuth();

  const [equipmentTypes, setEquipmentTypes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [editingType, setEditingType] = useState(null);
  const [formData, setFormData] = useState({ name: '', categoryId: '', description: '' });
  const [submitting, setSubmitting] = useState(false);

  // Delete dialog states
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingType, setDeletingType] = useState(null);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [typesRes, catRes] = await Promise.allSettled([
        equipmentTypeApi.getEquipmentTypes(),
        categoryApi.getCategories({ limit: 100 }),
      ]);

      if (typesRes.status === 'fulfilled' && typesRes.value) {
        const list = Array.isArray(typesRes.value)
          ? typesRes.value
          : typesRes.value.data || typesRes.value.items || [];
        setEquipmentTypes(list);
      }

      if (catRes.status === 'fulfilled' && catRes.value) {
        const catList = Array.isArray(catRes.value)
          ? catRes.value
          : catRes.value.data || catRes.value.items || [];
        setCategories(catList);
      }
    } catch (error) {
      console.error('Failed to load equipment types:', error);
      toast.error('ไม่สามารถโหลดข้อมูลชนิดครุภัณฑ์ได้');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleOpenAdd = () => {
    setEditingType(null);
    setFormData({ name: '', categoryId: '', description: '' });
    setModalOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingType(item);
    setFormData({
      name: item.name || '',
      categoryId: item.categoryId || item.category?.id || '',
      description: item.description || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('กรุณาระบุชื่อชนิดครุภัณฑ์');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: formData.name.trim(),
        categoryId: formData.categoryId ? Number(formData.categoryId) : null,
        description: formData.description.trim(),
      };

      if (editingType) {
        await equipmentTypeApi.updateEquipmentType(editingType.id, payload);
        toast.success('อัปเดตชนิดครุภัณฑ์สำเร็จ');
      } else {
        await equipmentTypeApi.createEquipmentType(payload);
        toast.success('เพิ่มชนิดครุภัณฑ์ใหม่สำเร็จ');
      }
      setModalOpen(false);
      fetchData();
    } catch (error) {
      const msg = error.response?.data?.message || 'บันทึกข้อมูลไม่สำเร็จ';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingType) return;
    setSubmitting(true);
    try {
      await equipmentTypeApi.deleteEquipmentType(deletingType.id);
      toast.success('ลบชนิดครุภัณฑ์สำเร็จ');
      setDeleteDialogOpen(false);
      setDeletingType(null);
      fetchData();
    } catch (error) {
      const msg = error.response?.data?.message || 'ไม่สามารถลบชนิดครุภัณฑ์ได้';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Filter types by search
  const filteredTypes = equipmentTypes.filter((item) => {
    const q = search.toLowerCase();
    const catName = item.category?.name || item.categoryName || '';
    return (
      (item.name && item.name.toLowerCase().includes(q)) ||
      catName.toLowerCase().includes(q) ||
      (item.description && item.description.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-slate-800 tracking-tight">
            ชนิดครุภัณฑ์ (Equipment Types)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            จัดการชนิดย่อยของครุภัณฑ์ที่สังกัดในแต่ละประเภท เช่น โน้ตบุ๊ก, ปริ้นเตอร์, เก้าอี้ทำงาน
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-md shadow-blue-600/20 transition-all duration-150"
        >
          <IoAddOutline className="w-5 h-5" />
          <span>เพิ่มชนิดครุภัณฑ์</span>
        </button>
      </div>

      {/* Search Input */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs max-w-md">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="ค้นหาชื่อชนิดครุภัณฑ์ หรือประเภท..."
        />
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="py-16">
            <LoadingSpinner message="กำลังโหลดชนิดครุภัณฑ์..." />
          </div>
        ) : filteredTypes.length === 0 ? (
          <div className="text-center py-16 px-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
              <IoListOutline className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-slate-700">ไม่พบข้อมูลชนิดครุภัณฑ์</p>
            <p className="text-xs text-slate-400 mt-1">
              {search ? 'ลองค้นหาด้วยคำใหม่อีกครั้ง' : 'ยังไม่มีชนิดครุภัณฑ์ในระบบ'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/80 text-slate-600 text-xs uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5 font-semibold text-center w-16">ลำดับ</th>
                  <th className="px-6 py-3.5 font-semibold">ชื่อชนิดครุภัณฑ์</th>
                  <th className="px-6 py-3.5 font-semibold">ประเภทหลักที่สังกัด</th>
                  <th className="px-6 py-3.5 font-semibold">คำอธิบาย</th>
                  <th className="px-6 py-3.5 font-semibold text-center w-28">การดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTypes.map((item, idx) => (
                  <tr key={item.id || idx} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-5 py-4 text-center text-xs text-slate-400 font-mono">
                      {idx + 1}
                    </td>
                    <td className="px-6 py-4 font-semibold text-slate-800">
                      {item.name}
                    </td>
                    <td className="px-6 py-4 text-blue-600 text-xs font-medium">
                      {item.category?.name || item.categoryName || '-'}
                    </td>
                    <td className="px-6 py-4 text-slate-500 text-xs">
                      {item.description || '-'}
                    </td>
                    <td className="px-6 py-4 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                          title="แก้ไข"
                        >
                          <IoPencilOutline className="w-4 h-4" />
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              setDeletingType(item);
                              setDeleteDialogOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="ลบ"
                          >
                            <IoTrashOutline className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingType ? 'แก้ไขชนิดครุภัณฑ์' : 'เพิ่มชนิดครุภัณฑ์ใหม่'}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              ชื่อชนิดครุภัณฑ์ <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="เช่น คอมพิวเตอร์โน้ตบุ๊ก, เครื่องพิมพ์เลเซอร์"
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              ประเภทหลักที่สังกัด
            </label>
            <select
              value={formData.categoryId}
              onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">-- ไม่ระบุ / อิสระ --</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.code ? `[${cat.code}] ` : ''}{cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              คำอธิบายเพิ่มเติม
            </label>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="ระบุคำอธิบายของชนิดครุภัณฑ์นี้..."
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 border border-slate-200 text-slate-600 rounded-lg text-sm hover:bg-slate-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium shadow-xs disabled:opacity-50"
            >
              {submitting ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Dialog */}
      <ConfirmDialog
        isOpen={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={handleDeleteConfirm}
        isLoading={submitting}
        title="ยืนยันการลบชนิดครุภัณฑ์"
        message={`คุณต้องการลบชนิดครุภัณฑ์ "${deletingType?.name}" ใช่หรือไม่?`}
      />
    </div>
  );
};

export default EquipmentTypeListPage;

