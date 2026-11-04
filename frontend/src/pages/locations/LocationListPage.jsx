import React, { useState, useEffect, useCallback } from 'react';
import locationApi from '../../api/locationApi';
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
  IoLocationOutline,
} from 'react-icons/io5';

export const LocationListPage = () => {
  const { isAdmin } = useAuth();

  const [locations, setLocations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState(null);
  const [formData, setFormData] = useState({ name: '', building: '', floor: '', description: '' });
  const [submitting, setSubmitting] = useState(false);

  // Delete dialog states
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingLocation, setDeletingLocation] = useState(null);

  const fetchLocations = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await locationApi.getLocations();
      const list = Array.isArray(res) ? res : res.data || res.items || [];
      setLocations(list);
    } catch (error) {
      console.error('Failed to load locations:', error);
      toast.error('ไม่สามารถโหลดข้อมูลสถานที่ได้');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLocations();
  }, [fetchLocations]);

  const handleOpenAdd = () => {
    setEditingLocation(null);
    setFormData({ name: '', building: '', floor: '', description: '' });
    setModalOpen(true);
  };

  const handleOpenEdit = (loc) => {
    setEditingLocation(loc);
    setFormData({
      name: loc.name || '',
      building: loc.building || '',
      floor: loc.floor || '',
      description: loc.description || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('กรุณาระบุชื่อสถานที่/หน่วยงาน');
      return;
    }

    setSubmitting(true);
    try {
      if (editingLocation) {
        await locationApi.updateLocation(editingLocation.id, formData);
        toast.success('อัปเดตข้อมูลสถานที่สำเร็จ');
      } else {
        await locationApi.createLocation(formData);
        toast.success('เพิ่มสถานที่ใหม่สำเร็จ');
      }
      setModalOpen(false);
      fetchLocations();
    } catch (error) {
      const msg = error.response?.data?.message || 'บันทึกข้อมูลไม่สำเร็จ';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingLocation) return;
    setSubmitting(true);
    try {
      await locationApi.deleteLocation(deletingLocation.id);
      toast.success('ลบสถานที่สำเร็จ');
      setDeleteDialogOpen(false);
      setDeletingLocation(null);
      fetchLocations();
    } catch (error) {
      const msg = error.response?.data?.message || 'ไม่สามารถลบสถานที่ได้';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Filter locations by search
  const filteredLocations = locations.filter((loc) => {
    const q = search.toLowerCase();
    return (
      (loc.name && loc.name.toLowerCase().includes(q)) ||
      (loc.building && loc.building.toLowerCase().includes(q)) ||
      (loc.description && loc.description.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-slate-800 tracking-tight">
            สถานที่และหน่วยงาน (Locations)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            จัดการสถานที่จัดเก็บครุภัณฑ์ ห้องทำงาน อาคาร หรือหน่วยงานภายในกรมประชาสัมพันธ์
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-md shadow-blue-600/20 transition-all duration-150"
        >
          <IoAddOutline className="w-5 h-5" />
          <span>เพิ่มสถานที่</span>
        </button>
      </div>

      {/* Search Input */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs max-w-md">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="ค้นหาชื่อสถานที่ อาคาร หรือหน่วยงาน..."
        />
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="py-16">
            <LoadingSpinner message="กำลังโหลดข้อมูลสถานที่..." />
          </div>
        ) : filteredLocations.length === 0 ? (
          <div className="text-center py-16 px-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
              <IoLocationOutline className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-slate-700">ไม่พบข้อมูลสถานที่</p>
            <p className="text-xs text-slate-400 mt-1">
              {search ? 'ลองค้นหาด้วยคำใหม่อีกครั้ง' : 'ยังไม่มีสถานที่ในระบบ'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/80 text-slate-600 text-xs uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5 font-semibold text-center w-16">ลำดับ</th>
                  <th className="px-6 py-3.5 font-semibold">ชื่อสถานที่ / ห้อง / หน่วยงาน</th>
                  <th className="px-6 py-3.5 font-semibold">อาคาร</th>
                  <th className="px-6 py-3.5 font-semibold">ชั้น</th>
                  <th className="px-6 py-3.5 font-semibold">รายละเอียด</th>
                  <th className="px-6 py-3.5 font-semibold text-center w-28">การดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLocations.map((loc, idx) => (
                  <tr key={loc.id || idx} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-5 py-4 text-center text-xs text-slate-400 font-mono">
                      {idx + 1}
                    </td>
                    <td className="px-6 py-4 font-semibold text-slate-800">
                      {loc.name}
                    </td>
                    <td className="px-6 py-4 text-slate-600 text-xs">
                      {loc.building || '-'}
                    </td>
                    <td className="px-6 py-4 text-slate-600 text-xs">
                      {loc.floor || '-'}
                    </td>
                    <td className="px-6 py-4 text-slate-500 text-xs">
                      {loc.description || '-'}
                    </td>
                    <td className="px-6 py-4 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(loc)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                          title="แก้ไข"
                        >
                          <IoPencilOutline className="w-4 h-4" />
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              setDeletingLocation(loc);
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
        title={editingLocation ? 'แก้ไขข้อมูลสถานที่' : 'เพิ่มสถานที่ใหม่'}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              ชื่อสถานที่ / ห้อง / หน่วยงาน <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="เช่น ห้องปฏิบัติการคอมพิวเตอร์ 1, กองคลัง"
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                อาคาร
              </label>
              <input
                type="text"
                value={formData.building}
                onChange={(e) => setFormData({ ...formData, building: e.target.value })}
                placeholder="เช่น อาคาร 1"
                className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                ชั้น
              </label>
              <input
                type="text"
                value={formData.floor}
                onChange={(e) => setFormData({ ...formData, floor: e.target.value })}
                placeholder="เช่น ชั้น 3"
                className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              รายละเอียดเพิ่มเติม
            </label>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="ระบุรายละเอียดการเข้าถึง หรือผู้รับผิดชอบห้อง..."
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
        title="ยืนยันการลบสถานที่"
        message={`คุณต้องการลบสถานที่ "${deletingLocation?.name}" ใช่หรือไม่?`}
      />
    </div>
  );
};

export default LocationListPage;

