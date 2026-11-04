import React, { useState, useEffect, useCallback } from 'react';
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
  IoLayersOutline,
} from 'react-icons/io5';

export const CategoryListPage = () => {
  const { isAdmin } = useAuth();

  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [formData, setFormData] = useState({ code: '', name: '', description: '' });
  const [submitting, setSubmitting] = useState(false);

  // Delete dialog states
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingCategory, setDeletingCategory] = useState(null);

  const fetchCategories = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await categoryApi.getCategories();
      const list = Array.isArray(res) ? res : res.data || res.items || [];
      setCategories(list);
    } catch (error) {
      console.error('Failed to load categories:', error);
      toast.error('ไม่สามารถโหลดข้อมูลประเภทครุภัณฑ์ได้');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const handleOpenAdd = () => {
    setEditingCategory(null);
    setFormData({ code: '', name: '', description: '' });
    setModalOpen(true);
  };

  const handleOpenEdit = (cat) => {
    setEditingCategory(cat);
    setFormData({
      code: cat.code || '',
      name: cat.name || '',
      description: cat.description || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('กรุณาระบุชื่อประเภทครุภัณฑ์');
      return;
    }

    setSubmitting(true);
    try {
      if (editingCategory) {
        await categoryApi.updateCategory(editingCategory.id, formData);
        toast.success('อัปเดตประเภทครุภัณฑ์สำเร็จ');
      } else {
        await categoryApi.createCategory(formData);
        toast.success('เพิ่มประเภทครุภัณฑ์ใหม่สำเร็จ');
      }
      setModalOpen(false);
      fetchCategories();
    } catch (error) {
      const msg = error.response?.data?.message || 'บันทึกข้อมูลไม่สำเร็จ';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingCategory) return;
    setSubmitting(true);
    try {
      await categoryApi.deleteCategory(deletingCategory.id);
      toast.success('ลบประเภทครุภัณฑ์สำเร็จ');
      setDeleteDialogOpen(false);
      setDeletingCategory(null);
      fetchCategories();
    } catch (error) {
      const msg = error.response?.data?.message || 'ไม่สามารถลบประเภทครุภัณฑ์ได้';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Filter categories by search
  const filteredCategories = categories.filter((cat) => {
    const q = search.toLowerCase();
    return (
      (cat.name && cat.name.toLowerCase().includes(q)) ||
      (cat.code && cat.code.toLowerCase().includes(q)) ||
      (cat.description && cat.description.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-slate-800 tracking-tight">
            ประเภทครุภัณฑ์ (Categories)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            จัดการหมวดหมู่หลักของครุภัณฑ์ เช่น ครุภัณฑ์คอมพิวเตอร์, ครุภัณฑ์สำนักงาน, ครุภัณฑ์ยานพาหนะ
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-md shadow-blue-600/20 transition-all duration-150"
        >
          <IoAddOutline className="w-5 h-5" />
          <span>เพิ่มประเภทครุภัณฑ์</span>
        </button>
      </div>

      {/* Search Input */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs max-w-md">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="ค้นหาชื่อหรือรหัสประเภทครุภัณฑ์..."
        />
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="py-16">
            <LoadingSpinner message="กำลังโหลดประเภทครุภัณฑ์..." />
          </div>
        ) : filteredCategories.length === 0 ? (
          <div className="text-center py-16 px-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
              <IoLayersOutline className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-slate-700">ไม่พบข้อมูลประเภทครุภัณฑ์</p>
            <p className="text-xs text-slate-400 mt-1">
              {search ? 'ลองค้นหาด้วยคำใหม่อีกครั้ง' : 'ยังไม่มีประเภทครุภัณฑ์ในระบบ'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/80 text-slate-600 text-xs uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5 font-semibold text-center w-16">ลำดับ</th>
                  <th className="px-5 py-3.5 font-semibold w-32">รหัสประเภท</th>
                  <th className="px-6 py-3.5 font-semibold">ชื่อประเภทครุภัณฑ์</th>
                  <th className="px-6 py-3.5 font-semibold">คำอธิบาย / รายละเอียด</th>
                  <th className="px-6 py-3.5 font-semibold text-center w-28">การดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCategories.map((cat, idx) => (
                  <tr key={cat.id || idx} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-5 py-4 text-center text-xs text-slate-400 font-mono">
                      {idx + 1}
                    </td>
                    <td className="px-5 py-4 font-mono text-xs font-semibold text-blue-600">
                      {cat.code || '-'}
                    </td>
                    <td className="px-6 py-4 font-semibold text-slate-800">
                      {cat.name}
                    </td>
                    <td className="px-6 py-4 text-slate-500 text-xs">
                      {cat.description || '-'}
                    </td>
                    <td className="px-6 py-4 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(cat)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                          title="แก้ไข"
                        >
                          <IoPencilOutline className="w-4 h-4" />
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              setDeletingCategory(cat);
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
        title={editingCategory ? 'แก้ไขประเภทครุภัณฑ์' : 'เพิ่มประเภทครุภัณฑ์ใหม่'}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              รหัสประเภท (Code)
            </label>
            <input
              type="text"
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value })}
              placeholder="เช่น COMP, OFF, VEH"
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              ชื่อประเภทครุภัณฑ์ <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="เช่น ครุภัณฑ์คอมพิวเตอร์"
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              รายละเอียดเพิ่มเติม
            </label>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="ระบุคำอธิบายของประเภทครุภัณฑ์นี้..."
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
        title="ยืนยันการลบประเภทครุภัณฑ์"
        message={`คุณต้องการลบประเภท "${deletingCategory?.name}" ใช่หรือไม่? หากมีครุภัณฑ์ที่เชื่อมโยงกับประเภทนี้ อาจส่งผลกระทบต่อข้อมูล`}
      />
    </div>
  );
};

export default CategoryListPage;

